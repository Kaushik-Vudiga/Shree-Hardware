# Antigravity Task — Validate Existing Hardware Platform Database (Do Not Recreate)

We already have a drafted Prisma/PostgreSQL database schema. Your task is to validate and review the existing files, not to generate a replacement schema from scratch.

## Source of truth

- `apps/api/prisma/schema.prisma`
- `apps/api/prisma7.config.ts`
- `database/post_migration_hardening.sql`
- `database/reference_seed.sql`
- `README.md`
- `DATABASE_REVIEW_REPORT.md`

The backend is NestJS + TypeScript, architecture is a modular monolith, and the ORM is Prisma 7.10.1 with PostgreSQL.

## Rules

1. Do not replace or regenerate `schema.prisma` from scratch.
2. Do not change the architecture from NestJS or Prisma 7.
3. Do not run `migrate reset`, `db push --force-reset`, or any destructive database command.
4. Do not connect to a production database.
5. Do not invent a DATABASE_URL. If there is no local development URL in `.env`, ask before connecting to any database. A placeholder local URL is sufficient for schema parsing/validation only if Prisma CLI requires the variable to be present.
6. Review the existing schema and make only targeted fixes for concrete validation failures or confirmed integrity defects. Explain each change.
7. Preserve future-ready location-aware inventory, SKU-level pricing, base/selling UOM conversions, wholesale tiers, GST snapshots, quotation versioning, payment idempotency, order snapshots, invoice charge snapshots, and ownership-safe foreign keys.

## Validation tasks

1. Inspect the existing schema and review report.
2. Verify installed Node, TypeScript, Prisma CLI, and Prisma Client versions. Keep `prisma` and `@prisma/client` aligned on 7.10.1; do not accidentally install Prisma 8.
3. Ensure the dependency entries are merged into the existing `apps/api/package.json`; `package.dependencies.json` is only a reference fragment, not a replacement package manifest.
4. Run `npx prisma@7.10.1 format --schema prisma/schema.prisma`.
5. Run `npx prisma@7.10.1 validate --schema prisma/schema.prisma`.
6. Run `npx prisma@7.10.1 generate --schema prisma/schema.prisma`.
7. Inspect the generated diff and explain any schema formatting changes.
8. Do not run a database migration until a local PostgreSQL database is explicitly configured and validation passes.
9. Once local PostgreSQL is available, inspect the generated baseline migration and verify every object referenced by `database/post_migration_hardening.sql` exists. Then apply the baseline migration and hardening SQL in a local development database only.
10. Check seed SQL after migrations and run it only in the local development database.

## Report back

Return:
- Exact versions detected.
- Exact command output/status for format, validate and generate.
- Any schema or SQL errors, with file and line numbers.
- Targeted fixes made, if any.
- Confirmation that no destructive command or production database was used.
- Remaining business-level invariants that need NestJS service tests.

Do not claim database validation succeeded unless the actual CLI commands have completed successfully.
