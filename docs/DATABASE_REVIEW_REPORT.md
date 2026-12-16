# Local database review supplement

Original review preserved. DB01/DB02 executed on Windows with Node 24.19.0 and TS 5.9.3. Local CLI from apps/api used ../../node_modules/.bin/prisma.cmd. Exit 0 for the following steps.

- `prisma -v` reported prisma and @prisma/client 7.10.1. Loaded Prisma config from prisma7.config.ts. The CLI uses MIGRATION_DATABASE_URL only for deployment. There is no fallback to runtime credentials.
- `prisma format` reported “Formatted prisma\schema.prisma in 239ms”. Whitespace plus ordering of Order compound unique and PaymentAttempt index only.
- `prisma validate` reported “The schema at prisma\schema.prisma is valid”.
- `prisma generate` reported “Generated Prisma Client (7.10.1) to .\src\generated\prisma in 1.60s”.
- `prisma migrate diff --from-empty --to-schema prisma/schema.prisma --script --output prisma/baseline.sql` produced 75 tables and 37 enums. Reviewed SQL was moved to 202612160001_init. Followed by reviewed SQL 202612160002_hardening. No db push, reset, shadow privileges or database creation rights for migrator. Use schema-to-schema diff on reviewed changes and replay on isolated databases.
- `node database/local.mjs migrate` ran migrate deploy for shree_hardware_dev and shree_hardware_test. Both reported “All migrations have been successfully applied.” Then reference_seed.sql and grants.sql. No bootstrap admin user or tax rates.
- `node database/local.mjs restore-test` reported “Restored and verified shree_restore_193c2d1ff38d”. Compares public table, migration and permission counts. Small local restore only. No PITR or production recovery claim.
