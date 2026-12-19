import { Controller, Get, Module, Param, Query, Req } from '@nestjs/common';
import { directoryQuery, id } from '@shree/contracts';
import { audit, member, type Context } from '../common.js';
import { Database } from '../database.js';
import type { Prisma } from '../generated/prisma/client.js';
import { slice } from './order-history.js';

// Staff can also have shopping profiles. Never list privileged identities here.
export const customer: Prisma.UserWhereInput = {
  customerProfile: { isNot: null },
  userRoles: { none: { role: { OR: [{ name: 'ADMIN' }, { rolePermissions: { some: {} } }] } } },
};
const summary = {
  id: true,
  status: true,
  createdAt: true,
  customerProfile: { select: { firstName: true } },
} as const;
@Controller('admin/customers')
class Directory {
  constructor(private db: Database) {}
  @Get()
  async list(@Req() req: Context, @Query() raw: unknown) {
    member(req, 'customers.manage');
    const { page, status, account } = directoryQuery.parse(raw);
    return slice(
      await this.db.user.findMany({
        where: {
          ...customer,
          id: account || undefined,
          status: status === 'ALL' ? undefined : status,
        },
        select: summary,
        take: 21,
        skip: 20 * (page - 1),
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      }),
    );
  }
  @Get(':id')
  detail(@Req() req: Context, @Param('id') raw: string) {
    const actor = member(req, 'customers.manage');
    const key = id.parse(raw);
    return this.db.$transaction(async (tx) => {
      const { emailVerifiedAt, ...row } = await tx.user.findFirstOrThrow({
        where: { ...customer, id: key },
        select: {
          ...summary,
          emailVerifiedAt: true,
          orders: actor.permissions.includes('orders.read')
            ? {
                select: { orderNumber: true, status: true, createdAt: true },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                take: 10,
              }
            : false,
          wholesaleAccount: actor.permissions.includes('wholesale.read')
            ? { select: { status: true } }
            : false,
        },
      });
      await audit(tx, actor.id, 'customer.view', 'User', key);
      return { ...row, verified: !!emailVerifiedAt };
    });
  }
}
@Module({ controllers: [Directory] })
export class DirectoryModule {}
