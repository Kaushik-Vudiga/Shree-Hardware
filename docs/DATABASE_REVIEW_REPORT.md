# Local database review supplement

Original review preserved. DB01/DB02 executed on Windows with Node 24.19.0 and TS 5.9.3. Local CLI from apps/api used ../../node_modules/.bin/prisma.cmd. Exit 0 for the following steps.

- `prisma -v` reported prisma and @prisma/client 7.10.1. Loaded Prisma config from prisma7.config.ts. The CLI uses MIGRATION_DATABASE_URL only for deployment. There is no fallback to runtime credentials.
- `prisma format` reported “Formatted prisma\schema.prisma in 239ms”. Whitespace plus ordering of Order compound unique and PaymentAttempt index only.
- `prisma validate` reported “The schema at prisma\schema.prisma is valid”.
- `prisma generate` reported “Generated Prisma Client (7.10.1) to .\src\generated\prisma in 1.60s”.
- `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/baseline.sql` produced 75 tables and 37 enums. Reviewed SQL was moved to 202612160001_init. Followed by reviewed SQL 202612160002_hardening. No db push, reset, shadow privileges or database creation rights for migrator. Use schema-to-schema diff on reviewed changes and replay on isolated databases.
- `node database/local.mjs migrate` ran migrate deploy for shree_hardware_dev and shree_hardware_test. Both reported “All migrations have been successfully applied.” Then reference_seed.sql and grants.sql. No bootstrap admin user or tax rates.
- `node database/local.mjs restore-test` reported “Restored and verified shree_restore_193c2d1ff38d”. Compares public table, migration and permission counts. Small local restore only. No PITR or production recovery claim.

## Additions after baseline

- 0003 adds single-use hashed password reset state and a fixed retail grant trigger.
- 0004 uses btree_gist to enforce non-overlapping prices, wholesale bands and tax periods. Adds uniqueness for adjustment keys and open applications. Check extension support before staging.
- 0005 implements per-customer order submission keys, calculation hash, NOT_REQUIRED payment status, and a partial index against multiple successful captures. Application services lock stock levels in ID order and maintain append-only ledgers.
- The operator script applies grants explicitly after migrations. Order snapshot rows, stock movements, financial transactions and audit entries have no runtime update/delete grant. The local classification sentinel is inactive and rate-free. No automatic migration at API boot.
- 0006 stores quote calculation digests and protects current versions. 0007 provides fiscal invoice sequencing. 0008 adds the optional RFQ destination with SET NULL on removal. 0009 adds authenticated private proof bytes with bounded storage and one local proof per application and document type. No source schema or reviewed SQL was edited.
- 2026-12-16 final recovery drill PASS. `npm run db:replay` created shree_replay_e3fe570dfbe8. All nine migrations ran in sequence and matched development migration checksums, columns and nullability, constraints, indexes and permission keys. Runtime privilege sample allowed order inserts, denied audit deletion and denied migration history access. Separate `npm run db:restore-test` verified shree_restore_c16ad30c3eb7. These are disposable local checks.
