import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { z } from 'zod';
import { slice } from './order-history.js';
import {
  movementFilter,
  istBounds,
  qty,
  adjust,
  id,
  type Stock,
  type StockAlerts,
} from '@shree/contracts';
import { audit, member, type Context } from '../common.js';
import { Database, type Tx } from '../database.js';
import { D } from './pricing.js';
export const online = {
  code: 'ONLINE_FULFILLMENT',
  isActive: true,
  type: 'ONLINE_FULFILLMENT' as const,
};
export async function openStock(tx: Tx, variantId: string) {
  const location = await tx.inventoryLocation.findFirstOrThrow({ where: online });
  await tx.inventoryLevel.create({ data: { variantId, locationId: location.id } });
}
export function available(level?: {
  onHandQuantity: { toString(): string };
  reservedQuantity: { toString(): string };
}) {
  return level
    ? new D(level.onHandQuantity.toString()).minus(level.reservedQuantity.toString())
    : new D(0);
}
@Injectable()
export class Inventory {
  constructor(private db: Database) {}
  async list(page: number): Promise<Stock[]> {
    const rows = await this.db.inventoryLevel.findMany({
      where: { location: online },
      include: { variant: { include: { baseUom: true, product: true } } },
      orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
      take: 30,
      skip: (page - 1) * 30,
    });
    return rows.map((l) => ({
      id: l.variantId,
      sku: l.variant.sku,
      name: l.variant.product.name,
      base: l.variant.baseUom.code,
      onHand: l.onHandQuantity.toFixed(),
      reserved: l.reservedQuantity.toFixed(),
      available: available(l).toFixed(),
    }));
  }
  async alerts(page: number): Promise<StockAlerts> {
    return this.db.$transaction(
      async (tx) => {
        const location = await tx.inventoryLocation.findFirstOrThrow({
          where: online,
          select: { id: true },
        });
        const [counts] = await tx.$queryRaw<{ low: number; out: number }[]>`
     SELECT count(*) FILTER (WHERE on_hand_quantity > reserved_quantity AND on_hand_quantity - reserved_quantity <= reorder_level)::int AS low,
     count(*) FILTER (WHERE on_hand_quantity <= reserved_quantity)::int AS out
     FROM inventory_levels WHERE location_id=${location.id}::uuid`;
        const keys = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM inventory_levels WHERE location_id=${location.id}::uuid
      AND on_hand_quantity-reserved_quantity<=reorder_level
      ORDER BY on_hand_quantity-reserved_quantity,id LIMIT 21 OFFSET ${(page - 1) * 20}`;
        const rows = await tx.inventoryLevel.findMany({
          where: { id: { in: keys.map((k) => k.id) } },
          include: { variant: { include: { baseUom: true, product: true } } },
        });
        const items = keys.slice(0, 20).map((k) => {
          const row = rows.find((r) => r.id === k.id)!;
          return {
            id: row.variantId,
            name: row.variant.product.name,
            sku: row.variant.sku,
            base: row.variant.baseUom.code,
            onHand: row.onHandQuantity.toFixed(),
            reserved: row.reservedQuantity.toFixed(),
            available: available(row).toFixed(),
            reorder: row.reorderLevel.toFixed(),
          };
        });
        return { ...counts, more: keys.length > 20, items };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  async threshold(actor: string, variantId: string, raw: string) {
    return this.db.$transaction(async (tx) => {
      const level = await tx.inventoryLevel.findFirstOrThrow({
        where: { variantId, location: online },
        include: { variant: { include: { baseUom: true } } },
      });
      if (new D(raw).dp() > level.variant.baseUom.decimalPrecision)
        throw new ConflictException('Check base unit precision.');
      await tx.inventoryLevel.update({
        where: { id: level.id, reorderLevel: level.reorderLevel },
        data: { reorderLevel: raw },
      });
      await audit(tx, actor, 'inventory.reorder', 'InventoryLevel', level.id);
      return { updated: true };
    });
  }
  async movements(raw: unknown) {
    const { page, q, type, from, to } = movementFilter.parse(raw);
    const term = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    const ref = id.safeParse(q);
    return slice(
      await this.db.inventoryTransaction.findMany({
        where: {
          location: online,
          transactionType: type === 'ALL' ? undefined : type,
          createdAt: istBounds(from, to),
          ...(q
            ? {
                OR: [
                  { reason: term },
                  { variant: { sku: term } },
                  { variant: { product: { name: term } } },
                  ...(ref.success ? [{ referenceId: ref.data }] : []),
                ],
              }
            : {}),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: 20 * (page - 1),
        take: 21,
        select: {
          id: true,
          transactionType: true,
          createdAt: true,
          onHandDelta: true,
          onHandAfter: true,
          reservedDelta: true,
          reservedAfter: true,
          referenceType: true,
          referenceId: true,
          reason: true,
          variant: {
            select: {
              sku: true,
              product: { select: { name: true } },
              baseUom: { select: { code: true } },
            },
          },
        },
      }),
    );
  }
  history(variantId: string) {
    return this.db.inventoryTransaction.findMany({
      where: { variantId, location: online },
      take: 30,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        transactionType: true,
        onHandDelta: true,
        onHandAfter: true,
        reservedAfter: true,
        reason: true,
        createdAt: true,
      },
    });
  }
  change(actor: string, input: z.infer<typeof adjust>) {
    return this.db.$transaction(async (tx) => {
      const { variantId, operationId, reason } = input;
      const delta = new D(input.delta);
      const location = await tx.inventoryLocation.findFirstOrThrow({ where: online });
      await tx.$queryRaw`SELECT id FROM inventory_levels WHERE variant_id=${variantId}::uuid AND location_id=${location.id}::uuid FOR UPDATE`;
      const row = await tx.inventoryLevel.findUniqueOrThrow({
        where: { locationId_variantId: { locationId: location.id, variantId } },
        include: { variant: { include: { baseUom: true } } },
      });
      const previous = await tx.inventoryTransaction.findFirst({
        where: { referenceType: 'Adjustment', referenceId: operationId },
      });
      if (previous) {
        if (
          previous.performedByUserId !== actor ||
          previous.variantId !== variantId ||
          !delta.eq(previous.onHandDelta.toString()) ||
          previous.reason !== reason
        )
          throw new ConflictException('Adjustment key already used.');
        return { id: previous.id };
      }
      const after = new D(row.onHandQuantity.toString()).plus(delta);
      if (
        delta.isZero() ||
        delta.dp() > row.variant.baseUom.decimalPrecision ||
        after.gte('1000000000000') ||
        available(row).plus(delta).lt(0)
      )
        throw new ConflictException('Check base unit precision, on-hand and reserved stock.');
      await tx.inventoryLevel.update({
        where: { id: row.id },
        data: { onHandQuantity: after.toFixed() },
      });
      const movement = await tx.inventoryTransaction.create({
        data: {
          variantId,
          locationId: location.id,
          onHandDelta: input.delta,
          onHandAfter: after.toFixed(),
          reservedAfter: row.reservedQuantity,
          transactionType: 'MANUAL_ADJUSTMENT',
          referenceType: 'Adjustment',
          referenceId: operationId,
          reason,
          performedByUserId: actor,
        },
      });
      await audit(tx, actor, 'inventory.adjust', 'InventoryTransaction', movement.id);
      return { id: movement.id };
    });
  }
}
@Controller('admin/inventory')
class InventoryController {
  constructor(private service: Inventory) {}
  @Get() list(@Req() req: Context, @Query('page') page: unknown) {
    member(req, 'inventory.read');
    return this.service.list(z.coerce.number().int().min(1).max(5000).default(1).parse(page));
  }
  @Get('alerts') alerts(@Req() req: Context, @Query() q: unknown) {
    member(req, 'inventory.read');
    return this.service.alerts(
      z.strictObject({ page: z.coerce.number().int().min(1).max(10000).default(1) }).parse(q).page,
    );
  }
  @Post(':id/reorder') reorder(
    @Req() req: Context,
    @Param('id') key: string,
    @Body() input: unknown,
  ) {
    return this.service.threshold(
      member(req, 'inventory.read', 'inventory.adjust').id,
      id.parse(key),
      z.strictObject({ level: qty }).parse(input).level,
    );
  }
  @Get('movements') movements(@Req() r: Context, @Query() raw: unknown) {
    member(r, 'inventory.read');
    return this.service.movements(raw);
  }
  @Get(':id') history(@Req() req: Context, @Param('id') key: string) {
    member(req, 'inventory.read');
    return this.service.history(id.parse(key));
  }
  @Post('adjustments') adjust(@Req() req: Context, @Body() body: unknown) {
    return this.service.change(member(req, 'inventory.adjust').id, adjust.parse(body));
  }
}
@Module({ providers: [Inventory], controllers: [InventoryController] })
export class InventoryModule {}

type Demand = { variantId: string; quantityBase: string };
type Movement = 'RESERVATION' | 'RESERVATION_RELEASE' | 'RESERVATION_COMMIT';
async function move(
  tx: Tx,
  levelId: string,
  locationId: string,
  reservationId: string,
  kind: Movement,
  quantity: string,
) {
  await tx.$queryRaw`SELECT id FROM inventory_levels WHERE id=${levelId}::uuid FOR UPDATE`;
  const level = await tx.inventoryLevel.findUniqueOrThrow({ where: { id: levelId, locationId } });
  const qty = new D(quantity);
  if (qty.lte(0) || qty.dp() > 6) throw new ConflictException('Invalid base quantity.');
  const onHandDelta = kind === 'RESERVATION_COMMIT' ? qty.neg() : new D(0);
  const reservedDelta = kind === 'RESERVATION' ? qty : qty.neg();
  const onHandAfter = new D(level.onHandQuantity.toString()).plus(onHandDelta);
  const reservedAfter = new D(level.reservedQuantity.toString()).plus(reservedDelta);
  if (reservedAfter.lt(0) || onHandAfter.lt(reservedAfter))
    throw new ConflictException('Stock changed. Review availability.');
  await tx.inventoryLevel.update({
    where: { id: level.id },
    data: { onHandQuantity: onHandAfter.toFixed(), reservedQuantity: reservedAfter.toFixed() },
  });
  await tx.inventoryTransaction.create({
    data: {
      variantId: level.variantId,
      locationId,
      transactionType: kind,
      onHandDelta: onHandDelta.toFixed(),
      reservedDelta: reservedDelta.toFixed(),
      onHandAfter: onHandAfter.toFixed(),
      reservedAfter: reservedAfter.toFixed(),
      referenceType: 'StockReservation',
      referenceId: reservationId,
    },
  });
}
export async function reserve(tx: Tx, orderId: string, lines: Demand[], expiresAt: Date) {
  if (!lines.length || expiresAt <= new Date()) throw new ConflictException('Invalid reservation.');
  const location = await tx.inventoryLocation.findFirstOrThrow({ where: online });
  const reservation = await tx.stockReservation.create({
    data: { orderId, locationId: location.id, expiresAt },
  });
  const totals = new Map<string, InstanceType<typeof D>>();
  for (const l of lines)
    totals.set(l.variantId, (totals.get(l.variantId) ?? new D(0)).plus(l.quantityBase));
  const levels = await tx.inventoryLevel.findMany({
    where: { variantId: { in: [...totals.keys()] }, locationId: location.id },
    orderBy: { id: 'asc' },
  });
  if (levels.length !== totals.size) throw new ConflictException('Stock location unavailable.');
  for (const l of levels) {
    const quantityBase = totals.get(l.variantId)!.toFixed();
    await move(tx, l.id, location.id, reservation.id, 'RESERVATION', quantityBase);
    await tx.stockReservationItem.create({
      data: { reservationId: reservation.id, inventoryLevelId: l.id, quantityBase },
    });
  }
  return reservation.id;
}
export async function finishReservation(
  tx: Tx,
  orderId: string,
  mode: 'capture' | 'expire' | 'release',
) {
  const row = await tx.stockReservation.findFirst({
    where: { orderId, status: 'ACTIVE' },
    include: { items: { orderBy: { inventoryLevelId: 'asc' } } },
  });
  if (!row) return null;
  const now = new Date(),
    expired = row.expiresAt <= now;
  if (mode === 'expire' && !expired) return null;
  const commit = mode === 'capture' && !expired;
  const status = commit ? 'COMMITTED' : expired ? 'EXPIRED' : 'RELEASED';
  const claimed = await tx.stockReservation.updateMany({
    where: { id: row.id, status: 'ACTIVE' },
    data: { status, ...(commit ? { committedAt: now } : { releasedAt: now }) },
  });
  if (claimed.count !== 1) throw new ConflictException('Reservation already processed.');
  for (const item of row.items)
    await move(
      tx,
      item.inventoryLevelId,
      row.locationId,
      row.id,
      commit ? 'RESERVATION_COMMIT' : 'RESERVATION_RELEASE',
      item.quantityBase.toFixed(),
    );
  return status;
}
export async function checkBalance(tx: Tx, levelId: string) {
  const row = await tx.inventoryLevel.findUniqueOrThrow({
    where: { id: levelId },
    include: {
      reservationItems: {
        where: { reservation: { status: 'ACTIVE' } },
        include: { reservation: true },
      },
    },
  });
  return (
    row.reservationItems.every((i) => i.reservation.locationId === row.locationId) &&
    row.reservationItems
      .reduce((sum, l) => sum.plus(l.quantityBase.toString()), new D(0))
      .eq(row.reservedQuantity.toString())
  );
}
