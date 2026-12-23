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
@Controller('admin/staff')
class Staff {
  constructor(private db: Database) {}
  @Get()
  async list(@Req() req: Context, @Query() raw: unknown) {
    const actor = member(req, 'staff.read');
    const { page, status, account } = directoryQuery.parse(raw);
    const permanent: Prisma.UserRoleWhereInput = {
      role: {
        name: { not: 'DEMO_SMOKE' },
        OR: [{ name: 'ADMIN' }, { rolePermissions: { some: {} } }],
      },
    };
    return this.db.$transaction(async (tx) => {
      const rows = await tx.user.findMany({
        where: {
          userRoles: { some: permanent },
          id: account || undefined,
          status: status === 'ALL' ? undefined : status,
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * 20,
        take: 21,
        select: {
          ...summary,
          userRoles: {
            where: permanent,
            orderBy: { role: { name: 'asc' } },
            select: {
              assignedAt: true,
              role: {
                select: {
                  name: true,
                  rolePermissions: { select: { permission: { select: { key: true } } } },
                },
              },
            },
          },
        },
      });
      await audit(tx, actor.id, 'staff.view', 'User', account || actor.id);
      return slice(
        rows.map((row) => ({
          id: row.id,
          status: row.status,
          firstName: row.customerProfile?.firstName ?? '',
          roles: row.userRoles.map((r) => ({ name: r.role.name, assignedAt: r.assignedAt })),
          permissions:
            row.status === 'ACTIVE'
              ? [
                  ...new Set(
                    row.userRoles.flatMap((r) =>
                      r.role.rolePermissions.map((p) => p.permission.key),
                    ),
                  ),
                ].sort()
              : [],
        })),
      );
    });
  }
}
@Module({ controllers: [Directory, Staff] })
export class DirectoryModule {}
