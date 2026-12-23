# Open issues

Development and test only. The original requirements, reviewed package and references remain authoritative. See master §15.1 and TASKS.md.

## Blocked by configuration or signoff

- No seller identity, approved tax/HSN rates, invoice numbering policy, delivery areas/windows, inventory hold duration, wholesale proof and pricing rules, merchant keys, notification service or signed returns policy. Normal checkout and offer issue/acceptance fail closed. Synthetic policies are confined to tests and the opt-in local demo.
- Registration is local with unverified email. Local wholesale approval without proof is for synthetic accounts only. Real proof ingestion, secure reset delivery, product media uploads, real payments and external messages are disabled. No production secret or hosting configuration. No live accounting or disbursement claims.
- No owner-supplied licensed catalogue images. Decorative banner and category glyphs serve as temporary visuals. Original boards may show conflicting branding, totals, policies or pickup.

## Implementation limits

- Only one captured INR attempt and one line per return request. Repeated refund resolution cannot resubmit an uncertain initiation. No real adapter, provider authentication of refund results, failed-refund repair, credit note or stock disposition. No paid cancellation or partial shipment path.
- Order cancellation before payment leaves the order payment enum PENDING while the order and attempt show cancellation. The staff and customer views now distinguish verification required, failed and closed unpaid. Inspect attempt and order columns together. Late captures require intervention. The expiry sweep is tested directly, timer cadence is unverified. Quote expiry checked on access and swept in batches of 50. Timer cadence under sustained backlog remains unverified. Old RFQs with no address need resubmission.
- Document intake limited to small synthetic registration PNGs with ephemeral keys. Prior test-process images become unreadable by design. Key rotation and retention evaluation have no authorized persistent operator or automated deletion job. See PRIVATE_PROOFS.md. Local outbox has no external adapter or scheduler. Older quote events lack notice IDs.
- Dashboard queues and analytics are partial. Operational alerts are in-app only. Stock alerts count online levels, including archived SKUs with stored inventory records. No financial settlement report. Coupons support one catalogue-wide code per promotion, no stacking or scoped campaigns. No retail schedule cancellation interface. Verification links, published legal terms, a real support channel and multiple operational screens remain. See ENGINEERING_AUDIT.md for ranked findings. See TASKS.md.
- Prisma transaction commands are serialized at the driver boundary. Re-test adapter compatibility before upgrading either pg or Prisma. ESLint 9 is deprecated. Production dependency and security posture requires separate review.
- Browser coverage includes Chrome and a separate Edge run, both Chromium-based. Accessibility automation covers selected states. Screen readers, zoom, cross-browser matrix, p75 Core Web Vitals, penetration review, DBeaver, external providers and production recovery targets have no passing evidence. Local restore compares counts, bounded record fingerprints and selected runtime reads. The restored dev snapshot lacked orders.
- Each automated run leaves synthetic test accounts and events. Replays and restores create private local databases intentionally. Stop test servers before rerunning and avoid concurrent test suites. Do not delete or reset the local volume.
- Refund lookup is disabled without server injection. FAILED entries require manual review. One process rejects overlapping checks per refund. Across replicas, order locks and terminal-state checks prevent duplicate ledger writes but multiple reads are possible.

- Simulation only. Staff verify uncertain sample payments before stock expiry. Demo invoices are downloadable text without tax validity. Demo prorating now rounds down cumulatively. Zero-paise claims are blocked and require review. No commercial allocation is approved. No credit note, delivery refund or automatic restock. Automated demo smoke consumes fixture stock. An interrupted runner may leave an inert DEMO_SMOKE row. The API requires its live database lease and a grant younger than ten minutes. Check for older manual or pre-fix ADMIN grants separately.

- FR-20. Directory is read-only. It requires the customer's full account ID for targeted search. Only the ten newest orders and wholesale status are shown to suitably authorized staff.

- Operator test fixtures and application servers still share a local operating-system identity. Separate database connections and process environment checks do not replace filesystem isolation. See ENGINEERING_AUDIT.md.

### Phase 5 · FR-14/18/20 payment exceptions

