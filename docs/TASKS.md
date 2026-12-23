# Remaining work in priority order

1. **FR-09/10/20/22 · Backlog integrity.** Add an isolated PostgreSQL regression for a backlog of 51 due reservations with a persistent first-row failure. Run two expiry services concurrently, verify later rows release exactly once, verify the failed row stays visible in diagnostics, then remove the test fault and verify one successful release. Use test-only fault injection and a fresh synthetic fixture, never an HTTP bypass. Repeat for SENT quotations. Preserve the batch cap and every order and stock lock.
2. **FR-14/18/21 · Provider evidence.** Keep all transfers and merchant polling disabled. Design authenticated read-back for wrong-order, duplicate, late, unknown and failed outcomes. Prove no second initiation after interruption and no effect without a valid reservation and verified references. Require accounting decisions and authorized sandbox testing before enabling any integration.
3. **FR-04/07/20 · Access and evidence.** Review staff provisioning, verification, abuse controls, reset delivery, secure media, authorized key custody, retention, scanning and erasure. Keep ordinary proof collection disabled.
4. **FR-06/08/12/13/15–18 · Commercial eligibility.** Complete owner checklist, boundary tests and audited configuration activation design. Resolve service windows, fee and tax allocation, invoice numbering, eligibility and escalation before any live paths. No paid overrides, partial fulfillment, automatic restocking or credit notes.
5. **FR-01–03/05/11/19 · Store and account.** Refine shared controls, responsive catalogue and product media. Address backed filters, price scheduling edits and account flows in vertical slices. Follow [UI plan](UI_REFINEMENT_PLAN.md).
6. **FR-20–22 · Operations.** Finish consent-aware delivery, distributed monitoring, complete API schemas and audit coverage. Test larger catalogues, queues, cart merge and repeated identity reads. Rehearse encrypted restores, PITR and incident rollback on an approved isolated host.

See [readiness](BACKEND_READINESS_REPORT.md), [known issues](KNOWN_ISSUES.md), [release gates](FINAL_HARDENING_PLAN.md) and [continuation](ANTIGRAVITY_CONTINUATION_BRIEF.md). Local tests do not authorize release.

### Phase 7 · FR-01–22 · Intake and acceptance

Implement server-filtered catalogue results tied to the same SKU and selling unit, then guarded administrative edits and pricing.

### Phase 7 · FR-01/02 · Catalogue filters

Protect category hierarchy changes and product edit/archive writes against stale copies. Verify refund inbox masking for payments-only readers.

### Phase 7 · FR-19/22 · Catalogue administration and inbox privacy

Implement guarded cancellation of future per-unit retail and wholesale schedules, preserving effective prices and exclusion constraints.

### Phase 7 · FR-06/08 · Future price cancellation

Add owner-bound email challenges, a shared login budget and read-only staff visibility. Run migration replay and both recovery drills after schema changes.

### Phase 7 · FR-04/20 · Identity and permanent staff

Test independent worker competition and outages. Harden callback, lookup, dispatch and delivery proposal boundaries. Rerun populated recovery.

### Phase 7 · FR-12/14/20/22 · Endorsement, provider evidence and recovery

Connect controlled active brand assignment and compare saved quotation versions for staff and customers. Rerun final browser, static and API checks.

## Phase 7 recovery · 21 December 2026

Complete the featured membership, controlled brand assignment and quotation comparison checkpoint. Retain the 51-record expiry regression and the final browser navigation synchronization. Continue with PHASE_8_BRIEF.md, starting with authentication and cross-account contention. Keep commercial and provider activation blocked.

### Phase 8 · Slice 1 · Completed (21 December 2026)

Completed identity, RBAC, cross-account IDOR, and forked multi-process shared rate-limit adversarial testing plus targeted hardening fixes in `identity.ts` and `verification.ts`. Verified `npm run check` (7/7 unit) and `npm run integration` (41/41). Fix the logged `catalogue.ts` search-escape typo in an appropriate follow-up slice. Next exact milestone: **Phase 8 · Slice 2 — Financial Integrity, Snapshots & Inactive Configuration** (awaiting owner approval).

### Phase 8 · Slice 2 · Completed (21 December 2026)

