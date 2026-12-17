import { notify } from './notifications.js';
import { RefundSettlement } from './refunds.js';
import { Policies } from '../policies.js';
import {
  Query,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  ServiceUnavailableException,
  ConflictException,
  Injectable,
  Module,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import type { Prisma } from '../generated/prisma/client.js';
import {
  istBounds,
  returnFilters,
  refundFilter,
  id,
  qty,
  money,
  type Member,
} from '@shree/contracts';
import { z } from 'zod';
import { Database } from '../database.js';
import { audit, member, type Context } from '../common.js';
import { lockOrder, requireStaff } from './operations.js';
import { D } from './pricing.js';
const request = z.strictObject({
  orderId: id,
  itemId: id,
  quantityBase: qty,
  reason: z.string().trim().min(3).max(300),
});
const inspection = z.strictObject({
  condition: z.enum(['SELLABLE', 'DAMAGED', 'DEFECTIVE', 'INCOMPLETE', 'NOT_RESTOCKABLE']),
  note: z.string().trim().min(3).max(500),
});
// Policy supplied by application configuration only. No return window or amount inferred.
export type ReturnPolicy = {
  eligible: (deliveredAt: Date, sku: string, baseQuantity: string) => boolean;
  refundable: (item: {
    lineTotal: string;
    orderedBase: string;
    returnedBase: string;
    priorBase: string;
    priorAmount: string;
    condition: string;
  }) => string;
};
@Injectable()
export class Returns {
  constructor(private db: Database) {}
  request(customerId: string, body: unknown, policy: ReturnPolicy) {
    const input = request.parse(body);
    return this.db.$transaction(async (tx) => {
      await lockOrder(tx, input.orderId);
      const order = await tx.order.findUniqueOrThrow({
        where: {
          id: input.orderId,
          customerId,
          status: { in: ['DELIVERED', 'PARTIALLY_RETURNED'] },
        },
        include: { shipments: { where: { status: 'DELIVERED' } } },
      });
      const item = await tx.orderItem.findFirstOrThrow({
        where: { id: input.itemId, orderId: order.id },
      });
      const deliveredAt = order.shipments[0]?.deliveredAt;
      const quantity = new D(input.quantityBase);
      const base = await tx.unitOfMeasure.findUniqueOrThrow({
        where: { code: item.baseUnitCodeSnapshot },
      });
      if (quantity.dp() > base.decimalPrecision)
        throw new ConflictException('Invalid base quantity precision.');
      const used = await tx.returnRequestItem.aggregate({
        where: {
          orderItemId: item.id,
          returnRequest: { status: { notIn: ['CANCELLED', 'REJECTED'] } },
        },
        _sum: { quantityBase: true },
      });
      if (
        !deliveredAt ||
        quantity.lte(0) ||
        quantity.plus(used._sum.quantityBase?.toString() ?? 0).gt(item.quantityBase.toString()) ||
        !policy.eligible(deliveredAt, item.skuSnapshot, input.quantityBase)
      )
        throw new ConflictException('Return is not eligible.');
      const row = await tx.returnRequest.create({
        data: {
          orderId: order.id,
          customerId,
          reason: input.reason,
          requestNumber: 'RT-' + randomUUID(),
          items: { create: { orderItemId: item.id, quantityBase: input.quantityBase } },
          history: { create: { newStatus: 'REQUESTED' } },
        },
      });
      await notify(tx, customerId, 'return.request', row.id, row.requestNumber);
      await audit(tx, customerId, 'return.request', 'ReturnRequest', row.id);
      return row.id;
    });
  }
  advance(
    actor: Member,
    key: string,
    to: 'APPROVED' | 'REJECTED' | 'RECEIVED' | 'INSPECTED',
    reason: string,
    check?: z.infer<typeof inspection>,
  ) {
    requireStaff(actor, 'orders.manage');
    const note = z.string().trim().min(3).max(500).parse(reason);
    const previous = {
      APPROVED: 'REQUESTED',
      REJECTED: 'REQUESTED',
      RECEIVED: 'APPROVED',
      INSPECTED: 'RECEIVED',
    } as const;
    return this.db.$transaction(async (tx) => {
      const row = await tx.returnRequest.update({
        where: { id: key, status: previous[to] },
        data: {
          status: to,
          history: { create: { previousStatus: previous[to], newStatus: to, note } },
        },
      });
      if (to === 'INSPECTED') {
        const outcome = inspection.parse(check);
        const result = await tx.returnRequestItem.updateMany({
          where: { returnRequestId: key, condition: 'UNINSPECTED' },
          data: { condition: outcome.condition, inspectionNotes: outcome.note },
        });
        if (result.count !== 1) throw new ConflictException('Inspect one return line at a time.');
      }
      await notify(tx, row.customerId, `return.${to}`, row.id, row.requestNumber);
      await audit(tx, actor.id, 'return.' + to, 'ReturnRequest', row.id);
    });
  }
  stageRefund(actor: Member, key: string, policy: ReturnPolicy) {
    requireStaff(actor, 'payments.refund');
    return this.db.$transaction(async (tx) => {
      const target = await tx.returnRequest.findUniqueOrThrow({ where: { id: key } });
      await lockOrder(tx, target.orderId);
      const row = await tx.returnRequest.findUniqueOrThrow({
        where: { id: key },
        include: {
          order: {
            select: {
              grandTotal: true,
              currencyCode: true,
              customerId: true,
              status: true,
              paymentStatus: true,
            },
          },
          refunds: true,
          items: { include: { orderItem: true } },
        },
      });
      if (row.status === 'REFUND_PENDING' && row.refunds.length === 1) return row.refunds[0].id;
      if (row.status !== 'INSPECTED' || row.items.length !== 1 || row.refunds.length)
        throw new ConflictException('Return must be inspected.');
      const item = row.items[0];
      if (item.orderItem.orderId !== row.orderId || item.condition === 'UNINSPECTED')
        throw new ConflictException('Review return item.');
      const captures = await tx.paymentAttempt.findMany({
        where: { orderId: row.orderId, status: 'CAPTURED', provider: 'RAZORPAY' },
        include: {
          transactions: { where: { transactionType: 'CAPTURE', status: 'SUCCESS' } },
          refunds: { where: { status: { in: ['PENDING', 'PROCESSING', 'SUCCEEDED'] } } },
        },
      });
      const capture = captures[0];
      if (
        captures.length !== 1 ||
        row.order.customerId !== row.customerId ||
        !['DELIVERED', 'PARTIALLY_RETURNED'].includes(row.order.status) ||
        !['PAID', 'PARTIALLY_REFUNDED'].includes(row.order.paymentStatus) ||
        row.order.currencyCode !== 'INR' ||
        !row.order.grandTotal.eq(capture.amount) ||
        capture.currencyCode !== 'INR' ||
        !capture.providerPaymentId ||
        capture.transactions.length !== 1 ||
        capture.transactions[0].provider !== capture.provider ||
        capture.transactions[0].providerReference !== capture.providerPaymentId ||
        !capture.amount.eq(capture.transactions[0].amount)
      )
        throw new ConflictException('Reconcile captured payment first.');
      const prior = await tx.refund.aggregate({
        where: {
          returnRequest: { items: { some: { orderItemId: item.orderItemId } } },
          status: { in: ['PENDING', 'PROCESSING', 'SUCCEEDED'] },
        },
        _sum: { amount: true },
      });
      const previous = await tx.returnRequestItem.aggregate({
        where: {
          orderItemId: item.orderItemId,
          returnRequest: {
            refunds: { some: { status: { in: ['PENDING', 'PROCESSING', 'SUCCEEDED'] } } },
          },
        },
        _sum: { quantityBase: true },
      });
      const priorBase = previous._sum.quantityBase?.toFixed() ?? '0';
      if (
        new D(priorBase).plus(item.quantityBase.toFixed()).gt(item.orderItem.quantityBase.toFixed())
      )
        throw new ConflictException('Review return quantities.');
      const amount = money.parse(
        policy.refundable({
          lineTotal: item.orderItem.lineTotal.toFixed(2),
          orderedBase: item.orderItem.quantityBase.toFixed(),
          returnedBase: item.quantityBase.toFixed(),
          priorBase,
          priorAmount: prior._sum.amount?.toFixed(2) ?? '0.00',
          condition: item.condition,
        }),
      );
      const total = capture.refunds.reduce(
        (sum, r) => sum.plus(r.amount.toString()),
        new D(amount),
      );

      if (
        new D(amount)
          .plus(prior._sum.amount?.toString() ?? 0)
          .gt(item.orderItem.lineTotal.toString()) ||
        new D(amount).lte(0) ||
        total.gt(capture.amount.toString()) ||
        new D(amount).gt(item.orderItem.lineTotal.toString())
      )
        throw new ConflictException('Refund exceeds remaining balance.');
      const refund = await tx.refund.create({
        data: {
          paymentAttemptId: capture.id,
          returnRequestId: row.id,
          provider: 'RAZORPAY',
          amount,
          status: 'PENDING',
        },
      });
      await tx.returnRequest.update({
        where: { id: key },
        data: {
          status: 'REFUND_PENDING',
          history: { create: { previousStatus: 'INSPECTED', newStatus: 'REFUND_PENDING' } },
        },
      });
      await notify(tx, row.customerId, 'refund.stage', refund.id, row.requestNumber);
      await audit(tx, actor.id, 'refund.stage', 'Refund', refund.id);
      return refund.id;
    });
  }
}
const decision = z.strictObject({
  to: z.enum(['APPROVED', 'REJECTED', 'RECEIVED', 'INSPECTED']),
  reason: z.string(),
  inspection: inspection.optional(),
});
@Controller()
class ReturnController {
  constructor(
    private db: Database,
    private service: Returns,
    private settlement: RefundSettlement,
    private policies: Policies,
  ) {}
  private async list(
    where: Prisma.ReturnRequestWhereInput,
    financial = true,
    page = 1,
    limit = 100,
    staffView = false,
  ) {
    const rows = await this.db.returnRequest.findMany({
      where,
      orderBy: [{ requestedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit + 1,
      select: {
        id: true,
        requestNumber: true,
        order: { select: { orderNumber: true } },
        requestedAt: true,
        history: staffView
          ? {
              orderBy: [{ changedAt: 'desc' }, { id: 'desc' }],
              take: 20,
              select: { newStatus: true, changedAt: true },
            }
          : false,
        status: true,
        reason: true,
        items: {
          select: {
            quantityBase: true,
            condition: true,
            orderItem: { select: { skuSnapshot: true, baseUnitCodeSnapshot: true } },
          },
        },
        refunds: financial ? { select: { amount: true, status: true } } : false,
      },
    });
    return {
      enabled: !!this.policies.returns,
      more: rows.length > limit,
      rows: rows.slice(0, limit).map((row) => ({ ...row, refunds: row.refunds ?? [] })),
    };
  }
  @Get('orders/:id/returns') own(@Req() r: Context, @Param('id') key: string) {
    return this.list({ customerId: member(r).id, orderId: id.parse(key) });
  }
  @Get('admin/returns') staff(@Req() r: Context, @Query() query: unknown) {
    const staff = member(r, 'orders.read');
    const { q, status, page, from, to } = returnFilters.parse(query);
    const match = { contains: q, mode: 'insensitive' as const };
    return this.list(
      {
        status: status === 'ALL' ? undefined : status,
        requestedAt: istBounds(from, to),
        ...(q ? { OR: [{ requestNumber: match }, { order: { orderNumber: match } }] } : {}),
      },
      staff.permissions.includes('payments.read'),
      page,
      20,
      true,
    );
  }
  @Get('admin/refunds') async refunds(@Req() r: Context, @Query() q: unknown) {
    const orders = member(r, 'payments.read').permissions.includes('orders.read');
    const { status, page, from, to } = refundFilter.parse(q);
    const rows = await this.db.refund.findMany({
      where: {
        updatedAt: istBounds(from, to),
        status: status === 'OPEN' ? { in: ['PENDING', 'PROCESSING', 'FAILED'] } : status,
      },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 25,
      take: 26,
      select: {
        id: true,
        status: true,
        amount: true,
        updatedAt: true,
        returnRequest: orders ? { select: { requestNumber: true } } : false,
        paymentAttempt: orders ? { select: { order: { select: { orderNumber: true } } } } : false,
      },
    });
    return {
      rows: rows.slice(0, 25),
      more: rows.length > 25,
      lookupEnabled: !!this.policies.refundLookup,
    };
  }
  @Post('admin/refunds/:id/lookup') lookup(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'payments.read', 'payments.refund');
    z.strictObject({}).parse(body);
    if (!this.policies.refundLookup)
      throw new ServiceUnavailableException('Refund lookup is unavailable.');
    return this.settlement.lookupOnly(actor, id.parse(key), this.policies.refundLookup);
  }
  @Post('returns') submit(@Req() r: Context, @Body() body: unknown) {
    return this.service.request(member(r).id, body, this.policies.requireReturns());
  }
  @Post('admin/returns/:id') review(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'orders.manage');
    const input = decision.parse(body);
    return this.service.advance(actor, id.parse(key), input.to, input.reason, input.inspection);
  }
  @Post('admin/returns/:id/refund') refund(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'payments.refund');
    z.strictObject({}).parse(body);
    return this.service.stageRefund(actor, id.parse(key), this.policies.requireReturns());
  }
}
@Module({ providers: [Returns, RefundSettlement], controllers: [ReturnController] })
export class ReturnsModule {}