Review shows the newest reservation for a linked attempt. Missing or inconclusive evidence stays under REVIEW. Multiple distinct failed events on one attempt remain distinct. Provider lookup, grouping and disposition are unresolved.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Shape checks cannot validate a real GST registration, combine tax components, check SKU references or resolve cross-code period conflicts. Never put credentials or real customer information into proposal text. Production activation remains BLOCKED.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

No real verification, re-verification or scheduled-tier cancellation. Historical evidence is limited to decisions recorded in this system. Related orders and requests capped at ten each, decision history at twenty. Legacy combined list is a shortcut only.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

Product placeholders only. No licensed product photography, Cloudinary credentials, variant imagery, archive recovery, category editing, bulk imports, in-place variant conversions or approved product tax assignment. Archive view covers products with active category/default unit. Product lists still limit category choices to 100.

### Phase 5 · FR-04/12/20/21/22 · Account security

Session overview is aggregate only. No device fingerprints, external reset delivery, email verification or MFA. A default controls address ordering, never overrides an explicit checkout selection or splits billing snapshots.

### Phase 5 · FR-10/18/20 · Inventory and return queues

No customer contact data or private notes in the new timeline. Only latest 20 return transitions shown. No paid cancellations, automatic restocking, retries of failed refunds or provider calls.

### Phase 5 · FR-06/20/21 · Promotion usage

Product and category scopes require allocation, tax and cancellation decisions. This queue remains limited to supported catalogue-wide retail coupons. Last 20 changes only.


### Phase 6 · FR-06/20 · Coupon verification

Ordinary activation still needs approved settlement policy. No live transactions.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

Multi-category rows are unattributed. Each report request has its own snapshot. Current statuses and inventory are not historical reconstructions.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

Local timers reset on restart. No distributed health history, merchant polling, refund transfers or external sends.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

No proof of exactly-once external sends after ambiguous transport. Provider IDs still need update grants for initial binding. Verify them with merchant evidence before live resolution.


### Phase 6 · FR-20 · Mobile staff navigation

Android, iOS, screen reader and high zoom matrix incomplete.


### Phase 6 · FR-09–22 · Financial restore and measurements

Off-host recovery, key escrow, PITR and full HTTP cutover still require infrastructure. Demo setup is separate.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

The demo writes synthetic records and consumes sample stock. Never reuse its policies for live operations.

### Phase 7 · FR-01–22 · Intake and acceptance

Public browse does not yet filter by price, stock, brand or specification. Future price changes currently block further scheduling.

### Phase 7 · FR-01/02 · Catalogue filters

Exact text brand and attribute matching still needs a discoverable facet picker. Large-catalogue query plans and tied sort pagination need validation.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

Parent choices still use the first 100 published categories. Gallery replacement uses its own expected IDs. SKU terms remain append-only.

### Phase 7 · FR-06/08 · Future price cancellation

Cancellation then creation are separate audited actions. Additional provider pricing, large schedule lists and near-boundary contention need validation. Replay and recovery required after the final schema change.

### Phase 7 · FR-04/20 · Identity and permanent staff

The database adds a write per admitted attempt and contention on popular accounts. Digests are pseudonymous. Idle rows persist until traffic resumes. A database outage prevents login. Registration success remains distinguishable. Proxy limits, edge abuse protection, sender, recovery and staff role policy remain unresolved.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Synthetic loopback connection loss before claim, interruption after claim, two recovery children and concurrent poison exhaustion passed. No PostgreSQL server shutdown or external exactly-once guarantee. A real transport and production load results remain unavailable.

## Phase 7 recovery · 21 December 2026

The Edge directory regression initially timed out after a navigation and form submission raced. The test now waits for headings and the filtered URL, and final Chrome and Edge runs passed. Phase 8 adversarial security and operational testing remains open. Live providers, policy publication and production approval remain blocked.

## Phase 8 · Slice 1 findings (21 December 2026)