Completed financial integrity audit, `tax.ts`/`checkout.ts` reconciliation guards, `--test-concurrency=1` integration-file isolation in `package.json`, and `apps/api/test/financial.integration.ts` covering inactive/misconfigured policies, price cutover snapshots, zero-total orders, webhook replay/mismatches/read-only lookup, partial/over-refunds, held ambiguity, and duplicate provider refund reference collision. Verified `npm run check` (7/7 unit) and `npm run integration` (46/46). Next exact milestone: **Phase 8 · Slice 3 — Inventory Concurrency & Worker Reliability** (awaiting owner approval).

### Phase 8 · Slice 3 · Completed (21 December 2026)

Audited inventory locking, partial unique indexes, expiry cursor pagination, lease fencing, retries, and diagnostics (zero production edits needed). Added `apps/api/test/worker-child.ts` and `apps/api/test/concurrency.integration.ts` covering mixed-unit oversell, cancel/expire/capture races, multi-SKU rollback, multi-process job exclusion, stale-worker fencing, retry exhaustion, and diagnostics. Verified `npm run check` (7/7 unit) and `npm run integration` (49/49). Next exact milestone: **Phase 8 · Slice 4 — Database Grants, Constraints & Private Proof Key Lifecycle** (awaiting owner approval).

### Phase 8 · Slice 4 · Completed (21 December 2026)

Tightened `database/grants.sql` (revoked `guard_scheduled_price()` `EXECUTE`, dropped unused `product_variants` `UPDATE`, narrowed 7 tables to column-level `UPDATE`), hardened `proof-keys.ts`, and expanded `proof-keys.test.ts` and `db.integration.ts`. Verified `npm run check` (7/7), `npm run integration` (49/49), and `npm run db:replay` (`shree_replay_7846d0256bd9`). Next exact milestone: **Phase 8 · Slice 5 — Operational Readiness, Final Gate & Documentation** (awaiting owner approval).

### Phase 8 · Slice 5 · Completed (21 December 2026) — Phase 8 Complete

Verified `npm audit --audit-level=moderate` (`0` vulnerabilities), `db:restore-test` (`shree_restore_8c8bec7450d4`), disposable-clone `financial-drill` (`83/83` tables, `0` violations across `1,204` real orders, `15` SQL plans `0.047ms–2.97ms`), `npm run check` (7/7), and `npm run integration` (49/49). Fixed `security.integration.ts` to attach reconciled `order_items` for future runs and logged the 11 historical Slice 1 bare stub rows in `KNOWN_ISSUES.md`. Recommended next phase: **owner-decision & external-integration readiness** (or approved UI/functional refinement of `V`/`P`/`U` matrix items) — do not merge PR #1 or deploy without authorization.

### Phase 9 · Slice 1 · Completed (22 December 2026)

Expanded `@shree/ui` (`index.tsx` + `./client` export `client.tsx`) with accessible, token-only primitives (`Button`, `Badge`, `StatusPill`, `Alert`, `Breadcrumbs`, `Pagination`, `Input`, `Select`, `Textarea`, `EmptyState`, `Skeleton`, `ConfirmDialog`, `Drawer`). Replaced all 6 hardcoded hex values in `styles.css`, aligned admin responsive nav at `800px` (fixing the `768–800px` dead zone), fixed `Apply filters` button styling and visible `Sort products` `<label>`, replaced `window.confirm()` with unmounting `<ConfirmDialog>` across `Form` submissions, replaced `"Loading products"` global fallback with `"Loading page"`, and added 8 route-level `loading.tsx` skeletons. Verified `npm run check` (7/7), `npm run integration` (49/49, prior to client-only unmount tweak), and `npm run e2e` (Chrome 2/2). Next exact milestone: **Phase 9 · Slice 2 — Customer Storefront, Navigation & Catalogue Discovery** (awaiting owner approval).

### Phase 9 · Slice 2 · Completed (23 December 2026)

