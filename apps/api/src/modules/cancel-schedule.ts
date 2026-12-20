import { ConflictException } from '@nestjs/common';
import type { z } from 'zod';
import type { cancelSchedule } from '@shree/contracts';
import type { Tx } from '../database.js';
import { audit } from '../common.js';

export async function cancelFuture(
  tx: Tx,
  actor: string,
  { unitId, expected, kind }: z.infer<typeof cancelSchedule>,
) {
  await tx.$queryRaw`SELECT id FROM variant_sales_units WHERE id=${unitId}::uuid FOR UPDATE`;
  const now = new Date();
  const where = {
    salesUnitId: unitId,
    currencyCode: 'INR',
    cancelledAt: null,
    OR: [{ validTo: null }, { validTo: { gt: now } }],
  };
  const retail = kind === 'RETAIL';
  const open = retail
    ? await tx.retailPrice.findMany({ where })
    : await tx.wholesalePriceTier.findMany({
        where: { ...where, isActive: true },
        orderBy: [{ minimumQuantity: 'asc' }, { id: 'desc' }],
      });
  const future = open.filter((x) => x.validFrom > now);
  const prior = open.filter((x) => x.validFrom <= now);
  const start = future[0]?.validFrom;
  if (
    !start ||
    future[0].id !== expected ||
    future.some((x) => x.validTo || x.validFrom.getTime() !== start.getTime()) ||
    (retail && prior.length !== 1) ||
    prior.some((x) => x.validTo?.getTime() !== start.getTime()) ||
    open.some((x) => x.isTaxInclusive)
  )
    throw new ConflictException(
      'The future schedule changed or is already effective. Reload history.',
    );
  const cancel = {
    where: { ...where, id: { in: future.map((x) => x.id) }, validTo: null },
    data: { cancelledAt: now },
  };
  const resume = {
    where: { id: { in: prior.map((x) => x.id) }, cancelledAt: null, validTo: start },
    data: { validTo: null },
  };
  const closed = retail
    ? await tx.retailPrice.updateMany(cancel)
    : await tx.wholesalePriceTier.updateMany(cancel);
  const resumed = retail
    ? await tx.retailPrice.updateMany(resume)
    : await tx.wholesalePriceTier.updateMany(resume);
  if (closed.count !== future.length || resumed.count !== prior.length)
    throw new ConflictException('Reload pricing history.');
  for (const x of future)
    await audit(tx, actor, 'pricing.cancel', retail ? 'RetailPrice' : 'WholesalePriceTier', x.id);
  return { cancelled: closed.count };
}
