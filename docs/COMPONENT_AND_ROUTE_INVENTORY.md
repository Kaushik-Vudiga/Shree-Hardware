# Component and route inventory

Verified source map for the Phase 6 checkout. Route paths are relative to apps/web/src/app, each ending in page.tsx. Read permissions describe data, including when a page renders a denial or sign-in prompt. Staff means a signed-in member with relevant permissions. Member reads remain ownership scoped. Check staff actions separately in the API table.

## 46 Next routes

| Route | Read scope | Main resources | Function |
|---|---|---|---|
| /account/addresses | member | addresses, delivery | address defaults, eligible PIN |
| /account/orders/[id] | owner | orders, returns, notifications | tracking and claims, real invoice blocked |
| /account/orders | member | order-history | filters and paging |
| /account/profile | member | me, auth/sessions, auth/password | security and session changes, verification blocked |
| /account/wishlist | member | wishlist | saved variants |
| /account | member | me, auth/logout | account shortcuts |
| /admin/audit | audit.read | admin/audit | activity filters |
| /admin/configuration | configuration.draft or configuration.review | admin/configuration | inactive proposal history, no publishing |
| /admin/customers/[id] | customers.manage | admin/customers/:id | limited profile with separate order permission |
| /admin/customers | customers.manage | admin/customers | directory, no role management |
| /admin/diagnostics | operations.read | admin/diagnostics | queue age and process status |
| /admin/inventory/alerts | inventory.read | admin/inventory/alerts | stock warnings |
| /admin/inventory/movements | inventory.read | admin/inventory/movements | ledger history |
| /admin/inventory | inventory.read | admin/inventory | balances, adjustments require inventory.adjust |
| /admin/notifications | staff event permission | admin/notifications | read state by permitted template |
| /admin/orders | orders.read | admin/order-history, admin/orders/:id | whole shipment transitions |
| /admin/payments/review/[source]/[id] | payments.read | admin/payments/review/:source/:id | audited detail, no resolution |
| /admin/payments/review | payments.read | admin/payments/review | exception filters |
| /admin/products/retail/[id] | pricing.read + pricing.manage | admin/retail-prices | period history and scheduling |
| /admin/products | catalog.manage | admin/products, categories, admin/units | gallery, SKU, archive and publishing |
| /admin/promotions/[id] | pricing.read | admin/promotions/:id/history | redemptions, additional order permission |
| /admin/promotions | pricing.read | admin/promotions | coupon search and management |
| /admin/quotations | quotations.manage | admin/rfqs, admin/quotes | preview, revision, withdrawal |
| /admin/refunds | payments.read | admin/refunds | holds and gated lookup |
| /admin/reports | reports.read | admin/reports, activity, CSV | date range, scoped metrics |
| /admin/returns | orders.read | admin/returns | inspection, staged refund |
| /admin/search | staff | scoped destination reads | workspace navigation |
| /admin/wholesale/[scope] | wholesale.read | admin/wholesale/:scope | applications and accounts |
| /admin/wholesale/pricing/[id] | pricing.read + pricing.manage | admin/tiers | band schedule |
| /admin/wholesale | wholesale.read or quotations.manage | admin/wholesale, admin/rfqs | review queue |
| /admin | staff | admin/reports when authorized | workspace overview |
| /cart | cookie | cart, cart/items | guest and owned basket |
| /categories/[slug] | public | products, categories | filtered list |
| /checkout | member for placement | cart, addresses, checkout | preview and place, policy gated |
| /login | public | auth/login | password login |
| /orders/[id]/confirmation | owner | orders/:id | confirmed or pending state |
| /policies | public | static | terms require owner copy |
| /products/[slug] | public | products/:slug, cart/items | variant, unit, price and availability |
| /register | public | auth/register | local registration |
| /search | public | products | search results |
| /support | public | static | contact information blocked |
| /wholesale/quotations/[id] | owner | rfqs/:id, quotes/:id | version and response |
| /wholesale/quotations/new | eligible wholesale | rfqs, products | request composer |
| /wholesale/quotations | member | rfqs | request history |
| /wholesale | member for application | wholesale, wholesale/:id/proof | application and status |
| / | public | categories, products | home and retail discovery |

## 107 Nest handlers

Under /api/v1. Sources in apps/api/src/modules except app.ts, expiry.ts and demo.ts in apps/api/src. Public cart means session or guest cookie ownership. All browser writes require the configured origin, JSON and X-Shree header. The signed webhook has a separate boundary. API permissions below are entry checks. Services also enforce ownership, state, eligibility, redaction and policy. Demo handlers are absent from the ordinary app. Staff notifications are filtered by orders.read, wholesale.read, quotations.manage or payments.read. Reports and diagnostics have additional field checks.