Implemented non-clipping `StoreSubNav` + `MobileStoreNav` with active `aria-current="page"` states, mobile cart badge, and accessible `Categories` `<Drawer>` (search, parent/subcategory tree, error state, honest `take: 100` notice). Refined homepage (`Promise.allSettled` resilience, `Featured products`, `<= 12` root categories, displayed-products brand chips, `EmptyState`/`Alert`), product cards (`Featured`/stock badges, aligned footers, `width: 100%` art/copy), and catalogue (`Breadcrumbs`, subcategory chips, mobile/tablet `Filters` `<Drawer>` at `<= 800px`, balanced 3-column desktop filters, WCAG 2.5.3 removable active-filter chips, `Pagination`). Verified `npm run check` (7/7), `npm run integration` (49/49, prior to final frontend-only fixes), and `npm run e2e` (Chrome 2/2 across 12 home widths + catalogue `390`/`768`/`1440` + axe). Next exact milestone: **Phase 9 · Slice 3 — Product Detail & Shopping Experience** (awaiting owner approval).

### Phase 9 · Slice 3 · Completed (23 December 2026)

Redesigned `/products/[slug]` and its loading skeleton with breadcrumbs, sticky 2-column `.pdp-grid`, `ProductGallery` (`product-gallery.tsx` — seamless framing, single-image control suppression, Prev/Next + thumbnails + keyboard nav for multi-image), `BigInt` decimal-safe quantity helper (`quantity.ts`), upgraded `Purchase` (brand/SKU/featured/stock header, variant & unit selection with conversion metadata, retail price box, authorized wholesale tiers table, `−`/`+` `44px` stepper, inline error preserving input, double-submit guard, `CartLines` unchanged), and resilient same-category related products. Verified `npm run check` (7/7), `npm run integration` (49/49), and `npm run e2e` (Chrome 2/2 across 9 PDP widths, single/multi-image galleries, invalid/stepper quantities, wholesale tiers, and axe-core). Next exact milestone: **Phase 9 · Slice 4 — Cart & Checkout UX** (awaiting owner approval).

### Phase 9 · Slice 4 · Completed (23 December 2026)

Upgraded `/cart`, `/checkout`, `/orders/[id]/confirmation`, their loading skeletons, `CartLines`, and `Review` (`formatMoney` display-only padding in `quantity.ts`; decimal-safe cart stepper, `Update` disabled when unchanged, `<ConfirmDialog tone="danger">` on `Remove`/`Clear cart`, sticky desktop summaries, honest uncalculated tax/delivery rows, 3-step checkout with `Known`/`Required` separation & default shipping preselect, stale `409` conflict recovery via `Refresh prices & delivery`, regex zero-total notice, preserved `digest`/`submissionKey`/race guard, separate `Order`/`Payment`/`Fulfilment` `StatusPill`s, and vertical IST `Order activity` timeline). Verified `npm run check` (7/7), `npm run integration` (49/49, prior to CSS micro-polish), and `npm run e2e` (Chrome 2/2, 9 widths on `/cart` & `/checkout`, `409` recovery, item removal + empty cart, confirmation checks, axe-core). Next exact milestone: **Phase 9 · Slice 5 — Customer Account Experience** (awaiting owner approval).

### Phase 9 · Slice 5 · Completed (23 December 2026)

Upgraded `/account` (removed raw internal UUID; added `Breadcrumbs`, hero with `emailVerified` `Badge`, and 3/2/1-col nav grid), `/account/profile` (resilient session fetch, structured `<dl>` lists, `autoComplete`/validation hints), `/account/addresses` (2-col grid, resilient PIN coverage, `PIN`/default `Badge`s, persistent add notice, explicit destructive delete confirmation), `/account/orders` (`Promise.allSettled`, distinct `Order`/`Payment` `StatusPill`s, `EmptyState`, `Unread` notification badges), `/account/orders/[id]` (separate `Order`/`Payment`/`Fulfilment` `StatusPill`s, confirmation link, formatted summary, vertical IST timeline, guarded returns), `order-filters.tsx` (URL-keyed reset fix + `Pagination`), and account loading skeletons. Verified `npm run check` (7/7), `npm run integration` (49/49, prior to 1-line `order-filters.tsx` key fix), and `npm run e2e` (Chrome 2/2 across 9 widths on `/account`, `/account/profile`, `/account/addresses`, `/account/orders`, plus CRUD/filter/detail & axe-core). Next exact milestone: **Phase 9 · Slice 6 — Wholesale Experience** (awaiting owner approval).