- **Catalogue search escaping defect (resolved 21 December 2026):** `apps/api/src/modules/catalogue.ts` lines 108 (`brands`) and 261 (`manageCategories`) previously contained corrupted `replace(/[\\%_]/g, ...)` strings (`'\\  units() {'` and `'\\  createCategory(actor:'`). Restored to `'\\$&'` and covered with literal `\`, `%`, and `_` regression tests in `apps/api/test/catalogue-escape.integration.ts`.
- **Registration duplicate-email response (`FR-04.10`):** Duplicate email registration continues to return `409 Conflict` while new registration returns `201`. Changing to a neutral response requires an authorized outbound email sender to notify existing account owners securely.
- **Remaining identity/edge controls:** Operator MFA, trusted reverse-proxy IP throttling, idle `auth_windows` retention cleanup, and distributed saturation testing remain open pending owner decisions and deployment architecture.
- **Reset-request direct service:** `Identity.requestReset` now normalizes email casing and keeps `503` when no sender is configured; `POST /auth/reset` still enforces single-use token deletion and `401` on unknown, expired, or suspended accounts.

## Phase 8 · Slice 2 unresolved financial risks (21 December 2026)

- **No authorized live payment/refund provider:** All settlement, merchant order creation, webhook verification, and refund lookup paths remain disabled by default (`503`) pending owner approval and authorized sandbox credentials.
- **Commercial policies unapproved:** Real GST/HSN classification, inclusive vs exclusive tax rounding, delivery serviceability/fees/windows, coupon scope/restoration after cancellation, paid cancellation, partial fulfillment, credit notes, and return restocking policies require owner/accountant decisions before activation.
- **Cross-replica in-flight refund checks:** `RefundSettlement.active` Set prevents overlapping `lookupOnly` calls within one process; across multiple replicas, database order locks and terminal-state checks prevent duplicate ledger writes, though duplicate read-only provider lookups remain possible.
- **Integration test concurrency note:** `npm run integration` now runs test files with `--test-concurrency=1` so files that temporarily populate `delivery_zones` cannot interfere with `commerce.integration.ts`'s `UNCONFIGURED` assertion. Concurrency inside each test (including forked OS processes and `Promise.all` DB races) remains active.

## Phase 8 · Slice 3 operational & concurrency notes (21 December 2026)

- **`SERIALIZABLE` contention retries:** Under simultaneous checkout bursts for the same SKU, PostgreSQL `SERIALIZABLE` isolation safely prevents overselling by aborting conflicting snapshots (`409` / `P2034`), even when remaining stock could serve a second buyer. Clients must retry against a refreshed checkout preview.
- **Process-local worker diagnostics & host clock assumptions:** `ExpiryLoop` `lastSuccess`/`lastFailure`/`completed`/`failed` snapshots live in process memory (resetting on restart), and `Dispatch.deliver()` lease expiry computes `availableAt` with the worker host clock (`new Date()`). Multi-node deployment requires NTP synchronization and centralized monitoring/alerting.
- **No external outbox delivery guarantee:** `PROCESSED` in `notification_outbox` records adapter acceptance only; outbound adapters remain disabled and no real messages are sent.

## Phase 8 · Slice 4 remaining DB & proof-key risks (21 December 2026)

- **Key custody & lifecycle metadata (`FR-07.06`, `FR-07.07`):** `proof-keys.ts` operates on an in-memory `KeyRing` without persistent KMS integration, automatic key expiry timestamps, or automated proof retention/erasure jobs. Real business document collection remains disabled pending owner policy and authorized key escrow.
- **No production DB TLS / off-host isolation yet:** Local PostgreSQL 17 binds to loopback `127.0.0.1:5432` with separate roles/databases. Production requires TLS, managed secrets rotation, off-host backups, and owner-approved RTO/RPO drills.
- **Remaining 6 table-level `UPDATE` grants:** `cart_items`, `categories`, `customer_addresses`, `customer_profiles`, `password_resets`, and `products` retain table-level `UPDATE` as general mutable tables. `variant_sales_units` retains minimal `UPDATE (updated_at)` solely so `SELECT ... FOR UPDATE` succeeds in pricing/schedule transactions while keeping SKU/unit/factor/active columns immutable.
- **Recovery drills:** `npm run db:replay` passed after the `grants.sql` tightening; `db:restore-test` and `db:financial-drill` remain scheduled for final Slice 5 verification.

## Phase 8 · Slice 5 final operational & launch blockers (21 December 2026)

- **11 legacy Slice 1 test stub orders in `shree_hardware_test`:** Early runs of `apps/api/test/security.integration.ts` inserted bare `orderA` rows (`calculation_hash = repeat('a', 64)`, no `order_items`), causing direct `npm run db:financial-drill` to report `orders: 11` (all other 7 invariant groups = `0`). `security.integration.ts` is now fixed to attach a reconciled `100.00` `order_items` row for future runs; the 11 historical stub rows were intentionally left untouched in `shree_hardware_test` pending explicit owner approval if direct drill cleanup is desired. Full drill passed `83/83` tables / `0` violations on a disposable clone.
- **Production config layer:** `apps/api/src/database.ts` enforces loopback `127.0.0.1` URLs and `WEB_ORIGIN` (`localhost:3000`/`127.0.0.1:3000`), failing closed outside local dev/test/demo. Production hosting requires a separately reviewed TLS/proxy/secret-manager configuration change.
- **Browser e2e / demo smoke in Slice 5:** Not rerun (zero web UI changes across Phase 8); rerun full Chromium + Edge + demo smoke before any UI release or staging promotion.
- **Remaining launch blockers:** Real payment/refund/webhook adapters, outbound email/SMS senders, Cloudinary media pipeline, KMS-backed proof key custody/expiry/erasure, approved GST/HSN/delivery/invoice/return/cancellation policies, operator MFA, trusted proxy IP limits, off-host PITR/backups, load tests, penetration test, manual accessibility audit, and written owner launch approval.

## Phase 9 · Slice 1 observations (22 December 2026)

- **`Catalogue.categories()` `take: 100` cap confirmed:** `shree_hardware_test` has 355 accumulated active categories, so new unprefixed `'Hand tools test-*'` fixtures fall past row 100 (row 238). `e2e/shop.spec.mjs` now prefixes its fixture with `'000 '` to keep it visible without touching backend code or resetting the database; real pagination/facet discovery belongs in Phase 9 Slice 2 / Slice 7.
- **Storefront sub-nav & UUID fixture labels (`home-768.png`, `home-1440.png`):** Long accumulated UUID fixture category names wrap awkwardly in the category grid and clip horizontally inside the `overflow-x: auto` header sub-nav (tracked for Slice 2 navigation/catalogue refinement).
- **Admin minor formatting note (`admin-nav-*.png`):** `Latest orders` displays UUID order numbers and integer amounts without trailing `.00` in some views (tracked for Slice 7 admin polish).
- **Edge & non-Chromium browsers in Slice 1:** `npm run e2e` ran on Chrome only in Slice 1; rerun Edge (`SHREE_BROWSER=edge`) and cross-browser/manual assistive-tech checks in Slice 8.
- **Integration suite sequencing note:** `npm run integration` (49/49) ran prior to the client-only `ConfirmDialog`/`Drawer` unmount tweak in `packages/ui/client.tsx` (backend/API/DB untouched).

## Phase 9 · Slice 2 findings & remaining limitations (23 December 2026)

- **`GET /api/v1/categories` `take: 100` cap (backend unchanged):** Read-only audit confirmed `Catalogue.categories()` returns at most 100 active rows (`displayOrder ASC, name ASC`) with no public pagination, total count, or `GET /api/v1/categories/:slug` endpoint (`shree_hardware_test` currently has 358 active categories; `dev`/`demo` have 6). Without silently expanding Slice 2 into backend work, the storefront now transparently surfaces this limit in the Category drawer, homepage category note, and `/search` `Category` selector whenever `categories.length >= 100`. Real server-side pagination/search for >100 live categories requires an approved backend API slice.
- **No public `GET /api/v1/brands` endpoint:** Homepage brand chips derive solely from brands present on currently displayed featured/latest products (`"From currently shown items"`). Full brand directory discovery requires a public brands API endpoint.
- **Placeholder SVG backdrop contrast:** `/placeholders/front.svg` contains a slightly darker baked-in background than `--elevated` (cosmetic; replaced when licensed product photography arrives).
- **Header sub-nav clipping resolved:** Replaced `overflow-x: auto` clipping with the accessible `Categories` `<Drawer>` and responsive quick links (`max-width: 18ch`, hidden cleanly at `<= 1023px`).
- **Integration suite & cross-browser note:** `npm run integration` (49/49) ran prior to the final frontend-only fixes in `filter-panel.tsx`, `catalogue.tsx`, `styles.css`, and `e2e/shop.spec.mjs`; `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 3 limitations & observations (23 December 2026)