| Method and path | Entry requirement | Source |
|---|---|---|
| GET ready | public | app.ts |
| GET health | public | app.ts |
| POST demo/orders/:id/payment | owner, verification needs orders.manage + payments.read | demo.ts |
| POST demo/refunds/:id/start | payments.read + payments.refund | demo.ts |
| POST demo/orders/:id/invoice | orders.read + orders.manage | demo.ts |
| GET demo/orders/:id/invoice | owner or orders.read | demo.ts |
| GET admin/diagnostics | operations.read | expiry.ts |
| GET cart | public | cart.ts |
| POST cart/items | public | cart.ts |
| PATCH cart/items | public | cart.ts |
| DELETE cart/items/:id | public | cart.ts |
| DELETE cart | public | cart.ts |
| GET wishlist | member | catalogue.ts |
| POST wishlist/:id | member | catalogue.ts |
| DELETE wishlist/:id | member | catalogue.ts |
| GET categories | public | catalogue.ts |
| GET products | public | catalogue.ts |
| GET products/:slug | public | catalogue.ts |
| GET admin/products | catalog.manage | catalogue.ts |
| GET admin/units | catalog.manage | catalogue.ts |
| POST admin/categories | catalog.manage | catalogue.ts |
| POST admin/products | catalog.manage + pricing.manage | catalogue.ts |
| POST admin/products/:id/variants | catalog.manage + pricing.manage | catalogue.ts |
| PATCH admin/products/:id | catalog.manage | catalogue.ts |
| POST checkout/preview | member | checkout.ts |
| POST checkout/place | member | checkout.ts |
| POST orders/:id/cancel | member | checkout.ts |
| GET order-history | member | checkout.ts |
| GET orders | member | checkout.ts |
| GET orders/:id | member | checkout.ts |
| GET admin/configuration | configuration.draft or configuration.review | configuration.ts |
| POST admin/configuration/preview | configuration.draft | configuration.ts |
| POST admin/configuration/drafts | configuration.draft | configuration.ts |
| POST admin/configuration/:id/review | configuration.review | configuration.ts |
| PATCH me | member | customers.ts |
| GET addresses | member | customers.ts |
| POST addresses | member | customers.ts |
| POST addresses/:id/default | member | customers.ts |
| PATCH addresses/:id | member | customers.ts |
| DELETE addresses/:id | member | customers.ts |
| GET delivery/:pin | public | customers.ts |
| GET admin/customers | customers.manage | directory.ts |
| GET admin/customers/:id | customers.manage | directory.ts |
| POST auth/register | public | identity.ts |
| POST auth/login | public | identity.ts |
| GET auth/sessions | member | identity.ts |
| POST auth/sessions/revoke-others | member | identity.ts |
| POST auth/password | member | identity.ts |
| POST auth/logout | current cookie | identity.ts |
| POST auth/reset/request | public, delivery disabled | identity.ts |
| POST auth/reset | valid single-use token | identity.ts |
| GET me | member | identity.ts |
| GET admin/inventory | inventory.read | inventory.ts |
| GET admin/inventory/alerts | inventory.read | inventory.ts |
| POST admin/inventory/:id/reorder | inventory.read + inventory.adjust | inventory.ts |
| GET admin/inventory/movements | inventory.read | inventory.ts |
| GET admin/inventory/:id | inventory.read | inventory.ts |
| POST admin/inventory/adjustments | inventory.adjust | inventory.ts |
| GET admin/order-history | orders.read | operations.ts |
| GET admin/orders | orders.read | operations.ts |
| POST admin/orders/:id | orders.manage + delivery.manage | operations.ts |
| GET admin/notifications | permitted staff event keys | operations.ts |
| GET notifications | member | operations.ts |
| POST notifications/:id/read | member | operations.ts |
| GET admin/payments/review | payments.read | payment-review.ts |
| GET admin/payments/review/:source/:id | payments.read | payment-review.ts |
| POST payments/razorpay/order | member | payments.ts |
| POST payments/razorpay/callback | member | payments.ts |
| POST payments/razorpay/webhook | sandbox only, signed raw body | payments.ts |
| GET admin/retail-prices/:id | pricing.read + pricing.manage | price-admin.ts |
| POST admin/retail-prices | pricing.read + pricing.manage | price-admin.ts |
| GET admin/promotions | pricing.read | price-admin.ts |
| GET admin/promotions/:id/history | pricing.read | price-admin.ts |
| POST admin/promotions | pricing.read + pricing.manage | price-admin.ts |
| PATCH admin/promotions/:id | pricing.read + pricing.manage | price-admin.ts |
| POST admin/promotions/:id/status | pricing.read + pricing.manage | price-admin.ts |
| PUT admin/products/:id/images | catalog.manage | product-media.ts |
| POST wholesale/:id/proof | member | proofs.ts |
| POST admin/proofs/:id | wholesale.read + wholesale.approve + wholesale.proofs.read | proofs.ts |
| POST admin/quotes/preview | quotations.manage | quotes.ts |
| POST admin/quotes | quotations.manage | quotes.ts |
| POST admin/quotes/:id/withdraw | quotations.manage | quotes.ts |
| POST quotes/:id/decline | member | quotes.ts |
| POST quotes/:id/accept | member | quotes.ts |
| GET admin/reports | reports.read | reports.ts |
| GET admin/reports/activity | reports.read | reports.ts |
| GET admin/reports.csv | reports.read | reports.ts |
| GET admin/audit | audit.read | reports.ts |
| GET orders/:id/returns | member | returns.ts |
| GET admin/returns | orders.read | returns.ts |
| GET admin/refunds | payments.read | returns.ts |
| POST admin/refunds/:id/lookup | payments.read + payments.refund | returns.ts |
| POST returns | member | returns.ts |
| POST admin/returns/:id | orders.manage | returns.ts |
| POST admin/returns/:id/refund | payments.refund | returns.ts |
| GET admin/wholesale/:scope | wholesale.read | wholesale-directory.ts |
| GET admin/wholesale/:scope/:id | wholesale.read | wholesale-directory.ts |
| GET admin/tiers/:id | pricing.manage + pricing.read | wholesale-directory.ts |
| GET wholesale | member | wholesale.ts |
| POST wholesale | member | wholesale.ts |
| GET admin/wholesale | wholesale.read | wholesale.ts |
| POST admin/wholesale/:id | wholesale.read + wholesale.approve, proof access for protected approval | wholesale.ts |
| GET rfqs | member | wholesale.ts |
| GET rfqs/:id | member | wholesale.ts |
| GET admin/rfqs | quotations.manage | wholesale.ts |
| POST rfqs | member | wholesale.ts |
| POST admin/tiers | pricing.read + pricing.manage | wholesale.ts |