### Phase 9 · Slice 6 · Completed (23 December 2026)

Upgraded `/wholesale`, `/wholesale/quotations`, `/wholesale/quotations/new`, `/wholesale/quotations/[id]` (+ 3 loading skeletons), `quote-history.tsx` (URL-keyed reset fix + `Pagination`), `composer.tsx`, `proofs.tsx`, `customer.tsx`, and `requests.tsx` (distinct `Request` vs `Latest quote (vN)` `StatusPill`s, `EXPIRED` warning, single-DOM responsive semantic tabular `Compare` with any-two-revision selectors, `Show changed fields only` toggle, exact server decimal strings, CSS `data-label` cards at `<= 767px`, zero client math or best-price rankings). Verified `npm run integration` (49/49 rerun after Slice 5 reservation expiry coincidence), `npm run check` (7/7), and `npm run e2e` (Chrome 2/2 across 9 widths on `/wholesale` & quote compare, unauthorized pricing/history checks, filter reset, revision comparison, and axe-core). Next exact milestone: **Phase 9 · Slice 7 — Admin Dashboard & Operations Polish** (awaiting owner approval).

### Phase 9 · Slice 7 · Completed (23 December 2026)

Added `admin-nav.tsx` (`aria-current="page"` active states across sidebar/mobile/dialog + `Staff access` link) and 8 admin `loading.tsx` skeletons. Refined `admin/layout.tsx`, `admin/page.tsx` (`Promise.allSettled` partial-failure resilience, `formatMoney`, `StatusPill`s, queue badges, permission-filtered `Operations` shortcuts), `metrics.tsx`, `workspace-search.tsx`, and all 23 existing operational routes (`orders`, `products`, `categories`, `inventory`, `alerts`, `movements`, `customers`, `customers/[id]`, `wholesale`, `wholesale/[scope]`, `quotations`, `returns`, `payments/review`, `payments/review/[source]/[id]`, `refunds`, `diagnostics`, `reports` + `activity.tsx`, `promotions`, `promotions/[id]`, `audit`, `staff`, `notifications`, `configuration`) with `Breadcrumbs`, URL-keyed `.admin-filters` flex-wrap bars, `StatusPill`/`Badge`, `EmptyState`, `@shree/ui` `Pagination`, `.admin-dl` metadata lists, and honest `take: 100` notices. Verified `npm run check` (`7/7`), `npm run integration` (`49/49`, prior to frontend-only `audit/page.tsx` & CSS polish), and `npm run e2e` (Chrome `2/2` across 9 widths on `/admin`, `/admin/products`, `/admin/inventory`, `/admin/orders`, active nav, filter reset, and axe-core). Next exact milestone: **Phase 9 · Slice 8 — Cross-Browser, Responsive & Accessibility Verification** (awaiting owner approval).

### Phase 9 · Slice 8 · Completed (24 December 2026) — Phase 9 Complete

Installed user-local Playwright Firefox 162.0 and WebKit 27.2, added `SHREE_BROWSER=firefox|webkit` support in `playwright.config.mjs`, added `e2e/matrix.spec.mjs` (12-width matrix across 7 public/guest routes + 404/empty checks + axe-core), and expanded `e2e/shop.spec.mjs` (12 widths across all 9 route loops + 6 read-only admin invalid-filter `Alert` assertions). Fixed WebKit `Drawer` `Escape` focus restoration via `returnFocusRef` (`packages/ui/client.tsx`, `store-nav.tsx`, `filter-panel.tsx`). Verified `npm run check` (`7/7`), `npm run integration` (`49/49`, prior to frontend-only `Drawer` fix), and **3/3 PASS** on **Chrome** (`2.8m`), **Edge** (`3.2m`), and **Firefox 162.0** (`4.7m`). Documented **WebKit 27.2** honestly (`matrix.spec.mjs` + `Drawer` focus **PASS**; authenticated HTTP loopback blocked by `Secure` cookie flag and plain-`Tab` link skipping default — cookie security **not** weakened) and manual screen-reader testing as `NOT RUN`. Next exact milestone: **HTTPS staging & owner commercial-policy/integration readiness** (do not merge PR #1 or deploy without authorization).
