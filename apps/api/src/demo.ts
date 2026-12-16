// Separate executable. The ordinary API never imports this module.
import { randomBytes, createHmac } from 'node:crypto';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  Module,
  Param,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { id } from '@shree/contracts';
import { z } from 'zod';
import { bootstrap, AppModule } from './app.js';
import { Database, simulation, type Tx } from './database.js';
import { audit, member, type Context } from './common.js';
import { Policies } from './policies.js';
import { finishReservation } from './modules/inventory.js';
import { Payments } from './modules/payments.js';
import { RefundSettlement, type RefundLookup } from './modules/refunds.js';
import { Invoicing, lockOrder } from './modules/operations.js';
import { notify } from './modules/notifications.js';
import { D } from './modules/pricing.js';
if (
  !simulation ||
  process.env.NODE_ENV !== 'development' ||
  process.env.SHREE_DEMO !== 'local-only'
)
  throw Error('Dedicated offline demonstration entry required');
const secret = randomBytes(32).toString('hex');
const reference = (key: string) => 'demo_refund_' + key;
const adapter: RefundLookup = {
  lookup: async (input) => ({ ...input, reference: reference(input.key), status: 'SUCCEEDED' }),
};
async function alertStaff(t: Tx, key: string, subject: string) {
  const users = await t.user.findMany({
    where: { status: 'ACTIVE', userRoles: { some: { role: { name: 'ADMIN' } } } },
    select: { id: true },
  });
  for (const user of users) await notify(t, user.id, 'demo.review', key, subject);
}
@Controller('demo')
class Simulation {
  constructor(
    private db: Database,
    private payments: Payments,
    private invoices: Invoicing,
    private refunds: RefundSettlement,
  ) {}
  @Post('orders/:id/payment') async payment(
    @Req() r: Context,
    @Param('id') raw: string,
    @Body() body: unknown,
  ) {
    const key = id.parse(raw);
    const { scenario } = z
      .strictObject({ scenario: z.enum(['success', 'failure', 'uncertain', 'verify']) })
      .parse(body);
    const verify = scenario === 'verify';
    const actor = verify ? member(r, 'orders.manage', 'payments.read') : member(r);
    const orderRef = 'demo_order_' + key;
    const attempt = await this.db.$transaction(async (t) => {
      await lockOrder(t, key);
      const row = await t.paymentAttempt.findFirstOrThrow({
        where: {
          idempotencyKey: key,
          orderId: key,
          provider: 'RAZORPAY',
          order: { ...(verify ? {} : { customerId: actor.id }) },
        },
        include: { order: true },
      });
      if (row.status === 'CAPTURED' && (verify || scenario === 'success')) return null;
      if (
        row.order.status !== 'PENDING_PAYMENT' ||
        row.order.paymentStatus !== 'PENDING' ||
        !row.amount.eq(row.order.grandTotal) ||
        row.currencyCode !== 'INR' ||
        !row.order.orderNumber.startsWith('DM-') ||
        (verify
          ? row.status !== 'PENDING' || row.providerOrderId !== orderRef
          : row.status !== 'CREATED' || row.providerOrderId !== null)
      )
        throw new ConflictException('Refresh the order to check its current status.');
      await audit(t, actor.id, 'demo.payment.' + scenario, 'Order', key);
      if (scenario === 'failure') {
        if (!(await finishReservation(t, key, 'release')))
          throw new ConflictException('Reservation missing.');
        await t.paymentAttempt.update({
          where: { id: row.id, status: 'CREATED' },
          data: { status: 'FAILED', failureCode: 'DEMO_DECLINED' },
        });
        await t.order.update({
          where: { id: key },
          data: {
            status: 'CANCELLED',
            paymentStatus: 'FAILED',
            statusHistory: {
              create: {
                previousStatus: 'PENDING_PAYMENT',
                newStatus: 'CANCELLED',
                note: 'Demo payment declined',
              },
            },
          },
        });
        await notify(t, actor.id, 'demo.failure', key, row.order.orderNumber);
        return null;
      }
      if (!verify) {
        await t.paymentAttempt.update({
          where: { id: row.id, status: 'CREATED' },
          data: { status: 'PENDING', providerOrderId: orderRef },
        });
        if (scenario === 'uncertain') {
          await notify(t, actor.id, 'demo.uncertain', key, row.order.orderNumber);
          await alertStaff(t, key, row.order.orderNumber);
          return null;
        }
      }
      return row;
    });
    if (!attempt) return { updated: true };
    const event = Buffer.from(
      JSON.stringify({
        event: 'payment.captured',
        payload: {
          payment: {
            entity: {
              id: 'demo_payment_' + key,
              order_id: orderRef,
              currency: 'INR',
              amount: attempt.amount.mul(100).toNumber(),
              status: 'captured',
              captured: true,
            },
          },
        },
      }),
    );
    const result = await this.payments.receive(
      event,
      createHmac('sha256', secret).update(event).digest('hex'),
      'demo_event_' + key,
      secret,
    );
    if (result.status !== 'PROCESSED')
      throw new ConflictException('Simulation requires payment review.');
    return result;
  }
  @Post('refunds/:id/start') start(
    @Req() r: Context,
    @Param('id') raw: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'payments.read', 'payments.refund');
    z.strictObject({}).parse(body);
    return this.refunds.run(actor, id.parse(raw), {
      initiate: async (input) => ({
        ...input,
        reference: reference(input.key),
        status: 'PROCESSING',
      }),
      lookup: async (input) => ({
        ...input,
        reference: reference(input.key),
        status: 'PROCESSING',
      }),
    });
  }
  @Post('orders/:id/invoice') issue(
    @Req() r: Context,
    @Param('id') raw: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'orders.read', 'orders.manage');
    z.strictObject({}).parse(body);
    return this.invoices.issue(actor, id.parse(raw), {
      financialYear: 'SAMPLE',
      prefix: 'DEMO',
      seller: { name: 'Synthetic seller · Training only' },
    });
  }
  @Get('orders/:id/invoice') async download(
    @Req() r: Context,
    @Param('id') raw: string,
    @Res() res: Response,
  ) {
    const actor = member(r);
    const invoice = await this.db.invoice.findFirstOrThrow({
      where: {
        orderId: id.parse(raw),
        status: 'ISSUED',
        invoiceNumber: { startsWith: 'DEMO/' },
        ...(!actor.permissions.includes('orders.read') ? { order: { customerId: actor.id } } : {}),
      },
      include: { items: { orderBy: { lineNumber: 'asc' } }, charges: true },
    });
    const lines = [
      'DEMONSTRATION ONLY · NO COMMERCIAL OR TAX VALIDITY',
      invoice.invoiceNumber,
      invoice.issuedAt?.toISOString(),
      'Amounts in INR',
      '',
      ...invoice.items.map((i) =>
        [
          i.lineNumber,
          i.productNameSnapshot,
          i.skuSnapshot,
          i.quantity.toFixed(),
          i.unitCodeSnapshot,
          'x',
          i.unitPrice.toFixed(2),
          'discount',
          i.discountAmount.toFixed(2),
          'tax',
          i.taxAmount.toFixed(2),
          'total',
          i.lineTotal.toFixed(2),
        ].join(' '),
      ),
      ...invoice.charges.map(
        (c) => 'Delivery ' + c.taxableAmount.toFixed(2) + ' tax ' + c.taxAmount.toFixed(2),
      ),
      'Net ' + invoice.taxableAmount.toFixed(2),
      'Synthetic tax ' + invoice.taxAmount.toFixed(2),
      'Total ' + invoice.grandTotal.toFixed(2),
    ];
    await audit(this.db, actor.id, 'demo.invoice.download', 'Invoice', invoice.id);
    res
      .attachment('demo-' + invoice.id + '.txt')
      .type('text/plain')
      .send(lines.join('\r\n'));
  }
}
@Module({
  imports: [AppModule],
  controllers: [Simulation],
  providers: [Invoicing, RefundSettlement, Payments],
})
class DemoModule {}
const app = await bootstrap(DemoModule);
const db = app.get(Database);
const [check] = await db.$queryRaw<
  { ok: boolean }[]
>`SELECT current_database()='shree_hardware_demo' AND current_user='shree_demo' AND NOT has_database_privilege('shree_hardware_dev','CONNECT') AND NOT has_database_privilege('shree_hardware_test','CONNECT') AS ok`;
if (!check.ok) throw Error('Database isolation required');
const policies = app.get(Policies);
policies.refundLookup = adapter;
policies.settlement = {
  holdMinutes: 30,
  retailCoupon: 'NET_BEFORE_TAX_CONSUME_ON_ORDER',
  deliveryFee: (address, zone) => (address.pincode === '500074' ? zone.fee : null),
  rates: () => [{ componentType: 'IGST', rate: '18.00' }],
};
policies.returns = {
  eligible: () => true,
  refundable: (line) =>
    new D(line.lineTotal).times(line.returnedBase).div(line.orderedBase).toFixed(2, D.ROUND_DOWN),
};
await app.listen(4100, '127.0.0.1');
console.log('DEMO ONLY · local synthetic data · no merchant connection');
setInterval(() => {
  void app
    .get(Payments)
    .sweep()
    .catch(() => console.error('Demo expiry sweep failed'));
}, 30000).unref();
