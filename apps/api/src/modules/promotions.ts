import { ConflictException } from '@nestjs/common';
import type { Tx } from '../database.js';
import { D, amount, entitlement } from './pricing.js';

// Individual rounding remainders go to the largest fractions first, ties by line.
export function allocate(lines: string[], discount: string) {
  const base = lines.reduce((n, l) => n.plus(l), new D(0));
  const value = new D(discount);
  if (value.lt(0) || base.lte(0) || value.gt(base) || value.dp() > 2)
    throw new ConflictException('Invalid discount.');
  const weights = lines.map((l, i) => {
    const part = value.mul(100).mul(l).div(base);
    return { i, cents: part.floor(), fraction: part.mod(1) };
  });
  const extra = value
    .times(100)
    .minus(weights.reduce((n, l) => n.plus(l.cents), new D(0)))
    .toNumber();
  const result = weights.map((v) => v.cents);
  for (const v of weights.sort((a, b) => b.fraction.cmp(a.fraction) || a.i - b.i).slice(0, extra))
    result[v.i] = v.cents.plus(1);
  return result.map((n) => amount(n.div(100)));
}
export async function resolveCoupon(
  t: Tx,
  customerId: string,
  code: string,
  subtotal: string,
  commit: boolean,
) {
  const denied = () => new ConflictException('Coupon is unavailable for this order.');
  const row = await t.coupon.findUnique({ where: { code, isActive: true } });
  if (!row || (await entitlement(t, customerId))) throw denied();
  // An actual write fences concurrent SERIALIZABLE submissions even with an old snapshot.
  if (commit)
    await t.promotion.update({ where: { id: row.promotionId }, data: { updatedAt: new Date() } });
  const now = new Date();
  const promo = await t.promotion.findFirst({
    where: {
      id: row.promotionId,
      status: 'ACTIVE',
      stackable: false,
      startsAt: { lte: now },
      endsAt: { gt: now },
      categories: { none: {} },
      variants: { none: {} },
    },
  });
  if (
    !promo ||
    promo.minimumOrderAmount?.gt(subtotal) ||
    !promo.usageLimit ||
    !promo.perCustomerLimit
  )
    throw denied();
  const uses = await t.couponRedemption.count({ where: { couponId: row.id } });
  const mine = await t.couponRedemption.count({ where: { couponId: row.id, userId: customerId } });
  if (uses >= promo.usageLimit || mine >= promo.perCustomerLimit) throw denied();
  const value = new D(promo.value.toFixed());
  const raw = promo.type === 'PERCENTAGE' ? value.mul(subtotal).div(100) : value;
  const discount = amount(D.min(raw, subtotal, promo.maximumDiscount?.toFixed() ?? subtotal));
  if (new D(discount).lte(0)) throw denied();
  return { couponId: row.id, promotionId: promo.id, discount };
}
export type Applied = Awaited<ReturnType<typeof resolveCoupon>>;
