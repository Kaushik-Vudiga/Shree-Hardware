import { WholesaleDirectory } from './wholesale-directory.js';
import { alertOperators, notify } from './notifications.js';
import {
  Body,
  ConflictException,
  Controller,
  ForbiddenException,
  Get,
  Injectable,
  Module,
  Query,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { Policies } from '../policies.js';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { requestFilter, apply, id, review, rfq, tiers } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit, member, type Context } from '../common.js';
import { ownedAddress } from './customers.js';
import { validQuantity } from './catalogue.js';
import { D, entitlement, replaceTiers } from './pricing.js';
const fields = {
  id: true,
  documents: { select: { id: true, documentType: true } },
  businessName: true,
  businessType: true,
  status: true,
  city: true,
  account: { select: { status: true, updatedAt: true, approvedAt: true, suspendedAt: true } },
};
async function revoke(tx: Tx, userId: string) {
  await tx.userSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
@Injectable()
class Wholesale {
  constructor(
    private db: Database,
    private policies: Policies,
  ) {}
  async current(userId: string) {
    const app = await this.db.wholesaleApplication.findFirst({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      select: fields,
    });
    return app
      ? { ...app, proofMaxBytes: this.policies.proofKeys ? this.policies.proofMaxBytes : undefined }
      : null;
  }
  async queue(show: boolean) {
    const list = await this.db.wholesaleApplication.findMany({
      where: { OR: [{ status: 'SUBMITTED' }, { account: { status: 'ACTIVE' } }] },
      select: { ...fields, documents: show ? fields.documents : false },
      orderBy: [{ status: 'asc' }, { submittedAt: 'asc' }],
      take: 50,
    });
    return list.map((row) => ({ ...row, documents: row.documents ?? [] }));
  }
  submit(userId: string, input: z.infer<typeof apply>) {
    return this.db.$transaction(async (t) => {
      await t.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      if (await t.wholesaleAccount.findUnique({ where: { userId } }))
        throw new ConflictException('An account already exists.');
      const a = await ownedAddress(t, userId, input.addressId);
      const row = await t.wholesaleApplication.create({
        data: {
          userId,
          businessName: input.businessName,
          businessType: input.businessType,
          contactPerson: a.recipientName,
          businessPhone: a.phone,
          addressLine1: a.addressLine1,
          city: a.city,
          state: a.state,
          stateCode: a.stateCode,
          pincode: a.pincode,
        },
        select: fields,
      });
      await notify(t, userId, 'application.submit', row.id, 'Wholesale application');
      await audit(t, userId, 'wholesale.submit', 'WholesaleApplication', row.id);
      return row;
    });
  }
  review(actor: string, key: string, input: z.infer<typeof review>) {
    return this.db.$transaction(async (tx) => {
      const { userId } = await tx.wholesaleApplication.findUniqueOrThrow({
        where: { id: key },
        select: { userId: true },
      });
      if (actor === userId) throw new ForbiddenException('Independent review required.');
      await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      await tx.$queryRaw`SELECT id FROM wholesale_applications WHERE id=${key}::uuid FOR UPDATE`;
      const app = await tx.wholesaleApplication.findUniqueOrThrow({
        where: { id: key, userId },
        include: { applicant: { select: { status: true } } },
      });
      const restore = input.decision === 'REINSTATED';
      const grantsAccess = restore || input.decision === 'APPROVED';
      if (grantsAccess && app.applicant.status !== 'ACTIVE')
        throw new ConflictException('Active user required.');
      if (grantsAccess && this.policies.proofKeys) {
        if (restore && !app.reviewedByUserId) throw new ConflictException('Prior review required.');
        const proof = await tx.wholesaleDocument.findFirst({
          where: {
            applicationId: key,
            documentType: 'BUSINESS_REGISTRATION',
            sealedContent: { not: null },
          },
        });
        if (
          !proof ||
          !(await tx.auditLog.findFirst({
            where: {
              action: 'proof.review',
              entityId: proof.id,
              actorUserId: restore ? app.reviewedByUserId : actor,
            },
          }))
        )
          throw new ConflictException('Review registration proof first.');
      }
      const now = new Date();
      if (input.decision === 'SUSPENDED' || input.decision === 'REINSTATED') {
        if (!input.expected || app.status !== 'APPROVED')
          throw new ConflictException('Refresh the account before changing its status.');
        const previous = new Date(input.expected);
        const result = await tx.wholesaleAccount.updateMany({
          where: {
            applicationId: key,
            userId,
            status: restore ? 'SUSPENDED' : 'ACTIVE',
            updatedAt: previous,
          },
          data: {
            status: restore ? 'ACTIVE' : 'SUSPENDED',
            suspendedAt: restore ? null : now,
            updatedAt: new Date(Math.max(+now, +previous + 1)),
          },
        });
        if (!result.count) throw new ConflictException('Account changed. Refresh before retrying.');
        await tx.wholesaleApplication.update({
          where: { id: key },
          data: {
            reviewNotes: [
              app.reviewNotes,
              now.toISOString() + ' ' + input.decision + ' · ' + input.reason,
            ].join('\n'),
          },
        });
      } else {
        const changed = await tx.wholesaleApplication.updateMany({
          where: { id: key, status: 'SUBMITTED' },
          data: {
            status: input.decision,
            reviewedAt: now,
            reviewedByUserId: actor,
            reviewNotes: input.reason,
          },
        });
        if (!changed.count) throw new ConflictException('Application already reviewed.');
        if (input.decision === 'APPROVED')
          await tx.wholesaleAccount.create({
            data: { applicationId: key, userId: app.userId, approvedByUserId: actor },
          });
      }
      if (input.decision !== 'REJECTED') await revoke(tx, app.userId);
      await notify(
        tx,
        app.userId,
        `application.${input.decision}`,
        restore || input.decision === 'SUSPENDED' ? randomUUID() : app.id,
        'Wholesale account',
      );
      await audit(tx, actor, 'wholesale.' + input.decision, 'WholesaleApplication', key);
      return { decision: input.decision };
    });
  }
}
@Injectable()
class Quotations {
  constructor(
    private db: Database,
    private policies: Policies,
  ) {}
  async list(userId?: string, key?: string, query: unknown = {}) {
    const { q, status, page } = requestFilter.parse(query);
    const contains = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    if (userId && !(await entitlement(this.db, userId)))
      throw new ForbiddenException('Approval required.');
    const rows = await this.db.quotationRequest.findMany({
      where: {
        customerId: userId,
        id: key,
        status: status === 'ALL' ? undefined : status,
        ...(q
          ? {
              OR: [
                { requestNumber: contains },
                {
                  items: {
                    some: { OR: [{ skuSnapshot: contains }, { productNameSnapshot: contains }] },
                  },
                },
              ],
            }
          : {}),
      },
      orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 20,
      take: query && typeof query === 'object' && 'page' in query ? 21 : 40,
      select: {
        id: true,
        requestNumber: true,
        status: true,
        customerNotes: true,
        addressId: true,
        address: { select: { city: true, pincode: true } },
        quotations: {
          where: { status: { not: 'DRAFT' } },
          orderBy: { version: 'desc' },
          select: {
            id: true,
            version: true,
            status: true,
            terms: true,
            validUntil: true,
            subtotalAmount: true,
            deliveryAmount: true,
            taxAmount: true,
            grandTotal: true,
            convertedOrder: { select: { id: true } },
            items: {
              select: { salesUnitId: true, unitPrice: true, taxAmount: true, lineTotal: true },
            },
          },
        },
        items: {
          select: {
            salesUnitId: true,
            productNameSnapshot: true,
            skuSnapshot: true,
            requestedQuantity: true,
            sellingUnitCodeSnapshot: true,
          },
        },
      },
    });
    return rows.map((r) => ({
      ...r,
      enabled: !!this.policies.settlement && !!r.addressId,
      quotations: r.quotations.map((q) => ({
        ...q,
        status: q.status === 'SENT' && q.validUntil <= new Date() ? 'EXPIRED' : q.status,
      })),
    }));
  }
  submit(userId: string, input: z.infer<typeof rfq>) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      if (!(await entitlement(tx, userId))) throw new ForbiddenException('Approval required.');
      await ownedAddress(tx, userId, input.addressId);
      const rows = await tx.variantSalesUnit.findMany({
        where: {
          id: { in: input.lines.map((x) => x.unitId) },
          isActive: true,
          sellingUom: { isActive: true },
          variant: { status: 'ACTIVE', baseUom: { isActive: true }, product: { status: 'ACTIVE' } },
        },
        include: { variant: { include: { baseUom: true, product: true } }, sellingUom: true },
      });
      if (rows.length !== input.lines.length)
        throw new ConflictException('Check products and duplicate units.');
      const items = rows.map((u) => {
        const quantity = input.lines.find((x) => x.unitId === u.id)!.quantity;
        if (
          !validQuantity(
            new D(quantity),
            {
              minimum: u.minimumOrderQuantity.toString(),
              step: u.orderQuantityStep.toString(),
              factor: u.baseUnitsPerSellingUnit.toString(),
            },
            u.sellingUom.decimalPrecision,
            u.variant.baseUom.decimalPrecision,
          )
        )
          throw new ConflictException('Check requested quantity.');
        return {
          salesUnitId: u.id,
          variantId: u.variantId,
          requestedQuantity: quantity,
          productNameSnapshot: u.variant.product.name,
          skuSnapshot: u.variant.sku,
          sellingUnitCodeSnapshot: u.sellingUom.code,
          baseUnitsPerSellingUnitSnapshot: u.baseUnitsPerSellingUnit,
        };
      });
      const request = await tx.quotationRequest.create({
        data: {
          customerId: userId,
          addressId: input.addressId,
          customerNotes: input.notes,
          requestNumber: 'RFQ-' + randomUUID(),
          items: { create: items },
        },
      });
      await alertOperators(tx, 'staff.rfq', request.requestNumber);
      await audit(tx, userId, 'rfq.submit', 'QuotationRequest', request.id);
      return { id: request.id };
    });
  }
}
@Controller()
class WholesaleController {
  constructor(
    private service: Wholesale,
    private quotes: Quotations,
    private policies: Policies,
    private db: Database,
  ) {}
  @Get('wholesale') current(@Req() r: Context) {
    return this.service.current(member(r).id);
  }
  @Post('wholesale') apply(@Req() r: Context, @Body() body: unknown) {
    return this.service.submit(member(r).id, apply.parse(body));
  }
  @Get('admin/wholesale') queue(@Req() r: Context) {
    const actor = member(r, 'wholesale.read');
    return this.service.queue(
      ['wholesale.approve', 'wholesale.proofs.read'].every((p) => actor.permissions.includes(p)),
    );
  }
  @Post('admin/wholesale/:id') review(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'wholesale.read', 'wholesale.approve');
    const input = review.parse(body);
    if (
      (input.decision === 'APPROVED' || input.decision === 'REINSTATED') &&
      this.policies.proofKeys
    )
      member(r, 'wholesale.read', 'wholesale.proofs.read');
    return this.service.review(actor.id, id.parse(key), input);
  }
  @Get('rfqs') async list(@Req() r: Context, @Query() q: unknown) {
    return this.history(q, member(r).id);
  }
  @Get('rfqs/:id') async one(@Req() r: Context, @Param('id') key: string) {
    return (await this.quotes.list(member(r).id, id.parse(key)))[0] ?? null;
  }
  @Get('admin/rfqs') requests(@Req() r: Context, @Query() q: unknown) {
    member(r, 'quotations.manage');
    return this.history(q);
  }
  private async history(query: unknown, user?: string) {
    const rows = await this.quotes.list(user, undefined, query);
    return query && typeof query === 'object' && 'page' in query
      ? { items: rows.slice(0, 20), more: rows.length > 20 }
      : rows;
  }
  @Post('rfqs') request(@Req() r: Context, @Body() body: unknown) {
    return this.quotes.submit(member(r).id, rfq.parse(body));
  }
  @Post('admin/tiers') async price(@Req() r: Context, @Body() body: unknown) {
    const actor = member(r, 'pricing.read', 'pricing.manage').id;
    const input = tiers.parse(body);
    return this.db.$transaction(async (t) => replaceTiers(t, actor, input));
  }
}
@Module({
  controllers: [WholesaleController, WholesaleDirectory],
  providers: [Wholesale, Quotations],
})
export class WholesaleModule {}
