# Antigravity UI refinement plan

Use the numbered boards in design-references/REFERENCE_MANIFEST.md with the written V2 UI contract. Keep existing server calls, shared contracts, audit controls and order state guards. Do not build mock transactions to match the artwork. Primary implementation is apps/web/src/app and apps/web/src/components. The token source is packages/ui/tokens.css.

## Board-to-route map

| Boards             | Working route and component                                                                       | Differences, missing states and prerequisites                                                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 04, 01, 43         | /, shell, catalogue                                                                               | Mobile screenshot shows search, workshop hero, category tiles and bottom bar. Board has denser service cues, delivery location and trade entry. Show only verified location and claims. Add direct desktop wishlist entry and resilient category failure feedback                           |
| 45, 07, 15, 21     | /search, /categories/[slug], /products/[slug], catalogue, purchase, wishlist                      | Filters and product media need work. Maintain unit, conversion and availability hierarchy. Add filter sheet with focus restoration, gallery, no-results reset and unavailable variant states using existing spec and gallery data                                                            |
| 09, 32, 36, 33, 49 | /cart, /checkout, customer, review                                                                | Retain repricing and disabled checkout. Improve sticky summary, explicit repricing acknowledgement and retry messages. Windows and live payment require approved backend policies                                                                                                           |
| 05, 14, 22         | /orders/[id]/confirmation, /account/orders and detail, order-actions, returns                     | Use factual timeline and order summary. Board's success badge, payment method, ETA and downloadable invoice require verified evidence. Include late review, expiry, failed and returned states. Keep tracking accessible with reduced motion                                                |
| 46, 10, 11, 13     | /login, /register, /account, /account/addresses, /account/wishlist, access, customer, wishlist    | Profile editor is embedded. Separate /account/profile and security settings remain. Improve address defaults and entry errors. Verification and recovery links need provider support                                                                                                        |
| 06, 28, 29, 24, 19 | /wholesale, /wholesale/quotations/new, list and detail, composer, requests, quote-history, proofs | Application is embedded, no separate /wholesale/apply or rich trade dashboard. Improve revision comparison, expiry, pending and rejection states. Keep real files disabled until key and retention approval                                                                                 |
| 16, 35, 17, 23, 26 | /admin, /admin/products, /admin/inventory and alerts, admin, prices, reorder, workspace-search    | Desktop sidebar and compact navigation work. Refine tablet rail, filters, table density and editable drawers. Search scopes use existing permissions. Need complete attribute/media tools and larger movement history                                                                       |
| 20, 37, 27         | /admin/orders, /admin/customers and detail, /admin/returns, /admin/refunds                        | Customer screenshot uses a restrained summary and recent orders in place of the full mock contact panel. Preserve minimal fields, no prefetch on audited reads. Improve master/detail layout, sticky headings, empty queues and exception links. Payment reconciliation needs backend cases |
| 12, 31, 44, 03     | /admin/wholesale, /admin/quotations, proofs, requests, composer                                   | Combined staff review differs from distinct /admin/wholesale/accounts and /admin/wholesale/applications. Add status-filtered queues and side-by-side evidence only with independent grants. Keep pending review and stale version states                                                    |
| 18, 02, 42         | /admin/reports, /admin/notifications, /admin/promotions, /admin/audit, metrics, prices            | Desktop screenshot shows dated metrics and bar chart with tabular values. Add accessible chart descriptions, range context and empty periods. Board 42 is conditional, basic coupon scope only. No financial settlement claims                                                              |
| 08, 30, 34, 43, 49 | Shared forms, loading, error, not-found and empty components, /support and /policies              | Current screens favor inline sections, details and native confirmation. Add consistent skeletons, form recovery, disabled reasons and accessible confirmations. Approved contacts and versioned content still required                                                                      |

Legacy and alternate boards 25, 38–41, 47, 48 and 50–53 are secondary composition references. Ignore sample geography, pickup, unapproved provider marks, prices, ratings or customer claims. Do not reuse the boards as assets.

## Visual and interaction acceptance

1. Keep #121212 background, #1E1E1E panels, #292929 elevation, #F8F7F4 text, #C8A96B gold, #A1A1AA muted text and #383838 decorative borders. These tokens match the written palette. Keep the stronger control border and gold focus ring. Avoid the brighter orange-yellow visible on some boards. Replace any ad-hoc colors with semantic tokens after checking contrast. Use Inter and tabular amounts. Check long IDs, SKU strings and currency alignment at 200% zoom.
2. Reproduce the production build locally. Review screenshots in ignored test-results before changing layouts. Home is tested for horizontal overflow at 320, 360, 390, 430, 768, 1024, 1280, 1440, 1920 and 2560. Extend these assertions to dense staff lists, opened editors and confirmation, then verify real touch and safe-area behavior. Add tablet rail and check header/sidebar limits. Never stack navigation over purchase actions.
3. Exercise keyboard-only skip link, disclosure, search, pagination, edit confirmation and cancellation. Every actionable control should have a visible label or accessible name, strong focus, room for a 44px touch target and a disabled reason. Announce asynchronous errors, preserve input on failure and avoid duplicate submissions. Modal dialogs must trap and restore focus, close accessibly and initially focus a safe action. Nonmodal panels keep the rest of the page reachable.
4. Premium Industrial Motion uses 80ms press at 0.98, 150ms hover, 200ms filter and gallery changes, 250ms modal, 300ms drawer and selective 400ms reveals of 12–16px maximum. Standard easing is cubic-bezier(0.2,0,0,1). Limit product hover zoom to 1.03. Suppress transforms, shimmer, decorative reveals and chart motion under reduced motion. Keep information visible immediately. No scroll hijacking, glow or unverified success animations.
5. Prioritize staff exception usability, then mobile checkout and trade review, then storefront media and visual polish. Compare before and after at matched widths and record findings by board number. Run lint, typecheck, build, browser journeys and selected axe checks after each group. Automated scans do not establish keyboard, screen-reader or WCAG compliance.

