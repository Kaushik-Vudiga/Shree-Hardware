# Architecture decisions

- Owner authorization supersedes historical prompt zero and push gates. Preserve supplied files byte-for-byte. Master V2 governs over legacy artwork and examples. One seller, online, one local fulfillment location, approved wholesale only. No POS, pickup, credit, marketplace, AI or advanced campaigns.
- Node 24.19.0, npm 11.17.0 workspaces (installed together), TS 5.9.3 for decorator metadata, Next 16.5.2, React 19.3.1, Tailwind 4.3.5, Nest 12.7.1, Prisma CLI/client/adapter 7.10.1, pg 8.23.1, Docker 29.10.2 Compose 5.8.1 PostgreSQL 17.12 DB01 digest. Node test runner for compiled ESM integration, Playwright 1.66.0. Verify against lock and gates.
- apps/api Nest modular monolith. Each module owns its tables per reviewed model_catalog. Pass a transaction to exported use cases, keep external I/O outside. apps/web App Router consumes versioned API via shared contracts, UI tokens in packages/ui. Strict TS and lint in packages/config.
- Targets per §4.7 LCP 2.5s, INP 200ms, CLS 0.1 p75, WCAG 2.2 AA. Local catalogue target p95 below 500 ms at 20 results. DB01 RPO 15 min and RTO 2h proposed only.
- Reviewed schema lacks password reset, wishlist, window/cutoff, explicit zero-payment status, order submission key and fiscal counter despite V2. Introduce narrow additive migrations with tests as implemented. ProductVariant requires tax category. No production tax data inferred. Order exceptions span separate state columns. Historical source README and .env.example use a dummy localhost role example, never loaded.

- ESLint 9 compatible with Next plugins. Local scripts allow Prisma engines and Argon2, deny Scarf reporting.

- DB01 local-only setup uses explicit table grants and default sequence permissions, no runtime migration access. Restore target generated exclusively.

- Sessions use random token hashes, Argon2id, server permissions per request, no blanket role writes. DB trigger assigns retail. New reset table tracked separately. Same-origin proxy, no CORS.

- Local-only inactive DEV_UNCLASSIFIED sentinel has no HSN or rate. No tax inference. PostgreSQL GiST exclusions enforce half-open validity and tier bands. Decimal precision 50, INR rounded half up per line to 2 places. Cart locks serialize by owner. Inventory locks by level.

- Decorative generated workshop banner optimized by Next Image. Category glyphs where photography unavailable. No generated SKU photos. Distinct cart count from backend.

- Local review permits synthetic approval only, requires independent actor and reason. Status and ownership in approved account determine entitlement. Privilege changes revoke sessions. No public document storage.

- See PAYMENTS.md. No live provider or guessed settlement settings. Nine migrations and local fixture seed, with development labels. Next consumes a non-committing eligibility preview.

- Only tests and the isolated simulation supply settlement policies. Quotation and cart orders share the same settlement implementation. Quotation issue queues an outbox event. No provider calls during settlement.

- Invoice counter and invoice written atomically with separate delivery tax lines. No seller or fiscal year assumed. Whole-order local shipments only, matched to committed inventory. Paid gross counts only non-cancelled INR PAID orders.

- Serialize claims and financial holds by order. Require one matching INR capture and reserve pending funds. Inspection never changes stock automatically.

- Server policy injection only. Read, review and refund permissions are separate.

- Tie RFQ to an owned address. Bind send to server totals, version and terms. Browser policy installed solely in test/browser.ts.

- No public document routing. Encrypted DB payload, metadata-free PNG only. Both wholesale permissions and independent reviewer required.

- Keep immediate in-app messages and minimal outbound references in one transaction. Lease outbound events before adapter I/O and reuse a stable key.

- Only the original customer can cancel before payment initiation. The conditional payment claim competes with cancellation. main.ts polls 50 due holds every 30 seconds.

- Calendar dates inclusive in Asia/Kolkata based on order creation. Gross includes tax and delivery on paid non-cancelled online INR orders only. Exports contain numeric aggregates and ISO dates. Dashboard labels queue limits. Retain the detected Next-generated workspace instructions.

- Only test policies opt into net retail coupon rules. See PAYMENTS.md for rounding and eligibility.

