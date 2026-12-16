# 4. UI/UX and visual design specification

## 4.1 Brand and tokens

Premium Dark Industrial, dark-first across storefront and admin. The written palette overrides all images. Use realistic product photography, restrained gold accents, crisp neutral surfaces and clear hierarchy. No orange/yellow branding, blue-black backgrounds, glow, decorative gradients or generic starter templates.

| **Token**                     | **Value**           | **Use**                       |
|-------------------------------|---------------------|-------------------------------|
| background                    | \#121212            | Page                          |
| surface                       | \#1E1E1E            | Cards/sidebar                 |
| surface-elevated              | \#292929            | Hover/elevated                |
| foreground                    | \#F8F7F4            | Primary text                  |
| muted                         | \#A1A1AA            | Secondary text                |
| primary                       | \#C8A96B            | Actions/selection             |
| primary-foreground            | \#121212            | Gold button text              |
| border                        | \#383838            | Decorative dividers           |
| success                       | \#16866A            | Success indicator             |
| error                         | \#F87171            | Error indicator               |
| primary-hover / pressed       | \#D5B980 / \#B4965B | Proposed variants             |
| warning / info                | \#D6A65C / \#93B4D8 | Proposed semantic tokens      |
| success-text / danger-surface | \#6EE7B7 / \#3A2020 | Proposed accessible variants  |
| control-border / focus        | \#737373 / \#C8A96B | Proposed control/focus tokens |

Inter preferred, system sans fallback; tabular numerals for prices and metrics. Desktop/mobile display 48–56/28–32 px; H1 32/24; H2 24/20; H3 20/18; H4 18/16; body 14–16; captions 12–13. Weights 400 body, 500 labels, 600 headings, 700 display. Spacing scale 4,8,12,16,20,24,32,40,48,64,80 px. Controls 44 px (mobile inputs 48); radius 8 controls, 12 cards, 16 dialogs. Lucide outline icons 16–24 px; accessible names. Square thumbnails; preserve whole product in detail gallery; real licensed product assets, not generated product claims.

## 4.2 Responsive shells and navigation

| **Width** | **Layout**                                          |
|-----------|-----------------------------------------------------|
| 320–639   | Mobile stacked, 16 px padding                       |
| 640–767   | Expanded mobile                                     |
| 768–1023  | Tablet, 24 px padding, admin icon rail              |
| 1024–1279 | Landscape tablet/compact laptop, adapt to container |
| 1280–1535 | Desktop, 32 px padding, expanded sidebar            |
| 1536+     | Expanded desktop, bounded readable content          |

Storefront shell: logo, categories, search, delivery location, wishlist, cart, account; footer with policies. Mobile bottom navigation Home / Categories / Search / Cart / Account. Account hub links profile, orders, addresses, wishlist, wholesale and quotations as eligible. Wholesale shell uses entitlement-aware navigation. Focused workflow shell for authentication, checkout, application and RFQ; hide bottom nav when it conflicts with sticky purchase bar or workflow. Admin shell: 240–256 px sidebar, 72 px collapsed rail, 72 px utility header, workspace and contextual detail panel. Mobile nav Dashboard / Products / Orders / Inventory / More; More exposes authorized modules. Admin global search must respect permissions. Bottom nav ~64 px plus safe area.

Product grids 1–2 mobile, 2–3 tablet, 3–5 desktop; categories 2–3/4/6; filters bottom sheet/drawer/sidebar. Admin tables become cards or controlled scrolling on mobile; compact table on tablet; full table desktop. KPI grids 1–2/2–3/4. Charts stacked then adaptive. Detail editor full-screen on mobile, overlay tablet, side panel desktop. Forms stack on mobile; summaries collapse when narrow. No page-level horizontal overflow; preserve keyboard access, orientation, zoom, safe areas and long values.

## 4.3 Route and screen contracts (proposed paths)

