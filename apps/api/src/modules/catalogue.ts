import {
  Body,
  NotFoundException,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ProductMedia, localPhoto } from './product-media.js';
import { matchOffers } from './offer-filter.js';
import { storeFilters, type StoreFilters, adminCatalogue } from '@shree/contracts';
import { z } from 'zod';
import {
  browse,
  category,
  productInput,
  slug,
  id,
  categoryChange,
  productChange,
  type Listing,
  type Product,
  type Unit,
} from '@shree/contracts';
import { audit, member, type Context } from '../common.js';
import { Database, type Tx } from '../database.js';
import type { Prisma } from '../generated/prisma/client.js';
import { currentPrices, D, entitlement, initialPrice } from './pricing.js';
import { available, online, openStock } from './inventory.js';
export function validQuantity(
  q: InstanceType<typeof D>,
  unit: Pick<Unit, 'step' | 'minimum' | 'factor'>,
  precision: number,
  basePrecision: number,
) {
  const base = q.mul(unit.factor);
  return (
    q.gt(0) &&
    q.dp() <= precision &&
    q.gte(unit.minimum) &&
    q.minus(unit.minimum).mod(unit.step).eq(0) &&
    base.gt(0) &&
    base.lt('1000000000000') &&
    base.dp() <= basePrecision
  );
}
export function offerInclude(approved: boolean, at: Date) {
  return { sellingUom: true, ...currentPrices(at, approved) };
}
type Offer = Prisma.VariantSalesUnitGetPayload<{ include: ReturnType<typeof offerInclude> }>;
export function offer(u: Offer, stock: InstanceType<typeof D>): Unit {
  const price = u.retailPrices[0];
  return {
    id: u.id,
    code: u.sellingUom.code,
    priceId: price?.id,
    minimum: u.minimumOrderQuantity.toFixed(),
    step: u.orderQuantityStep.toFixed(),
    factor: u.baseUnitsPerSellingUnit.toFixed(),
    price:
      price && !price.isTaxInclusive && u.retailPrices.length === 1
        ? price.unitPrice.toFixed(2)
        : null,
    available: stock.gte(
      new D(u.minimumOrderQuantity.toString()).times(u.baseUnitsPerSellingUnit.toString()),
    ),
    tiers: u.wholesaleTiers
      .filter((t) => !t.isTaxInclusive)
      .map((t) => ({
        minimum: t.minimumQuantity.toFixed(),
        maximum: t.maximumQuantity?.toFixed() ?? null,
        price: t.unitPrice.toFixed(2),
      })),
  };
}
const selectCategory = { id: true, name: true, slug: true, parentId: true };
const managed = { ...selectCategory, updatedAt: true, isActive: true };
function nextRevision(previous: string) {
  return new Date(Math.max(Date.now(), Date.parse(previous) + 1));
}
// Keep hierarchy checks and publication in the same lock order.
const lockTree = (t: Tx) => t.$executeRaw`SELECT pg_advisory_xact_lock(8140262)`;
const active = { status: 'ACTIVE' as const, baseUom: { isActive: true } };
const listed = { isActive: true, sellingUom: { isActive: true } };
const orderBy = [{ isDefault: 'desc' as const }, { id: 'asc' as const }];
@Injectable()
export class Catalogue {
  constructor(private db: Database) {}
  categories() {
    return this.db.category.findMany({
      where: { isActive: true },
      orderBy: [{ displayOrder: 'asc' }, { name: 'asc' }],
      select: selectCategory,
      take: 100,
    });
  }
  brands(q: string) {
    return this.db.brand.findMany({
      where: {
        isActive: true,
        name: { contains: q.replace(/[\\%_]/g, '\\  units() {'), mode: 'insensitive' },
      },
      select: { name: true },
      orderBy: { name: 'asc' },
      take: 100,
    });
  }
  units() {
    return this.db.unitOfMeasure.findMany({
      where: { isActive: true },
      select: { code: true, dimension: true, decimalPrecision: true },
      orderBy: { code: 'asc' },
    });
  }
  async list(
    params: StoreFilters,
    userId?: string,
    detail?: string,
    savedOnly = false,
    state: 'ACTIVE' | 'ARCHIVED' = 'ACTIVE',
  ): Promise<Listing> {
    const { page } = params;
    const q = params.q.replace(/[\\%_]/g, '\\$&');
    const where: Prisma.ProductWhereInput = {
      slug: detail,
      isFeatured: params.collection === 'featured' ? true : undefined,
      ...(savedOnly ? { wishlistItems: { some: { userId: id.parse(userId) } } } : {}),
      status: state,
      categories: {
        some: {
          category: { slug: params.category, isActive: state === 'ACTIVE' ? true : undefined },
        },
      },
      variants: {
        some: { ...active, isDefault: true, salesUnits: { some: { ...listed, isDefault: true } } },
      },
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: 'insensitive' } },
              { variants: { some: { ...active, sku: { contains: q, mode: 'insensitive' } } } },
            ],
          }
        : {}),
    };
    return this.db.$transaction(
      async (tx) => {
        const approved = await entitlement(tx, userId);
        const at = new Date();
        const match =
          !detail &&
          !savedOnly &&
          state === 'ACTIVE' &&
          (params.stock ||
            params.minPrice ||
            params.maxPrice ||
            params.brand ||
            params.attribute ||
            params.sort.startsWith('price-'))
            ? await matchOffers(tx, params, at)
            : undefined;
        if (match) where.id = { in: [...match.units.keys()] };
        const count = match?.count ?? (await tx.product.count({ where }));
        const rows = await tx.product.findMany({
          where,
          take: 12,
          skip: match ? 0 : (page - 1) * 12,
          orderBy: [
            params.sort === 'name' ? { name: 'asc' } : { publishedAt: 'desc' },
            { id: 'asc' },
          ],
          include: {
            brand: { select: { name: true, isActive: true } },
            images: { orderBy: [{ displayOrder: 'asc' }, { id: 'asc' }], take: 3 },
            wishlistItems: { where: { userId: userId ?? { in: [] } }, select: { productId: true } },
            categories: {
              where: { category: { isActive: state === 'ACTIVE' ? true : undefined } },
              include: { category: true },
            },
            variants: {
              where: active,
              orderBy,
              include: {
                baseUom: true,
                inventoryLevels: { where: { location: online } },
                salesUnits: { where: listed, orderBy, include: offerInclude(approved, at) },
                attributeValues: { include: { attributeValue: { include: { attribute: true } } } },
              },
            },
          },
        });
        const order = [...(match?.units.keys() ?? [])];
        if (match) rows.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
        const items: Product[] = rows.map((p) => ({
          isFeatured: p.isFeatured,
          matchedUnit: match?.units.get(p.id),
          brand: p.brand?.isActive ? p.brand.name : undefined,
          id: p.id,
          revision: p.updatedAt.toISOString(),
          slug: p.slug,
          name: p.name,
          description: p.description ?? '',
          category: p.categories[0].category.name,
          images: p.images.flatMap((x) => localPhoto(p.id, x)),
          categorySlug: p.categories[0].category.slug,
          saved: p.wishlistItems.length > 0,
          variants: p.variants
            .map((v) => ({
              id: v.id,
              label: v.variantName ?? v.sku,
              sku: v.sku,
              base: v.baseUom.code,
              specs: v.attributeValues.map((a) => ({
                name: a.attributeValue.attribute.name,
                value: a.attributeValue.value,
              })),
              units: v.salesUnits.map((u) => offer(u, available(v.inventoryLevels[0]))),
            }))
            .filter((v) => v.units.length),
        }));
        return { items, count, page, pages: Math.ceil(count / 12) };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  async save(userId: string, productId: string, save: boolean) {
    if (!save) {
      await this.db.wishlistItem.deleteMany({ where: { userId, productId } });
      return { saved: false };
    }
    await this.db.$transaction(async (tx) => {
      await tx.product.findFirstOrThrow({
        where: {
          id: productId,
          status: 'ACTIVE',
          categories: { some: { category: { isActive: true } } },
          variants: {
            some: {
              ...active,
              isDefault: true,
              salesUnits: { some: { ...listed, isDefault: true } },
            },
          },
        },
        select: { id: true },
      });
      await tx.wishlistItem.createMany({ data: [{ userId, productId }], skipDuplicates: true });
    });
    return { saved: true };
  }
  async manageCategories(page: number, q: string) {
    const rows = await this.db.category.findMany({
      where: {
        name: { contains: q.replace(/[\\%_]/g, '\\  createCategory(actor:'), mode: 'insensitive' },
      },
      orderBy: [{ name: 'asc' }, { id: 'asc' }],
      select: managed,
      take: 21,
      skip: 20 * (page - 1),
    });
    return { items: rows.slice(0, 20), more: rows.length > 20 };
  }
  changeCategory(actor: string, key: string, input: z.infer<typeof categoryChange>) {
    return this.db.$transaction(async (t) => {
      await lockTree(t);
      const { revision, ...data } = input;
      if (data.parentId) {
        await t.category.findUniqueOrThrow({ where: { id: data.parentId, isActive: true } });
        const cycle = await t.$queryRaw<{ id: string }[]>`
          WITH RECURSIVE ancestors AS (
            SELECT id,parent_id FROM categories WHERE id=${data.parentId}::uuid
            UNION SELECT c.id,c.parent_id FROM categories c JOIN ancestors a ON c.id=a.parent_id
          ) SELECT id FROM ancestors WHERE id=${key}::uuid`;
        if (cycle.length) throw new ConflictException('A category cannot be its own ancestor.');
      }
      if (
        !data.isActive &&
        (await t.category.count({
          where: {
            id: key,
            OR: [
              { children: { some: { isActive: true } } },
              { products: { some: { product: { status: 'ACTIVE' } } } },
            ],
          },
        }))
      )
        throw new ConflictException('Move active children or archive linked products first.');
      const result = await t.category.updateMany({
        where: { id: key, updatedAt: new Date(revision) },
        data: { ...data, updatedAt: nextRevision(revision) },
      });
      if (!result.count) throw new ConflictException('Category changed. Reload before saving.');
      await audit(t, actor, data.isActive ? 'category.save' : 'category.archive', 'Category', key);
      return t.category.findUniqueOrThrow({ where: { id: key }, select: managed });
    });
  }
  createCategory(actor: string, input: z.infer<typeof category>) {
    return this.db.$transaction(async (t) => {
      await lockTree(t);
      if (input.parentId)
        await t.category.findUniqueOrThrow({ where: { id: input.parentId, isActive: true } });
      const row = await t.category.create({ data: input, select: managed });
      await audit(t, actor, 'category.create', 'Category', row.id);
      return row;
    });
  }
  create(actor: string, p: z.infer<typeof productInput>) {
    return this.db.$transaction(async (tx) => {
      await lockTree(tx);
      await tx.category.findUniqueOrThrow({ where: { id: p.categoryId, isActive: true } });
      const tax = await tx.taxCategory.findUniqueOrThrow({
        where: { code: 'DEV_UNCLASSIFIED', isActive: false },
      });
      const product = await tx.product.create({
        data: {
          name: p.name,
          slug: p.slug,
          description: p.description,
          categories: { create: { categoryId: p.categoryId } },
        },
      });
      for (const [i, v] of p.variants.entries())
        await this.variant(tx, product.id, tax.id, v, i === 0);
      await tx.product.update({
        where: { id: product.id },
        data: { status: 'ACTIVE', publishedAt: new Date() },
      });
      await audit(tx, actor, 'product.publish', 'Product', product.id);
      return { id: product.id, slug: p.slug };
    });
  }
  addVariant(
    actor: string,
    productId: string,
    input: z.infer<typeof productInput>['variants'][number],
  ) {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM products WHERE id=${productId}::uuid FOR UPDATE`;
      const p = await tx.product.findUniqueOrThrow({
        where: { id: productId, status: 'ACTIVE' },
        select: { _count: { select: { variants: true } } },
      });
      if (p._count.variants >= 20) throw new ConflictException('Variant limit reached.');
      const tax = await tx.taxCategory.findUniqueOrThrow({
        where: { code: 'DEV_UNCLASSIFIED', isActive: false },
      });
      await this.variant(tx, productId, tax.id, input, false);
      await audit(tx, actor, 'product.variant', 'Product', productId);
      return { sku: input.sku };
    });
  }
  private async variant(
    tx: Tx,
    productId: string,
    taxCategoryId: string,
    input: z.infer<typeof productInput>['variants'][number],
    isDefault: boolean,
  ) {
    const base = await tx.unitOfMeasure.findUniqueOrThrow({
      where: { code: input.base, isActive: true },
    });
    const variant = await tx.productVariant.create({
      data: {
        productId,
        taxCategoryId,
        sku: input.sku,
        isDefault,
        baseUomId: base.id,
        variantName: input.label,
      },
    });
    if (new Set(input.specs.map((s) => s.name)).size !== input.specs.length)
      throw new ConflictException('Duplicate specification.');
    for (const spec of input.specs) {
      const attr = await tx.productAttribute.upsert({
        where: { productId_name: { productId, name: spec.name } },
        create: { productId, name: spec.name },
        update: {},
      });
      const value = await tx.attributeValue.upsert({
        where: { attributeId_value: { attributeId: attr.id, value: spec.value } },
        create: { attributeId: attr.id, value: spec.value },
        update: {},
      });
      await tx.variantAttributeValue.create({
        data: { variantId: variant.id, attributeValueId: value.id },
      });
    }
    for (const [i, u] of input.units.entries()) {
      const selling = await tx.unitOfMeasure.findUniqueOrThrow({
        where: { code: u.code, isActive: true },
      });
      const factor = new D(u.factor);
      if (
        selling.dimension !== base.dimension ||
        factor.lte(0) ||
        (selling.id === base.id && !factor.eq(1)) ||
        new D(u.step).lte(0) ||
        new D(u.step).dp() > selling.decimalPrecision ||
        factor.times(u.step).dp() > base.decimalPrecision ||
        !validQuantity(new D(u.minimum), u, selling.decimalPrecision, base.decimalPrecision)
      )
        throw new ConflictException('Incompatible unit, quantity step or conversion.');
      const unit = await tx.variantSalesUnit.create({
        data: {
          variantId: variant.id,
          sellingUomId: selling.id,
          baseUnitsPerSellingUnit: u.factor,
          isDefault: i === 0,
          minimumOrderQuantity: u.minimum,
          orderQuantityStep: u.step,
        },
      });
      await initialPrice(tx, unit.id, u.price);
    }
    await openStock(tx, variant.id);
  }
  edit(actor: string, key: string, input: z.infer<typeof productChange>) {
    return this.db.$transaction(async (tx) => {
      const archive = 'archive' in input;
      const updatedAt = nextRevision(input.revision);
      let brandId: string | null | undefined;
      if (!archive && input.brand !== undefined) {
        brandId =
          input.brand === null
            ? null
            : (
                await tx.brand.findUniqueOrThrow({
                  where: { name: input.brand, isActive: true },
                  select: { id: true },
                })
              ).id;
      }
      const edited = await tx.product.updateMany({
        where: { id: key, status: 'ACTIVE', updatedAt: new Date(input.revision) },
        data: archive
          ? { status: 'ARCHIVED', archivedAt: new Date(), updatedAt }
          : {
              name: input.name,
              description: input.description,
              isFeatured: input.isFeatured,
              brandId,
              updatedAt,
            },
      });
      if (!edited.count) throw new ConflictException('Product changed. Reload before saving.');
      if (!archive && input.isFeatured !== undefined)
        await audit(
          tx,
          actor,
          input.isFeatured ? 'collection.feature' : 'collection.remove',
          'Product',
          key,
        );
      if (brandId !== undefined)
        await audit(
          tx,
          actor,
          brandId ? 'product.brand.assign' : 'product.brand.clear',
          'Product',
          key,
        );
      await audit(tx, actor, archive ? 'product.archive' : 'product.edit', 'Product', key);
      return { id: key };
    });
  }
}
@Controller()
class CatalogueController {
  constructor(private service: Catalogue) {}
  @Get('wishlist') saved(@Req() r: Context, @Query() query: unknown) {
    const user = member(r);
    return this.service.list(browse.parse(query), user.id, undefined, true);
  }
  @Post('wishlist/:id') add(@Req() r: Context, @Param('id') key: string, @Body() b: unknown) {
    const user = member(r);
    z.strictObject({}).parse(b);
    return this.service.save(user.id, id.parse(key), true);
  }
  @Delete('wishlist/:id') remove(@Req() r: Context, @Param('id') key: string, @Body() b: unknown) {
    const user = member(r);
    z.strictObject({}).parse(b);
    return this.service.save(user.id, id.parse(key), false);
  }
  @Get('categories') categories() {
    return this.service.categories();
  }
  @Get('products') list(@Req() req: Context, @Query() query: unknown) {
    return this.service.list(storeFilters.parse(query), req.actor?.id);
  }
  @Get('products/:slug') async detail(@Req() req: Context, @Param('slug') key: string) {
    const result = await this.service.list(browse.parse({}), req.actor?.id, slug.parse(key));
    if (!result.items.length) throw new NotFoundException();
    return result.items[0];
  }
  @Get('admin/products') adminList(@Req() r: Context, @Query() raw: unknown) {
    const actor = member(r, 'catalog.manage');
    const { state, ...query } = adminCatalogue.parse(raw);
    return this.service.list(query, actor.id, undefined, false, state);
  }
  @Get('admin/brands') brands(@Req() r: Context, @Query() raw: unknown) {
    member(r, 'catalog.manage');
    const { q } = z.strictObject({ q: z.string().trim().max(120).default('') }).parse(raw);
    return this.service.brands(q);
  }
  @Get('admin/units') units(@Req() req: Context) {
    member(req, 'catalog.manage');
    return this.service.units();
  }
  @Get('admin/categories') managed(@Req() r: Context, @Query() raw: unknown) {
    member(r, 'catalog.manage');
    const { page, q } = z
      .strictObject({
        page: z.coerce.number().int().min(1).max(10000).default(1),
        q: z.string().trim().max(100).default(''),
      })
      .parse(raw);
    return this.service.manageCategories(page, q);
  }
  @Patch('admin/categories/:id') changeCategory(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() raw: unknown,
  ) {
    return this.service.changeCategory(
      member(r, 'catalog.manage').id,
      id.parse(key),
      categoryChange.parse(raw),
    );
  }
  @Post('admin/categories') category(@Req() req: Context, @Body() body: unknown) {
    return this.service.createCategory(member(req, 'catalog.manage').id, category.parse(body));
  }
  @Post('admin/products') publish(@Req() req: Context, @Body() body: unknown) {
    return this.service.create(
      member(req, 'catalog.manage', 'pricing.manage').id,
      productInput.parse(body),
    );
  }
  @Post('admin/products/:id/variants')
  addVariant(@Req() r: Context, @Param('id') key: string, @Body() raw: unknown) {
    return this.service.addVariant(
      member(r, 'catalog.manage', 'pricing.manage').id,
      id.parse(key),
      productInput.shape.variants.element.parse(raw),
    );
  }
  @Patch('admin/products/:id') edit(
    @Req() req: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    return this.service.edit(
      member(req, 'catalog.manage').id,
      id.parse(key),
      productChange.parse(body),
    );
  }
}
@Module({ controllers: [CatalogueController, ProductMedia], providers: [Catalogue] })
export class CatalogueModule {}
