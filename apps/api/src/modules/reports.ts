import {
  BadRequestException,
  Controller,
  Get,
  Injectable,
  Module,
  Query,
  Req,
  Res,
} from '@nestjs/common';
import { z } from 'zod';
import { customer } from './directory.js';
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { audit, member, type Context } from '../common.js';
import { Database } from '../database.js';
import { D, amount } from './pricing.js';
import { istBounds, range, type Metrics } from '@shree/contracts';

@Injectable()
export class Reporting {
  constructor(private db: Database) {}
  async metrics(input: unknown): Promise<Metrics> {
    const { from, to } = range.parse(input);
    if (from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000)
      throw new BadRequestException();
    const days = await this.db.$queryRaw<Metrics['days']>`
 WITH days AS (SELECT ${from}::date + n AS day FROM generate_series(0,${to}::date-${from}::date) AS n),
 daily AS (
 SELECT (created_at AT TIME ZONE 'Asia/Kolkata')::date AS day,
 count(*)::integer AS orders,
 count(*) FILTER(WHERE payment_status='PAID' AND status<>'CANCELLED')::integer AS paid,
 count(*) FILTER(WHERE status='CANCELLED')::integer AS cancelled,
 sum(grand_total) FILTER(WHERE payment_status='PAID' AND status<>'CANCELLED') AS gross
 FROM orders
 WHERE currency_code='INR' AND sales_channel='ONLINE'
 AND created_at >= (${from}::date::timestamp AT TIME ZONE 'Asia/Kolkata')
 AND created_at < ((${to}::date+1)::timestamp AT TIME ZONE 'Asia/Kolkata')
 GROUP BY 1)
 SELECT to_char(days.day,'YYYY-MM-DD') AS date,coalesce(orders,0) AS orders,coalesce(paid,0) AS paid,
 coalesce(cancelled,0) AS cancelled,coalesce(gross,0.00)::text AS gross
 FROM days LEFT JOIN daily USING(day) ORDER BY days.day`;
    const gross = days.reduce((n, d) => n.plus(d.gross), new D(0));
    const count = days.reduce((n, d) => n + d.paid, 0);
    return {
      from,
      to,
      days,
      count,
      gross: amount(gross),
      average: amount(count ? gross.div(count) : new D(0)),
      orders: days.reduce((n, d) => n + d.orders, 0),
      cancelled: days.reduce((n, d) => n + d.cancelled, 0),
    };
  }
}
@Controller('admin')
class ReportsController {
  constructor(
    private db: Database,
    private reports: Reporting,
  ) {}
  @Get('reports') view(@Req() r: Context, @Query() query: unknown) {
    member(r, 'reports.read');
    return this.reports.metrics(query);
  }
  @Get('reports/activity')
  activity(@Req() r: Context, @Query() raw: unknown) {
    const user = member(r, 'reports.read');
    const can = (p: string) => user.permissions.includes(p);
    const { from, to } = range.parse(raw);
    if (from > to || Date.parse(to) - Date.parse(from) > 365 * 86400000)
      throw new BadRequestException();
    const period = istBounds(from, to);
    const online = { currencyCode: 'INR', salesChannel: 'ONLINE' as const };
    const placed = { ...online, createdAt: period };
    const counts = (rows: unknown) =>
      z
        .array(z.object({ status: z.string(), _count: z.object({ _all: z.int().nonnegative() }) }))
        .parse(rows)
        .map((x) => ({ status: x.status, count: x._count._all }))
        .sort((a, b) => a.status.localeCompare(b.status));
    const group = { _count: { _all: true } } as const;
    return this.db.$transaction(
      async (tx) => {
        const orders = counts(await tx.order.groupBy({ by: ['status'], where: placed, ...group }));
        const quoted = await tx.order.count({ where: { ...placed, quotationId: { not: null } } });
        const top = await tx.orderItem.groupBy({
          by: ['skuSnapshot'],
          where: { order: { ...placed, paymentStatus: 'PAID', status: { not: 'CANCELLED' } } },
          _sum: { lineTotal: true },
          orderBy: [{ _sum: { lineTotal: 'desc' } }, { skuSnapshot: 'asc' }],
          take: 10,
        });
        const categories = await tx.orderItem.groupBy({
          by: ['categorySlugSnapshot'],
          where: { order: { ...placed, paymentStatus: 'PAID', status: { not: 'CANCELLED' } } },
          _sum: { lineTotal: true },
          orderBy: [{ _sum: { lineTotal: 'desc' } }, { categorySlugSnapshot: 'asc' }],
          take: 10,
        });
        const segments = await tx.order.groupBy({
          by: ['customerSegmentSnapshot'],
          where: placed,
          _count: { _all: true },
          orderBy: { customerSegmentSnapshot: 'asc' },
        });
        const gross = await tx.order.aggregate({ where: placed, _sum: { grandTotal: true } });
        const customers = can('customers.manage')
          ? await tx.user.count({ where: { ...customer, createdAt: period } })
          : undefined;
        const inventory = can('inventory.read')
          ? (
              await tx.$queryRaw<
                { available: number; low: number; out: number; movements: number }[]
              >`
        SELECT count(*) FILTER(WHERE on_hand_quantity>reserved_quantity)::int AS available,
        count(*) FILTER(WHERE on_hand_quantity<=reserved_quantity)::int AS "out",
        count(*) FILTER(WHERE on_hand_quantity>reserved_quantity AND on_hand_quantity-reserved_quantity<=reorder_level)::int AS low,
        (SELECT count(*)::int FROM inventory_transactions m JOIN inventory_locations ml ON ml.id=m.location_id WHERE ml.code='ONLINE_FULFILLMENT' AND ml.is_active AND m.created_at>=${period.gte!} AND m.created_at<${period.lt!}) AS movements
        FROM inventory_levels s JOIN inventory_locations l ON l.id=s.location_id WHERE l.code='ONLINE_FULFILLMENT' AND l.is_active`
            )[0]
          : undefined;
        const applications = can('wholesale.read')
          ? counts(
              await tx.wholesaleApplication.groupBy({
                by: ['status'],
                where: { submittedAt: period },
                ...group,
              }),
            )
          : undefined;
        const quotations = can('quotations.manage')
          ? counts(
              await tx.quotationRequest.groupBy({
                by: ['status'],
                where: { submittedAt: period },
                ...group,
              }),
            )
          : undefined;
        const returns = can('orders.read')
          ? counts(
              await tx.returnRequest.groupBy({
                by: ['status'],
                where: { requestedAt: period, order: online },
                ...group,
              }),
            )
          : undefined;
        const redemptions = can('pricing.read')
          ? await tx.couponRedemption.count({ where: { redeemedAt: period, order: online } })
          : undefined;
        const financial = async () => {
          const sums = await tx.paymentTransaction.groupBy({
            by: ['transactionType'],
            where: {
              createdAt: period,
              paymentAttempt: { currencyCode: 'INR', order: online },
              transactionType: { in: ['CAPTURE', 'REFUND'] },
              status: 'SUCCESS',
            },
            _sum: { amount: true },
          });
          const total = (key: string) =>
            new D(
              sums.find((x) => x.transactionType === key)?._sum.amount?.toString() ?? 0,
            ).toFixed(2);
          return {
            captured: total('CAPTURE'),
            refunded: total('REFUND'),
            attempts: counts(
              await tx.paymentAttempt.groupBy({
                by: ['status'],
                where: { createdAt: period, currencyCode: 'INR', order: online },
                ...group,
              }),
            ),
            refunds: counts(
              await tx.refund.groupBy({
                by: ['status'],
                where: {
                  createdAt: period,
                  paymentAttempt: { currencyCode: 'INR', order: online },
                },
                ...group,
              }),
            ),
            failedEvents: await tx.webhookEvent.count({
              where: {
                receivedAt: period,
                provider: 'RAZORPAY',
                eventType: 'payment.captured',
                processingStatus: 'FAILED',
              },
            }),
          };
        };
        return {
          from,
          to,
          orders,
          quoted,
          placed: gross._sum.grandTotal?.toFixed(2) ?? '0.00',
          inventory,
          customers,
          categories: categories.map((x) => ({
            category: x.categorySlugSnapshot,
            total: x._sum.lineTotal!.toFixed(2),
          })),
          segments: segments.map((x) => ({
            status: x.customerSegmentSnapshot ?? 'UNKNOWN',
            count: x._count._all,
          })),
          top: top.map((x) => ({ sku: x.skuSnapshot, total: x._sum.lineTotal!.toFixed(2) })),
          applications,
          quotations,
          returns,
          redemptions,
          payments: can('payments.read') ? await financial() : undefined,
        };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  @Get('reports.csv') async download(
    @Req() r: Context,
    @Query() query: unknown,
    @Res() res: Response,
  ) {
    const actor = member(r, 'reports.read');
    const { from, to, days } = await this.reports.metrics(query);
    // Only canonical dates and non-negative numeric aggregates, never free text.
    const lines = days.map((d) => {
      const cells = [d.orders, d.paid, d.cancelled, d.gross];
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(d.date) ||
        cells.some((c) => !/^\d+(\.\d{1,2})?$/.test(String(c)))
      )
        throw new BadRequestException();
      return [d.date, ...cells].join(',');
    });
    await audit(this.db, actor.id, 'reports.export', 'OrderReport', randomUUID());
    res
      .attachment('orders-' + from + '-' + to + '.csv')
      .type('text/csv')
      .send(
        ['Date IST,Online orders,Paid orders,Cancelled orders,Paid gross INR', ...lines].join(
          '\r\n',
        ) + '\r\n',
      );
  }
  @Get('audit') history(@Req() r: Context, @Query() query: unknown) {
    member(r, 'audit.read');
    const { page, action } = z
      .strictObject({
        page: z.coerce.number().int().min(1).max(10000).default(1),
        action: z
          .string()
          .trim()
          .max(80)
          .regex(/^[a-zA-Z0-9._-]*$/)
          .optional(),
      })
      .parse(query);
    return this.db.auditLog.findMany({
      where: { action: action || undefined },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 30,
      take: 30,
      select: {
        id: true,
        entityId: true,
        actorUserId: true,
        action: true,
        entityType: true,
        createdAt: true,
      },
    });
  }
}
@Module({ controllers: [ReportsController], providers: [Reporting] })
export class ReportsModule {}
