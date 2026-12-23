import { Global, Injectable, Module, type OnApplicationShutdown } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from './generated/prisma/client.js';
import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';
import { z } from 'zod';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
export const simulation =
  resolve(process.argv[1] ?? '') === fileURLToPath(new URL('./demo.js', import.meta.url));
function demoUrl() {
  if (process.env.NODE_ENV !== 'development' || process.env.SHREE_DEMO !== 'local-only')
    throw Error('Explicit development opt-in required');
  const url = parseEnv(
    readFileSync(new URL('../../../../.local/demo.env', import.meta.url), 'utf8'),
  ).DEMO_URL;
  if (
    !url ||
    !/^postgresql:\/\/shree_demo:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_demo$/.test(url)
  )
    throw Error('Isolated demo database required');
  return url;
}
const local =
  simulation || process.env.NODE_ENV === 'test'
    ? undefined
    : parseEnv(readFileSync(new URL('../../.env', import.meta.url), 'utf8'));
export const origin = simulation
  ? 'http://127.0.0.1:3100'
  : z
      .enum(['http://127.0.0.1:3000', 'http://localhost:3000'])
      .parse(
        process.env.NODE_ENV === 'test'
          ? 'http://127.0.0.1:3000'
          : (process.env.WEB_ORIGIN ?? local?.WEB_ORIGIN),
      );
const developmentUrl = () =>
  z
    .string()
    .regex(/^postgresql:\/\/shree_app:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_dev$/)
    .parse(local?.DATABASE_URL);
// Prisma can fan out relation queries within a single transaction. PostgreSQL's
// wire connection accepts one at a time. Each transaction has its own FIFO,
// including cleanup after rejection. Pool-level reads remain independent.
class OrderedPg extends PrismaPg {
  override async connect() {
    const adapter = await super.connect();
    const start = adapter.startTransaction.bind(adapter);
    adapter.startTransaction = async (level) => {
      const tx = await start(level);
      let tail = Promise.resolve();
      function queue<T>(run: () => Promise<T>) {
        const result = tail.then(run);
        tail = result.then(
          () => undefined,
          () => undefined,
        );
        return result;
      }
      return {
        provider: tx.provider,
        adapterName: tx.adapterName,
        options: tx.options,
        queryRaw: (q) => queue(() => tx.queryRaw(q)),
        executeRaw: (q) => queue(() => tx.executeRaw(q)),
        commit: () => queue(() => tx.commit()),
        rollback: () => queue(() => tx.rollback()),
        createSavepoint: tx.createSavepoint
          ? (name) => queue(() => tx.createSavepoint!(name))
          : undefined,
        releaseSavepoint: tx.releaseSavepoint
          ? (name) => queue(() => tx.releaseSavepoint!(name))
          : undefined,
        rollbackToSavepoint: tx.rollbackToSavepoint
          ? (name) => queue(() => tx.rollbackToSavepoint!(name))
          : undefined,
      };
    };
    return adapter;
  }
}
export type Tx = Prisma.TransactionClient;
@Injectable()
export class Database extends PrismaClient implements OnApplicationShutdown {
  constructor() {
    const url = simulation
      ? demoUrl()
      : process.env.NODE_ENV === 'test'
        ? z
            .string()
            .regex(/^postgresql:\/\/shree_test:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/)
            .parse(process.env.TEST_DATABASE_URL)
        : developmentUrl();
    super({
      adapter: new OrderedPg({
        connectionString: url,
        max: 10,
        connectionTimeoutMillis: 10000,
        idleTimeoutMillis: 30000,
      }),
    });
  }
  async onApplicationShutdown() {
    await this.$disconnect();
  }
}
@Global()
@Module({ providers: [Database], exports: [Database] })
export class DatabaseModule {}
