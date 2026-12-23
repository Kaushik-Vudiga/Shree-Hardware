import {
  Controller,
  Get,
  Injectable,
  Req,
  type INestApplication,
  type OnModuleDestroy,
} from '@nestjs/common';
import { Payments } from './modules/payments.js';
import { Quotes } from './modules/quotes.js';
import { ExpiryLoop } from './batch.js';
import { Database } from './database.js';
import { member, type Context } from './common.js';
import { workerSummary } from '@shree/contracts';
@Injectable()
export class ExpirySupervisor implements OnModuleDestroy {
  reservations = new ExpiryLoop('reservations', () => this.payments.sweep());
  quotations = new ExpiryLoop('quotations', () => this.quotes.sweep());
  constructor(
    private payments: Payments,
    private quotes: Quotes,
  ) {}
  start() {
    this.reservations.start();
    this.quotations.start();
  }
  async onModuleDestroy() {
    await Promise.all([this.reservations.stop(), this.quotations.stop()]);
  }
}
export function scheduleExpiry(app: INestApplication) {
  app.get(ExpirySupervisor).start();
}

@Controller('admin')
export class Diagnostics {
  constructor(
    private db: Database,
    private jobs: ExpirySupervisor,
  ) {}
  @Get('diagnostics')
  async show(@Req() r: Context) {
    const actor = member(r, 'operations.read');
    const now = new Date();
    const [reservations, quotes, waiting, exhausted, held, events] = await this.db.$transaction(
      [
        this.db.stockReservation.aggregate({
          where: {
            status: 'ACTIVE',
            expiresAt: { lte: now },
            order: { status: 'PENDING_PAYMENT' },
          },
          _count: true,
          _min: { expiresAt: true },
        }),
        this.db.quotation.aggregate({
          where: { status: 'SENT', validUntil: { lte: now } },
          _count: true,
          _min: { validUntil: true },
        }),
        this.db.notificationOutbox.aggregate({
          where: { status: { in: ['PENDING', 'PROCESSING'] } },
          _count: true,
          _min: { createdAt: true },
        }),
        this.db.notificationOutbox.count({
          where: {
            OR: [
              { status: 'FAILED' },
              {
                status: { in: ['PENDING', 'PROCESSING'] },
                attemptCount: { gte: 5 },
                availableAt: { lte: now },
              },
            ],
          },
        }),
        this.db.refund.count({ where: { status: 'PROCESSING' } }),
        this.db.webhookEvent.count({
          where: {
            processingStatus: 'FAILED',
            eventType: 'payment.captured',
            provider: 'RAZORPAY',
          },
        }),
      ],
      { isolationLevel: 'RepeatableRead' },
    );
    const age = (at: Date | null) => (at ? Math.max(0, Math.floor((+now - +at) / 1000)) : null);
    return workerSummary.parse({
      asOf: now.toISOString(),
      reservations: {
        ...this.jobs.reservations.snapshot(),
        due: reservations._count,
        oldest: age(reservations._min.expiresAt),
      },
      quotations: {
        ...this.jobs.quotations.snapshot(),
        due: quotes._count,
        oldest: age(quotes._min.validUntil),
      },
      outbox: {
        external: false,
        waiting: waiting._count,
        oldest: age(waiting._min.createdAt),
        exhausted,
      },
      financial: actor.permissions.includes('payments.read')
        ? { held, events, polling: false }
        : undefined,
    });
  }
}