- **No public numeric stock count:** Storefront APIs return boolean `u.available` (`stock >= minimum * factor`) rather than an exact stock integer, so quantity controls enforce server-supplied `minimum` and `step` with `BigInt` precision while relying on server validation (`POST /cart/items` and cart warnings) for maximum available stock.
- **Placeholder media only:** Product galleries support up to 3 bundled local SVG views (`front`, `side`, `detail`) with no external CDN/Cloudinary uploads or licensed photography yet.
- **Related products scope:** `More in {category}` queries `GET /api/v1/products?category=<categorySlug>` (same active category, excluding the current product, max 4 cards); no behavioral or cross-category recommendation API exists.
- **Wholesale eligibility message nuance:** Public `Product` payloads return `tiers` strictly for active approved wholesale buyers and `[]` for everyone else, so the UI shows a neutral wholesale link rather than distinguishing retail vs pending wholesale applications.
- **Cross-browser verification:** `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 4 limitations & observations (23 December 2026)

- **`Basket` API omits product image, slug, minimum, and step:** Cart lines display a uniform honest package placeholder icon (`Package`) and use `step='1'` for nudge buttons while allowing decimal input (`min="0.000001" step="any"`) validated server-side. Enriching cart rows with product links/thumbnails/unit constraints requires an approved contract/API slice.
- **No live checkout/payment/delivery rules in ordinary environment:** Cart displays `"Checkout unavailable"` (disabled) and honest `"Calculated at delivery review"` rows until approved delivery, tax, and Razorpay settlement policies are enabled by the owner.
- **Zero-total browser E2E note:** Zero-total coupon order confirmation (`NOT_REQUIRED`, `CONFIRMED`, 0 `PaymentAttempt` rows) is verified against PostgreSQL in `apps/api/test/financial.integration.ts`; browser E2E cannot activate coupons while settlement policy remains disabled.
- **Cross-browser & integration sequencing note:** `npm run integration` (49/49) ran prior to the final CSS-only micro-polish in `styles.css`; `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 5 limitations & deferred items (23 December 2026)

