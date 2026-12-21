import { ConflictException } from '@nestjs/common';
import type { TaxComponentType } from '../generated/prisma/client.js';
import { money, type Address, type Delivery } from '@shree/contracts';
import { D, amount } from './pricing.js';
// Pure local policy boundary. No provider calls inside a transaction.
export type Rate = { componentType: TaxComponentType; rate: string };
export type SettlementPolicy = {
  holdMinutes: number;
  retailCoupon?: 'NET_BEFORE_TAX_CONSUME_ON_ORDER';
  deliveryFee: (address: Address, zone: Delivery, subtotal: string) => string | null;
  rates: (
    address: Address,
    classification: { code: string; hsn: string | null } | 'DELIVERY',
  ) => Rate[] | null;
};
export function taxLines(base: string, rates: Rate[] | null) {
  if (!money.safeParse(base).success)
    throw new ConflictException('Taxable base amount is invalid.');
  if (!rates?.length || new Set(rates.map((r) => r.componentType)).size !== rates.length)
    throw new ConflictException('Tax components require review.');
  const lines = rates.map((r) => {
    if (!/^\d{1,3}(\.\d{1,4})?$/.test(r.rate) || new D(r.rate).gt(100))
      throw new ConflictException('Rate invalid.');
    return { ...r, taxableAmount: base, taxAmount: amount(new D(base).times(r.rate).div(100)) };
  });
  const total = lines.reduce((sum, l) => sum.plus(l.taxAmount), new D(0));
  return { lines, total };
}
