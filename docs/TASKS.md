# Remaining gates in priority order

See IMPLEMENTATION_STATUS.md for verified slices and TEST_REPORT.md for evidence. Work from the existing branch. Keep production and paid providers disabled.

1. **FR-18** Lookup-only queue implemented. Never release a hold on an ambiguous result. Resolve definitive failure, partial allocation, return eligibility, disposition, credit-note rules and warranty with owner/accountant before real processing.
2. **FR-07/09** Add request search and page navigation, a dedicated RFQ composer, expired-version housekeeping, proof-specific permission, key rotation, retention/deletion controls and required proof rules. Do not collect real files without approval. Acceptance currently requires a server settlement policy.
3. **FR-12–17/22** Configure approved tax classes, service zones, cutoff, reservation rules and invoice settings. Add delivery evidence if required, invoice delivery and exception reconciliation. Verify sandbox credentials and authorization before any provider calls. Add authenticated read-back, timeouts and retries. Wire a configured notification worker only after consent and provider approval.
4. **FR-01–06/08/10/11/19** Complete authorized product media, catalogue filters, related products, wishlist, price and promotion management, account verification and secure reset delivery. Confirm coupon retention on cancelled orders, tier rules, tax treatment and limits. Keep advanced campaigns excluded.
5. **FR-20/21 and §4.3** Add order/return filters, pagination across queues, role-aware global search, delivery and access administration, customer support and policy screens, then additional approved reporting. Improve admin shell and reference fidelity on tablet and mobile.
6. **§§4.7,11,12** Complete accessibility, performance and security review, CI evidence, monitoring, backup retention, restore and deployment rollback rehearsals. No production deployment or merge in this assignment.