- **`OrderSummary` API omits fulfilment/shipment status:** `/account/orders` displays `Order` and `Payment` `StatusPill`s and honestly directs customers to order details for fulfilment/tracking (all three pills — `Order`, `Payment`, `Fulfilment` — render on `/account/orders/[id]`). Adding fulfilment status to the order list requires an approved contract/API change.
- **No external email verification or password reset delivery:** Profile displays `Email unverified` when `emailVerified` is `false` and notes verification delivery is disabled in local mode.
- **Read-only session summary:** `/account/profile` shows current session start/expiry and count of other active sessions (`SessionSummary`); per-device session list/fingerprints are not supported by the API.
- **Integration & cross-browser note:** `npm run integration` (49/49) ran prior to the 1-line `key` fix in `order-filters.tsx` (backend/API/DB untouched); `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 6 findings & deferred items (23 December 2026)

- **Customer wholesale API omits `reviewNotes`, `submittedAt`, and `reviewedAt`:** `GET /api/v1/wholesale` exposes review notes and submission/review timestamps to staff only, so the customer UI honestly omits rejection reasons, approval timelines, and review criteria.
- **No separate wholesale catalogue endpoint:** Approved active wholesale buyers view quantity pricing tiers directly on `/products/[slug]` (hidden for guests, retail customers, and unapproved applicants).
- **`GET /api/v1/rfqs` `40`-row cap without `page`:** `/wholesale` surfaces an honest notice whenever `rfqs.length >= 40` directing buyers to paginated `/wholesale/quotations`.
- **Single-RFQ revision comparison only:** Tabular `Compare quotation versions` compares revisions of the same RFQ (identical items, quantities, and selling units) using exact server decimal strings (`₹96`, `₹288`, `₹292`, `₹295.03`); cross-RFQ comparison and best-price rankings are not supported or invented.
- **Minor copy & test notes:** `composer.tsx` renders `1 wholesale tier(s) configured` (cosmetic). `backlog.ts` can fail when active reservations left by an earlier suite expire mid-flight (`backlog.js:99` observed in Slice 6 Run 1; resolved immediately on rerun with 49/49 PASS and zero code/DB changes). `REJECTED`/`WITHDRAWN`/`SUSPENDED`/`EXPIRED`/API-error banners and `RFQ_LIST_CAP` notice lack fault-injected browser E2E coverage; `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 7 findings & deferred items (23 December 2026)

