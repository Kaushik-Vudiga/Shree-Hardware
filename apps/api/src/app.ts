import 'reflect-metadata';
import { Diagnostics, ExpirySupervisor } from './expiry.js';
import { type Type, Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DatabaseModule, Database } from './database.js';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { randomUUID } from 'node:crypto';
import cookieParser from 'cookie-parser';
import type { Response, NextFunction } from 'express';
import { Access, IdentityModule } from './modules/identity.js';
import { Envelope, Errors, type Context } from './common.js';
import { CatalogueModule } from './modules/catalogue.js';
import { InventoryModule } from './modules/inventory.js';
import { CustomersModule } from './modules/customers.js';
import { WholesaleModule } from './modules/wholesale.js';
import { CheckoutModule } from './modules/checkout.js';
import { DirectoryModule } from './modules/directory.js';
import { PriceAdminModule } from './modules/price-admin.js';
import { PaymentReviewModule } from './modules/payment-review.js';
import { ConfigurationModule } from './modules/configuration.js';
import { PaymentsModule } from './modules/payments.js';
import { QuotesModule } from './modules/quotes.js';
import { OperationsModule } from './modules/operations.js';
import { ReportsModule } from './modules/reports.js';
import { NotificationModule } from './modules/notifications.js';
import { ProofModule } from './modules/proofs.js';
import { PolicyModule } from './policies.js';
import { ReturnsModule } from './modules/returns.js';
import helmet from 'helmet';
import type { Health } from '@shree/contracts';
@Controller()
class HealthController {
  constructor(private readonly db: Database) {}
  @Get('ready') async ready() {
    try {
      await this.db.role.findFirstOrThrow({ where: { name: 'ADMIN' } });
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Database is unavailable');
    }
  }
  @Get('health') live(): Health {
    return { status: 'ok' };
  }
}
@Module({
  providers: [
    ExpirySupervisor,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: Access },
  ],
  imports: [
    CustomersModule,
    CheckoutModule,
    WholesaleModule,
    OperationsModule,
    PolicyModule,
    ProofModule,
    NotificationModule,
    ReportsModule,
    ReturnsModule,
    QuotesModule,
    PriceAdminModule,
    DirectoryModule,
    ConfigurationModule,
    PaymentsModule,
    PaymentReviewModule,
    InventoryModule,
    CatalogueModule,
    DatabaseModule,
    IdentityModule,
    ThrottlerModule.forRoot([{ ttl: 60000, limit: 240 }]),
  ],
  controllers: [HealthController, Diagnostics],
})
export class AppModule {}
export async function bootstrap(root: Type = AppModule) {
  const app = await NestFactory.create(root, { logger: ['error', 'warn'], rawBody: true });
  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.use(cookieParser());
  app.use((req: Context, res: Response, next: NextFunction) => {
    req.requestId = randomUUID();
    res.set('X-Request-Id', req.requestId).set('Cache-Control', 'no-store');
    const start = Date.now();
    res.on('finish', () => {
      if (!process.env.NODE_TEST_CONTEXT)
        console.log(
          JSON.stringify({
            requestId: req.requestId,
            method: req.method,
            status: res.statusCode,
            ms: Date.now() - start,
          }),
        );
    });
    next();
  });
  app.useGlobalFilters(new Errors());
  app.useGlobalInterceptors(new Envelope());
  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Shree Hardware local API').setVersion('1').build(),
  );
  SwaggerModule.setup('openapi', app, document, { ui: false });
  app.enableShutdownHooks();
  return app;
}
