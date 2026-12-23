import { Injectable, Module } from '@nestjs/common';
import { providerCall } from './provider-call.js';
import { z } from 'zod';
import { Database, type Tx } from '../database.js';
export const staffEvents = {
  'staff.application': {
    permission: 'wholesale.read',
    path: '/admin/wholesale',
    message: 'Wholesale application awaiting review.',
  },
  'staff.rfq': {
    permission: 'quotations.manage',
    path: '/admin/quotations',
    message: 'New quotation request.',
  },
  'staff.order': {
    permission: 'orders.read',
    path: '/admin/orders',
    message: 'Paid order ready for processing.',
  },
  'staff.return': {
    permission: 'orders.read',
    path: '/admin/returns',
    message: 'Return request awaiting review.',
  },
  'staff.refund': {
    permission: 'payments.read',
    path: '/admin/refunds',
    message: 'A refund needs manual review.',
  },
  'staff.payment': {
    permission: 'payments.read',
    path: '/admin/payments/review',
    message: 'Payment mismatch or late capture. Reconcile before fulfillment.',
  },
  'demo.review': {
    permission: 'orders.read',
    path: '/admin/orders',
    message: 'Simulated payment needs verification.',
  },
} as const;
export async function alertOperators(t: Tx, event: keyof typeof staffEvents, subject: string) {
  const item = staffEvents[event];
  const users = await t.user.findMany({
    where: {
      status: 'ACTIVE',
      userRoles: {
        some: { role: { rolePermissions: { some: { permission: { key: item.permission } } } } },
      },
    },
    select: { id: true },
  });
  if (users.length)
    await t.notification.createMany({
      data: users.map(({ id }) => ({
        userId: id,
        channel: 'IN_APP' as const,
        status: 'DELIVERED' as const,
        subject,
        body: item.message,
        templateKey: event,
        sentAt: new Date(),
      })),
    });
}
const templates = {
  'demo.failure': 'The simulated payment failed. Stock was released.',
  'demo.uncertain': 'This simulated payment is awaiting staff verification.',

  'account.register': 'Your account has been created.',
  'account.reset': 'Your password was changed.',
  'application.submit': 'Your application is awaiting review.',
  'application.APPROVED': 'Wholesale access was approved. Sign in again to see your prices.',
  'application.REJECTED': 'Your wholesale application was declined.',
  'application.REINSTATED': 'Wholesale access was restored. Sign in again to see your prices.',
  'application.SUSPENDED': 'Your wholesale account was suspended.',
  'quote.expired': 'Your quotation expired. Ask staff for a revised offer.',
  'quote.sent': 'A new offer is ready. Review its terms and expiry in Wholesale.',
  'quote.WITHDRAWN': 'The offer was withdrawn.',
  'order.create': 'Your order was created. Check the order for payment status.',
  'order.expired': 'The reservation expired and the unpaid order was cancelled.',
  'order.cancel': 'The unpaid order was cancelled and its stock released.',
  'payment.captured': 'Your payment was confirmed.',
  'order.PROCESSING': 'Your order is being prepared.',
  'order.PACKED': 'Your order was packed.',
  'order.OUT_FOR_DELIVERY': 'Your order is out for delivery.',
  'order.DELIVERED': 'Your order was delivered.',
  'return.request': 'Your return was submitted.',
  'return.APPROVED': 'Your return was approved.',
  'return.REJECTED': 'Your return was declined.',
  'return.RECEIVED': 'Your return was received.',
  'return.INSPECTED': 'Inspection is complete.',
  'refund.complete': 'The refund has been processed.',
  'refund.failed': 'The refund failed and requires staff review.',
  'refund.stage': 'Your refund is pending. Funds have not been sent.',
};
export async function notify(
  t: Tx,
  userId: string,
  event: keyof typeof templates,
  aggregateId: string,
  subject: string,
) {
  if (event === 'payment.captured') await alertOperators(t, 'staff.order', subject);
  if (event === 'return.request') await alertOperators(t, 'staff.return', subject);
  if (event === 'application.submit') await alertOperators(t, 'staff.application', subject);
  if (event === 'refund.failed') await alertOperators(t, 'staff.refund', subject);
  const [aggregateType] = event.split('.');
  const notice = await t.notification.create({
    data: {
      userId,
      channel: 'IN_APP',
      status: 'DELIVERED',
      subject,
      body: templates[event],
      templateKey: event,
      sentAt: new Date(),
    },
  });
  await t.notificationOutbox.create({
    data: {
      idempotencyKey: event + '.' + aggregateId,
      eventType: event,
      aggregateType,
      aggregateId,
      payload: { noticeId: notice.id },
    },
  });
}
// Adapters must honour a stable idempotency key, including after ambiguous timeouts.
export interface DeliveryAdapter {
  send(input: {
    key: string;
    userId: string;
    subject: string;
    body: string;
    signal: AbortSignal;
  }): Promise<{ key: string; status: 'ACCEPTED' | 'PERMANENT' | 'TEMPORARY' }>;
}
@Injectable()
export class Dispatch {
  constructor(private db: Database) {}
  async deliver(key: string, adapter: DeliveryAdapter) {
    const now = new Date();
    // A crash on the final lease leaves an unknown outcome. Never send a sixth time.
    const exhausted = await this.db.notificationOutbox.updateMany({
      where: {
        idempotencyKey: key,
        status: { in: ['PROCESSING', 'PENDING'] },
        attemptCount: { gte: 5 },
        availableAt: { lte: now },
      },
      data: { status: 'FAILED', lastError: 'Retry limit reached. Verify delivery.' },
    });
    if (exhausted.count) return 'FAILED';
    const lease = await this.db.notificationOutbox.updateManyAndReturn({
      where: {
        idempotencyKey: key,
        attemptCount: { lt: 5 },
        status: { in: ['PENDING', 'PROCESSING'] },
        availableAt: { lte: now },
      },
      data: {
        status: 'PROCESSING',
        attemptCount: { increment: 1 },
        availableAt: new Date(+now + 60000),
      },
    });
    const job = lease[0];
    if (!job) return 'SKIPPED';
    const where = { id: job.id, status: 'PROCESSING' as const, attemptCount: job.attemptCount };
    try {
      const { noticeId } = z.object({ noticeId: z.uuid() }).parse(job.payload);
      const message = await this.db.notification.findUniqueOrThrow({
        where: { id: noticeId, channel: 'IN_APP', templateKey: job.eventType },
      });
      const receipt = await providerCall((signal) =>
        adapter.send({
          key,
          userId: message.userId,
          subject: message.subject ?? 'Shree Hardware',
          body: message.body,
          signal,
        }),
      );
      if (receipt.key !== key) throw new Error('Receipt did not match');
      if (receipt.status === 'PERMANENT') {
        const result = await this.db.notificationOutbox.updateMany({
          where,
          data: { status: 'FAILED', lastError: 'Permanent rejection' },
        });
        return result.count ? 'FAILED' : 'SKIPPED';
      }
      // PROCESSED means adapter acceptance only, never proof of delivery.
      if (receipt.status !== 'ACCEPTED') throw new Error('Delivery unavailable');
    } catch {
      const status = job.attemptCount >= 5 ? 'FAILED' : 'PENDING';
      const changed = await this.db.notificationOutbox.updateMany({
        where,
        data: {
          status,
          lastError: 'Delivery unavailable',
          availableAt: new Date(Date.now() + 30000 * 2 ** Math.min(5, job.attemptCount - 1)),
        },
      });
      return changed.count ? status : 'SKIPPED';
    }
    const changed = await this.db.notificationOutbox.updateMany({
      where,
      data: { status: 'PROCESSED', processedAt: new Date(), lastError: null },
    });
    return changed.count ? 'PROCESSED' : 'SKIPPED';
  }
}
@Module({ providers: [Dispatch] })
export class NotificationModule {}
