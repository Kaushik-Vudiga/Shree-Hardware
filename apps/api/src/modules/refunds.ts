import { ConflictException, Injectable } from '@nestjs/common';
import { z } from 'zod';
import { id, money, type Member } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit } from '../common.js';
import { requireStaff, lockOrder } from './operations.js';
import { notify } from './notifications.js';
import { D } from './pricing.js';

// Time out even if a future transport ignores cancellation. A late response has
// no path back to settlement. Only a subsequent authenticated lookup may finish.
export async function providerCall<T>(
  run: (signal: AbortSignal) => Promise<T>,
  limit = 10000,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Provider deadline exceeded'));
    }, limit);
  });
  try {
    return await Promise.race([run(controller.signal), deadline]);
  } finally {
    clearTimeout(timer);
  }
}
type Instruction = { key: string; payment: string; amount: string; currency: 'INR' };
// The adapter must authenticate the remote result and support lookup by the immutable key.
// No merchant adapter is installed.
export interface RefundAdapter {
  initiate(input: Readonly<Instruction>, signal: AbortSignal): Promise<unknown>;
  lookup(input: Readonly<Instruction>, signal: AbortSignal): Promise<unknown>;
}
export type RefundLookup = Pick<RefundAdapter, 'lookup'>;
const outcome = z.strictObject({
  key: id,
  payment: z.string().min(1),
  amount: money,
  currency: z.literal('INR'),
  reference: z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/),
  status: z.enum(['PROCESSING', 'SUCCEEDED', 'FAILED']),
});
async function locked(tx: Tx, key: string) {
  const link = await tx.refund.findUniqueOrThrow({
    where: { id: key },
    select: { paymentAttempt: { select: { orderId: true } } },
  });
  const orderId = link.paymentAttempt.orderId;
  await lockOrder(tx, orderId);
  const row = await tx.refund.findUniqueOrThrow({
    where: { id: key },
    include: {
      returnRequest: true,
      paymentAttempt: {
        include: {
          order: true,
          transactions: { where: { transactionType: 'CAPTURE', status: 'SUCCESS' } },
          refunds: { where: { status: { in: ['PENDING', 'PROCESSING', 'SUCCEEDED'] } } },
        },
      },
    },
  });
  const attempt = row.paymentAttempt;
  const request = row.returnRequest;
  const capture = attempt.transactions[0];
  const held = attempt.refunds.reduce((n, r) => n.plus(r.amount.toString()), new D(0));
  if (
    !request ||
    request.orderId !== orderId ||
    attempt.orderId !== orderId ||
    !attempt.providerPaymentId ||
    attempt.provider !== 'RAZORPAY' ||
    row.provider !== attempt.provider ||
    attempt.status !== 'CAPTURED' ||
    attempt.currencyCode !== 'INR' ||
    attempt.order.currencyCode !== 'INR' ||
    attempt.transactions.length !== 1 ||
    capture.provider !== attempt.provider ||
    capture.providerReference !== attempt.providerPaymentId ||
    !capture.amount.eq(attempt.amount) ||
    held.gt(attempt.amount.toFixed()) ||
    !attempt.amount.eq(attempt.order.grandTotal)
  )
    throw new ConflictException('Reconcile the capture first.');
  const instruction: Instruction = {
    key,
    payment: attempt.providerPaymentId,
    amount: row.amount.toFixed(2),
    currency: 'INR',
  };
  return { row, attempt, request, instruction };
}
@Injectable()
export class RefundSettlement {
  constructor(private db: Database) {}
  private readonly active = new Set<string>();
  async lookupOnly(actor: Member, key: string, adapter: RefundLookup) {
    requireStaff(actor, 'payments.read');
    requireStaff(actor, 'payments.refund');
    await audit(this.db, actor.id, 'refund.lookup', 'Refund', key);
    if (this.active.has(key)) throw new ConflictException('Status check already in progress.');
    this.active.add(key);
    try {
      return await this.execute(actor, key, {
        lookup: (input, signal) => adapter.lookup(input, signal),
      });
    } finally {
      this.active.delete(key);
    }
  }
  async run(actor: Member, key: string, adapter: RefundAdapter) {
    return this.execute(actor, key, adapter);
  }
  private async execute(
    actor: Member,
    key: string,
    adapter: RefundLookup & Partial<Pick<RefundAdapter, 'initiate'>>,
  ) {
    requireStaff(actor, 'payments.refund');
    const claim = await this.db.$transaction(async (tx) => {
      const { row, instruction, request } = await locked(tx, key);
      if (!adapter.initiate && row.status !== 'PROCESSING' && row.status !== 'SUCCEEDED')
        throw new ConflictException('Only processing refunds can be checked.');
      if (row.status !== 'PENDING' && row.status !== 'PROCESSING') return { terminal: row.status };
      if (request.status !== 'REFUND_PENDING')
        throw new ConflictException('Return is not pending.');
      if (row.status === 'PENDING') {
        await tx.refund.update({
          where: { id: key, status: 'PENDING' },
          data: { status: 'PROCESSING' },
        });
        await audit(tx, actor.id, 'refund.initiate', 'Refund', key);
      }
      return { instruction, send: row.status === 'PENDING' };
    });
    if (!claim.instruction) return claim.terminal;
    const input = Object.freeze(claim.instruction);
    let result: z.infer<typeof outcome>;
    try {
      result = outcome.parse(
        await providerCall((signal) =>
          claim.send && adapter.initiate
            ? adapter.initiate(input, signal)
            : adapter.lookup(input, signal),
        ),
      );
      if (
        result.key !== key ||
        result.payment !== input.payment ||
        !new D(result.amount).eq(input.amount)
      )
        throw Error();
    } catch {
      await audit(this.db, actor.id, 'refund.reconciliation_required', 'Refund', key);
      throw new ConflictException('Verify refund status before continuing.');
    }
    return this.db.$transaction(async (tx) => {
      const { row, attempt, request, instruction } = await locked(tx, key);
      if (
        instruction.amount !== input.amount ||
        instruction.payment !== input.payment ||
        (row.providerRefundId && row.providerRefundId !== result.reference)
      )
        throw new ConflictException('Refund reference mismatch.');
      if (row.status !== 'PROCESSING') {
        if (row.status === result.status && row.providerRefundId === result.reference)
          return row.status;
        throw new ConflictException('Refund already resolved.');
      }
      if (request.status !== 'REFUND_PENDING')
        throw new ConflictException('Return is not pending.');
      await tx.refund.update({
        where: { id: key, status: 'PROCESSING' },
        data: { providerRefundId: result.reference, status: result.status },
      });
      if (result.status === 'SUCCEEDED') {
        await tx.paymentTransaction.create({
          data: {
            transactionType: 'REFUND',
            paymentAttemptId: attempt.id,
            provider: attempt.provider,
            providerReference: result.reference,
            status: 'SUCCESS',
            amount: row.amount,
          },
        });
        await tx.returnRequest.update({
          where: { id: request.id, status: 'REFUND_PENDING' },
          data: {
            status: 'COMPLETED',
            completedAt: new Date(),
            history: { create: { previousStatus: 'REFUND_PENDING', newStatus: 'COMPLETED' } },
          },
        });
        const successful = attempt.refunds
          .filter((r) => r.id === row.id || r.status === 'SUCCEEDED')
          .reduce((n, r) => n.plus(r.amount.toFixed()), new D(0));
        const items = await tx.orderItem.findMany({
          where: { orderId: attempt.orderId },
          include: { returnItems: { where: { returnRequest: { status: 'COMPLETED' } } } },
        });
        const full =
          items.length > 0 &&
          items.every((l) =>
            l.returnItems
              .reduce((n, i) => n.plus(i.quantityBase.toFixed()), new D(0))
              .eq(l.quantityBase.toFixed()),
          );
        const status = full ? 'RETURNED' : 'PARTIALLY_RETURNED';
        await tx.order.update({
          where: { id: attempt.orderId, status: { in: ['DELIVERED', 'PARTIALLY_RETURNED'] } },
          data: {
            paymentStatus: successful.eq(attempt.amount.toFixed())
              ? 'REFUNDED'
              : 'PARTIALLY_REFUNDED',
            status,
            ...(status !== attempt.order.status
              ? {
                  statusHistory: {
                    create: {
                      previousStatus: attempt.order.status,
                      newStatus: status,
                      changedByUserId: actor.id,
                    },
                  },
                }
              : {}),
          },
        });
        await notify(tx, request.customerId, 'refund.complete', key, request.requestNumber);
      }
      if (result.status === 'FAILED')
        await notify(tx, request.customerId, 'refund.failed', key, request.requestNumber);
      await audit(tx, actor.id, 'refund.' + result.status, 'Refund', key);
      return result.status;
    });
  }
}
