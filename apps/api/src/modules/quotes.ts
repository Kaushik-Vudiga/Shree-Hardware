import { ConflictException, ForbiddenException, Injectable, Module } from '@nestjs/common';
import { z } from 'zod';
import { id, money, type Member } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit } from '../common.js';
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
  private async calculation(
    t: Tx,
    request: RequestData,
    addressId: string,
    prices: z.infer<typeof price>[],
    policy: SettlementPolicy,
  ) {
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
  issue(actor: Member, body: unknown, policy: SettlementPolicy) {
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
      await t.notificationOutbox.create({
        data: {
          idempotencyKey: 'quote.sent.' + quote.id,
          eventType: 'quote.sent',
          aggregateType: 'Quotation',
          aggregateId: quote.id,
          payload: { version: quote.version },
        },
      });
      await audit(t, actor.id, 'quote.issue', 'Quotation', quote.id);
      return { id: quote.id, version: quote.version };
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
@Module({ imports: [CheckoutModule], providers: [Quotes], exports: [Quotes] })
export class QuotesModule {}