- A timeout retains the processing hold. Further attempts only reconcile. Authenticated result is an adapter contract. No public status setter or live adapter.
- axe Playwright 4.14.1 checks selected WCAG A/AA rules. Names derive from visible text. Replay uses a fresh random local database without overwriting or deleting any database.
- The FR-18 lookup route requires both payment permissions. Strip initiation capability before entering shared settlement logic. Commit an audit of attempts before lookup and lock the order again before applying results. Reject concurrent checks in process and deduplicate ledger writes in PostgreSQL. No schema change.
- Separate payments.read from orders.read for staff return balances and the refund queue. No provider references, account identifiers or full payment records in the queue. Tests use one rejected claim, one definitively failed partial refund, and one lookup after an interrupted initiation.

## Phase 3 · isolated manual simulation

- Separate executable and Nest root. Both the dedicated entry and explicit development opt-in are required. Demo runtime credentials are read only from ignored .local/demo.env. API requires shree_demo on the local demonstration database with no CONNECT on dev or test. No migration changes. Next development uses 3100/4100 with separate cookie names. Ordinary builds leave demo controls hidden and never register the simulation controller.
- Reuse the reviewed RAZORPAY enum for offline payment rows only inside the isolated DB. Demo order numbers begin DM-. All references and signatures are local, with sandbox calls blocked. Staff verification of an uncertain sample replays the same deterministic event. Simulated initiation and status lookup are separate. Staff issue a test snapshot before refund. No commercial invoice, paid provider or external dispatch.

- Keep quick RFQ submission on /wholesale. Custom requests copy the cart into a local draft. Only validated sales units and quantities go to the server. RFQ requests with a page parameter return 20 rows and a continuation flag. Existing unpaged clients retain the bounded array shape. Expiry, revision and conversion lock the same request before changing a version. Expired requests return to staff review.
- FR-07 proof access has a third permission in database/local-only.sql. Versioned envelopes use the existing opaque storage key. Application runtime grants stay read and insert only. See PRIVATE_PROOFS.md.
- Wishlist is an account UI requirement in the master route inventory. The FR-05 comment in migration 0010 refers to cart integration. The reviewed schema had no saved-product relation. Added an isolated membership table keyed by user and product. Archived products are omitted and price, stock and tiers remain live. No changes to the original package.
- FR-06 lock the selling unit, compare the expected amount and split one open retail period. Refuse backdating, conflicting schedules and tax-inclusive conversion. Pricing reads and writes use separate permissions. Basic retail coupons are catalogue-wide and non-stackable. Freeze codes and used discount terms. Pauses require a matching revision and checkout revalidates in its serializable transaction.
- FR-10/15/20/22. Server order history pages filter before pagination. Stock alerts use a repeatable-read snapshot of available stock at the online location, comparing each SKU to its configured reorder level. Notify staff with relevant permissions inside the source transaction. Recheck the recipient and current permission on read. Keep operational messages separate from customer notifications and external dispatch.

- FR-20/21. Support searches use exact account UUID and status. Keep emails, phone numbers, addresses, credentials and document data out of directory payloads and query strings. Audit each successful detail fetch in its transaction and disable link prefetch. No account mutation or password override.

- FR-15/18. Keep historical order and attempt states intact. Derive a consistent payment label, giving review priority. Staff returns page queries 20 rows plus one, independent of order filters. Refund fields still require payments.read.
- FR-22 and DB01. An expired fifth dispatch lease needs manual review. Preserve concurrent independent transactions while queuing statements on each pg client via the Prisma driver interface. Restore checks temporarily assume the runtime role in a read-only transaction, without granting the app access to the restored database.

- FR-04/20. Smoke uses an explicit permission list in DEMO_SMOKE, never ADMIN. It requires the demo entry point, a recent assignment, and the migrator's session advisory lock in this database. Access fails closed on disconnect, even without final cleanup. First-admin rehearsal uses the same transaction and rolls it back.

- FR-14/18. A signed event without a matching provider order remains retryable. Persist a matched exception once as FAILED with a processing timestamp, emit a staff alert and require intervention. The isolated sample subtracts earlier held and paid amounts from cumulative rounded line value. Production allocation stays unset.

- FR-13/15/20. Confirmation is an authenticated server view of the existing order. Only verified paid or no-payment-required fulfillment states receive success messaging. The search router uses a fixed allowlist and current permissions to select an existing protected destination. Support and policies expose self-service navigation and unpublished states until content is approved.

- FR-04 and DB01. Test and demo database selection must not eagerly load ordinary application credentials. Restrict the browser API and offline capture process to the test URL. Only operator-side fixture setup and the integration harness use the migrator URL.

### Phase 5 · FR-14/18/20 payment exceptions

