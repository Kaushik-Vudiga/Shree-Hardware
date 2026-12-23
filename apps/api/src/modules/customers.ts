import {
  Body,
  Controller,
  Delete,
  Get,
  Injectable,
  Module,
  Param,
  Patch,
  Post,
  Req,
} from '@nestjs/common';
import { defaultAddress, address, profile, id, type Delivery } from '@shree/contracts';
import type { z } from 'zod';
import { audit, member, type Context } from '../common.js';
import { Database, type Tx } from '../database.js';
const fields = {
  id: true,
  recipientName: true,
  phone: true,
  addressLine1: true,
  city: true,
  state: true,
  stateCode: true,
  pincode: true,
};
export const ownedAddress = (tx: Tx, userId: string, key: string) =>
  tx.customerAddress.findUniqueOrThrow({ where: { id: key, userId }, select: fields });
@Injectable()
export class Customers {
  constructor(private db: Database) {}
  async profile(userId: string, data: z.infer<typeof profile>) {
    await this.db.$transaction(async (tx) => {
      await tx.customerProfile.update({ where: { userId }, data });
      await audit(tx, userId, 'account.profile', 'User', userId);
    });
    return data;
  }
  addresses(userId: string) {
    return this.db.customerAddress.findMany({
      where: { userId },
      select: { ...fields, isDefaultShipping: true, isDefaultBilling: true },
      orderBy: [
        { isDefaultShipping: 'desc' },
        { isDefaultBilling: 'desc' },
        { createdAt: 'desc' },
        { id: 'asc' },
      ],
      take: 100,
    });
  }
  choose(userId: string, key: string, kind: 'shipping' | 'billing') {
    return this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM users WHERE id=${userId}::uuid FOR UPDATE`;
      const shipping = kind === 'shipping';
      const field = shipping ? 'isDefaultShipping' : 'isDefaultBilling';
      await tx.customerAddress.findFirstOrThrow({
        where: { id: key, userId, type: { in: ['BOTH', shipping ? 'SHIPPING' : 'BILLING'] } },
        select: { id: true },
      });
      await tx.customerAddress.updateMany({
        where: { userId, [field]: true },
        data: { [field]: false },
      });
      await tx.customerAddress.update({ where: { id: key, userId }, data: { [field]: true } });
      await audit(tx, userId, 'address.default.' + kind, 'CustomerAddress', key);
      return { id: key, kind };
    });
  }
  create(userId: string, data: z.infer<typeof address>) {
    return this.db.customerAddress.create({ data: { ...data, userId }, select: fields });
  }
  edit(userId: string, key: string, data: z.infer<typeof address>) {
    return this.db.customerAddress.update({ where: { userId, id: key }, data, select: fields });
  }
  remove(userId: string, key: string) {
    return this.db.customerAddress.delete({ where: { userId, id: key }, select: { id: true } });
  }
}
@Injectable()
export class DeliveryService {
  constructor(private db: Database) {}
  async check(pin: string, t: Tx = this.db): Promise<Delivery> {
    const zone = (
      await t.deliveryPinCode.findUnique({
        where: { pincode: pin },
        include: { deliveryZone: true },
      })
    )?.deliveryZone;
    if (!zone?.isActive) {
      const configured = await t.deliveryZone.count({
        where: { isActive: true, pinCodes: { some: {} } },
      });
      return {
        status: configured ? 'OUTSIDE' : 'UNCONFIGURED',
        fee: null,
        minimum: null,
        freeAbove: null,
      };
    }
    return {
      status: 'COVERED',
      fee: zone.deliveryCharge.toFixed(2),
      minimum: zone.minimumOrderAmount?.toFixed(2) ?? null,
      freeAbove: zone.freeDeliveryThreshold?.toFixed(2) ?? null,
    };
  }
}
@Controller()
class CustomerController {
  constructor(
    private customers: Customers,
    private delivery: DeliveryService,
  ) {}
  @Patch('me') profile(@Req() r: Context, @Body() body: unknown) {
    return this.customers.profile(member(r).id, profile.parse(body));
  }
  @Get('addresses') addresses(@Req() r: Context) {
    return this.customers.addresses(member(r).id);
  }
  @Post('addresses') save(@Req() r: Context, @Body() body: unknown) {
    return this.customers.create(member(r).id, address.parse(body));
  }
  @Post('addresses/:id/default') choose(
    @Req() r: Context,
    @Param('id') key: string,
    @Body() body: unknown,
  ) {
    return this.customers.choose(member(r).id, id.parse(key), defaultAddress.parse(body).kind);
  }
  @Patch('addresses/:id') edit(@Req() r: Context, @Param('id') key: string, @Body() body: unknown) {
    return this.customers.edit(member(r).id, id.parse(key), address.parse(body));
  }
  @Delete('addresses/:id') remove(@Req() r: Context, @Param('id') key: string) {
    return this.customers.remove(member(r).id, id.parse(key));
  }
  @Get('delivery/:pin') check(@Param('pin') pin: string) {
    return this.delivery.check(address.shape.pincode.parse(pin));
  }
}
@Module({
  controllers: [CustomerController],
  providers: [Customers, DeliveryService],
  exports: [Customers, DeliveryService],
})
export class CustomersModule {}
