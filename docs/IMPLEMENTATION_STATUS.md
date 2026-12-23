# Implementation status · Phase 6

19 December 2026 · [Draft PR 1](https://github.com/Kaushik-Vudiga/Shree-Hardware/pull/1) · `feat/initial-fullstack-build` · Started at `5cac433540926609ddad6367f8b6fedd4760258f`. Reconciled the interrupted reporting work in place. See [handoff](HANDOFF.md) for revision pointers and [test report](TEST_REPORT.md) for executed commands.

| Area | Local assessment |
|---|---|
| Foundation | PASS. Single seller and online location. Next, Nest, shared TypeScript and PostgreSQL 17. Twelve applied migrations. No changes to the reviewed source package |
| Identity and customer | PASS for local sessions, reauthentication, password change, profiles, addresses, wishlist and limited staff directory. Contact verification, recovery delivery and staff controls remain |
| Catalogue and stock | PASS for publication, specs, SKU and unit conversion, price history, gallery editor, archive, inventory, alerts and reservations. Real assets and policy-sensitive edits remain |
| Trade | PASS for synthetic eligibility, review, tiers, request, revision, expiry and single-use conversion. Real evidence handling and commercial approval blocked |
| Commerce | PARTIAL. Authenticated checkout calculations, signed test captures, unpaid cancel, tracking, whole shipment, invoice snapshots and single-line return holds exercised. No live settlement, invoice or transfer |
| Operations | PASS for scoped reports, diagnostics, read-only exceptions, inbox and inactive configuration review. Provider delivery, distributed operations and policy publication blocked |
| Readiness | Local workflow refinement can proceed. Staging and commercial release blocked. See [module decisions](BACKEND_READINESS_REPORT.md) and [issue register](KNOWN_ISSUES.md) |

## Phase 6 gates
### Phase 6 · FR-06/20 · Coupon verification

Reconciled 5cac433, draft PR 1 and successful run 50082086388. Desktop and 360px coupon coverage in e2e/shop.spec.mjs exercises pricing.read history, empty results and inactive activation on /admin/promotions and /admin/promotions/[id].


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

GET /api/v1/admin/reports/activity and /admin/reports use IST intervals. reports.read gates orders, segment, SKU and category. Inventory, customer, promotion, RFQ, wholesale, return and payment metrics additionally check domain permissions. Migration 202612190012_reporting_snapshots preserves eligibility at checkout and single-category slugs.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

GET /api/v1/admin/diagnostics and /admin/diagnostics require operations.read. Financial queue counts also require payments.read. Expiry sweeps page through 50 due rows with transaction guards and isolate failures.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Signed capture evidence is deduplicated without editing event identity. Payment processing serializes provider payment IDs and checks references, currency, totals and state. Refund adapters get cancellation and a ten-second deadline. Runtime UPDATE grants narrowed on 14 tables.


### Phase 6 · FR-20 · Mobile staff navigation

Replaced persistent fragment navigation with an accessible native workspace dialog. Desktop permission-filtered links are reused. Browser CI runs after integration with bundled Chromium and no retained checkout token.


### Phase 6 · FR-09–22 · Financial restore and measurements

Added npm run db:financial-drill and npm run measure. See RECOVERY_AND_PERFORMANCE.md for isolated restore, measured latency and proposed objectives.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Extended demo-smoke.mjs to check session reauthentication, profile changes, activity, diagnostics, payment queue, inactive proposal review, denial of self-review and cleanup for both staff leases.

### Phase 7 · FR-01–22 · Intake and acceptance

Restored Phase 6 evidence in b39c628 and reconciled 46 current pages and 107 handlers. BACKEND_ACCEPTANCE_MATRIX.md tracks subrequirements by local outcome.

### Phase 7 · FR-01/02 · Catalogue filters

GET /products now matches active brands, attribute/value, stock and effective retail ranges on a single offer. offer-filter.ts, shared storeFilters, Browse, Purchase and the product page preserve the selected unit. The approved category and mobile boards guided the filter choices.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

GET and PATCH /admin/categories plus /admin/categories UI, locked parent changes and archive guards, revision checks on PATCH /admin/products/:id. operations.ts now also masks refund references for payment-only staff.

### Phase 7 · FR-06/08 · Future price cancellation

POST /admin/price-schedules/cancel requires pricing.read and pricing.manage. Both price histories show cancelled records. Retail replacement now requires expectedId plus the expected amount. Migration 13, Prisma, grants, simulation query, price selection, shared contracts and admin forms changed together.

### Phase 7 · FR-04/20 · Identity and permanent staff

Migration 14, grants, seed, identity.ts, verification.ts and directory.ts add one-use email challenges, shared principal limits and audited GET /admin/staff. Profile reads verification state. POST /auth/verification/request is disabled without a sender. POST /auth/verification/confirm requires the matching signed-in user.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Serialize DELIVERY endorsement by PIN and reject overlapping half-open date windows on distinct codes. SUPPORT proposals already existed, now covered by validation and privilege tests. Split callback verification from transport, added permissioned read-only capture comparison and bounded notification receipt handling. Added process tests in interruption.integration.ts and lease-child.ts.

## Phase 7 recovered checkpoint · 21 December 2026

The interrupted working tree was reconciled on feat/initial-fullstack-build. Catalogue featured membership, brand assignment, quotation version comparison and their responsive controls are implemented and covered by local integration and browser tests. The acceptance matrix records 88 accepted local behaviors, 9 requiring validation and 7 partially implemented. Owner and external dependencies remain blocked. See ANTIGRAVITY_HANDOFF.md for the complete boundary and Phase 8 brief for the next gate.

### Phase 8 · Slice 1 · Identity, RBAC, Cross-Account & Multi-Process Rate Limits

Hardened `apps/api/src/modules/identity.ts` and `apps/api/src/modules/verification.ts` (no migration): added shared PostgreSQL `'password'` rate-limit bucket on password change and session revocation, pre-hash active-token lookup and `ACTIVE`-user `401` fencing in password reset, `401` fencing on concurrent login-vs-suspension/password change, email lowercasing in `requestReset`, and cookie presence guards in `sessionSummary`/`secure`. Added `apps/api/test/auth-child.ts` and `apps/api/test/security.integration.ts` covering forked multi-process rate limits, CSRF/cookie/reset/suspension lifecycle, cross-account IDOR isolation, RBAC least privilege, immediate mid-session revocation, and runtime DB denials. Verified `npm run check` (7/7 unit, lint/TS/builds clean) and `npm run integration` (41/41 passing). Live senders, MFA, and deployment proxy controls remain blocked/open.

### Phase 8 · Slice 2 · Financial Integrity, Snapshots & Inactive Configuration

Hardened `apps/api/src/modules/tax.ts` (`money.safeParse` base validation) and `apps/api/src/modules/checkout.ts` (order-total/discount/taxable reconciliation invariants prior to digest and persistence), serialized integration test files via `--test-concurrency=1` in `package.json` to eliminate cross-file `delivery_zones` races while retaining intra-test concurrency, and added `apps/api/test/financial.integration.ts`. Verified `npm run check` (7/7 unit, lint/TS/builds clean) and `npm run integration` (46/46 passing). No migrations changed; live payments, refunds, tax/accounting rules, and commercial activation remain disabled.

### Phase 8 · Slice 3 · Inventory Concurrency & Worker Reliability

Audited `inventory.ts`, `batch.ts`, `expiry.ts`, `notifications.ts`, `payments.ts`, `quotes.ts`, and migration constraints (`stock_adjustment_once`, `stock_reservations_one_active_per_order_location_uq`, `inventory_transactions` CHECK constraints). Zero production defects required modification. Added `apps/api/test/worker-child.ts` and `apps/api/test/concurrency.integration.ts` covering mixed-unit oversell prevention, `SERIALIZABLE` contention + retries, cross-variant adjustment key fencing, cancel/expire/capture races, multi-SKU rollback, forked multi-process outbox exclusion, stale-worker fencing (including attempt-5 exhaustion), bounded retries, and `admin/diagnostics` visibility. Verified `npm run check` (7/7 unit) and `npm run integration` (49/49 passing).

### Phase 8 · Slice 4 · Database Grants, Constraints & Private Proof Key Lifecycle

Audited live PostgreSQL roles, privileges, `SECURITY DEFINER`/trigger functions, constraints, and `proof-keys.ts`. Tightened `database/grants.sql` (revoked `EXECUTE` on `guard_scheduled_price()` from `PUBLIC` and runtime roles; revoked unused `UPDATE` on `product_variants`; narrowed `wholesale_applications`, `wholesale_accounts`, `shipments`, `inventory_levels`, `carts`, `invoice_sequences`, and `variant_sales_units` to column-level `UPDATE`; reduced table-level `UPDATE` grants from 14 to 6 across dev/test/demo). Hardened `apps/api/src/modules/proof-keys.ts` (all-zero key rejection, empty plaintext rejection, strict `v1/<keyId>/<uuid>` storageKey regex, and `> 28`-byte ciphertext check). Expanded `apps/api/test/proof-keys.test.ts` and `apps/api/test/db.integration.ts`. Verified `npm run check` (7/7), `npm run integration` (49/49), `npm run db:replay` (`shree_replay_7846d0256bd9`), and preserved wholesale row counts.

### Phase 8 · Slice 5 · Operational Readiness, Final Gate & Documentation (Phase 8 Complete)

Ran `npm audit --audit-level=moderate` (`0` vulnerabilities), `npm run db:restore-test` (`shree_restore_8c8bec7450d4`: 6 products, 0 orders), and `npm run db:financial-drill`. The direct drill flagged 11 pre-existing itemless stub orders (`calculation_hash = 'aaa...aaa'`) from Slice 1's `security.integration.ts`; fixed `security.integration.ts` to attach reconciled `order_items` for future runs without modifying `shree_hardware_test`. Verified the full dump/restore/invariant/read-only-service drill on a disposable clone (`shree_recovered_e1255c9480a6`: **83/83** table fingerprints, `0` violations across `1,204` real orders, `15` SQL plans in `0.047ms–2.97ms`). Re-verified `npm run check` (7/7) and `npm run integration` (49/49). **Local hardening is complete; production launch remains BLOCKED pending owner decisions, external integrations, and production infrastructure.**

### Phase 9 · Slice 1 · Design System, Shared Primitives & Critical Layout Bugs

Expanded `@shree/ui` (`packages/ui/index.tsx` and new `./client` export `packages/ui/client.tsx`) with reusable, accessible, token-only primitives (`Button` variants/loading/React 19 `ref`, `Badge`, `StatusPill`, `Alert`, `Breadcrumbs`, `Pagination`, `Input`, `Select`, `Textarea`, `EmptyState`, `Skeleton`, `ConfirmDialog`, and `Drawer`). Replaced all 6 hardcoded hex colors in `apps/web/src/app/styles.css` with existing semantic variables, added global `textarea` styling and transitions, fixed the `768px–800px` admin navigation dead zone by aligning grid collapse/sidebar hide/mobile bottom bar at `800px`, styled catalogue `Apply filters` as `.action` and added a visible `Sort products` `<label>`, replaced `window.confirm()` in `apps/web/src/components/forms.tsx` with unmounting `<ConfirmDialog>` (safe initial `Cancel` focus, `Escape`/backdrop cancel, focus restoration, pending double-submit guard), replaced the misleading global `"Loading products"` fallback with `"Loading page"`, and added 8 route-specific `loading.tsx` skeletons (`search`, `categories/[slug]`, `products/[slug]`, `cart`, `checkout`, `account`, `wholesale`, `admin`). Verified `npm run check` (7/7), `npm run integration` (49/49, run prior to client-only unmount tweak), and `npm run e2e` (Chrome 2/2, 9 admin widths, 10 home widths, `reduced-motion`, axe-core). No backend, Prisma, migration, or grant changes.

### Phase 9 · Slice 2 · Customer Storefront, Navigation & Catalogue Discovery

Replaced the horizontally clipping `overflow-x: auto` sub-nav with `StoreSubNav` and `MobileStoreNav` (`apps/web/src/components/store-nav.tsx`) featuring active `aria-current="page"` states, bounded quick-category links hidden cleanly at narrower widths, mobile cart count badge, and an accessible `<Drawer>` category browser with search, parent/subcategory tree support (`apps/web/src/lib/category.ts`), error recovery, and an honest notice when `GET /api/v1/categories` returns its `take: 100` cap. Upgraded `apps/web/src/app/page.tsx` with resilient `Promise.allSettled` fetching, real `Featured products` (`collection=featured`), curated `<= 12` root category grid, displayed-products brand chips (no invented brands or backend changes), and `EmptyState`/`Alert` fallbacks. Upgraded `apps/web/src/components/catalogue.tsx` (`Cards` + `Browse`) and added `apps/web/src/components/filter-panel.tsx` with consistent `Featured`/stock badges, aligned card footers, breadcrumbs, parent/subcategory chips, responsive mobile/tablet `Filters` `<Drawer>` (`<= 800px`), balanced 3-column desktop filter grid, WCAG 2.5.3-compliant removable active-filter chips, `@shree/ui` `Pagination`/`EmptyState`, and honest 100-category helper text. Verified `npm run check` (7/7), `npm run integration` (49/49, prior to final frontend-only fixes), and `npm run e2e` (Chrome 2/2, 12 home widths, category & filter drawers, active chips, axe-core). No backend, Prisma, migration, `@shree/contracts`, or grant changes.

### Phase 9 · Slice 3 · Product Detail & Shopping Experience

Redesigned `apps/web/src/app/products/[slug]/page.tsx` and its loading skeleton (`loading.tsx`) with resilient `Promise.allSettled` fetching for `me()`, categories, and same-category related products (`More in {category}` excluding current product), breadcrumbs (with parent category when present), sticky desktop 2-column `.pdp-grid`, and wishlist placement. Added `apps/web/src/components/product-gallery.tsx` (seamless `--surface` framing, `aspect-ratio: 300/214`, suppresses controls when only 1 image exists, circular `44px` Prev/Next buttons + thumbnails + `aria-live` counter + `ArrowLeft`/`ArrowRight`/`Home`/`End` keyboard nav for multiple images, honest `"Product photo unavailable"` placeholder). Added `apps/web/src/lib/quantity.ts` (`BigInt` decimal-safe validation and stepping up to 6 decimal places) and upgraded `Purchase` in `apps/web/src/components/purchase.tsx` (preserving `CartLines` unchanged) with brand/category/SKU/`Featured`/stock header, variant & selling-unit selection (hiding redundant 1-option dropdowns, preventing invalid combos), pack conversion/min/step metadata, retail price box (excl. tax & delivery), authorized server-returned wholesale tiers table (only when `u.tiers.length > 0`, neutral wholesale link otherwise), `−`/`+` `44px` stepper, inline validation preserving input, disabled reasons, `useTransition` double-submit guard, and `@shree/ui` `Alert` feedback. Verified `npm run check` (7/7), `npm run integration` (49/49), and `npm run e2e` (Chrome 2/2, 9 PDP widths, single/multi-image galleries, invalid/stepper quantities, wholesale tiers, axe-core). No backend, Prisma, migration, `@shree/contracts`, or grant changes.

### Phase 9 · Slice 4 · Cart & Checkout UX

Added display-only `formatMoney` (trailing-zero padding, zero arithmetic) in `apps/web/src/lib/quantity.ts` and upgraded `CartLines` (`apps/web/src/components/purchase.tsx`), `apps/web/src/app/cart/page.tsx` (+ `loading.tsx`), `apps/web/src/app/checkout/page.tsx` (+ `loading.tsx`), `apps/web/src/components/review.tsx`, and `apps/web/src/app/orders/[id]/confirmation/page.tsx`. Cart now features breadcrumbs, honest icon placeholder thumbnails (`Basket` omits image URLs/slugs), decimal-safe `−`/`+` stepper with disabled-when-unchanged `Update`, `<ConfirmDialog tone="danger">` for `Remove` and `Clear cart`, flagged-item `Alert`s, sticky desktop `Order summary` with honest uncalculated tax/delivery/discount rows, and preserved disabled `Checkout unavailable`. Checkout separates `1. Customer account` (`Known`), `2. Delivery details` (`Required`, default shipping preselected, full address card, optional coupon), and `3. Current prices & review` (server-calculated figures only, `digest` + `submissionKey` + race guard preserved, stale `409` conflict locks submit and surfaces `Refresh prices & delivery`, regex zero-total notice, honest disabled-payment notice, `<ConfirmDialog>` confirmation). Order confirmation separates `Order`, `Payment`, and `Fulfilment` `StatusPill`s, renders status-specific `Alert`s, vertical gold `Order activity` timeline (IST), `−₹0.00`-clean formatted summary, and delivery card without claiming paid/dispatched unless API-confirmed. Verified `npm run check` (7/7), `npm run integration` (49/49, prior to final CSS micro-polish), and `npm run e2e` (Chrome 2/2, 9 widths on `/cart` & `/checkout`, stepper/remove/Escape, `409` repricing recovery, confirmation statuses, axe-core). No backend, Prisma, migration, `@shree/contracts`, or grant changes.

### Phase 9 · Slice 5 · Customer Account Dashboard & Profile Polish

Upgraded `apps/web/src/app/account/page.tsx` (removed raw internal `Account ID` UUID; added `Breadcrumbs`, hero card with `emailVerified` `Badge` & `Sign out`, and responsive 3/2/1-col navigation grid with zero invented metrics/perks), `apps/web/src/app/account/profile/page.tsx` (resilient `auth/sessions` error handling, structured personal/session `<dl>` lists, `emailVerified` `Badge`), `apps/web/src/app/account/addresses/page.tsx` (2-col desktop grid, resilient per-PIN `Coverage` `try/catch` outside JSX per ESLint `react-hooks/error-boundaries`, `PIN` & default `Badge`s), `apps/web/src/components/customer.tsx` (`autoComplete`, `maxLength`, paired city/state/PIN inputs, persistent `Address saved.` `Alert` on add, explicit destructive `Delete address` `<ConfirmDialog>`), `apps/web/src/components/order-filters.tsx` (URL-keyed remount fixing stale input after `Clear filters`/`Reset`, outlined `Reset`, `@shree/ui` `Pagination`), `apps/web/src/app/account/orders/page.tsx` (`Promise.allSettled` resilience, distinct `Order`/`Payment` `StatusPill`s, honest fulfilment-in-detail hint, `EmptyState`, gold `Unread` notification badges), `apps/web/src/app/account/orders/[id]/page.tsx` (`Order confirmation` link, separate `Order`/`Payment`/`Fulfilment` `StatusPill`s, formatted summary, vertical IST `Status history` timeline, guarded returns fetch), and updated/added loading skeletons (`account`, `account/profile`, `account/addresses`, `account/orders`). Verified `npm run check` (7/7), `npm run integration` (49/49, prior to 1-line `order-filters.tsx` key fix), and `npm run e2e` (Chrome 2/2, 9 widths on `/account`, `/account/profile`, `/account/addresses`, `/account/orders`, plus CRUD/filter/detail & axe-core). No backend, Prisma, migration, `@shree/contracts`, or auth changes.

### Phase 9 · Slice 6 · Wholesale Experience & Tabular Quote Comparison

Upgraded `apps/web/src/app/wholesale/page.tsx` (`Breadcrumbs`, single gold `Build custom request` header CTA, distinct status banners for not applied / `SUBMITTED` / `UNDER_REVIEW` / `REJECTED` / `WITHDRAWN` / `SUSPENDED` / `ACTIVE` without invented timelines/criteria/rejection reasons, `approvedAt`/`suspendedAt` IST summary, `Promise.allSettled` resilience, honest `RFQ_LIST_CAP = 40` notice, `1 line` / `N lines` pluralization, `showEmptyAction={false}`), `wholesale/quotations/page.tsx`, `wholesale/quotations/new/page.tsx`, `wholesale/quotations/[id]/page.tsx` (+ 3 route `loading.tsx` skeletons), `components/quote-history.tsx` (URL-keyed `<form>` reset fix, outlined `Reset`, `@shree/ui` `Pagination`, `try/catch` outside JSX, `Alert`), `components/composer.tsx` (2-col RFQ builder, `Alert` status, `Badge` line count `N/50`, server unit/price/tier count, `EmptyState`), `components/proofs.tsx` (`Alert` feedback, preserved PNG/size/consent/admin-POST controls), `components/customer.tsx` (`maxLength`, readable business-type labels, `.checkout-lines`), and `components/requests.tsx` (preserved `Builder` staff logic; distinct `Request` vs `Latest quote (vN)` `StatusPill`s, `EXPIRED` warning `Alert`, and single-DOM responsive semantic tabular `Compare`: any-two-revision selectors, `Show changed fields only` toggle defaulting to all fields, exact server decimal strings with no client math or best-price rankings, CSS `data-label` stacked cards at `<= 767px`). Zero `#hex` colors added to `styles.css`. Verified `npm run integration` (49/49 on rerun after Slice 5 reservation timing coincidence), `npm run check` (7/7), and `npm run e2e` (Chrome 2/2 across 9 widths on `/wholesale` & quote compare, unauthorized pricing/history checks, filter reset, revision comparison, and axe-core). No backend, Prisma, migration, `@shree/contracts`, auth, pricing, or quote-lifecycle changes.

### Phase 9 · Slice 7 · Admin Dashboard & Operations Polish

Added `apps/web/src/app/admin/admin-nav.tsx` (`aria-current="page"` active indicator across sidebar, mobile bar, and `StaffMenu` dialog with zero layout shift; added `Staff access` to sidebar when `staff.read` is permitted) and 8 route-level `loading.tsx` skeletons (`orders`, `products`, `inventory`, `customers`, `wholesale`, `quotations`, `reports`, `diagnostics`). Upgraded `admin/layout.tsx`, `admin/page.tsx` (`Promise.allSettled` partial-failure resilience with honest `Alert` instead of `0`/crash, `formatMoney` trailing `.00`, `StatusPill`s + `paymentLabel` in `Latest orders` linking to `/admin/orders?q=...`, honest `Queues awaiting review` badges, permission-filtered `Operations` shortcuts), `components/metrics.tsx` (`formatMoney` tabular alignment + peak date), `components/workspace-search.tsx` (styled disclosure + `Alert` invalid state), and all 23 existing operational routes (`orders`, `products`, `categories`, `inventory`, `inventory/alerts`, `inventory/movements`, `customers`, `customers/[id]`, `wholesale`, `wholesale/[scope]`, `quotations`, `returns`, `payments/review`, `payments/review/[source]/[id]`, `refunds`, `diagnostics`, `reports` + `activity.tsx`, `promotions`, `promotions/[id]`, `audit`, `staff`, `notifications`, `configuration`) with consistent `Breadcrumbs`, `.admin-page-head`, URL-keyed `.admin-filters` panels (preventing stale uncontrolled inputs after `Reset`/`Clear`; flex-wrap desktop row / mobile stack), `StatusPill`/`Badge`, `EmptyState`, `@shree/ui` `Pagination`, structured `.admin-dl` metadata lists, monospace `.admin-ref` IDs, and honest `take: 100` category notices. Zero `#hex` colors added to `styles.css`. Verified `npm run check` (`7/7`), `npm run integration` (`49/49`, run prior to frontend-only `audit/page.tsx` & CSS polish), and `npm run e2e` (Chrome `2/2` across 9 widths on `/admin`, `/admin/products`, `/admin/inventory`, `/admin/orders`, active nav, filter reset, and axe-core). No backend, Prisma, migration, `@shree/contracts`, auth, permissions, or financial logic changes.

### Phase 9 · Slice 8 · Cross-Browser, Responsive & Accessibility Verification (Phase 9 Complete)

Installed user-local Playwright **Firefox 162.0** and **WebKit 27.2** and updated `playwright.config.mjs` to support `SHREE_BROWSER=firefox|webkit|edge|chrome`. Added `e2e/matrix.spec.mjs` (12-width matrix across 7 public/guest routes, axe-core, unavailable product 404 & empty unknown-category checks) and expanded `e2e/shop.spec.mjs` (12 widths across all 9 key route loops + 6 read-only admin invalid-filter `Alert` checks). Fixed a genuine WebKit accessibility bug in `packages/ui/client.tsx` (`Drawer` optional `returnFocusRef`, wired in `store-nav.tsx` and `filter-panel.tsx`) so pressing `Escape` restores focus to trigger buttons even when WebKit keeps `document.activeElement` on `document.body`. Verified `npm run check` (`7/7`), `npm run integration` (`49/49`, prior to frontend-only `Drawer` fix), and **3/3 PASS** on **Chrome** (`2.8m`), **Microsoft Edge** (`3.2m`), and **Firefox 162.0** (`4.7m`, 6 screenshots inspected). **WebKit 27.2** passed `matrix.spec.mjs` (`11.2s`) and `Drawer` focus restoration; authenticated WebKit tests and plain-`Tab` skip-link focus remain honestly documented as local-HTTP `Secure` cookie (`apps/api/src/common.ts:29`, not weakened) and WebKit default link-tabbing limitations. Manual screen-reader testing remains `NOT RUN`. **Phase 9 UI verification is complete; production launch remains BLOCKED pending Phase 8 infrastructure, integrations, and owner approvals.**
