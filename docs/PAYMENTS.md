# Offline order and payment boundary

The storefront can request a preview. With no local zone it returns an explicit block, and with a zone but no signed-off settlement policy it withholds the total. POST checkout/place requires a signed-in owner, matching preview digest and submission UUID. Without settlement configuration it returns 503. Only tests install synthetic settlement rules. The exclusive-price calculator rounds each component on each line to paise, half up. This is a test convention awaiting accountant review. No live tax, seller, HSN, PIN, delivery-window or discount policy exists.

## Provider boundary

All sandbox options in .env.example are disabled or empty. Only the API process can supply them. Never use live credentials. Review the [Orders API](https://razorpay.com/docs/api/orders/create/), [callback integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [raw webhook authentication](https://razorpay.com/docs/webhooks/validate-test/) before connecting a merchant sandbox. No provider network tests performed.

A committed order has one attempt for a positive balance. Starting it claims the attempt before the remote call. A timeout requires verification, never a blind retry. Callback verification uses the stored order ID and leaves payment pending. Signed payment.captured events enter a restricted inbox before processing. Only normalized fields and a body digest persist. Event identity and row locks protect replay. Non-capture events are ignored. Capture after expiry or a financial mismatch needs manual reconciliation and cannot confirm fulfillment.

## Operational gaps

The local main process polls up to 50 due reservations every 30 seconds. No provider-side lookup, customer payment widget, real refund adapter or production secret management yet. Before sandbox trials add bounded reconciliation for unresolved inbox records. Verify each review case with the provider, reconcile order, amount, currency, capture ID and inventory, and audit any recovery. Do not manually mark orders paid, fabricate a webhook or re-submit an uncertain payment. Private snapshots, alerts, notification delivery and the owner-approved refund process need separate review.

## Synthetic promotion contract

Only a policy explicitly selecting NET_BEFORE_TAX_CONSUME_ON_ORDER permits retail coupons. This test convention excludes wholesale, quotes, stacking and category or variant targeting. Coupons require a currently active promotion and positive total and per-user limits. Percentage and fixed discounts are capped at the lower of the specified cap and merchandise subtotal, allocated by largest paise remainder and deducted before tax. Delivery policy receives the discounted merchandise amount. Checkout takes a write lock on the promotion inside the serializable order transaction, rechecks limits and records both the redemption and discount. The test convention counts cancelled orders too. No store rules inferred. There is no public coupon provisioning or campaign editor.

## Refund reconciliation

FR-18 stages an inspected return as pending, without contacting a merchant. Pending, processing and succeeded amounts consume capture and line balances. RefundSettlement.run is an internal boundary only. It claims a pending refund once, then calls an injected adapter outside the transaction. After a timeout only lookup by the original key is allowed. A trusted adapter must authenticate provider results before returning. The service checks the amount, payment, key, currency and stable refund reference. Success commits a single refund transaction and updates the return, order history and payment balances. Failed results need manual review. No external adapter, restock decision, credit note or real disbursement implemented.
