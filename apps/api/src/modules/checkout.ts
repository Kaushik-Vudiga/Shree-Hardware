import { historyQuery, slice } from './order-history.js';
import { notify } from './notifications.js';
import {
  Body,
  ConflictException,
  Controller,
  Get,
  Injectable,
  Module,
  Query,
  Param,
  Post,
  Req,
} from '@nestjs/common';
import { simulation } from '../database.js';
import { randomUUID } from 'node:crypto';
import { Policies } from '../policies.js';
import { allocate, resolveCoupon, type Applied } from './promotions.js';
import {
  orderInput,
  previewInput,
  id,
  money,
  type Preview,
  type Address,
  type Basket,
} from '@shree/contracts';
import { Database, type Tx } from '../database.js';
import { audit, hash, type Context, member } from '../common.js';
import { D, amount, entitlement } from './pricing.js';
import { CartModule, Cart, lock } from './cart.js';
import { ownedAddress, DeliveryService, CustomersModule } from './customers.js';
import { reserve, finishReservation } from './inventory.js';
import { taxLines, type SettlementPolicy } from './tax.js';
const summary = {
  id: true,
  orderNumber: true,
  status: true,
  paymentAttempts: { select: { status: true } },
  paymentStatus: true,
  grandTotal: true,
  createdAt: true,
};
@Injectable()
export class Checkout {
  constructor(
    private db: Database,
    private cart: Cart,
    private delivery: DeliveryService,
  ) {}
  private async calculate(
    t: Tx,
    userId: string,
    addressId: string,
    policy?: SettlementPolicy,
    coupon?: string,
    commit = false,
  ) {
    const address = await ownedAddress(t, userId, addressId);
    const cart = await lock(t, { userId });
    if (!cart) throw new ConflictException('Cart is empty.');
    const basket = await this.cart.summary(t, cart.id, userId);
    if (!basket.lines.length || !basket.subtotal)
      throw new ConflictException('Review your cart before checkout.');
    if (coupon && !policy?.retailCoupon) throw new ConflictException('Coupons are unavailable.');
    const applied = coupon
      ? await resolveCoupon(t, userId, coupon, basket.subtotal, commit)
      : undefined;
    return this.calculateLines(
      t,
      cart.id,
      address,
      { ...basket, subtotal: basket.subtotal },
      policy,
      applied,
    );
  }
  async calculateLines(
    t: Tx,
    sourceId: string,
    address: Address,
    basket: Basket & { subtotal: string },
    policy?: SettlementPolicy,
    applied?: Applied,
  ) {
    const delivery = await this.delivery.check(address.pincode, t);
    const stop = (reason: string) => ({
      blocked: reason,
      discount: null,
      taxable: null,
      basket,
      delivery,
      fee: null,
      total: null,
      tax: null,
      digest: null,
    });
    if (delivery.status === 'UNCONFIGURED')
      return stop('Delivery zones and charges have not been configured.');
    if (delivery.status === 'OUTSIDE') return stop('This PIN code is outside the delivery area.');
    if (!policy) return stop('Tax rules and delivery windows require approval.');
    const discount = applied?.discount ?? '0.00';
    const taxable = amount(new D(basket.subtotal).minus(discount));
    const shares = applied
      ? allocate(
          basket.lines.map((l) => l.total!),
          discount,
        )
      : basket.lines.map(() => '0.00');
    const fee = policy.deliveryFee(address, delivery, taxable);
    if (fee === null) return stop('No eligible delivery window or fee.');
    money.parse(fee);
    const units = await t.variantSalesUnit.findMany({
      where: { id: { in: basket.lines.map((l) => l.unitId) } },
      include: {
        sellingUom: true,
        variant: {
          include: {
            product: {
              select: {
                status: true,
                categories: { select: { category: { select: { slug: true } } }, take: 2 },
              },
            },
            baseUom: true,
            taxCategory: true,
          },
        },
      },
    });
    const charge = taxLines(fee, policy.rates(address, 'DELIVERY'));
    let tax = charge.total;
    const snapshots = basket.lines.map((l, i) => {
      const unit = units.find((u) => u.id === l.unitId);
      if (
        !unit ||
        !unit.isActive ||
        unit.variant.status !== 'ACTIVE' ||
        unit.variant.product.status !== 'ACTIVE' ||
        !unit.sellingUom.isActive ||
        !unit.variant.baseUom.isActive
      )
        throw new ConflictException('Product no longer available.');
      const variant = unit.variant;
      const code = variant.taxCategory.code;
      const net = amount(new D(l.total!).minus(shares[i]));
      const taxes = taxLines(net, policy.rates(address, { code, hsn: variant.hsnCode }));
      tax = tax.plus(taxes.total);
      return {
        variantId: variant.id,
        salesUnitId: l.unitId,
        quantitySelling: l.quantity,
        quantityBase: new D(l.quantity).mul(unit.baseUnitsPerSellingUnit.toString()).toFixed(),
        baseUnitsPerSellingUnitSnapshot: unit.baseUnitsPerSellingUnit.toFixed(),
        baseUnitCodeSnapshot: variant.baseUom.code,
        sellingUnitCodeSnapshot: l.unit,
        skuSnapshot: l.sku,
        productNameSnapshot: l.name,
        variantNameSnapshot: variant.variantName,
        hsnCodeSnapshot: variant.hsnCode,
        taxCategoryCodeSnapshot: code,
        unitPrice: l.price!,
        taxableAmount: net,
        ...(applied ? { discountAmount: shares[i] } : {}),
        taxAmount: amount(taxes.total),
        lineTotal: amount(taxes.total.plus(net)),
        taxLines: { create: taxes.lines },
      };
    });
    const total = amount(new D(taxable).plus(fee).plus(tax));
    const allocatedDiscount = shares.reduce((sum, s) => sum.plus(s), new D(0));
    const lineTaxableSum = snapshots.reduce((sum, s) => sum.plus(s.taxableAmount), new D(0));
    if (
      !allocatedDiscount.eq(discount) ||
      !lineTaxableSum.eq(taxable) ||
      snapshots.some((s) => new D(s.taxableAmount).lt(0)) ||
      !new D(basket.subtotal).minus(discount).plus(fee).plus(tax).eq(total)
    )
      throw new ConflictException('Order totals do not reconcile.');
    if (new D(total).gte('1000000000000'))
      throw new ConflictException('Order value exceeds storage limits.');
    const digest = hash(
      JSON.stringify([
        sourceId,
        address,
        snapshots,
        charge.lines,
        fee,
        total,
        ...(applied ? [applied] : []),
      ]),
    );
    return {
      blocked: null,
      discount,
      taxable,
      applied,
      basket,
      delivery,
      fee,
      tax: amount(tax),
      total,
      digest,
      address,
      snapshots,
      // Reporting metadata stays out of the pricing digest and existing quote contracts.
      categories: new Map(
        units.map(({ variant }) => [
          variant.id,
          variant.product.categories.length === 1
            ? variant.product.categories[0].category.slug
            : null,
        ]),
      ),
      chargeLines: charge.lines,
      cartId: sourceId,
      subtotal: basket.subtotal,
    };
  }
  async preview(
    userId: string,
    addressId: string,
    policy?: SettlementPolicy,
    coupon?: string,
  ): Promise<Preview> {
    return this.db.$transaction(
      async (t) => {
        const { basket, delivery, fee, tax, total, digest, blocked, discount, taxable } =
          await this.calculate(t, userId, addressId, policy, coupon);
        return { basket, delivery, fee, tax, total, digest, blocked, discount, taxable };
      },
      { isolationLevel: 'RepeatableRead' },
    );
  }
  // Public submission requires a trusted settlement policy.
  place(
    userId: string,
    input: { addressId: string; digest: string; submissionKey: string; coupon?: string },
    policy: SettlementPolicy,
  ) {
    return this.db
      .$transaction(
        async (t) => {
          const { addressId, submissionKey, digest } = input;
          await t.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(hashtextextended(${submissionKey},1))`;
          const prior = await t.order.findUnique({
            where: { customerId_submissionKey: { customerId: userId, submissionKey } },
          });
          if (prior) {
            if (prior.calculationHash !== digest)
              throw new ConflictException('Submission key reused.');
            return prior.id;
          }
          const data = await this.calculate(t, userId, addressId, policy, input.coupon, true);
          if (data.blocked !== null || data.digest !== digest)
            throw new ConflictException('Review updated prices, delivery and availability.');
          return this.commit(t, userId, submissionKey, data, policy);
        },
        { isolationLevel: 'Serializable' },
      )
      .catch(async (error: unknown) => {
        const prior = await this.db.order.findUnique({
          where: {
            customerId_submissionKey: { customerId: userId, submissionKey: input.submissionKey },
          },
        });
        if (prior && prior.calculationHash === input.digest) return prior.id;
        throw error;
      });
  }
  async commit(
    t: Tx,
    userId: string,
    submissionKey: string,
    data: Extract<Awaited<ReturnType<Checkout['calculate']>>, { blocked: null }>,
    policy: SettlementPolicy,
    quotationId?: string,
  ) {
    const digest = data.digest;
    const zero = new D(data.total).isZero();
    const { recipientName, phone, addressLine1, city, state, stateCode, pincode } = data.address;
    const status = zero ? 'CONFIRMED' : 'PENDING_PAYMENT';
    const order = await t.order.create({
      data: {
        customerId: userId,
        customerSegmentSnapshot: (await entitlement(t, userId)) ? 'WHOLESALE' : 'RETAIL',
        quotationId,
        orderNumber: (simulation ? 'DM-' : 'SH-') + randomUUID(),
        submissionKey,
        calculationHash: digest,
        subtotalAmount: data.subtotal,
        taxableAmount: data.taxable,
        discountAmount: data.discount,
        ...(data.applied
          ? {
              couponRedemption: { create: { couponId: data.applied.couponId, userId } },
              appliedPromotions: {
                create: {
                  promotionId: data.applied.promotionId,
                  appliedDiscountAmount: data.discount,
                },
              },
            }
          : {}),
        taxAmount: data.tax,
        deliveryAmount: data.fee,
        grandTotal: data.total,
        status,
        paymentStatus: zero ? 'NOT_REQUIRED' : 'PENDING',
        placedAt: new Date(),
        addresses: {
          create: {
            type: 'SHIPPING',
            recipientName,
            phone,
            addressLine1,
            city,
            state,
            stateCode,
            pincode,
          },
        },
        items: {
          create: data.snapshots.map((line) => ({
            ...line,
            categorySlugSnapshot: data.categories.get(line.variantId),
          })),
        },
        chargeTaxLines: {
          create: data.chargeLines.map((l) => ({ ...l, chargeType: 'DELIVERY' })),
        },
        statusHistory: { create: { newStatus: status, changedByUserId: userId } },
      },
    });
    if (!Number.isSafeInteger(policy.holdMinutes) || policy.holdMinutes <= 0)
      throw new ConflictException('Reservation policy required.');
    await reserve(t, order.id, data.snapshots, new Date(Date.now() + policy.holdMinutes * 60000));
    if (zero) {
      if ((await finishReservation(t, order.id, 'capture')) !== 'COMMITTED')
        throw new ConflictException('Reservation failed.');
    } else
      await t.paymentAttempt.create({
        data: {
          orderId: order.id,
          provider: 'RAZORPAY',
          amount: data.total,
          idempotencyKey: order.id,
        },
      });
    if (!quotationId)
      await t.cart.update({ where: { id: data.cartId }, data: { status: 'CONVERTED' } });
    await notify(t, userId, 'order.create', order.id, order.orderNumber);
    await audit(t, userId, 'order.create', 'Order', order.id);
    return order.id;
  }
  cancel(customerId: string, key: string) {
    return this.db.$transaction(async (t) => {
      await t.$queryRaw`SELECT id FROM orders WHERE id=${key}::uuid AND customer_id=${customerId}::uuid FOR UPDATE`;
      const order = await t.order.findUniqueOrThrow({
        where: { id: key, customerId },
        include: { paymentAttempts: true },
      });
      if (order.status === 'CANCELLED') return { status: order.status };
      if (
        order.status !== 'PENDING_PAYMENT' ||
        order.paymentStatus !== 'PENDING' ||
        order.paymentAttempts.length !== 1
      )
        throw new ConflictException('Order cannot be cancelled here.');
      const changed = await t.paymentAttempt.updateMany({
        where: { orderId: key, status: 'CREATED', providerOrderId: null, providerPaymentId: null },
        data: { status: 'CANCELLED' },
      });
      if (changed.count !== 1 || !(await finishReservation(t, key, 'release')))
        throw new ConflictException('Payment or reservation needs review.');
      await t.order.update({
        where: { id: key },
        data: {
          status: 'CANCELLED',
          statusHistory: {
            create: {
              previousStatus: order.status,
              newStatus: 'CANCELLED',
              changedByUserId: customerId,
              note: 'Cancelled before payment initiation',
            },
          },
        },
      });
      await notify(t, customerId, 'order.cancel', key, order.orderNumber);
      await audit(t, customerId, 'order.cancel', 'Order', key);
      return { status: 'CANCELLED' };
    });
  }
  async history(customerId: string, q: unknown) {
    return slice(await this.db.order.findMany({ ...historyQuery(q, customerId), select: summary }));
  }
  list(customerId: string) {
    return this.db.order.findMany({
      where: { customerId },
      orderBy: { createdAt: 'desc' },
      take: 30,
      select: summary,
    });
  }
  detail(customerId: string, key: string) {
    return this.db.order.findUniqueOrThrow({
      where: { id: key, customerId },
      select: {
        ...summary,
        invoice: { select: { invoiceNumber: true } },
        inventoryReservations: { where: { status: 'ACTIVE' }, select: { expiresAt: true } },
        addresses: {
          where: { type: 'SHIPPING' },
          select: { recipientName: true, addressLine1: true, city: true, pincode: true },
        },
        shipments: { select: { carrierName: true, status: true, deliveredAt: true } },
        subtotalAmount: true,
        discountAmount: true,
        taxAmount: true,
        deliveryAmount: true,
        items: {
          select: {
            id: true,
            quantityBase: true,
            baseUnitCodeSnapshot: true,
            productNameSnapshot: true,
            skuSnapshot: true,
            quantitySelling: true,
            sellingUnitCodeSnapshot: true,
            lineTotal: true,
          },
        },
        statusHistory: {
          orderBy: { changedAt: 'asc' },
          select: { newStatus: true, changedAt: true },
        },
      },
    });
  }
}
@Controller()
class CheckoutController {
  constructor(
    private checkout: Checkout,
    private policies: Policies,
  ) {}
  @Post('checkout/preview') preview(@Req() r: Context, @Body() input: unknown) {
    const actor = member(r);
    const { addressId, coupon } = previewInput.parse(input);
    return this.checkout.preview(actor.id, addressId, this.policies.settlement, coupon);
  }
  @Post('checkout/place') place(@Req() r: Context, @Body() input: unknown) {
    return this.checkout.place(
      member(r).id,
      orderInput.parse(input),
      this.policies.requireSettlement(),
    );
  }
  @Post('orders/:id/cancel') cancel(@Req() r: Context, @Param('id') key: string) {
    return this.checkout.cancel(member(r).id, id.parse(key));
  }
  @Get('order-history') history(@Req() r: Context, @Query() q: unknown) {
    return this.checkout.history(member(r).id, q);
  }
  @Get('orders') orders(@Req() r: Context) {
    return this.checkout.list(member(r).id);
  }
  @Get('orders/:id') order(@Req() r: Context, @Param('id') key: string) {
    return this.checkout.detail(member(r).id, id.parse(key));
  }
}
@Module({
  imports: [CustomersModule, CartModule],
  providers: [Checkout],
  controllers: [CheckoutController],
  exports: [Checkout],
})
export class CheckoutModule {}