| **Route group**                         | **Required content and actions**                                                                                       |
|-----------------------------------------|------------------------------------------------------------------------------------------------------------------------|
| /                                       | Search-first header, category cards, product sections, wholesale entry, service cues                                   |
| /categories/\[slug\], /search           | Breadcrumbs, query, actual result count, brand/attribute/price/stock filters, sort, pagination, grid/list synchronized |
| /products/\[slug\]                      | Gallery, SKU, selling unit, specifications, quantity, availability, delivery check, eligible tier table, cart/wishlist |
| /cart                                   | Line quantities and units, remove/clear confirmation, stock/price warnings, authoritative totals, checkout             |
| /checkout                               | Address, serviceability, fee, payment method, review, verified payment and recovery                                    |
| /orders/\[id\]/confirmation             | Confirmed order/payment state, summary, tracking; no false success                                                     |
| /login, /register                       | One active form, explicit consent, secure verification/reset; no unapproved social login                               |
| /account, /account/profile              | Account hub, profile and security settings                                                                             |
| /account/addresses                      | Owned addresses, add/edit/delete, serviceability from backend                                                          |
| /account/wishlist                       | Saved products, empty state, remove and cart actions                                                                   |
| /account/orders, /account/orders/\[id\] | Order history, status timeline, immutable snapshots, issued invoice, eligible returns                                  |
| /wholesale                              | Approved dashboard, account status, pricing and quotation links                                                        |
| /wholesale/apply                        | Business details, secure document upload, submission and status                                                        |
| /wholesale/quotations/new               | Products/units, project/delivery details, review, submit                                                               |
| /wholesale/quotations/\[id\]            | Quote history/detail, validity, accept/reject, conversion result                                                       |
| /admin                                  | Real KPIs, sales chart, order distribution, alerts, operational queues                                                 |
| /admin/products                         | Search/filter, SKU/unit/media editor, publish/archive, category/brand management                                       |
| /admin/inventory                        | Stock and reservations, movement history, adjustment reason, conflict recovery                                         |
| /admin/orders                           | Order detail, separate payment/fulfilment status, pick/pack/delivery, eligible returns/refunds                         |
| /admin/customers                        | Customer list/detail, secure reset, status and order history                                                           |
| /admin/wholesale/accounts               | Account status and eligible pricing rules; no credit/membership tiers                                                  |
| /admin/wholesale/applications           | Review restricted documents, decision and reason, audit                                                                |
| /admin/quotations                       | RFQ queue, quote builder, revisions, validity, send and conversion status                                              |
| /admin/reports                          | Date filters, documented metrics, accessible charts, authorized export                                                 |
| /admin/notifications                    | Read/unread, operational alerts, relevant record links                                                                 |
| /admin/promotions                       | Only approved basic coupon/promotion functionality; advanced campaigns excluded pending approval                       |
| /policies, /support                     | Delivery, returns, warranty, privacy, terms and contact content                                                        |

Route count is not the image count. The tracked 25 desktop references include overlapping views; the route groups above also cover required non-mockup support pages. Confirm route inventory in Prompt 0. Settings for delivery and business configuration are necessary operational capabilities; advanced settings UI is not automatically approved.

## 4.4 Reusable components and state ownership

Primitives: Button, IconButton, Input, Textarea, Select, Checkbox, RadioGroup, Switch, Badge, Card, Tooltip, Tabs, Accordion, Progress, Spinner, Skeleton, Alert, Toast, Dialog, ConfirmationDialog, Drawer, BottomSheet, DropdownMenu, Pagination, Breadcrumbs. Composite: PageHeader, SearchBar, FilterBar/Panel, DataTable, ResponsiveDataList, DetailDrawer, FormField/Section, FileUploader, EmptyState, ErrorState, StatusTimeline, StepIndicator, DateRangeFilter, MetricCard, ChartCard, BulkActionBar, UnsavedChangesDialog.

Commerce: ProductCard/Grid/Gallery, CategoryCard, PriceDisplay, StockBadge, QuantitySelector, WholesalePricingTable, AddToCartButton, WishlistButton, CartItem/Summary, DeliveryEligibility, AddressCard/Form, PaymentMethodSelector, CheckoutSummary, OrderCard/Timeline/Summary, InvoiceDownloadAction. Wholesale: ApplicationForm, BusinessDocumentUploader, AccountStatus, QuotationProductRow, RequestForm, QuotationDetails, acceptance/rejection dialogs. Admin: ProductEditor, InventoryTable, StockAdjustmentForm, StockMovementTimeline, InventoryConflictAlert, OrderDetailPanel, CustomerDetailPanel, WholesaleApplicationReview, QuotationEditor, NotificationFeed, ReportFilterPanel.

Keep local UI state local, form state in forms, filters in URL where useful, server data in a cache with invalidation. Backend owns cart, stock, entitlement, prices, payment, permissions. Feature modules own domain components; shared UI only for reusable primitives. Use CSS custom properties and strict TypeScript. Radix/shadcn, TanStack Query/Table, React Hook Form, Zod, Recharts, Storybook and axe are candidates, not mandatory installs. Evaluate necessity and versions in Prompt 0.

## 4.5 Interaction and motion contract

Default, hover, pressed, focus, selected, loading, disabled, read-only, empty, success, warning, error, pending, conflict, unauthorized and offline states as applicable. Skeletons match content dimensions, \#1E1E1E/#292929, subtle 1500 ms pulse or static reduced-motion. Preserve existing content on background refresh. Use localized loading labels; progress percentages only if measurable. Empty cart/wishlist/orders invite shopping; empty search invites clearing filters; empty admin lists invite appropriate creation or filter reset. Network failure is not empty data. Inline field errors preserve safe inputs; critical errors persist beyond toast. Never show internal exceptions.

