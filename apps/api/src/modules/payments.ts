import { runBatch } from '../batch.js';
import { alertOperators, notify } from './notifications.js';
import {
  Body,
  BadRequestException,
  ConflictException,
  Controller,
  ForbiddenException,
  Injectable,
  Module,
  Post,
  Req,
  ServiceUnavailableException,
  type RawBodyRequest,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { simulation, Database, type Tx } from '../database.js';
import { providerCall } from './provider-call.js';
import type { Member } from '@shree/contracts';
import { audit, hash, member, type Context } from '../common.js';
import { D } from './pricing.js';
import { finishReservation } from './inventory.js';
const ref = z.string().regex(/^[a-zA-Z0-9_-]{1,120}$/);
const entity = z.object({
  id: ref,
  order_id: ref,
  amount: z.int().positive(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  status: z.literal('captured'),
  captured: z.literal(true),
});
const capture = z.object({
  event: z.literal('payment.captured'),
  payload: z.object({ payment: z.object({ entity }) }),
});
export function verify(secret: string, raw: Buffer | string, signature: string) {
  if (
    !secret ||
    !/^[a-f0-9]{64}$/.test(signature) ||
    !timingSafeEqual(
      createHmac('sha256', secret).update(raw).digest(),
      Buffer.from(signature, 'hex'),
    )
  )
    throw new ForbiddenException('Invalid signature.');
}
const asPaise = (value: string) => {
  const minor = new D(value).mul(100);
  if (!minor.isInteger() || minor.lte(0) || minor.gt(Number.MAX_SAFE_INTEGER))
    throw new ConflictException('Invalid payable amount.');
  return minor.toNumber();
};
function sandbox() {
  const {
    RAZORPAY_TEST_KEY_ID: key,
    RAZORPAY_TEST_KEY_SECRET: secret,
    RAZORPAY_TEST_WEBHOOK_SECRET: webhook,
  } = process.env;
  if (
    simulation ||
    process.env.NODE_ENV !== 'development' ||
    !key?.startsWith('rzp_test_') ||
    !secret ||
    !webhook ||
    process.env.ENABLE_RAZORPAY_SANDBOX !== 'yes'
  )
    throw new ServiceUnavailableException('Payment sandbox is disabled.');
  return { key, secret, webhook };
}
async function log(t: Tx, orderId: string, action: string) {
  await t.auditLog.create({ data: { entityType: 'Order', entityId: orderId, action } });
}
// Only a trusted server adapter may implement this interface. Never accept
// lookup responses from the browser as authenticated settlement evidence.
export interface PaymentLookup {
  lookup(refs: Readonly<{ payment: string; order: string }>, signal: AbortSignal): Promise<unknown>;
}
@Injectable()
export class Payments {
  constructor(private db: Database) {}
  async compareCapture(actor: Member, attemptId: string, provider?: PaymentLookup) {
    if (!actor.permissions.includes('payments.read')) throw new ForbiddenException();
    if (!provider) throw new ServiceUnavailableException('Payment lookup disabled.');
    const attempt = await this.db.paymentAttempt.findUniqueOrThrow({
      where: { id: attemptId, provider: 'RAZORPAY' },
      include: { order: { select: { grandTotal: true } } },
    });
    const { providerOrderId: order, providerPaymentId: payment } = attempt;
    if (!order || !payment) throw new ConflictException('Payment references unavailable.');
    let outcome: 'MATCH' | 'MISMATCH' | 'UNKNOWN' = 'UNKNOWN';
    try {
      const raw = await providerCall((signal) =>
        provider.lookup(Object.freeze({ payment, order }), signal),
      );
      const parsed = entity.safeParse(raw);
      if (parsed.success) {
        const r = parsed.data;
        outcome =
          r.id === payment &&
          r.order_id === order &&
          r.currency === 'INR' &&
          attempt.currencyCode === r.currency &&
          attempt.order.grandTotal.eq(attempt.amount) &&
          r.amount === asPaise(attempt.amount.toString())
            ? 'MATCH'
            : 'MISMATCH';
      }
    } catch {
      /* Transport and unverifiable outcomes remain unknown. */
    }
    // Fence observations that raced a webhook. This path never changes a ledger.
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM payment_attempts WHERE id=${attemptId}::uuid FOR UPDATE`;
      const same = await tx.paymentAttempt.count({
        where: {
          id: attemptId,
          status: attempt.status,
          providerOrderId: order,
          providerPaymentId: payment,
          updatedAt: attempt.updatedAt,
        },
      });
      const result = same ? outcome : 'UNKNOWN';
      await audit(tx, actor.id, 'payment.lookup.' + result, 'PaymentAttempt', attemptId);
      return { result };
    });
  }
  async start(customerId: string, orderId: string) {
    const { key, secret } = sandbox();
    const attempt = await this.db.paymentAttempt.findFirstOrThrow({
      include: { order: { select: { grandTotal: true } } },
      where: {
        currencyCode: 'INR',
        orderId,
        provider: 'RAZORPAY',
        order: {
          customerId,
          currencyCode: 'INR',
          paymentStatus: 'PENDING',
          status: 'PENDING_PAYMENT',
          inventoryReservations: { some: { status: 'ACTIVE', expiresAt: { gt: new Date() } } },
        },
      },
    });
    if (!attempt.order.grandTotal.eq(attempt.amount))
      throw new ConflictException('Reconcile order amount first.');
    const amount = asPaise(attempt.amount.toString());
    if (attempt.providerOrderId && attempt.status === 'PENDING')
      return { key, amount, orderId: attempt.providerOrderId };
    const claim = await this.db.paymentAttempt.updateMany({
      where: { id: attempt.id, status: 'CREATED', providerOrderId: null },
      data: { status: 'PENDING' },
    });
    if (!claim.count) throw new ConflictException('Verify existing payment first.');
    try {
      // Provider call is outside the claim and persistence transactions.
      const response = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: 'Basic ' + Buffer.from(key + ':' + secret).toString('base64'),
          'Content-Type': 'application/json',
        },
        redirect: 'error',
        body: JSON.stringify({
          amount,
          currency: 'INR',
          receipt: attempt.id,
          partial_payment: false,
        }),
        signal: AbortSignal.timeout(10000),
      });
      if (!response.ok) throw new Error();
      const order = z
        .object({
          id: ref,
          currency: z.literal('INR'),
          amount: z.literal(amount),
          receipt: z.literal(attempt.id),
        })
        .parse(await response.json());
      await this.db.paymentAttempt.update({
        where: { id: attempt.id, status: 'PENDING' },
        data: { providerOrderId: order.id },
      });
      return { key, amount, orderId: order.id };
    } catch {
      await this.db.paymentAttempt.updateMany({
        where: { id: attempt.id, status: 'PENDING' },
        data: { status: 'REQUIRES_REVIEW' },
      });
      throw new ServiceUnavailableException('Payment order requires verification.');
    }
  }
  callback(customerId: string, input: unknown) {
    return this.checkCallback(customerId, input, sandbox().secret);
  }
  async checkCallback(customerId: string, input: unknown, secret: string) {
    const data = z
      .strictObject({
        razorpay_order_id: ref,
        razorpay_payment_id: ref,
        razorpay_signature: z.string().max(128),
      })
      .parse(input);
    const attempt = await this.db.paymentAttempt.findFirstOrThrow({
      where: {
        order: { customerId },
        provider: 'RAZORPAY',
        providerOrderId: data.razorpay_order_id,
      },
    });
    verify(
      secret,
      attempt.providerOrderId + '|' + data.razorpay_payment_id,
      data.razorpay_signature,
    );
    return { status: 'VERIFICATION_PENDING' };
  }
  async receive(raw: Buffer, signature: string, eventKey: string, secret: string) {
    verify(secret, raw, signature);
    const eventId = ref.parse(eventKey);
    let body: unknown;
    try {
      body = JSON.parse(raw.toString('utf8'));
    } catch {
      throw new BadRequestException('Invalid webhook body.');
    }
    const kind = z.object({ event: z.string().max(100) }).parse(body).event;
    const payment = kind === 'payment.captured' ? capture.parse(body).payload.payment.entity : null;
    const fingerprint = hash(raw.toString('utf8'));
    // Persist a minimal authenticated inbox record before financial effects.
    await this.db.webhookEvent.createMany({
      skipDuplicates: true,
      data: {
        provider: 'RAZORPAY',
        providerEventId: eventId,
        eventType: kind,
        payload: { fingerprint, payment },
      },
    });
    const row = await this.db.webhookEvent.findUniqueOrThrow({
      where: { provider_providerEventId: { provider: 'RAZORPAY', providerEventId: eventId } },
    });
    if (z.object({ fingerprint: z.string() }).parse(row.payload).fingerprint !== fingerprint)
      throw new ConflictException('Event identifier reused.');
    return this.process(row.id);
  }
  async process(eventId: string) {
    return this.db.$transaction(async (t) => {
      await t.$queryRaw`SELECT id FROM webhook_events WHERE id=${eventId}::uuid FOR UPDATE`;
      const event = await t.webhookEvent.findUniqueOrThrow({
        where: { id: eventId, provider: 'RAZORPAY' },
      });
      if (event.processedAt) return { status: event.processingStatus };
      const finish = async (status: 'IGNORED' | 'PROCESSED' | 'FAILED', retryable = false) => {
        await t.webhookEvent.update({
          where: { id: event.id },
          data: { processingStatus: status, processedAt: retryable ? null : new Date() },
        });
        return { status };
      };
      const payment = z.object({ payment: entity.nullable() }).parse(event.payload).payment;
      if (!payment) return finish('IGNORED');
      const match = await t.paymentAttempt.findUnique({
        where: {
          provider_providerOrderId: { provider: 'RAZORPAY', providerOrderId: payment.order_id },
        },
      });
      // A provider order may arrive before its local reference. Only that case
      // can be retried automatically. Matched exceptions require staff review.
      if (!match) return finish('FAILED', true);
      // Serialize an authenticated provider reference even when two different
      // orders claim it. A conflict belongs in review, outside the capture ledger.
      await t.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${payment.id}, 42))`;
      await t.$queryRaw`SELECT id FROM orders WHERE id=${match.orderId}::uuid FOR UPDATE`;
      const attempt = await t.paymentAttempt.findUniqueOrThrow({
        where: { id: match.id },
        include: { order: true },
      });
      const { order } = attempt;
      const prior = await t.paymentAttempt.findUnique({
        where: {
          provider_providerPaymentId: { provider: 'RAZORPAY', providerPaymentId: payment.id },
        },
        select: { id: true },
      });
      const consistent =
        (!prior || prior.id === attempt.id) &&
        (!attempt.providerPaymentId || attempt.providerPaymentId === payment.id) &&
        attempt.providerOrderId === payment.order_id &&
        payment.currency === 'INR' &&
        order.currencyCode === payment.currency &&
        attempt.currencyCode === payment.currency &&
        order.grandTotal.eq(attempt.amount) &&
        payment.amount === asPaise(attempt.amount.toString());
      if (consistent && attempt.status === 'CAPTURED' && attempt.providerPaymentId === payment.id)
        return finish('IGNORED');
      if (
        attempt.status !== 'PENDING' ||
        order.status !== 'PENDING_PAYMENT' ||
        order.paymentStatus !== 'PENDING' ||
        !consistent
      ) {
        await t.paymentAttempt.updateMany({
          where: { id: attempt.id, status: { not: 'CAPTURED' } },
          data: { status: 'REQUIRES_REVIEW' },
        });
        await alertOperators(t, 'staff.payment', order.orderNumber);
        await log(t, order.id, 'payment.mismatch_or_late');
        return finish('FAILED');
      }
      if ((await finishReservation(t, order.id, 'capture')) !== 'COMMITTED') {
        await t.paymentAttempt.update({
          where: { id: attempt.id },
          data: { status: 'REQUIRES_REVIEW', providerPaymentId: payment.id },
        });
        await t.order.update({ where: { id: order.id }, data: { fulfillmentStatus: 'EXCEPTION' } });
        await alertOperators(t, 'staff.payment', order.orderNumber);
        await log(t, order.id, 'payment.late_review');
        return finish('FAILED');
      }
      await t.paymentTransaction.create({
        data: {
          paymentAttemptId: attempt.id,
          provider: 'RAZORPAY',
          transactionType: 'CAPTURE',
          providerReference: payment.id,
          status: 'SUCCESS',
          amount: attempt.amount,
        },
      });
      await t.paymentAttempt.update({
        where: { id: attempt.id },
        data: { providerPaymentId: payment.id, status: 'CAPTURED' },
      });
      await t.order.update({
        where: { id: order.id },
        data: {
          status: 'CONFIRMED',
          paymentStatus: 'PAID',
          statusHistory: { create: { previousStatus: 'PENDING_PAYMENT', newStatus: 'CONFIRMED' } },
        },
      });
      await notify(t, order.customerId, 'payment.captured', order.id, order.orderNumber);
      await log(t, order.id, 'payment.captured');
      return finish('PROCESSED');
    });
  }
  private after?: { expiresAt: Date; id: string };
  async sweep() {
    const mark = this.after;
    const rows = await this.db.stockReservation.findMany({
      where: {
        status: 'ACTIVE',
        expiresAt: { lte: new Date() },
        ...(mark
          ? {
              OR: [
                { expiresAt: { gt: mark.expiresAt } },
                { expiresAt: mark.expiresAt, id: { gt: mark.id } },
              ],
            }
          : {}),
        order: { status: 'PENDING_PAYMENT' },
      },
      orderBy: [{ expiresAt: 'asc' }, { id: 'asc' }],
      select: { orderId: true, expiresAt: true, id: true },
      take: 50,
    });
    this.after = rows.length === 50 ? rows.at(-1) : undefined;
    return runBatch(rows, (row) => this.expire(row.orderId));
  }
  async expire(orderId: string) {
    return this.db.$transaction(async (t) => {
      await t.$queryRaw`SELECT id FROM orders WHERE id=${orderId}::uuid FOR UPDATE`;
      const order = await t.order.findUniqueOrThrow({ where: { id: orderId } });
      if (
        order.status !== 'PENDING_PAYMENT' ||
        (await finishReservation(t, orderId, 'expire')) !== 'EXPIRED'
      )
        return false;
      await t.paymentAttempt.updateMany({
        where: { orderId, status: { in: ['CREATED', 'PENDING'] } },
        data: { status: 'EXPIRED' },
      });
      await t.order.update({
        where: { id: orderId },
        data: {
          status: 'CANCELLED',
          statusHistory: {
            create: {
              previousStatus: 'PENDING_PAYMENT',
              newStatus: 'CANCELLED',
              note: 'Reservation expired',
            },
          },
        },
      });
      await notify(t, order.customerId, 'order.expired', order.id, order.orderNumber);
      await log(t, orderId, 'order.expired');
      return true;
    });
  }
}
@Controller('payments/razorpay')
class PaymentController {
  constructor(private payments: Payments) {}
  @Post('order') start(@Req() r: Context, @Body() body: unknown) {
    return this.payments.start(
      member(r).id,
      z.strictObject({ orderId: z.uuid() }).parse(body).orderId,
    );
  }
  @Post('callback') callback(@Req() r: Context, @Body() body: unknown) {
    return this.payments.callback(member(r).id, body);
  }
  @Post('webhook') async webhook(@Req() r: RawBodyRequest<Context>) {
    const { webhook } = sandbox();
    if (!r.rawBody) throw new ForbiddenException();
    const result = await this.payments.receive(
      r.rawBody,
      r.get('x-razorpay-signature') ?? '',
      r.get('x-razorpay-event-id') ?? '',
      webhook,
    );
    if (result.status === 'FAILED')
      throw new ServiceUnavailableException('Reconciliation required.');
    return result;
  }
}
@Module({ providers: [Payments], controllers: [PaymentController], exports: [Payments] })
export class PaymentsModule {}