- **Admin trailing-zero currency formatting (resolved 23 December 2026):** Dashboard `Latest orders`, `Indicators`, `SalesChart`, `ActivityReport`, `Orders`, `Refunds`, and `Promotions` now use display-only `formatMoney()` from `apps/web/src/lib/quantity.ts` (zero arithmetic). Order numbers remain raw server-issued `SH-<uuid>` strings.
- **`QueueOrder` omits `createdAt`:** `/admin` `Latest orders` and `/admin/orders` intentionally omit order creation timestamps because `QueueOrder` in `@shree/contracts` excludes `createdAt`.
- **Bounded list counts without totals:** `admin/inventory`, `admin/audit`, and `admin/wholesale` use `more`-based or first-50/latest-40 windows with honest copy rather than invented totals; `admin/products` and `admin/categories` still rely on `GET /api/v1/categories`'s `take: 100` cap (now surfaced via `Alert` when `length >= 100`).
- **Verification notes:** `npm run integration` (49/49) ran prior to the frontend-only `audit/page.tsx` span join and `.admin-filters` CSS flex-wrap tweak (backend/API/DB untouched). Dashboard partial-failure `Alert` fallbacks were not fault-injected in browser E2E. `SHREE_BROWSER=edge`, Firefox, WebKit, and manual screen-reader checks remain scheduled for Slice 8.

## Phase 9 · Slice 8 cross-browser & accessibility findings (24 December 2026)

- **WebKit `Drawer` `Escape` focus restoration (resolved 24 December 2026):** WebKit does not move `document.activeElement` to a clicked `<button>`, leaving it on `document.body`. Added optional `returnFocusRef` on `Drawer` (`packages/ui/client.tsx`, wired in `store-nav.tsx` and `filter-panel.tsx`); `Escape` focus return now passes on Chrome, Edge, Firefox, and WebKit. (`ConfirmDialog` can adopt `returnFocusRef` later if Safari users close confirmation modals via keyboard after pointer click.)
- **WebKit local HTTP `Secure` cookie & plain-`Tab` defaults (not weakened):** `apps/api/src/common.ts:29` enforces `secure: true` on session cookies, which WebKit rejects over plain `http://127.0.0.1:3000` (so authenticated WebKit E2E redirects to `/login` until tested over HTTPS staging). WebKit also skips `<a>` links on plain `Tab` by default (failing `Tab` → `Skip to content` without `Option+Tab` / full-keyboard-access enabled). Both remain honestly documented; cookie security was **not** weakened.
- **Unknown category slug behavior:** `GET /api/v1/products?category=<unknown>` returns an empty listing (no `GET /api/v1/categories/:slug` endpoint), so `/categories/<unknown>` renders `No matching products` rather than `Page unavailable` (404). `/products/<unknown>` returns `Page unavailable`.
- **Minor Firefox visual note:** `pdp-1440.png` shows subtle native `input[type="number"]` spinner arrows alongside the `−`/`+` buttons in Firefox (harmless, functional).
- **Local Playwright cache note:** Installing `firefox` + `webkit` pruned Playwright's unused cached `chromium-1255` / `chromium_headless_shell-1255`; local runs use host Chrome and Edge (`npx playwright install chromium` restores bundled Chromium if desired).
- **Deferred checks & launch blockers:** Manual screen-reader testing (NVDA / JAWS / VoiceOver), HTTPS WebKit authenticated E2E, and fault-injection tests for SSR-only error/status banners (`dashboard` partial failure, `REJECTED`/`WITHDRAWN`/`SUSPENDED`/`EXPIRED`/`RFQ_LIST_CAP`, catalogue/product API failure) remain unverified. All Phase 8 production blockers (owner commercial/GST/delivery/return/proof policies, live Razorpay/email/SMS/Cloudinary adapters, KMS key custody, TLS, off-host PITR, MFA, load tests, pentest) remain open.