| **Motion token** | **Duration** | **Use**                                      |
|------------------|--------------|----------------------------------------------|
| instant          | 80 ms        | Press feedback, scale 0.98                   |
| fast             | 150 ms       | Hover/icon/tab indicator                     |
| normal           | 200 ms       | Gallery crossfade, accordion, filter changes |
| medium           | 250 ms       | Modal fade/scale                             |
| slow             | 300 ms       | Drawer/bottom sheet slide                    |
| reveal           | 400 ms       | Selective storefront reveal, 12–16 px max    |

Easing standard cubic-bezier(0.2,0,0,1); enter (0,0,0.2,1); exit (0.4,0,1,1); linear for continuous progress. Product image hover max 1.03. Toast success 3s, info 4s, warning 5s, error 6s or persistent; desktop/tablet bottom-right, mobile above sticky controls. Modal focus trap and restore, safe initial focus for destructive actions, accessible dismissal; protect unsaved changes. Nonmodal drawers do not trap focus. Reduced motion disables scaling, shimmer, decorative reveals and chart animation; content always available. CSS first, selective Motion for React; no GSAP, Three.js, Lenis, Lottie or WebGL in MVP. No artificial delays, confetti, flying cart products, scroll hijacking or animation-dependent functionality.

## 4.6 Business-safe feedback and correction register

Server confirms cart updates before persistent badge changes (proposed badge = distinct lines). Rapid quantity changes must not allow stale responses to overwrite new state. Price changes require review. Checkout validates address, delivery, stock, price and tax before payment; pending verification is not failure or success. Verify existing payment before retry; never claim no money deducted without evidence. Zero-total path separate. Order history address immutable; invoice download only when issued. Wholesale approval only after authorized transaction; quote review before submission, accept once after expiry/eligibility checks. Inventory conflict: refresh and reconcile; if stock changed 450 to 620 and +200 remains valid, commit 820 transactionally, not stale 650. Discard changes never means saved.

Illustrative tiers 1–49 bags ₹395, 50–99 ₹390, 100+ ₹382; 50 bags = ₹19,500, 51 = ₹19,890, 100 = ₹38,200. Example cart: 100 bags ₹38,200 + 10 MT ₹620,000 + 50 m ₹7,400 = ₹665,600; + ₹680 delivery = ₹666,280 before any additional applicable tax/discount. Not production prices. Never sum incompatible quantities (200 bags + 5 MT + 50 m is three lines, not 255 units). Use actual backend results and documented analytics formulas. Low-stock decrease may be good; semantic color depends on meaning. No hardcoded service area, delivery radius, ETA, approval SLA, upload limit, sample metrics or customer details. No pickup, POS, stock transfers, AI, voice search, barcode scanning, credit or membership tiers. Reviews, Buy Now, advanced campaigns and external login/messaging require approval. Secure reset rather than admin password exposure. Map statuses to schema, not image labels.

## 4.7 Accessibility, performance and acceptance

WCAG 2.2 AA target: normal text 4.5:1, large text and applicable controls 3:1; verify actual combinations. Visible focus, keyboard operation, explicit labels, screen-reader announcements, no color-only or hover-only actions, accessible chart summaries, safe modal focus, 44 px preferred targets. Test 320x568, 360x800, 390x844, 430x932, 768x1024, 1024x768, 1280x720, 1440x900, 1920x1080, 2560x1440 plus intermediate widths, zoom and orientation. LCP \<=2.5s, INP \<=200ms, CLS \<=0.1 at 75th percentile in real-user data; aim 60 FPS where practical. Optimize images, stable dimensions, code splitting, avoid admin bundles on storefront. Test rapid quantity updates, tier boundaries, failed add-to-cart, payment retries, duplicate orders/quotes, inventory conflicts, upload errors, unauthorized actions, discard, keyboard, reduced motion, mobile keyboard, long values and modal focus restoration. No feature complete without real API integration, all applicable states, responsive/accessibility checks and passing tests.

## 4.8 Visual reference registry

Historical tracking: 25 desktop, 8 responsive, 6 interaction boards = 39 planned references; actual image files include overlapping views. R01 homepage; R02 category; R03 product; R04 cart; R05 checkout; R06 quotation request; R07 tablet admin dashboard; R08 mobile admin products. I01 component states; I02 skeletons; I03 empty/error/success; I04 overlays; I05 commerce sequences; I06 admin/wholesale sequences. Desktop groups correspond to 4.3; Marketing & Promotions is conditional. Images are static and may contain incorrect colors, totals and scope. Do not copy those defects. The written specification governs. A file-level manifest and selected reference images should be supplied before visual implementation; no image regeneration is required.
