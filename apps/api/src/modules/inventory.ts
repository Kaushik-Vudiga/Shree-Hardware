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
import { adjust, id, type Stock } from '@shree/contracts';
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
