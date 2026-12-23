import { Controller, Get, Req, Param, Query } from '@nestjs/common';
import { wholesaleScope, accountSearch, applicationSearch, id, tierPage } from '@shree/contracts';
import { Database } from '../database.js';
import { member, audit, type Context } from '../common.js';
import { slice } from './order-history.js';
const summary = {
  id: true,
  businessName: true,
  businessType: true,
  city: true,
  status: true,
  submittedAt: true,
  reviewedAt: true,
  account: { select: { status: true, approvedAt: true, suspendedAt: true, updatedAt: true } },
} as const;
@Controller('admin')
export class WholesaleDirectory {
  constructor(private db: Database) {}
  @Get('wholesale/:scope')
  async list(@Req() r: Context, @Param('scope') raw: string, @Query() query: unknown) {
    member(r, 'wholesale.read');
    const accounts = wholesaleScope.parse(raw) === 'accounts';
    const { q, page } = applicationSearch.pick({ q: true, page: true }).strip().parse(query);
    const contains = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    const where = () => {
      if (accounts) {
        const { status } = accountSearch.parse(query);
        return { account: { is: status === 'ALL' ? {} : { status } } };
      }
      const { status } = applicationSearch.parse(query);
      return { status: status === 'ALL' ? undefined : status };
    };
    return slice(
      await this.db.wholesaleApplication.findMany({
        where: {
          ...where(),
          ...(q ? { OR: [{ businessName: contains }, { city: contains }] } : {}),
        },
        select: summary,
        orderBy: [{ submittedAt: accounts ? 'desc' : 'asc' }, { id: 'asc' }],
        take: 21,
        skip: 20 * (page - 1),
      }),
    );
  }
  @Get('wholesale/:scope/:id')
  async detail(@Req() r: Context, @Param('scope') raw: string, @Param('id') key: string) {
    const actor = member(r, 'wholesale.read'),
      can = (p: string) => actor.permissions.includes(p);
    const accounts = wholesaleScope.parse(raw) === 'accounts';
    const orderBy = [{ createdAt: 'desc' as const }, { id: 'desc' as const }];
    return this.db.$transaction(async (tx) => {
      const row = await tx.wholesaleApplication.findFirstOrThrow({
        where: { id: id.parse(key), ...(accounts ? { account: { isNot: null } } : {}) },
        select: {
          ...summary,
          reviewNotes: can('wholesale.approve'),
          documents:
            can('wholesale.proofs.read') && can('wholesale.approve')
              ? { select: { id: true, documentType: true } }
              : false,
          applicant: {
            select: {
              status: true,
              orders: can('orders.read')
                ? { select: { orderNumber: true, status: true }, orderBy, take: 10 }
                : false,
              quotationRequests: can('quotations.manage')
                ? {
                    select: { requestNumber: true, status: true },
                    orderBy: [{ submittedAt: 'desc' }, { id: 'desc' }],
                    take: 10,
                  }
                : false,
            },
          },
        },
      });
      const history = can('audit.read')
        ? await tx.auditLog.findMany({
            where: {
              entityType: 'WholesaleApplication',
              entityId: key,
              action: {
                in: [
                  'wholesale.submit',
                  'wholesale.APPROVED',
                  'wholesale.REJECTED',
                  'wholesale.SUSPENDED',
                  'wholesale.REINSTATED',
                ],
              },
            },
            select: { action: true, createdAt: true },
            take: 20,
            orderBy,
          })
        : undefined;
      await audit(tx, actor.id, 'wholesale.view', 'WholesaleApplication', key);
      return { ...row, documents: row.documents ?? [], history };
    });
  }
  @Get('tiers/:id')
  async prices(@Req() r: Context, @Param('id') raw: string, @Query() query: unknown) {
    member(r, 'pricing.manage', 'pricing.read');
    const { page } = tierPage.parse(query);
    const unit = await this.db.variantSalesUnit.findUniqueOrThrow({
      where: { id: id.parse(raw) },
      select: {
        isActive: true,
        sellingUom: { select: { code: true } },
        variant: { select: { sku: true, status: true, product: { select: { status: true } } } },
      },
    });
    return {
      unit,
      asOf: Date.now(),
      ...slice(
        await this.db.wholesalePriceTier.findMany({
          where: { salesUnitId: raw, currencyCode: 'INR' },
          orderBy: [
            { cancelledAt: { sort: 'desc', nulls: 'first' } },
            { validFrom: 'desc' },
            { minimumQuantity: 'asc' },
            { id: 'desc' },
          ],
          select: {
            id: true,
            minimumQuantity: true,
            maximumQuantity: true,
            unitPrice: true,
            validFrom: true,
            validTo: true,
            cancelledAt: true,
            isActive: true,
          },
          take: 21,
          skip: 20 * (page - 1),
        }),
      ),
    };
  }
}
