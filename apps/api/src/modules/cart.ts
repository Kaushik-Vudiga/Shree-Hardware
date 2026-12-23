import {
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import type { Response } from 'express';
import { id, lineInput, type Basket } from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { cookieName, hash, cookie, readCookie, token, type Context } from '../common.js';
import { offerInclude, offer, validQuantity } from './catalogue.js';
import { available, online } from './inventory.js';
import { amount, D, entitlement, unitPrice } from './pricing.js';
type Owner = { userId: string } | { guestTokenHash: string };
const guest = (raw: string) => ({ guestTokenHash: hash(raw) });
function owner(req: Context): Owner | undefined {
  const raw = readCookie(req, 'sh_cart');
  return req.actor ? { userId: req.actor.id } : raw ? guest(raw) : undefined;
}
const empty = (): Basket => ({ lines: [], subtotal: '0.00' });
export async function lock(t: Tx, who: Owner) {
  await t.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${JSON.stringify(who)},0))`;
  return t.cart.findFirst({ where: { ...who, status: 'ACTIVE' } });
}
async function put(t: Tx, cartId: string, salesUnitId: string, quantity: string, add: boolean) {
  const where = { cartId_salesUnitId: { cartId, salesUnitId } };
  const row = await t.cartItem.findUnique({ where });
  if (row) {
    const q = add ? new D(row.quantity.toString()).plus(quantity) : new D(quantity);
    if (q.gte('1000000000000')) throw new ConflictException('Quantity exceeds cart limit.');
    await t.cartItem.update({ where, data: { quantity: q.toFixed() } });
  } else if (add) await t.cartItem.create({ data: { cartId, salesUnitId, quantity } });
  else throw new ConflictException('Item no longer in cart.');
}
@Injectable()
export class Cart {
  constructor(private db: Database) {}
  async merge(t: Tx, userId: string, raw?: string) {
    if (!raw) return;
    const from = await lock(t, guest(raw));
    if (!from) return;
    const target = (await lock(t, { userId })) ?? (await t.cart.create({ data: { userId } }));
    const items = await t.cartItem.findMany({ where: { cartId: from.id } });
    for (const line of items)
      await put(t, target.id, line.salesUnitId, line.quantity.toFixed(), true);
    await t.cart.update({ where: { id: from.id }, data: { status: 'CONVERTED' } });
    return this.summary(t, target.id, userId);
  }
  async summary(t: Tx, cartId: string, userId?: string): Promise<Basket> {
    const approved = await entitlement(t, userId);
    const items = await t.cartItem.findMany({
      where: { cartId },
      orderBy: { createdAt: 'asc' },
      include: {
        salesUnit: {
          include: {
            ...offerInclude(approved, new Date()),
            variant: {
              include: {
                baseUom: true,
                product: { include: { categories: { where: { category: { isActive: true } } } } },
                inventoryLevels: { where: { location: online } },
              },
            },
          },
        },
      },
    });
    const needed = new Map<string, InstanceType<typeof D>>();
    for (const l of items) {
      const u = l.salesUnit;
      needed.set(
        u.variantId,
        (needed.get(u.variantId) ?? new D(0)).plus(
          new D(l.quantity.toString()).times(u.baseUnitsPerSellingUnit.toString()),
        ),
      );
    }
    let subtotal = new D(0);
    const lines = items.map((l) => {
      const u = l.salesUnit,
        v = u.variant,
        p = v.product,
        q = new D(l.quantity.toString()),
        stock = available(v.inventoryLevels[0]),
        info = offer(u, stock);
      const price = unitPrice(info, q);
      const warning =
        !u.isActive ||
        !u.sellingUom.isActive ||
        !v.baseUom.isActive ||
        v.status !== 'ACTIVE' ||
        p.status !== 'ACTIVE' ||
        !p.categories.length
          ? 'No longer available.'
          : !validQuantity(q, info, u.sellingUom.decimalPrecision, v.baseUom.decimalPrecision)
            ? 'Check unit and quantity.'
            : stock.lt(needed.get(v.id)!)
              ? 'Insufficient stock across selling units.'
              : price === null
                ? 'Price unavailable.'
                : null;
      const total = warning || !price ? null : amount(q.times(price));
      if (total) subtotal = subtotal.plus(total);
      return {
        unitId: u.id,
        name: p.name,
        sku: v.sku,
        unit: info.code,
        quantity: q.toFixed(),
        price,
        total,
        warning,
      };
    });
    return { lines, subtotal: lines.some((l) => l.warning) ? null : amount(subtotal) };
  }
  get(who?: Owner) {
    if (!who) return empty();
    return this.db.$transaction(async (t) => {
      const cart = await lock(t, who);
      return cart ? this.summary(t, cart.id, cart.userId ?? undefined) : empty();
    });
  }
  async write(
    req: Context,
    res: Response,
    action: 'add' | 'set' | 'remove' | 'clear',
    body?: unknown,
  ) {
    const line =
      action === 'clear'
        ? null
        : action === 'remove'
          ? { unitId: id.parse(body), quantity: '0' }
          : lineInput.parse(body);
    if (line && action !== 'remove' && !new D(line.quantity).gt(0))
      throw new ConflictException('Quantity must be positive.');
    const raw = token(),
      known = owner(req),
      who = known ?? guest(raw);
    const result = await this.db.$transaction(async (t) => {
      const active = await lock(t, who);
      if (!active && action !== 'add') throw new ConflictException('Cart not found.');
      const cart = active ?? (await t.cart.create({ data: who }));
      if (action === 'clear') await t.cartItem.deleteMany({ where: { cartId: cart.id } });
      else if (action === 'remove')
        await t.cartItem.deleteMany({ where: { cartId: cart.id, salesUnitId: line!.unitId } });
      else {
        if (action === 'add' && (await t.cartItem.count({ where: { cartId: cart.id } })) >= 100)
          throw new ConflictException('Review your cart before adding more items.');
        await put(t, cart.id, line!.unitId, line!.quantity, action === 'add');
      }
      const summary = await this.summary(t, cart.id, cart.userId ?? undefined);
      const warning = summary.lines.find((l) => l.unitId === line?.unitId)?.warning;
      if (warning && action === 'add') throw new ConflictException(warning);
      return summary;
    });
    if (!known) res.cookie(cookieName('sh_cart'), raw, { ...cookie, maxAge: 30 * 86400000 });
    return result;
  }
}
@Controller('cart')
class CartController {
  constructor(private cart: Cart) {}
  @Get() get(@Req() req: Context) {
    return this.cart.get(owner(req));
  }
  @Post('items') add(
    @Req() req: Context,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    return this.cart.write(req, res, 'add', body);
  }
  @Patch('items') set(
    @Req() req: Context,
    @Res({ passthrough: true }) res: Response,
    @Body() body: unknown,
  ) {
    return this.cart.write(req, res, 'set', body);
  }
  @Delete('items/:id') remove(
    @Req() req: Context,
    @Res({ passthrough: true }) res: Response,
    @Param('id') key: string,
  ) {
    return this.cart.write(req, res, 'remove', key);
  }
  @Delete() clear(@Req() req: Context, @Res({ passthrough: true }) res: Response) {
    return this.cart.write(req, res, 'clear');
  }
}
@Module({ controllers: [CartController], providers: [Cart], exports: [Cart] })
export class CartModule {}
