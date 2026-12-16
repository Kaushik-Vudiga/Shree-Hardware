# 5. Technology stack and engineering principles

| **Layer**      | **Target technology**                                            | **Notes**                                                                                                         |
|----------------|------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| Web app        | Next.js + React + TypeScript                                     | App Router; server rendering for public catalogue/SEO where useful; client components only for interactive areas. |
| Styling        | Tailwind CSS                                                     | Tokens and reusable components; avoid one-off styling drift.                                                      |
| Backend        | NestJS                                                           | Single API application using Nest modules; do not switch to standalone Express architecture.                      |
| Architecture   | Modular Monolith                                                 | One backend deployable; module boundaries are enforced by code ownership and imports.                             |
| Database       | PostgreSQL                                                       | Relational integrity, transactions, constraints and indexes.                                                      |
| ORM            | Prisma                                                           | Use the supplied schema draft after CLI validation; commit migrations and pin tool versions.                      |
| Authentication | Server-managed sessions                                          | Secure HttpOnly cookies; database-backed or appropriately managed session storage.                                |
| Payments       | Razorpay                                                         | Server-created orders, verified signatures/webhooks, idempotent processing.                                       |
| Media          | Cloudinary                                                       | Product image transformations; private documents require protected access patterns.                               |
| Motion         | CSS / selective Motion for React                                 | Purposeful animation; no GSAP or 3D in MVP.                                                                       |
| Frontend tests | Vitest + React Testing Library                                   | Component behaviour and business-adjacent UI tests.                                                               |
| Backend tests  | Nest testing utilities + Jest or approved compatible runner      | Unit and integration tests for services, guards and workflows.                                                    |
| E2E            | Playwright                                                       | Critical customer/admin journeys, cross-browser smoke tests.                                                      |
| Deployment     | Vercel for web; Node-capable hosting for API; managed PostgreSQL | Keep API and DB region close; use secrets manager and automated deployments.                                      |

## 5.1 Version policy

Do not write floating dependency ranges such as latest into the project plan. During Prompt 0, choose a mutually compatible stable version matrix for Node.js, package manager, Next.js, NestJS, Prisma, PostgreSQL and test tooling. Record exact versions in package manifests and the lockfile. Use the local pinned Prisma CLI for schema operations. The included database package currently labels its Prisma dependency target as 7.10.1; this is a draft target, not a guarantee that the current runtime/config combination is valid. Verify it by actually running format, validate, generate and migration commands.

## 5.2 Engineering rules

