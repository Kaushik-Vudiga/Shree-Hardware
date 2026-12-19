# Remaining gates in priority order

See IMPLEMENTATION_STATUS.md for verified slices and TEST_REPORT.md for evidence. Work from the existing branch. Keep production and paid providers disabled.

1. **FR-18** Lookup-only queue implemented. Never release a hold on an ambiguous result. Resolve definitive failure, partial allocation, return eligibility, disposition, credit-note rules and warranty with owner/accountant before real processing.
2. **FR-07/09** Approve proof types, key custody, persistent re-encryption and retention/erasure execution. Do not collect real files without approval. Acceptance currently requires a server settlement policy.
3. **FR-12–17/22** Configure approved tax classes, service zones, cutoff, reservation rules and invoice settings. Add delivery evidence if required, invoice delivery and exception reconciliation. Verify sandbox credentials and authorization before any provider calls. Add authenticated read-back, timeouts and retries. Wire a configured notification worker only after consent and provider approval.
4. **FR-01–06/08/10/11/19** Complete authorized product media, advanced catalogue filtering within approved scope, editing scheduled prices and approved eligibility scopes, account verification and secure reset delivery. Confirm coupon retention on cancelled orders, tier rules, tax treatment and limits. Keep advanced campaigns excluded.
5. **FR-20/21 and §4.3** Add pagination across remaining queues, additional search scopes, delivery and access administration, approved support and policy publication, then additional approved reporting. Improve admin shell and reference fidelity on tablet and mobile.
6. **§§4.7,11,12** Extend manual accessibility, performance and security testing, add browser CI and monitoring, backup retention, restore and deployment rollback rehearsals. No production deployment or merge in this assignment.

- Demo verification gate passed. Keep smoke accounts synthetic. Before any authorization changes rerun lease-loss and first-admin rollback checks.

- Financial follow-up. Exception visibility added. Provider read-back, evidence-based disposition and payment recovery remain blocked.

### Phase 5 · FR-14/18/20 payment exceptions

Follow with versioned configuration proposals and independent review. No activation. Keep exception visibility distinct from payment resolution.

### Phase 5 · FR-12/13/17/18/20/21/22 · Inactive configuration

Local draft preview, history and endorsement gate PASS. Next implement wholesale queues and pricing history. Before activation require authoritative validation, cross-rule conflict checks, snapshot tests and owner authorization.

### Phase 5 · FR-07/08/20/21/22 · Wholesale queues and pricing

Wholesale directories, status changes and tier history PASS. Next expand searchable catalogue, product metadata and image controls.

### Phase 5 · FR-01/02/03/06/19 · Catalogue and galleries

SKU, gallery, archive and retail history checks added. Next focus on profile security and saved address defaults.

### Phase 5 · FR-04/12/20/21/22 · Account security

Local self-service password and address controls PASS. Next add movement history filters and improve return/refund queues.

### Phase 5 · FR-10/18/20 · Inventory and return queues

Queue filters and privacy checks PASS. Next extend promotion search and history without changing commercial eligibility.

### Phase 5 · FR-06/20/21 · Promotion usage

Local search and redemption history covered. Next add reporting metrics with explicit dates and accounting limits.


### Phase 6 · FR-06/20 · Coupon verification

Complete the reporting checkpoint, then worker diagnostics.


### Phase 6 · FR-20/21 · Reporting and immutable dimensions

Add permissioned worker diagnostics, bounded expiry sweeps and shutdown tests.


### Phase 6 · FR-09/10/20/22 · Worker diagnostics

Verify recovery on a populated synthetic clone, conflict handling, role isolation and claim interruption.


### Phase 6 · FR-04/14/18/21/22 · Evidence and privilege boundaries

Rehearse populated recovery with revised grants. Verify mobile navigation, isolated demo and CI browser coverage.


### Phase 6 · FR-20 · Mobile staff navigation

Measure synthetic latency, verify isolated demo, perform release rehearsal.


### Phase 6 · FR-09–22 · Financial restore and measurements

Complete sequential regression, startup checks and the owner handoff.


### Phase 6 · FR-04/09/14–22 · Isolated demonstration

Preserve active branch and verify CI before the backlog test in HANDOFF.md.
