import { Global, Injectable, Module, type OnModuleDestroy } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/prisma/client.js';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { z } from 'zod';
const local = parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
export const origin = z
  .enum(['http://127.0.0.1:3000', 'http://localhost:3000'])
  .parse(process.env.WEB_ORIGIN ?? local.WEB_ORIGIN);
const connectionString = z
  .string()
  .regex(/^postgresql:\/\/shree_app:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_dev$/)
  .parse(local.DATABASE_URL);
export type Tx = Prisma.TransactionClient;
@Injectable()
export class Database extends PrismaClient implements OnModuleDestroy {
  constructor() {
    const url =
      process.env.NODE_ENV === 'test'
        ? z
            .string()
            .regex(/^postgresql:\/\/shree_test:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/)
            .parse(process.env.TEST_DATABASE_URL)
        : connectionString;
    super({
      adapter: new PrismaPg({
        connectionString: url,
        max: 10,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000,
      }),
    });
  }
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
@Global()
@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
