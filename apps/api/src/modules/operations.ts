import { historyQuery, slice } from './order-history.js';
import { staffEvents, notify } from './notifications.js';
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
import { id, type Member } from '@shree/contracts';
import { z } from 'zod';
import { Database, type Tx } from '../database.js';
import { audit, member, type Context } from '../common.js';
import { D, amount } from './pricing.js';
import type { OrderStatus } from '../generated/prisma/client.js';
export function requireStaff(actor: Member, permission: string) {
  if (!actor.permissions.includes(permission)) throw new ForbiddenException('Permission required.');
}
export async function lockOrder(t: Tx, key: string) {
  await t.$queryRaw`SELECT id FROM orders WHERE id=${key}::uuid FOR UPDATE`;
}
const next = {
  CONFIRMED: 'PROCESSING',
  PROCESSING: 'PACKED',
  PACKED: 'OUT_FOR_DELIVERY',
  OUT_FOR_DELIVERY: 'DELIVERED',
} as const;
const transition = z.strictObject({
  to: z.enum(['PROCESSING', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED']),
  assignment: z.string().trim().min(1).max(100).optional(),
});
@Injectable()
export class Operations {
  constructor(private db: Database) {}
  async queue(query?: unknown) {
    return this.db.order.findMany({
      ...historyQuery(query ?? {}),
      take: query === undefined ? 50 : 21,
      select: {
        id: true,
        orderNumber: true,
        invoice: { select: { invoiceNumber: true } },
        paymentAttempts: { select: { status: true } },
        status: true,
        fulfillmentStatus: true,
        paymentStatus: true,
        grandTotal: true,
        items: { select: { skuSnapshot: true, quantityBase: true, baseUnitCodeSnapshot: true } },
      },
    });
  }
  async advance(actor: Member, key: string, body: unknown) {
    requireStaff(actor, 'orders.manage');
    requireStaff(actor, 'delivery.manage');
    const { to, assignment } = transition.parse(body);
    return this.db.$transaction(async (t) => {
      await lockOrder(t, key);
      const order = await t.order.findUniqueOrThrow({
        where: { id: key },
        include: {
          items: true,
          shipments: { include: { items: true } },
          inventoryReservations: {
            where: { status: 'COMMITTED' },
            include: { items: { include: { inventoryLevel: true } } },
          },
        },
      });
      const expected: Partial<Record<OrderStatus, OrderStatus>> = next;
      if (
        expected[order.status] !== to ||
        !(
          order.paymentStatus === 'PAID' ||
          (order.paymentStatus === 'NOT_REQUIRED' && order.grandTotal.isZero())
        ) ||
        order.inventoryReservations.length !== 1 ||
        !order.items.length
      )
        throw new ConflictException('Order cannot make this transition.');
      const stock = order.inventoryReservations[0];
      const demand = new Map<string, InstanceType<typeof D>>();
      for (const l of order.items)
        demand.set(
          l.variantId,
          (demand.get(l.variantId) ?? new D(0)).plus(l.quantityBase.toString()),
        );
      if (
        demand.size !== stock.items.length ||
        !stock.items.every(
          (s) =>
            s.inventoryLevel.locationId === stock.locationId &&
            demand.get(s.inventoryLevel.variantId)?.eq(s.quantityBase.toString()),
        )
      )
        throw new ConflictException('Committed stock needs review.');
      if (to === 'PROCESSING') {
        if (order.shipments.length) throw new ConflictException('Shipment exists.');
        await t.shipment.create({
          data: {
            orderId: key,
            inventoryLocationId: stock.locationId,
            items: {
              create: order.items.map((l) => ({ orderItemId: l.id, quantityBase: l.quantityBase })),
            },
            statusHistory: { create: { newStatus: 'CREATED' } },
          },
        });
      } else {
        const shipment = order.shipments[0];
        if (
          order.shipments.length !== 1 ||
          shipment.inventoryLocationId !== stock.locationId ||
          shipment.items.length !== order.items.length ||
          !order.items.every((l) =>
            shipment.items.some((s) => s.orderItemId === l.id && s.quantityBase.eq(l.quantityBase)),
          )
        )
          throw new ConflictException('Shipment lines need review.');
        if (to === 'OUT_FOR_DELIVERY' && !assignment)
          throw new ConflictException('Assign a local courier.');
        const from = {
          PACKED: 'CREATED',
          OUT_FOR_DELIVERY: 'PACKED',
          DELIVERED: 'OUT_FOR_DELIVERY',
        } as const;
        await t.shipment.update({
          where: { id: shipment.id, status: from[to] },
          data: {
            status: to,
            ...(to === 'OUT_FOR_DELIVERY'
              ? { carrierName: assignment, dispatchedAt: new Date() }
              : {}),
            ...(to === 'DELIVERED' ? { deliveredAt: new Date() } : {}),
            statusHistory: { create: { previousStatus: shipment.status, newStatus: to } },
          },
        });
      }
      await t.order.update({
        where: { id: key, status: order.status },
        data: {
          status: to,
          fulfillmentStatus:
            to === 'DELIVERED'
              ? 'DELIVERED'
              : to === 'OUT_FOR_DELIVERY'
                ? 'DISPATCHED'
                : 'PROCESSING',
          statusHistory: {
            create: { previousStatus: order.status, newStatus: to, changedByUserId: actor.id },
          },
        },
      });
      await notify(t, order.customerId, `order.${to}`, key, order.orderNumber);
      await audit(t, actor.id, 'order.' + to, 'Order', key);
      return { status: to };
    });
  }
}
const invoiceConfig = z.strictObject({
  financialYear: z.string().trim().min(1).max(9),
  prefix: z.string().trim().min(1).max(20),
  seller: z.record(z.string(), z.string()).refine((v) => Object.keys(v).length > 0),
});
// Only used with an explicit, server-owned accounting configuration.
@Injectable()
export class Invoicing {
  constructor(private db: Database) {}
  issue(actor: Member, key: string, config: z.infer<typeof invoiceConfig>) {
    requireStaff(actor, 'orders.manage');
    const { financialYear, prefix, seller } = invoiceConfig.parse(config);
    return this.db.$transaction(async (t) => {
      await lockOrder(t, key);
      const o = await t.order.findUniqueOrThrow({
        where: { id: key },
        include: {
          invoice: true,
          addresses: true,
          items: { orderBy: { id: 'asc' }, include: { taxLines: true } },
          chargeTaxLines: true,
        },
      });
      if (o.invoice) return o.invoice.id;
      if (
        !['PAID', 'NOT_REQUIRED'].includes(o.paymentStatus) ||
        o.status === 'CANCELLED' ||
        !o.items.length ||
        !o.addresses.length
      )
        throw new ConflictException('Order is not eligible.');
      let taxable = new D(o.deliveryAmount.toString()),
        tax = new D(0);
      const items = o.items.map((line, i) => {
        taxable = taxable.plus(line.taxableAmount.toString());
        let lineTax = new D(0);
        const taxLines = line.taxLines.map(({ componentType, rate, taxableAmount, taxAmount }) => {
          if (!line.taxableAmount.eq(taxableAmount))
            throw new ConflictException('Tax base mismatch.');
          lineTax = lineTax.plus(taxAmount.toString());
          return { componentType, rate, taxableAmount, taxAmount };
        });
        if (!lineTax.eq(line.taxAmount.toString()))
          throw new ConflictException('Item tax mismatch.');
        tax = tax.plus(lineTax);
        return {
          lineNumber: i + 1,
          productNameSnapshot: line.productNameSnapshot,
          skuSnapshot: line.skuSnapshot,
          discountAmount: line.discountAmount,
          hsnCodeSnapshot: line.hsnCodeSnapshot,
          unitCodeSnapshot: line.sellingUnitCodeSnapshot,
          quantity: line.quantitySelling,
          unitPrice: line.unitPrice,
          taxableAmount: line.taxableAmount,
          taxAmount: line.taxAmount,
          lineTotal: line.lineTotal,
          taxLines: { create: taxLines },
        };
      });
      let deliveryTax = new D(0);
      const components = o.chargeTaxLines.map(
        ({ componentType, rate, taxableAmount, taxAmount, chargeType }) => {
          if (chargeType !== 'DELIVERY' || !taxableAmount.eq(o.deliveryAmount))
            throw new ConflictException('Delivery tax mismatch.');
          deliveryTax = deliveryTax.plus(taxAmount.toString());
          return { componentType, rate, taxableAmount, taxAmount };
        },
      );
      tax = tax.plus(deliveryTax);
      if (!taxable.plus(tax).eq(o.grandTotal.toString()) || !tax.eq(o.taxAmount.toString()))
        throw new ConflictException('Invoice totals do not reconcile.');
      const [sequence] = await t.$queryRaw<
        { last_number: number }[]
      >`INSERT INTO invoice_sequences(financial_year,last_number) VALUES(${financialYear},1) ON CONFLICT(financial_year) DO UPDATE SET last_number=invoice_sequences.last_number+1 RETURNING last_number`;
      const result = await t.invoice.create({
        data: {
          orderId: key,
          financialYear,
          invoiceNumber: [prefix, financialYear, sequence.last_number].join('/'),
          status: 'ISSUED',
          issuedAt: new Date(),
          sellerSnapshot: seller,
          buyerSnapshot: { addresses: o.addresses },
          taxableAmount: amount(taxable),
          taxAmount: amount(tax),
          grandTotal: o.grandTotal,
          items: { create: items },
          charges: {
            create: {
              chargeType: 'DELIVERY',
              taxableAmount: o.deliveryAmount,
              taxAmount: amount(deliveryTax),
              taxLines: { create: components },
            },
          },
        },
      });
      await audit(t, actor.id, 'invoice.issue', 'Invoice', result.id);
      return result.id;
    });
  }
}
@Controller()
class OperationsController {
  constructor(
    private service: Operations,
    private db: Database,
  ) {}
  @Get('admin/order-history') async history(@Req() r: Context, @Query() q: unknown) {
    member(r, 'orders.read');
    return slice(await this.service.queue(q));
  }
  @Get('admin/orders') queue(@Req() r: Context) {
    member(r, 'orders.read');
    return this.service.queue();
  }
  @Post('admin/orders/:id') advance(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    return this.service.advance(member(r, 'orders.manage', 'delivery.manage'), id.parse(key), body);
  }
  @Get('admin/notifications') async staffInbox(@Req() r: Context, @Query() q: unknown) {
    const actor = member(r);
    const keys = Object.entries(staffEvents)
      .filter(([, entry]) => actor.permissions.includes(entry.permission))
      .map(([k]) => k);
    if (!keys.length) throw new ForbiddenException('Operational access required.');
    const { page, view } = z
      .strictObject({
        page: z.coerce.number().int().min(1).max(10000).default(1),
        view: z.enum(['ALL', 'UNREAD', 'READ']).default('ALL'),
      })
      .parse(q);
    const rows = await this.db.notification.findMany({
      where: {
        userId: actor.id,
        channel: 'IN_APP',
        templateKey: { in: keys },
        readAt: view === 'ALL' ? undefined : view === 'UNREAD' ? null : { not: null },
      },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: 21,
      skip: (page - 1) * 20,
      select: {
        id: true,
        subject: true,
        body: true,
        readAt: true,
        createdAt: true,
        templateKey: true,
      },
    });
    return slice(
      rows.map(({ templateKey, ...row }) => ({
        ...row,
        ...((templateKey === 'staff.payment' || templateKey === 'staff.refund') &&
        !actor.permissions.includes('orders.read')
          ? { subject: templateKey === 'staff.refund' ? 'Refund review' : 'Payment review' }
          : {}),
        href: staffEvents[templateKey as keyof typeof staffEvents].path,
      })),
    );
  }
  @Get('notifications') notifications(@Req() r: Context) {
    return this.db.notification.findMany({
      where: {
        userId: member(r).id,
        channel: 'IN_APP',
        OR: [{ templateKey: null }, { templateKey: { notIn: Object.keys(staffEvents) } }],
      },
      select: { id: true, subject: true, body: true, readAt: true },
      orderBy: { createdAt: 'desc' },
      take: 30,
    });
  }
  @Post('notifications/:id/read') read(@Req() r: Context, @Param('id') key: string) {
    const actor = member(r);
    const denied = Object.entries(staffEvents)
      .filter(([, event]) => !actor.permissions.includes(event.permission))
      .map(([key]) => key);
    return this.db.notification.updateMany({
      where: {
        id: id.parse(key),
        userId: actor.id,
        channel: 'IN_APP',
        readAt: null,
        OR: [{ templateKey: null }, { templateKey: { notIn: denied } }],
      },
      data: { status: 'READ', readAt: new Date() },
    });
  }
}
@Module({ controllers: [OperationsController], providers: [Operations, Invoicing] })
export class OperationsModule {}
