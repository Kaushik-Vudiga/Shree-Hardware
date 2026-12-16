import 'reflect-metadata';
import { Controller, Get, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import helmet from 'helmet';
import type { Health } from '@shree/contracts';
@Controller()
class HealthController {
  @Get('health') live(): Health {
    return { status: 'ok' };
  }
}
@Module({ controllers: [HealthController] })
class AppModule {}
export async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'], rawBody: true });
  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  return app;
}