One row per failed capture, including unmatched events, plus review attempts without a corresponding failed capture. IST dates cover receipt or attempt update. Return only validated projections and masked suffixes. Detail reads use payment.review audit entries. No prefetch, settlement or resend.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Use append-only versions per topic and code. Require a matching base version under transaction lock and one separate reviewer per latest revision. Date-only proposals use IST calendar days and an exclusive end. Keep historical invoices and commercial policy interfaces independent.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

Use the application ID across queues. Preserve the combined route. Reinstatement requires approved history and an active user. With proof keys enabled the operator needs proof access and the original approver must have reviewed the sealed proof. Account updatedAt guards repeat decisions. Tier writes lock the sales unit and require the latest row ID after first publication. Scheduled replacement ends current tiers at the new start.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

Use existing owner and primary constraints. Product row lock and ordered ID comparison guard whole-gallery replacement. Accept only known views and nonempty alt text. SKU additions use the existing validated publication path and DEV_UNCLASSIFIED. Existing conversions remain immutable.

### Phase 5 · FR-04/12/20/21/22 · Account security

Verify Argon2 credentials outside the transaction. Lock the user, recheck current session, active user and prior hash inside it. Use user-first ordering for reset issue and consumption too. Change revokes all sessions and outstanding resets, followed by fresh login. Shipping and billing choices are independent and serialized per user.

### Phase 5 · FR-10/18/20 · Inventory and return queues

Use inclusive IST calendar filters, ordered timestamp + ID pagination and parameterized exact UUID reference lookup. Retain legacy stock endpoints. Financial staff need orders.read to see return and order identifiers.

### Phase 5 · FR-06/20/21 · Promotion usage

Display redemptions including those on subsequently cancelled orders. Existing promotion validity, allocation, activation and limit logic unchanged. Show order references only with orders.read and changes only with audit.read.


### Phase 6 · FR-06/20 · Coupon verification

Separate the tested mobile coupon assertions from the interrupted reporting edits.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

Historical rows stay unknown. Placed value includes cancelled and unpaid orders. Paid rankings use saved lines, cash events use successful ledger entries and their own timestamps. No settlement assertion.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

Stop scheduling and drain current sweeps before disconnecting the database. Keep process times separate from database-wide counts.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

No user-triggered reconciliation writes or merchant transport. Definitive evidence is required. Stop before test delivery in the interruption drill, recover only after an expired lease.


### Phase 6 · FR-20 · Mobile staff navigation

The previous fragment target could survive client navigation, obscuring reports. Keep one server permission filter for both presentations.


### Phase 6 · FR-09–22 · Financial restore and measurements

Use new databases with PUBLIC revoked, one source-only failure fixture, read-only service projections and rolled-back scale probes.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Use independent synthetic staff identities under the existing short-lived DEMO_SMOKE lease. Check assignment removal and lost access before browser shutdown.

### Phase 7 · FR-01–22 · Intake and acceptance

Keep original V2 behavior as the scope boundary. Financial provider configuration and all real data collection remain disabled.

### Phase 7 · FR-01/02 · Catalogue filters

Retail filters ignore private tiers. Compare minimum order quantity in base units against unreserved stock at the one online location. Use a single repeatable-read snapshot and parameterized SQL before pagination.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

Serialize publication and hierarchy writes with a transaction advisory lock. Compare millisecond revisions on edit and archive. Preserve archived catalogue and historical order access. Mask return numbers in staff.refund independently of staff.payment.

### Phase 7 · FR-06/08 · Future price cancellation

Serialize on selling unit. Keep cancelled amounts and periods. Install equivalent GiST exclusions on live records before retiring prior indexes inside one transaction. Restrict the additional update to cancelled_at and guard with database clock. No deletion or silent price rewrite.

### Phase 7 · FR-04/20 · Identity and permanent staff

Keep the route IP guard first. Charge one 60-second, eight-attempt bucket per normalized principal and action before costly login hashing. A database function deletes up to eight expired unrelated rows with SKIP LOCKED and increments atomically. The runtime has no bucket access or verified user insert/update privilege. Only synthetic tests inject a verification sender outside the transaction.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Latest endorsed version per code applies to conflict checks only. Proposals never activate serviceability. Authenticated adapters supply evidence outside transactions. An accepted receipt completes dispatch without proving delivery. Financial comparison records an audit observation only.

## Phase 7 recovery · 21 December 2026

Featured membership and active brand assignment remain server-controlled. Quotation comparisons use stored version snapshots. Browser directory tests wait for the submitted filter URL so accumulated synthetic rows do not affect record selection. No schema or provider activation changes were made during handoff recovery.