## Presentation and interaction

Paths start at apps/web/src unless marked packages. Consumers are direct JSX use sites, including composition through another component. Reuse means within this domain. Local means route-specific. All need the visual pass. Gated work has outstanding functional, content or provider dependencies described in BACKEND_READINESS_REPORT. Keep semantic tables and filters together. Share pagination markup across queues, money and timestamp formatting, pending feedback, status text and consistent empty states. Keep distinct confirmation steps, refund gates, server totals and role checks.

| File | Exports | Responsibility | Resources | Consumers | Treatment |
|---|---|---|---|---|---|
| app/admin/reports/activity.tsx | ActivityReport | Segment and ledger cards | admin/reports/activity | /admin/reports | Local, polish |
| app/account/profile/security.tsx | Security | Password and session actions | auth/password, auth/sessions | /account/profile | Local, gated work |
| app/admin/configuration/proposal.tsx | Draft, Review | Draft and review forms | admin/configuration | /admin/configuration, /checkout | Local, gated work |
| app/admin/layout.tsx | Admin | Page frame and navigation | me, categories or staff permissions | Next route convention | Local, polish |
| app/admin/refunds/lookup.tsx | Lookup | Held refund status check | admin/refunds/:id/lookup | /admin/refunds | Local, gated work |
| app/error.tsx | Failed | Retry boundary | none | Next route convention | Local, polish |
| app/layout.tsx | Layout | Page frame and navigation | me, categories or staff permissions | Next route convention | Local, polish |
| app/loading.tsx | Loading | Route fallback | none | Next route convention | Local, polish |
| app/not-found.tsx | Missing | Missing route recovery | none | Next route convention | Local, polish |
| components/access.tsx | Login, Logout | Identity and sign-out | auth | /account, /account/profile, /login, /register | Reuse, gated work |
| components/admin.tsx | Publish, Edit, Adjustment | Catalogue forms and adjustment | admin/products, admin/inventory | /admin/inventory, /admin/products | Reuse, polish |
| components/catalogue.tsx | Cards, Browse | Grid and browse controls | products | /categories/[slug], /, /products/[slug], /search | Reuse, polish |
| components/composer.tsx | Composer | Trade request lines | products, rfqs | /wholesale/quotations/new | Reuse, polish |
| components/customer.tsx | Profile, AddressDefaults, AddressForm, ApplicationForm, Decision, QuoteRequest, TierForm | Account, address, review and tier forms | me, addresses, wholesale, admin/tiers | /account/addresses, /account/profile, /admin/wholesale/[scope], /admin/wholesale, /admin/wholesale/pricing/[id], /wholesale | Reuse, gated work |
| components/forms.tsx | Form, Field, value | Form submission, alerts and fields | caller supplied | security.tsx, proposal.tsx, lookup.tsx, access.tsx, admin.tsx, composer.tsx, customer.tsx, gallery.tsx, order-actions.tsx, prices.tsx, proofs.tsx, purchase.tsx, reorder.tsx, requests.tsx, returns.tsx, review.tsx, simulation.tsx, wishlist.tsx | Reuse, polish |
| components/gallery.tsx | Gallery, Specs, specs, AddVariant | Media and variant editor | admin/products | admin.tsx | Reuse, gated work |
| components/metrics.tsx | Indicators, SalesChart | KPI and daily chart | admin/reports | /admin, /admin/reports | Reuse, polish |
| components/order-actions.tsx | MarkRead, Advance, CancelOrder | Order progression and inbox state | orders, admin/orders, notifications | /account/orders/[id], /account/orders, /admin/notifications, /admin/orders | Reuse, polish |
| components/order-filters.tsx | orderPath, OrderFiltersForm, OrderPages | Filter and page controls | order-history | /account/orders, /admin/orders | Reuse, polish |
| components/prices.tsx | RetailForm, CouponEditor, Toggle | Price changes and campaign controls | admin/promotions, admin/retail-prices | /admin/promotions, admin.tsx | Reuse, gated work |
| components/proofs.tsx | ProofUpload, ReviewProof | Restricted image handling | wholesale/:id/proof, admin/proofs | /admin/wholesale/[scope], /admin/wholesale, /wholesale | Reuse, gated work |
| components/purchase.tsx | Purchase, CartLines | Unit selection and line controls | cart/items | /cart, /products/[slug] | Reuse, polish |
| components/quote-history.tsx | QuoteHistory | RFQ and offer list | rfqs | /admin/quotations, /wholesale/quotations | Reuse, polish |
| components/reorder.tsx | Reorder | Stock threshold | admin/inventory | /admin/inventory/alerts, /admin/inventory | Reuse, polish |
| components/requests.tsx | Requests | Staff quote composition | admin/rfqs, admin/quotes | /admin/wholesale, /wholesale, /wholesale/quotations/[id], quote-history.tsx | Reuse, gated work |
| components/returns.tsx | ReturnPanel | Claim and inspection controls | returns, admin/returns | /account/orders/[id], /admin/returns | Reuse, gated work |
| components/review.tsx | Review | Order preview and submission | checkout | /admin/configuration, /checkout | Reuse, gated work |
| components/shell.tsx | Glyph, Brand, Header, Empty, Heading | Brand, chrome, empty state and heading | caller supplied | /account/orders, /account/wishlist, /cart, layout.tsx, not-found.tsx, /, /products/[slug], catalogue.tsx | Reuse, polish |
| components/simulation.tsx | SimulationAction, Simulation | Isolated test outcomes only | demo | /account/orders/[id], /admin/orders, /admin/refunds, /orders/[id]/confirmation | Reuse, gated work |
| components/wishlist.tsx | SaveProduct, SavedItem | Save and remove | wishlist | /account/wishlist, /products/[slug] | Reuse, polish |
| components/workspace-search.tsx | WorkspaceSearch, routeSearch | Permission scoped navigation | destination route | layout.tsx | Reuse, polish |
| packages/ui/index.tsx | Button | Base button | none | /cart, error.tsx, forms.tsx | Reuse, polish |
| app/admin/staff-menu.tsx | StaffMenu | Mobile workspace dialog | server-filtered links | layout.tsx | Local, polish |

## Shared boundaries

packages/ui/tokens.css owns palette and motion. apps/web/src/app/styles.css owns grid, table overflow, targets and focus. lib/server.ts owns server reads and request-scoped identity, lib/api.ts owns client request handling. packages/contracts/index.ts exports the following runtime values, schemas and helpers. Check the actual Zod definitions and controller-local validation before changing a payload. Types alone do not validate responses.

email, password, credentials, name, registration, id, qty, money, slug, category, unitInput, productInput, adjust, lineInput, browse, profile, address, defaultAddress, confirmPassword, passwordChange, apply, review, tiers, requestFilter, rfq, previewInput, orderInput, paymentLabel, returnStates, istBounds, movementFilter, returnFilters, range, refundFilter, retailChange, couponDraft, orderFilters, directoryQuery, reviewStates, evidenceSource, paymentReviewQuery, paymentEvidence, topics, configTopic, proposalSchemas, draftQuery, proposalInput, proposalReview, wholesaleScope, tierPage, applicationSearch, accountSearch, asset, gallery, adminCatalogue, promotionSearch, workerSummary.
