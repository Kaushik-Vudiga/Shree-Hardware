import 'reflect-metadata';
import { Controller, Get, Module, ServiceUnavailableException } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DatabaseModule, Database } from './database.js';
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
@Module({ imports: [DatabaseModule], controllers: [HealthController] })
class AppModule {}
export async function bootstrap() {
  const app = await NestFactory.create(AppModule, { logger: ['error', 'warn'], rawBody: true });
  app.use(helmet());
  app.setGlobalPrefix('api/v1');
  app.enableShutdownHooks();
  return app;
}
