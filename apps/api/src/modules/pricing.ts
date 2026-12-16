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
