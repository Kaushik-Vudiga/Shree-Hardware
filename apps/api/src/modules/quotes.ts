import { runBatch } from '../batch.js';
import { notify } from './notifications.js';
import { Policies } from '../policies.js';
import {
  Body,
  Controller,
  Param,
  Post,
  Req,
  ConflictException,
  ForbiddenException,
  Injectable,
  Module,
} from '@nestjs/common';
import { z } from 'zod';
import { id, money, type Member } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit, member, type Context, hash } from '../common.js';
import { ownedAddress } from './customers.js';
import { D, amount, entitlement } from './pricing.js';
import { Checkout, CheckoutModule } from './checkout.js';
import type { SettlementPolicy } from './tax.js';
import { validQuantity } from './catalogue.js';
const price = z.strictObject({ unitId: id, unitPrice: money });
const offer = z.strictObject({
  requestId: id,
  addressId: id,
  terms: z.string().trim().min(1).max(1500),
  validUntil: z.date(),
  prices: z.array(price).min(1).max(50),
});
async function loadRequest(t: Tx, requestId: string) {
  await t.$queryRaw`SELECT id FROM quotation_requests WHERE id=${requestId}::uuid FOR UPDATE`;
  return t.quotationRequest.findUniqueOrThrow({
    where: { id: requestId },
    include: {
      items: {
        orderBy: { id: 'asc' },
        include: {
          salesUnit: {
            include: { sellingUom: true, variant: { include: { baseUom: true, product: true } } },
          },
        },
      },
    },
  });
}
type RequestData = Awaited<ReturnType<typeof loadRequest>>;
@Injectable()
export class Quotes {
  constructor(
    private db: Database,
    private checkout: Checkout,
  ) {}
  private after?: { validUntil: Date; id: string };
  async sweep() {
    const mark = this.after;
    const due = await this.db.quotation.findMany({
      where: {
        status: 'SENT',
        validUntil: { lte: new Date() },
        ...(mark
          ? {
              OR: [
                { validUntil: { gt: mark.validUntil } },
                { validUntil: mark.validUntil, id: { gt: mark.id } },
              ],
            }
          : {}),
      },
      orderBy: [{ validUntil: 'asc' }, { id: 'asc' }],
      take: 50,
      select: { id: true, requestId: true, validUntil: true },
    });
    this.after = due.length === 50 ? due.at(-1) : undefined;
    return runBatch(due, (quote) =>
      this.db.$transaction(async (tx) => {
        // All close, conversion, revision and expiry paths take the request lock first.
        const request = await loadRequest(tx, quote.requestId);
        const result = await tx.quotation.updateMany({
          where: { id: quote.id, status: 'SENT', validUntil: { lte: new Date() } },
          data: { status: 'EXPIRED' },
        });
        if (!result.count) return false;
        await tx.quotationStatusHistory.create({
          data: { quotationId: quote.id, previousStatus: 'SENT', newStatus: 'EXPIRED' },
        });
        if (
          request.status === 'QUOTED' &&
          !(await tx.quotation.count({ where: { requestId: request.id, status: 'SENT' } }))
        )
          await tx.quotationRequest.update({
            where: { id: request.id },
            data: { status: 'UNDER_REVIEW' },
          });
        await notify(tx, request.customerId, 'quote.expired', quote.id, request.requestNumber);
        await tx.auditLog.create({
          data: { action: 'quote.expire', entityType: 'Quotation', entityId: quote.id },
        });
        return true;
      }),
    );
  }
  private async calculation(
    t: Tx,
    request: RequestData,
    addressId: string,
    prices: z.infer<typeof price>[],
    policy: SettlementPolicy,
  ) {
    if (request.addressId !== addressId) throw new ConflictException('RFQ destination changed.');
    if (!(await entitlement(t, request.customerId)))
      throw new ForbiddenException('Approval required.');
    const address = await ownedAddress(t, request.customerId, addressId);
    if (!request.items.length || request.items.length !== prices.length)
      throw new ConflictException('Check request items.');
    const lines = request.items.map((l) => {
      const p = prices.find((x) => x.unitId === l.salesUnitId);
      const u = l.salesUnit,
        v = u.variant;
      const quantity = l.requestedQuantity.toFixed();
      if (
        !p ||
        !u.baseUnitsPerSellingUnit.eq(l.baseUnitsPerSellingUnitSnapshot) ||
        !validQuantity(
          new D(quantity),
          {
            minimum: u.minimumOrderQuantity.toFixed(),
            step: u.orderQuantityStep.toFixed(),
            factor: u.baseUnitsPerSellingUnit.toFixed(),
          },
          u.sellingUom.decimalPrecision,
          v.baseUom.decimalPrecision,
        )
      )
        throw new ConflictException('Review selling units.');
      const unitPrice = amount(new D(p.unitPrice));
      return {
        unitId: u.id,
        quantity,
        name: v.product.name,
        sku: v.sku,
        unit: u.sellingUom.code,
        price: unitPrice,
        total: amount(new D(unitPrice).times(quantity)),
        warning: null,
      };
    });
    const subtotal = amount(lines.reduce((n, l) => n.plus(l.total), new D(0)));
    const calc = await this.checkout.calculateLines(
      t,
      request.id,
      address,
      { lines, subtotal },
      policy,
    );
    if (calc.blocked !== null) throw new ConflictException(calc.blocked);
    return calc;
  }
  async preview(actor: Member, body: unknown, policy: SettlementPolicy) {
    if (!actor.permissions.includes('quotations.manage')) throw new ForbiddenException();
    const input = offer.parse(body);
    return this.db.$transaction(async (t) => {
      const request = await loadRequest(t, input.requestId);
      if (
        request.customerId === actor.id ||
        !['SUBMITTED', 'QUOTED', 'UNDER_REVIEW'].includes(request.status) ||
        input.validUntil <= new Date()
      )
        throw new ConflictException('Request closed or invalid expiry.');
      const calc = await this.calculation(t, request, input.addressId, input.prices, policy);
      const previous = await t.quotation.findFirst({
        where: { requestId: request.id },
        orderBy: { version: 'desc' },
      });
      return {
        subtotal: calc.subtotal,
        tax: calc.tax,
        delivery: calc.fee,
        total: calc.total,
        digest: hash(JSON.stringify([calc.digest, input, previous?.id, previous?.status])),
      };
    });
  }
  issue(actor: Member, body: unknown, policy: SettlementPolicy, digest?: string) {
    if (!actor.permissions.includes('quotations.manage')) throw new ForbiddenException();
    const input = offer.parse(body);
    return this.db.$transaction(async (t) => {
      const request = await loadRequest(t, input.requestId);
      if (
        actor.id === request.customerId ||
        !['SUBMITTED', 'QUOTED', 'UNDER_REVIEW'].includes(request.status) ||
        input.validUntil <= new Date()
      )
        throw new ConflictException('Request closed or invalid expiry.');
      const calc = await this.calculation(t, request, input.addressId, input.prices, policy);
      const previous = await t.quotation.findFirst({
        where: { requestId: request.id },
        orderBy: { version: 'desc' },
      });
      if (
        digest !== undefined &&
        digest !== hash(JSON.stringify([calc.digest, input, previous?.id, previous?.status]))
      )
        throw new ConflictException('Terms or prices changed. Review the quote again.');
      if (previous?.status === 'SENT')
        await t.quotation.update({
          where: { id: previous.id },
          data: {
            status: 'WITHDRAWN',
            statusHistory: {
              create: { previousStatus: 'SENT', newStatus: 'WITHDRAWN', changedByUserId: actor.id },
            },
          },
        });
      const quote = await t.quotation.create({
        data: {
          requestId: request.id,
          createdByUserId: actor.id,
          version: (previous?.version ?? 0) + 1,
          status: 'SENT',
          sentAt: new Date(),
          terms: input.terms,
          validUntil: input.validUntil,
          calculationHash: calc.digest,
          subtotalAmount: calc.subtotal,
          taxableAmount: calc.subtotal,
          taxAmount: calc.tax,
          deliveryAmount: calc.fee,
          grandTotal: calc.total,
          items: {
            create: calc.snapshots.map(({ quantitySelling, variantNameSnapshot, ...l }) => {
              void variantNameSnapshot;
              return { ...l, quantity: quantitySelling };
            }),
          },
          chargeTaxLines: {
            create: calc.chargeLines.map((l) => ({ ...l, chargeType: 'DELIVERY' })),
          },
          statusHistory: { create: { newStatus: 'SENT', changedByUserId: actor.id } },
        },
      });
      await t.quotationRequest.update({ where: { id: request.id }, data: { status: 'QUOTED' } });
      await notify(t, request.customerId, 'quote.sent', quote.id, request.requestNumber);
      await audit(t, actor.id, 'quote.issue', 'Quotation', quote.id);
      return { id: quote.id, version: quote.version };
    });
  }
  async close(actor: Member, key: string, to: 'REJECTED' | 'WITHDRAWN') {
    const staff = to === 'WITHDRAWN';
    if (staff && !actor.permissions.includes('quotations.manage')) throw new ForbiddenException();
    return this.db.$transaction(async (t) => {
      const link = await t.quotation.findFirstOrThrow({
        where: { id: key, ...(staff ? {} : { request: { customerId: actor.id } }) },
      });
      const request = await loadRequest(t, link.requestId);
      if (staff ? actor.id === request.customerId : !(await entitlement(t, actor.id)))
        throw new ForbiddenException();
      if (request.status !== 'QUOTED') throw new ConflictException('Request closed.');
      await t.quotation.update({
        where: { id: key, status: 'SENT', validUntil: { gt: new Date() } },
        data: {
          status: to,
          statusHistory: {
            create: { previousStatus: 'SENT', newStatus: to, changedByUserId: actor.id },
          },
        },
      });
      await t.quotationRequest.update({
        where: { id: request.id },
        data: { status: staff ? 'UNDER_REVIEW' : 'CLOSED' },
      });
      if (staff) await notify(t, request.customerId, 'quote.WITHDRAWN', key, request.requestNumber);
      await audit(t, actor.id, 'quote.' + to, 'Quotation', key);
      return { status: to };
    });
  }
  accept(userId: string, key: string, addressId: string, policy: SettlementPolicy) {
    return this.db.$transaction(async (t) => {
      const link = await t.quotation.findFirstOrThrow({
        where: { id: key, request: { customerId: userId } },
        select: { requestId: true },
      });
      const request = await loadRequest(t, link.requestId);
      await t.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      if (!(await entitlement(t, userId))) throw new ForbiddenException('Approval required.');
      const quote = await t.quotation.findUniqueOrThrow({
        where: { id: key },
        include: { items: true, convertedOrder: { select: { id: true } } },
      });
      if (quote.status === 'CONVERTED' && quote.convertedOrder) return quote.convertedOrder.id;
      if (
        request.customerId !== userId ||
        request.status !== 'QUOTED' ||
        quote.status !== 'SENT' ||
        quote.validUntil <= new Date()
      )
        throw new ConflictException('Quotation no longer valid.');
      const calc = await this.calculation(
        t,
        request,
        addressId,
        quote.items.map((l) => ({ unitId: l.salesUnitId, unitPrice: l.unitPrice.toFixed(2) })),
        policy,
      );
      if (calc.digest !== quote.calculationHash || !quote.grandTotal.eq(calc.total))
        throw new ConflictException('Quote details changed. Request a revision.');
      const now = new Date();
      await t.quotation.update({
        where: { id: key, status: 'SENT', validUntil: { gt: now } },
        data: {
          status: 'CONVERTED',
          acceptedAt: now,
          statusHistory: {
            create: [
              { previousStatus: 'SENT', newStatus: 'ACCEPTED', changedByUserId: userId },
              { previousStatus: 'ACCEPTED', newStatus: 'CONVERTED', changedByUserId: userId },
            ],
          },
        },
      });
      const order = await this.checkout.commit(t, userId, key, calc, policy, key);
      await t.quotationRequest.update({ where: { id: request.id }, data: { status: 'CLOSED' } });
      await audit(t, userId, 'quote.convert', 'Quotation', key);
      return order;
    });
  }
}
const draft = offer.extend({ validUntil: z.iso.datetime().transform((s) => new Date(s)) });
@Controller()
class QuoteController {
  constructor(
    private service: Quotes,
    private policies: Policies,
  ) {}
  @Post('admin/quotes/preview') preview(@Req() r: Context, @Body() body: unknown) {
    return this.service.preview(
      member(r, 'quotations.manage'),
      draft.parse(body),
      this.policies.requireSettlement(),
    );
  }
  @Post('admin/quotes') issue(@Req() r: Context, @Body() body: unknown) {
    const staff = member(r, 'quotations.manage');
    const { digest, ...input } = draft.extend({ digest: z.string().length(64) }).parse(body);
    return this.service.issue(staff, input, this.policies.requireSettlement(), digest);
  }
  @Post('admin/quotes/:id/withdraw') withdraw(@Req() r: Context, @Param('id') key: string) {
    return this.service.close(member(r, 'quotations.manage'), id.parse(key), 'WITHDRAWN');
  }
  @Post('quotes/:id/decline') decline(@Req() r: Context, @Param('id') key: string) {
    return this.service.close(member(r), id.parse(key), 'REJECTED');
  }
  @Post('quotes/:id/accept') accept(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    return this.service.accept(
      member(r).id,
      id.parse(key),
      z.strictObject({ addressId: id }).parse(body).addressId,
      this.policies.requireSettlement(),
    );
  }
}
@Module({
  controllers: [QuoteController],
  imports: [CheckoutModule],
  providers: [Quotes],
  exports: [Quotes],
})
export class QuotesModule {}
