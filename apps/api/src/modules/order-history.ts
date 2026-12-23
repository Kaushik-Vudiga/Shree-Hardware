import { orderFilters } from '@shree/contracts';
import type { Prisma } from '../generated/prisma/client.js';
export function historyQuery(query: unknown, customerId?: string) {
  const { page, q, status } = orderFilters.parse(query);
  const contains = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
  const where: Prisma.OrderWhereInput = {
    customerId,
    status: status === 'ALL' ? undefined : status,
    ...(q
      ? {
          OR: [
            { orderNumber: contains },
            {
              items: {
                some: { OR: [{ skuSnapshot: contains }, { productNameSnapshot: contains }] },
              },
            },
          ],
        }
      : {}),
  };
  return {
    where,
    take: 21,
    skip: (page - 1) * 20,
    orderBy: [{ createdAt: 'desc' as const }, { id: 'desc' as const }],
  };
}
export function slice<T>(rows: T[]) {
  return { items: rows.slice(0, 20), more: rows.length > 20 };
}
