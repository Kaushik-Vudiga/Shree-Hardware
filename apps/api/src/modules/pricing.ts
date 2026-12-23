import { Decimal } from 'decimal.js';
import { ConflictException } from '@nestjs/common';
import type { Tx } from '../database.js';
import type { Unit } from '@shree/contracts';
export const D = Decimal.clone({ precision: 50, rounding: Decimal.ROUND_HALF_UP });
export const amount = (value: Decimal) => value.toFixed(2);
export function unitPrice(unit: Unit, q: Decimal) {
  const tiers = unit.tiers.filter((t) => q.gte(t.minimum) && (!t.maximum || q.lt(t.maximum)));
  if (tiers.length > 1) throw new ConflictException('Pricing needs review.');
  return tiers[0]?.price ?? unit.price;
}
export async function entitlement(t: Tx, userId?: string) {
  return (
    !!userId &&
    !!(await t.wholesaleAccount.findFirst({
      where: { userId, status: 'ACTIVE', application: { status: 'APPROVED', userId } },
      select: { id: true },
    }))
  );
}
export function currentPrices(at: Date, approved: boolean) {
  const where = {
    currencyCode: 'INR',
    cancelledAt: null,
    validFrom: { lte: at },
    OR: [{ validTo: null }, { validTo: { gt: at } }],
  };
  return {
    retailPrices: { where },
    wholesaleTiers: {
      where: { ...where, isActive: true, ...(!approved ? { id: { in: [] as string[] } } : {}) },
      orderBy: { minimumQuantity: 'asc' as const },
    },
  };
}
export async function initialPrice(t: Tx, salesUnitId: string, unitPrice: string) {
  await t.retailPrice.create({ data: { salesUnitId, unitPrice } });
}

import type { tiers } from '@shree/contracts';
import type { z } from 'zod';
import { audit } from '../common.js';
export async function replaceTiers(tx: Tx, actor: string, input: z.infer<typeof tiers>) {
  const { unitId, bands } = input;
  await tx.$queryRaw`SELECT id FROM variant_sales_units WHERE id=${unitId}::uuid FOR UPDATE`;
  const u = await tx.variantSalesUnit.findUniqueOrThrow({
    where: {
      id: unitId,
      isActive: true,
      sellingUom: { isActive: true },
      variant: { status: 'ACTIVE', product: { status: 'ACTIVE' } },
    },
    include: { sellingUom: true },
  });
  for (const [index, band] of bands.entries()) {
    const min = new D(band.minimum);
    if (
      min.lt(u.minimumOrderQuantity.toString()) ||
      min.dp() > u.sellingUom.decimalPrecision ||
      !min.minus(u.minimumOrderQuantity.toString()).mod(u.orderQuantityStep.toString()).eq(0) ||
      (index > 0 && min.lte(bands[index - 1].minimum))
    )
      throw new ConflictException('Use increasing, valid selling quantities.');
  }
  const now = new Date();
  const start = input.effectiveAt ? new Date(input.effectiveAt) : now;
  if (start < now) throw new ConflictException('The start must be in the future.');
  const last = await tx.wholesalePriceTier.findFirst({
    where: { salesUnitId: unitId, currencyCode: 'INR', cancelledAt: null },
    orderBy: [{ validFrom: 'desc' }, { minimumQuantity: 'asc' }, { id: 'desc' }],
    select: { id: true },
  });
  if (last?.id !== input.expected)
    throw new ConflictException('Pricing changed. Refresh history before replacing tiers.');
  const active = await tx.wholesalePriceTier.findMany({
    where: {
      salesUnitId: unitId,
      currencyCode: 'INR',
      cancelledAt: null,
      isActive: true,
      OR: [{ validTo: null }, { validTo: { gt: now } }],
    },
  });
  if (active.some((x) => x.validFrom >= now))
    throw new ConflictException('Review scheduled tiers first.');
  await tx.wholesalePriceTier.updateMany({
    where: { id: { in: active.map((x) => x.id) } },
    data: { validTo: start },
  });
  await tx.wholesalePriceTier.createMany({
    data: bands.map((b, i) => ({
      salesUnitId: unitId,
      minimumQuantity: b.minimum,
      maximumQuantity: bands[i + 1]?.minimum ?? null,
      unitPrice: b.price,
      validFrom: start,
    })),
  });
  await audit(tx, actor, 'pricing.replaceTiers', 'VariantSalesUnit', unitId);
  return { updated: bands.length };
}