### Phase 5 · FR-14/18/20 payment exceptions

Boards 20 and 02 inform the staff queue and notifications. /admin/payments/review uses responsive cards, an accessible filter form and a separate audited detail route. Keep mobile evidence read-only.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Review /admin/configuration preview, audit history and long values at narrow widths. Mobile admin tools open via More. Preserve the persistent inactive warning and separate decision form.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

Boards 12, 31 and 44 reviewed. Refine /admin/wholesale/accounts and /applications, selected detail, decision history and /pricing/[id] without broadening access. Retain existing inline confirmation and reauthentication warning.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

Boards 15, 17 and 23 reviewed. Refine catalogue filters, compact specification entry, gallery positions and price timeline. Keep local placeholder labels and alt text until licensed photos exist.

### Phase 5 · FR-04/12/20/21/22 · Account security

Boards 10 and 11 inspected. Preserve labelled password controls, clear session expiry, account navigation and independent address choices at narrow widths.

### Phase 5 · FR-10/18/20 · Inventory and return queues

Inventory board 26 reviewed. Check long SKUs, reference wrapping, date filters and financial permission combinations. Retain independent return and refund filters.

### Phase 5 · FR-06/20/21 · Promotion usage

Retain distinct empty history and disabled activation states at /admin/promotions and /admin/promotions/[id].

## Phase 6 implementation map

Use the route and component tables in [the inventory](COMPONENT_AND_ROUTE_INVENTORY.md) for the source file and permission of every action. Apply the typography, spacing, color, focus and motion checks above to each group. The differences below are a work list. Only the states covered in TEST_REPORT have browser evidence.

| Primary boards | Surface and API resources | Specific next comparison |
|---|---|---|
| 04, 01, 45, 07, 15, 21 | Home, category, search, product. products, categories, cart/items | Tighten brand/search spacing, card media ratios, product specs and SKU wrapping. Gallery editor exists. Customer images still require rights and provider setup. Add keyboard filter sheet and restrained zoom |
| 09, 32, 36, 33, 05, 49 | Cart, checkout and confirmation. cart, addresses, checkout, orders | Align quantities and totals with tabular figures. Keep sticky purchase control clear of navigation. Distinguish stale price, expired hold, no service, pending verification and confirmed |
| 10, 11, 13, 14, 22, 46 | Profile, addresses, wishlist, tracking, returns, login and registration. me, auth, addresses, wishlist, orders, returns | Pair security actions with explanations. Preserve error focus, inline retry and password sign-out. Tighten tracking hierarchy and return quantity context. No recovery delivery or official invoice yet |
| 06, 28, 29, 24, 19 | Wholesale application, dashboard, composer, list, detail. wholesale, rfqs, quotes | Compact quantity and unit columns. Show expiry and differences between revisions. Use explicit rejected, withdrawn and expired states. Keep documents private |
| 16, 35, 17, 23, 26 | Dashboard, products, pricing, inventory, movements and alerts. admin/products, admin/retail-prices, admin/tiers, admin/inventory | Verify tablet rail and 44px targets. Keep sales units next to prices, base units next to movements. Use dense headers, inline filters and safe single-column editors |
| 20, 37, 27, 12, 31, 44, 03 | Orders, returns, refunds, customer detail, accounts, applications, quotes and payment review. admin/order-history, admin/customers, admin/wholesale, admin/rfqs, admin/payments/review | Use concise status labels and wrapping references, compare queue readability against tablet board 35. Reuse staff-menu.tsx. Keep provider evidence masked, proof review separate and exceptions read-only |
| 18, 02, 42 | Reports, promotions, notifications, audit, inactive proposals and diagnostics. admin/reports, admin/promotions, admin/notifications, admin/audit, admin/configuration, admin/diagnostics | At 320px the new dialog clears the first screen after navigation. Report controls are readable but the long stacked ranking list needs grouping and scrolling cues. Keep units explicit. Add a text summary beside charts and retain keyboard tables. Marketing remains conditional |
| 43, 08, 30, 34 | Shared system, support and policies. No approved content service | Use semantic tokens, skeletons matching final content, inline errors and focus recovery. Pair any toast with persistent text. Preserve disabled reasons and honest unavailable content. Modal traps and drawer focus must be tested |
| 25, 39 | Legacy checkout | Defer to 36 and 33 |
| 38, 41 | Legacy wishlist and profile | Defer to 13 and 10 |
| 40, 47 | Legacy product | Defer to 15 and 21 |
| 48, 50, 53 | Legacy cart | Defer to 09 and 32 |
| 51, 52 | Legacy category | Defer to 45 and 07 |

No new backend behavior follows from an illustration. Keep muted gold for primary actions and focus, graphite for panels and warm white for headings. Use existing Inter weights and tabular amounts. Compare labels, spacing rhythm and line wraps at each required width before changing the type scale. Never collapse commercial warnings into decoration.
