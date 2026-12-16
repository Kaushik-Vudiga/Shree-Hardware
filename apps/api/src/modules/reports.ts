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
import { randomUUID } from 'node:crypto';
import type { Response } from 'express';
import { audit, member, type Context } from '../common.js';
import { Database } from '../database.js';
import { D, amount } from './pricing.js';
import { range, type Metrics } from '@shree/contracts';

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
