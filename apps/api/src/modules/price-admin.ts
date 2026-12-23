import {
  Body,
  ConflictException,
  Controller,
  Get,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Req,
  ServiceUnavailableException,
} from '@nestjs/common';
import { promotionSearch, tierPage, couponDraft, id, retailChange } from '@shree/contracts';
import { z } from 'zod';
import { member, audit, type Context } from '../common.js';
import { Database, type Tx } from '../database.js';
import { Policies } from '../policies.js';
import { cancelFuture } from './cancel-schedule.js';
import { cancelSchedule } from '@shree/contracts';
import { D } from './pricing.js';
const state = z.strictObject({ status: z.enum(['ACTIVE', 'PAUSED']), revision: z.iso.datetime() });
const editable = {
  stackable: false,
  variants: { none: {} },
  categories: { none: {} },
  coupon: { is: { isActive: true } },
};
const fields = {
  id: true,
  name: true,
  type: true,
  status: true,
  value: true,
  minimumOrderAmount: true,
  maximumDiscount: true,
  startsAt: true,
  endsAt: true,
  updatedAt: true,
  usageLimit: true,
  perCustomerLimit: true,
  coupon: { select: { code: true, _count: { select: { redemptions: true } } } },
} as const;
async function current(tx: Tx, key: string, revision: string) {
  await tx.$queryRaw`SELECT id FROM promotions WHERE id=${key}::uuid FOR UPDATE`;
  const row = await tx.promotion.findFirstOrThrow({
    where: { id: key, ...editable },
    select: fields,
  });
  if (row.updatedAt.toISOString() !== revision)
    throw new ConflictException('Coupon changed. Refresh before editing.');
  return row;
}
@Controller('admin')
class PriceAdmin {
  constructor(
    private db: Database,
    private policies: Policies,
  ) {}
  @Get('retail-prices/:id')
  async retailHistory(@Req() r: Context, @Param('id') raw: string, @Query() q: unknown) {
    member(r, 'pricing.read', 'pricing.manage');
    const { page } = z
      .strictObject({ page: z.coerce.number().int().min(1).max(10000).default(1) })
      .parse(q);
    const rows = await this.db.retailPrice.findMany({
      where: { salesUnitId: id.parse(raw), currencyCode: 'INR' },
      orderBy: [{ validFrom: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * 20,
      take: 21,
      select: {
        id: true,
        unitPrice: true,
        cancelledAt: true,
        validFrom: true,
        validTo: true,
        isTaxInclusive: true,
      },
    });
    return { asOf: Date.now(), items: rows.slice(0, 20), more: rows.length > 20 };
  }
  @Post('price-schedules/cancel') cancel(@Req() r: Context, @Body() body: unknown) {
    const actor = member(r, 'pricing.read', 'pricing.manage');
    const data = cancelSchedule.parse(body);
    return this.db.$transaction((tx) => cancelFuture(tx, actor.id, data));
  }
  @Post('retail-prices') retail(@Req() r: Context, @Body() body: unknown) {
    const actor = member(r, 'pricing.read', 'pricing.manage');
    const { unitId, expected, expectedId, price, effectiveAt } = retailChange.parse(body);
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM variant_sales_units WHERE id=${unitId}::uuid FOR UPDATE`;
      await tx.variantSalesUnit.findUniqueOrThrow({
        where: {
          id: unitId,
          isActive: true,
          variant: { status: 'ACTIVE', product: { status: 'ACTIVE' } },
        },
        select: { id: true },
      });
      const now = new Date(),
        start = effectiveAt ? new Date(effectiveAt) : now;
      const existing = await tx.retailPrice.findMany({
        where: {
          salesUnitId: unitId,
          currencyCode: 'INR',
          cancelledAt: null,
          OR: [{ validTo: null }, { validTo: { gt: now } }],
        },
      });
      const old = existing[0];
      if (
        start < now ||
        existing.length !== 1 ||
        old.validTo ||
        old.validFrom >= now ||
        old.isTaxInclusive ||
        old.id !== expectedId ||
        !old.unitPrice.eq(expected) ||
        old.unitPrice.eq(price)
      )
        throw new ConflictException(
          'Check the effective date, current price and any scheduled changes.',
        );
      await tx.retailPrice.update({
        where: { id: old.id, validTo: null },
        data: { validTo: start },
      });
      const created = await tx.retailPrice.create({
        data: { salesUnitId: unitId, unitPrice: price, validFrom: start },
      });
      await audit(tx, actor.id, 'price.set', 'RetailPrice', created.id);
      return { id: created.id };
    });
  }
  @Get('promotions') async list(@Req() r: Context, @Query() query: unknown) {
    member(r, 'pricing.read');
    const { page, status, q } = promotionSearch.parse(query);
    const term = { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' as const };
    const rows = await this.db.promotion.findMany({
      where: {
        ...editable,
        ...(status === 'ALL' ? {} : { status }),
        ...(q ? { OR: [{ name: term }, { coupon: { is: { code: term } } }] } : {}),
      },
      select: fields,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: 25 * (page - 1),
      take: 26,
    });
    return {
      asOf: Date.now(),
      enabled: !!this.policies.settlement?.retailCoupon,
      rows: rows.slice(0, 25),
      more: rows.length > 25,
    };
  }
  @Get('promotions/:id/history')
  async history(@Req() r: Context, @Query() query: unknown, @Param('id') raw: string) {
    const actor = member(r, 'pricing.read'),
      key = id.parse(raw);
    const { page } = tierPage.parse(query);
    const coupon = await this.db.coupon.findFirstOrThrow({
      where: { promotionId: key, promotion: editable },
      select: {
        code: true,
        redemptions: {
          take: 21,
          skip: 20 * (page - 1),
          orderBy: [{ redeemedAt: 'desc' }, { id: 'desc' }],
          select: {
            redeemedAt: true,
            order: actor.permissions.includes('orders.read')
              ? { select: { orderNumber: true, status: true } }
              : false,
          },
        },
      },
    });
    const changes = actor.permissions.includes('audit.read')
      ? await this.db.auditLog.findMany({
          where: { entityId: key, entityType: 'Promotion' },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 20,
          select: { action: true, createdAt: true },
        })
      : undefined;
    return {
      code: coupon.code,
      items: coupon.redemptions.slice(0, 20),
      more: coupon.redemptions.length > 20,
      changes,
    };
  }
  @Post('promotions') create(@Req() r: Context, @Body() body: unknown) {
    const actor = member(r, 'pricing.read', 'pricing.manage');
    const { code, ...terms } = couponDraft.parse(body);
    return this.db.$transaction(async (tx) => {
      const row = await tx.promotion.create({
        data: { ...terms, coupon: { create: { code } } },
        select: fields,
      });
      await audit(tx, actor.id, 'coupon.create', 'Promotion', row.id);
      return row;
    });
  }
  @Patch('promotions/:id') edit(
    @Req() r: Context,
    @Param('id') raw: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'pricing.read', 'pricing.manage');
    const key = id.parse(raw);
    const { revision, draft } = z
      .strictObject({ revision: z.iso.datetime(), draft: couponDraft })
      .parse(body);
    return this.db.$transaction(async (tx) => {
      const row = await current(tx, key, revision);
      const { code, ...terms } = draft;
      if (
        row.coupon?.code !== code ||
        !['DRAFT', 'PAUSED'].includes(row.status) ||
        row.coupon._count.redemptions
      )
        throw new ConflictException(
          'Edit only unused drafts or paused coupons. Codes cannot change.',
        );
      const result = await tx.promotion.update({ where: { id: key }, data: terms, select: fields });
      await audit(tx, actor.id, 'coupon.edit', 'Promotion', key);
      return result;
    });
  }
  @Post('promotions/:id/status') change(
    @Req() r: Context,
    @Param('id') raw: string,
    @Body() body: unknown,
  ) {
    const actor = member(r, 'pricing.read', 'pricing.manage');
    const key = id.parse(raw);
    const { status, revision } = state.parse(body);
    if (status === 'ACTIVE' && !this.policies.settlement?.retailCoupon)
      throw new ServiceUnavailableException('Coupon policy is disabled.');
    return this.db.$transaction(async (tx) => {
      const row = await current(tx, key, revision);
      if (
        status === 'ACTIVE'
          ? !['DRAFT', 'PAUSED'].includes(row.status) ||
            row.endsAt <= new Date() ||
            !row.usageLimit ||
            !row.perCustomerLimit ||
            new D(row.value.toFixed()).lte(0)
          : row.status !== 'ACTIVE'
      )
        throw new ConflictException('Coupon status or validity requires review.');
      const result = await tx.promotion.update({
        where: { id: key },
        data: { status },
        select: fields,
      });
      await audit(tx, actor.id, 'coupon.' + status, 'Promotion', key);
      return result;
    });
  }
}
@Module({ controllers: [PriceAdmin] })
export class PriceAdminModule {}
