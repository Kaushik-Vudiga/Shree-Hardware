# Offline order and payment boundary

The storefront can request a preview. With no local zone it returns an explicit block, and with a zone but no signed-off settlement policy it withholds the total. There is deliberately no public place-order action. The internal Checkout.place use case is exercised with synthetic rules only in tests. The exclusive-price calculator rounds each component on each line to paise, half up. This is a test convention awaiting accountant review. No live tax, seller, HSN, PIN, delivery-window or discount policy exists.

## Provider boundary

All sandbox options in .env.example are disabled or empty. Only the API process can supply them. Never use live credentials. Review the [Orders API](https://razorpay.com/docs/api/orders/create/), [callback integration](https://razorpay.com/docs/payments/payment-gateway/web-integration/standard/integration-steps/) and [raw webhook authentication](https://razorpay.com/docs/webhooks/validate-test/) before connecting a merchant sandbox. No provider network tests performed.

A committed order has one attempt for a positive balance. Starting it claims the attempt before the remote call. A timeout requires verification, never a blind retry. Callback verification uses the stored order ID and leaves payment pending. Signed payment.captured events enter a restricted inbox before processing. Only normalized fields and a body digest persist. Event identity and row locks protect replay. Non-capture events are ignored. Capture after expiry or a financial mismatch needs manual reconciliation and cannot confirm fulfillment.

## Operational gaps

No scheduled expiry or reconciliation worker, provider-side lookup, customer payment widget, refund flow, or production secret handling yet. Payments.expire and Payments.process are internal operations. Before sandbox trials add a bounded worker to scan expired ACTIVE reservations and retry unresolved inbox records. Verify each review case with the provider, reconcile order, amount, currency, capture ID and inventory, and audit any recovery. Do not manually mark orders paid, fabricate a webhook or re-submit an uncertain payment. Private snapshots, alerts, notification delivery and the owner-approved refund process need separate review.