- Use strict TypeScript; avoid \`any\` except for tightly isolated adapters with justification.

- Controllers handle transport concerns; application services orchestrate use cases; domain rules live in the owning module.

- DTOs and shared contracts are explicit and validated. Do not expose Prisma models directly to frontend consumers.

- Do not create circular module dependencies. Use events/application interfaces for cross-module orchestration.

- Use decimal-safe money handling and explicit rounding rules.

- Prefer archive/deactivate for referenced catalogue/business records; preserve financial and stock history.

- Write tests alongside each feature; no phase is complete on code alone.



# 6. Modular Monolith architecture

A Modular Monolith is the best launch architecture here: a single deployable NestJS API with independently owned business modules and one PostgreSQL database. It avoids the operational burden of microservices while preserving boundaries that make later extraction possible if a real scaling or organizational need appears.

Browser / Mobile Web

\|

v

Next.js Web App

\|

\| HTTPS / JSON /api/v1

v

NestJS API (one deployable Modular Monolith)

\|

+-- Identity & Access

+-- Customers / Wholesale

+-- Catalogue / Pricing / Tax

+-- Inventory / Cart / Checkout

+-- Orders / Payments / Quotations

+-- Fulfilment / Returns / Notifications

+-- Audit / Content / Admin

\|

v

Prisma Data Access Layer

\|

v

PostgreSQL

External adapters:

Razorpay \| Cloudinary \| Email provider \| Monitoring/Error reporting

## 6.1 Module dependency rules

- Each module owns its tables and domain rules. Other modules may use its exported application service or contract; they must not reach into its internal repository.

- Avoid direct Prisma queries across module boundaries. Cross-module use cases should call an explicit service interface or publish an internal domain/application event.

- Keep payment provider calls inside the Payments adapter/service; keep tax logic in Tax; keep stock mutations in Inventory.

- Checkout orchestrates use cases but must not duplicate price, tax, inventory or payment rules.

- Keep integration/provider code at module edges, not embedded in controllers or frontend components.

- Use explicit transaction boundaries for operations that update more than one module-owned aggregate.

## 6.2 Suggested module structure

apps/api/src/

main.ts

app.module.ts

common/

auth/ guards/ decorators/ filters/ interceptors/

validation/ pagination/ money/ errors/

infrastructure/

database/ prisma/ config/ logging/ health/

storage/ payments/ messaging/

modules/

identity/

customers/

wholesale/

catalogue/

pricing/

promotions/

tax/

inventory/

cart/

checkout/

orders/

payments/

quotations/

fulfilment/

returns/

suppliers/

notifications/

audit/

content/



# 7. Repository and folder structure

hardware-commerce/

apps/

web/

src/

app/

(storefront)/

(account)/

admin/

api/ \# only if Next route handlers are needed as BFF

components/

features/

hooks/

lib/

styles/

public/

tests/

api/

src/

common/

infrastructure/

modules/

test/

prisma/

schema.prisma

migrations/

seed/

packages/

contracts/

config/

ui/

database/

reference/

operations/

docs/

product/

architecture/

adr/

api/

security/

runbooks/

release/

.github/

workflows/

.env.example

package.json

lockfile

README.md

Folder ownership notes

- apps/web/features groups UI by business capability; do not place all store logic in one giant component.

- apps/api/src/modules is the only location for business modules. Common contains technical cross-cutting infrastructure, not a dumping ground for business rules.

- packages/contracts contains DTO-facing types and schemas that may be consumed by both apps; it must not import NestJS or Prisma runtime internals.

- packages/ui contains accessible reusable UI primitives and tokens, not page-specific business workflows.

- docs/adr records important decisions such as session strategy, price calculation, stock reservation and payment recovery.

- database stores reference SQL and operational scripts; committed Prisma migrations remain with apps/api/prisma/migrations.



# 9. API standards and module contracts

| **Standard**             | **Implementation rule**                                                                                                                                  |
|--------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| Base path and versioning | Expose \`/api/v1\` for browser-facing and integration endpoints. Keep route names resource-oriented and stable.                                          |
| JSON contract            | Use consistent JSON response envelopes for success and errors; define a typed shared contract package. Never leak ORM models directly.                   |
| Validation               | Validate DTOs at the NestJS boundary. Validate identifiers, enums, decimal values, pagination limits, units, ownership and state transition permissions. |
| Pagination               | Use bounded page/limit or cursor pagination; define stable ordering and return pagination metadata.                                                      |
| Errors                   | Use a consistent error code, safe message, field details where appropriate and request/correlation ID. Do not expose stack traces or SQL.                |
| Authorization            | Enforce permissions in backend guards/policies and service ownership checks. Admin UI hiding is not authorization.                                       |
| Idempotency              | Use idempotency keys for checkout/payment-sensitive writes and dedupe webhook events by provider event/payment identifiers.                              |
| Transactions             | Use short database transactions for state changes. Never hold an open transaction while calling Razorpay, Cloudinary or email providers.                 |
| OpenAPI                  | Generate and maintain an OpenAPI document from NestJS DTOs/controllers; use it to review frontend-backend contracts.                                     |
| File handling            | Authorize upload intents and access; validate file type/size; keep private verification docs private; store provider IDs, not public secrets.            |

## 9.1 Example API surface (illustrative)

GET /api/v1/categories

GET /api/v1/products

GET /api/v1/products/:slug

POST /api/v1/auth/register

POST /api/v1/auth/login

POST /api/v1/auth/logout

GET /api/v1/me

POST /api/v1/wholesale/applications

GET /api/v1/wholesale/application

POST /api/v1/quotes

GET /api/v1/quotes/:quoteId

POST /api/v1/quotes/:quoteId/accept

GET /api/v1/cart

POST /api/v1/cart/items

PATCH /api/v1/cart/items/:itemId

POST /api/v1/checkout/preview

POST /api/v1/orders

GET /api/v1/orders/:orderId

POST /api/v1/payments/razorpay/order

POST /api/v1/payments/razorpay/webhook

POST /api/v1/returns

GET /api/v1/admin/orders

POST /api/v1/admin/inventory/adjustments

The final route map must be generated from the actual module design and OpenAPI document. Treat this list as an example contract outline, not a frozen implementation.



# 10. Security, privacy and payments

## 10.1 Authentication and sessions

- Store password hashes only; never store raw passwords or password-reset tokens.

- Use secure, HttpOnly cookies, a deliberate SameSite policy, TLS in production and session rotation after authentication/privilege changes.

- Protect cookie-authenticated state changes against CSRF; strictly configure CORS to known origins.

- Set session expiry, idle timeout and revocation semantics; revoke sessions on password reset and suspicious account events.

- Rate-limit login, registration, reset and other abuse-prone endpoints; return safe generic errors.

## 10.2 Authorization and data privacy

- Backend guards and service-level checks enforce role permissions and resource ownership.

- Wholesale documents are private; use access-controlled upload/download flows and least-privilege access.

- Validate file type, extension, MIME type and size; scan or quarantine where the hosting workflow supports it.

- Keep secrets in a host secret manager; rotate provider keys and never expose secret keys to the browser.

- Redact passwords, session cookies, payment signatures, provider secrets and unnecessary personal data from logs.

- Define retention, deletion and support access policies for customer data and uploaded verification documents.

## 10.3 Razorpay payment safety

- Create payment orders from the backend using the authoritative calculated amount and currency.

- Verify provider signatures on the server and verify webhook signatures using the configured webhook secret.

- Persist webhook events before applying side effects; deduplicate and process idempotently.

- Never trust only the browser callback as proof of payment.

- Never call Razorpay from inside a database transaction.

- Build explicit paths for failed, duplicate, delayed and out-of-order events and reconciliation.

- Use sandbox credentials and test accounts during development; live credentials only at approved production launch.



# 12. Environments, deployment and operations

## 12.1 Environments

| **Environment** | **Purpose**                                                 | **Rules**                                                                                               |
|-----------------|-------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Local           | Developer machine; local PostgreSQL and provider sandboxes. | Use .env ignored by Git; seed synthetic data only.                                                      |
| CI/test         | Automated tests, migration replay and builds.               | Ephemeral DB; no production secrets; deterministic test fixtures.                                       |
| Staging         | Production-like user acceptance and Razorpay sandbox.       | Separate database, storage and provider credentials; restrict staff access.                             |
| Production      | Live customer traffic and payments.                         | Managed secrets, backups, alerts, least-privilege DB credentials, migration approval and rollback plan. |

## 12.2 Deployment model

- Deploy Next.js web on Vercel if it fits the selected hosting/runtime needs.

- Deploy NestJS API to a Node-capable host with predictable runtime, health checks and controlled releases.

- Use managed PostgreSQL in a region close to the API; configure connection pooling and backups.

- Run migrations as an explicit release step before or as part of controlled deployment; never rely on application startup to run arbitrary migrations.

- Use separate environment variables/secrets for web, API, database, Razorpay, Cloudinary, email and monitoring.

- Add readiness/liveness checks, structured logs, request IDs, error reporting and alerts for payment/inventory exceptions.

## 12.3 Backup and recovery

Set recovery point and recovery time objectives in Phase 0 based on the business's acceptable loss/downtime. Enable automated PostgreSQL backups and point-in-time recovery if supported by the chosen provider. Perform a restore drill before launch and periodically thereafter. Store file/media recovery expectations separately from database backup policy.

## 12.4 Launch checklist

- Production domain, TLS, CORS, cookies and trusted origins verified.

- Production secrets stored in secret manager; no secrets in Git, logs or frontend bundle.

- Database migrations replayed and reviewed; backup and restore tested.

- Razorpay live merchant configuration and webhook secret verified in a controlled process.

- GST, HSN, invoice numbering, seller identity and applicable tax rules reviewed by accountant.

- Serviceable PIN codes, delivery fees, cut-offs and operations owner configured.

- Return/warranty/shipping/privacy/terms pages reviewed and published.

- Wholesale eligibility, document policy and admin permissions reviewed.

- Accessibility, performance, security and E2E release gates pass.

- Monitoring, alert contacts, support workflow and rollback plan ready.
