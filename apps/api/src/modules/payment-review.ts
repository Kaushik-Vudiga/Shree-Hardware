import { Controller, Get, Param, Query, Req, NotFoundException, Module } from '@nestjs/common';
import {
  paymentReviewQuery,
  paymentEvidence,
  evidenceSource,
  id,
  type PaymentEvidence,
} from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit, member, type Context } from '../common.js';
import { Prisma } from '../generated/prisma/client.js';
import { slice } from './order-history.js';

// One row per failed capture. An unlinked review attempt gets its own row.
// Only extract allowlisted evidence from the authenticated inbox. Never serialize JSON.
async function evidence(
  tx: Tx,
  orders: boolean,
  input: unknown,
  key?: { source: string; id: string },
) {
  const { from, to, status, source, page } = paymentReviewQuery.parse(input);
  const filters: Prisma.Sql[] = [];
  if (key) filters.push(Prisma.sql`id=${key.id}::uuid AND source=${key.source}`);
  if (status !== 'ALL') filters.push(Prisma.sql`classification=${status}`);
  if (source !== 'ALL') filters.push(Prisma.sql`source=${source}`);
  if (from)
    filters.push(Prisma.sql`at_time >= (${from}::date::timestamp AT TIME ZONE 'Asia/Kolkata')`);
  if (to)
    filters.push(Prisma.sql`at_time < ((${to}::date+1)::timestamp AT TIME ZONE 'Asia/Kolkata')`);
  const rows = await tx.$queryRaw<
    (Omit<PaymentEvidence, 'observedAt' | 'orderNumber'> & {
      observedAt: Date;
      orderNumber?: string | null;
    })[]
  >`
 WITH failed AS (
  SELECT id,received_at,payload#>>'{payment,order_id}' AS po,
   payload#>>'{payment,id}' AS pp,
   CASE WHEN payload#>>'{payment,currency}' ~ '^[A-Z]{3}$' THEN payload#>>'{payment,currency}' END AS currency,
   CASE WHEN payload#>>'{payment,amount}' ~ '^[1-9][0-9]{0,15}$' THEN (payload#>>'{payment,amount}')::numeric/100 END AS value
  FROM webhook_events WHERE provider='RAZORPAY' AND processing_status='FAILED' AND event_type='payment.captured'
 ), cases AS (
  SELECT COALESCE(e.id,a.id) id, CASE WHEN e.id IS NULL THEN 'ATTEMPT' ELSE 'EVENT' END AS source,
   COALESCE(e.received_at,a.updated_at) AS at_time,a.id AS attempt_id,a.status::text AS attempt_status,
   a.amount::text AS expected,a.currency_code::text AS currency, r.status::text AS reservation_status,
   a.order_id, COALESCE(e.po,a.provider_order_id) AS po,COALESCE(e.pp,a.provider_payment_id) AS pp,
   e.value::numeric(18,2)::text AS reported,e.currency AS reported_currency,
   CASE
    WHEN e.id IS NULL OR e.po IS NULL OR e.pp IS NULL OR e.value IS NULL OR e.currency IS NULL THEN 'REVIEW'
    WHEN EXISTS(SELECT FROM payment_attempts b WHERE b.provider='RAZORPAY' AND b.provider_payment_id=e.pp AND b.provider_order_id IS DISTINCT FROM e.po) THEN 'MISMATCH'
    WHEN a.id IS NULL THEN 'UNMATCHED'
    WHEN e.value<>a.amount OR e.currency<>a.currency_code OR (a.provider_payment_id IS NOT NULL AND e.pp<>a.provider_payment_id) THEN 'MISMATCH'
    WHEN r.status='EXPIRED' AND e.received_at>=r.expires_at THEN 'LATE'
    ELSE 'REVIEW' END AS classification
  FROM failed e FULL JOIN payment_attempts a ON a.provider_order_id=e.po AND a.provider='RAZORPAY'
  LEFT JOIN LATERAL (SELECT status,expires_at FROM stock_reservations WHERE order_id=a.order_id ORDER BY created_at DESC,id DESC LIMIT 1) r ON true
  WHERE e.id IS NOT NULL OR a.status='REQUIRES_REVIEW'
 )
 SELECT id,source,classification,at_time AS "observedAt",attempt_id AS "attemptId",attempt_status AS "attemptStatus",
 reservation_status AS "reservationStatus",expected,currency,reported,reported_currency AS "reportedCurrency",
 CASE WHEN po ~ '^[A-Za-z0-9_-]{8,120}$' THEN '…'||right(po,6) END AS "providerOrder",
 CASE WHEN pp ~ '^[A-Za-z0-9_-]{8,120}$' THEN '…'||right(pp,6) END AS "providerPayment"
 ${orders ? Prisma.sql`,(SELECT order_number FROM orders WHERE orders.id=cases.order_id) AS "orderNumber"` : Prisma.empty}
 FROM cases ${filters.length ? Prisma.sql`WHERE ${Prisma.join(filters, ' AND ')}` : Prisma.empty}
 ORDER BY at_time DESC,id DESC,source LIMIT 21 OFFSET ${(page - 1) * 20}`;
  return rows.map(({ observedAt, orderNumber, ...row }) =>
    paymentEvidence.parse({
      ...row,
      observedAt: observedAt.toISOString(),
      ...(orders && orderNumber ? { orderNumber } : {}),
    }),
  );
}
@Controller('admin/payments/review')
class ReviewController {
  constructor(private db: Database) {}
  @Get() async list(@Req() req: Context, @Query() query: unknown) {
    const actor = member(req, 'payments.read');
    return slice(await evidence(this.db, actor.permissions.includes('orders.read'), query));
  }
  @Get(':source/:id') detail(
    @Req() req: Context,
    @Param('source') source: string,
    @Param('id') raw: string,
  ) {
    const actor = member(req, 'payments.read');
    const key = { id: id.parse(raw), source: evidenceSource.parse(source) };
    return this.db.$transaction(async (tx) => {
      const [row] = await evidence(tx, actor.permissions.includes('orders.read'), {}, key);
      if (!row) throw new NotFoundException();
      await audit(
        tx,
        actor.id,
        'payment.review',
        key.source === 'EVENT' ? 'WebhookEvent' : 'PaymentAttempt',
        key.id,
      );
      return row;
    });
  }
}
@Module({ controllers: [ReviewController] })
export class PaymentReviewModule {}
