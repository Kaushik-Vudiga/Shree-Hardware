# Ordered gates

1. Install locked npm workspaces, validate lint, types, tests, build and health.
2. DB-V01–24 PostgreSQL roles, parser, replay, hardening, seed, constraints and restore. V17–19 at respective domain gates.
3. FR-04/21 identity, revocation, guards, audit and reset.
4. FR-01–03/19 catalogue, publish, variants, units and media.
5. FR-06/08/10/11 pricing, tax boundary, stock ledger and races. FR-05 guest cart + merge.
6. FR-04/07–09 customer, private documents, wholesale approvals, tier visibility, RFQ and one-time conversion.
7. FR-11–13 delivery configuration, owned address and authoritative checkout preview.
8. FR-13–15/17 atomic reservations, orders, Razorpay sandbox inbox/reconciliation, invoice and retry tests.
9. FR-16/18/22 shipment, returns, refunds, event delivery and concurrency tests.
10. FR-20/21 operations, reports, route/state and accessibility review per §§4.3, 4.7 and 11.
11. §12.3–4 recovery, monitoring, release review and owner signoff. Deployment outside assignment.

- Gate 1 PASS locally for workspaces, web/api builds, health, lint and types. CI configured, remote run NOT RUN.

- Gate 2 PASS local PostgreSQL foundation. See DATABASE_REVIEW_REPORT.md. Domain concurrency gates pending.

- Gate 3 local FR-04/21 PASS for registration, session guards, logout, reset consumption, service audit and administrator provisioning command. Email delivery BLOCKED.

- Gates 4–5 and cart API slice PASS local FR-01–03/05/06/10/11/19/21 for product publication, pricing, adjustments and merge. Partial requirements, UI pending.

- Local browser slice PASS home/search/detail, login, admin products/inventory and cart. Desktop and mobile screenshots reviewed. Unimplemented routes remain open.

- Gate 6 local slice PASS profile, owned addresses, PIN lookup, wholesale submit/review/suspend, tiers, RFQ intake and queue. FR-07/09 PARTIAL.

- Gates 7–8 PARTIAL. Local address preview and order reads, internal settlement transactions and disabled Razorpay sandbox adapter. FR-11–15. Demo seed available.

- FR-09 internal quotation service PASS for negotiated line snapshots, revision, withdrawal, expiry validation, and single-use order creation. Public UI covers RFQ submission and review only.

- FR-15–17/20/22 operations slice PASS internal invoice issuance, single-shipment transitions, paid order metric and in-app updates. Order and report screens compiled.

- FR-18 local return and refund domain PASS in apps/api/src/modules/returns.ts. Only stages pending refunds.

- FR-18 connected account and staff return panels, authenticated lists, review and pending holds.

- FR-09 customer and staff quotations connected through revision, review, withdrawal, decline, conversion and order history. Migration 0008 adds nullable destination.

- FR-07 proof upload, protected download and approval gate PASS with synthetic fixtures. See PRIVATE_PROOFS.md.

- FR-22 transactional notifications across accounts, wholesale, offers, orders, payment, delivery, returns and pending refunds. Dispatch adapter in modules/notifications.ts.

- FR-15/16 customer tracking includes address snapshot, courier and active hold. Pre-payment cancellation, local expiry sweep and history implemented.

- FR-20/21 role dashboard, dated reports, daily gross table and chart, audited CSV and staff event filters implemented.

- FR-06/11/13 policy-gated cart placement, net pricing and atomic coupon limit, plus configurable proof bytes and simplified admin header.

- FR-18 settlement interface and synthetic replay PASS. Chrome now covers order through receipt, inspection and pending refund.
