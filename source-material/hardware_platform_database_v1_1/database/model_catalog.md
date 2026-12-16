# Database Model Catalogue

The Prisma schema currently contains 75 models grouped by the modular-monolith domain boundaries.

| Module | Tables / Prisma models | Purpose |
|---|---|---|
| Identity & access | `User`, `Role`, `Permission`, `UserRole`, `RolePermission`, `UserSession` | Accounts, RBAC and server-managed sessions |
| Customer | `CustomerProfile`, `CustomerAddress` | Customer details and saved addresses |
| Wholesale | `WholesaleApplication`, `WholesaleDocument`, `WholesaleAccount` | Business onboarding, private verification files and approved wholesale access |
| Catalogue | `Brand`, `Category`, `Product`, `ProductCategory`, `ProductImage`, `ProductVariant`, `ProductAttribute`, `AttributeValue`, `VariantAttributeValue` | Catalogue content, categories, brands, specifications and sellable SKUs |
| Units | `UnitOfMeasure`, `VariantSalesUnit` | Base stock units, customer selling units and per-SKU conversions |
| Pricing & promotions | `RetailPrice`, `WholesalePriceTier`, `Promotion`, `PromotionVariant`, `PromotionCategory`, `Coupon`, `CouponRedemption`, `OrderPromotion` | Effective-dated retail prices, quantity tiers, offers and coupon/promotion use |
| Tax & merchant profile | `TaxCategory`, `TaxRate`, `BusinessProfile` | Tax configuration and seller registration/invoice details |
| Inventory | `InventoryLocation`, `InventoryLevel`, `InventoryTransaction`, `StockReservation`, `StockReservationItem` | Location-aware stock, immutable movement history and checkout reservations |
| Cart | `Cart`, `CartItem` | Guest and authenticated shopping carts |
| Orders | `Order`, `OrderItem`, `OrderAddress`, `OrderItemTaxLine`, `OrderChargeTaxLine`, `OrderStatusHistory` | Order records, immutable line/address snapshots, GST breakdowns and status history |
| Payments | `PaymentAttempt`, `PaymentTransaction`, `WebhookEvent`, `Refund` | Payment attempts, provider records, idempotent webhook intake and refunds |
| Quotations | `QuotationRequest`, `QuotationRequestItem`, `Quotation`, `QuotationItem`, `QuotationItemTaxLine`, `QuotationChargeTaxLine`, `QuotationStatusHistory` | Wholesale RFQs, versioned quotes, negotiated price/tax snapshots and state history |
| Fulfillment & delivery | `DeliveryZone`, `DeliveryPinCode`, `Shipment`, `ShipmentItem`, `ShipmentStatusHistory` | Local delivery coverage, fulfillment batches and tracking |
| Returns | `ReturnRequest`, `ReturnRequestItem`, `ReturnStatusHistory` | Return lifecycle, line quantities and inspection outcomes |
| Suppliers | `Supplier`, `SupplierVariant` | Supplier records and supplier-to-SKU relationships |
| Invoicing | `Invoice`, `InvoiceItem`, `InvoiceItemTaxLine`, `InvoiceCharge`, `InvoiceChargeTaxLine` | Issued invoice header, immutable invoice lines and tax breakdown |
| Notifications | `Notification`, `NotificationOutbox` | Customer notifications and durable background event processing |
| Audit | `AuditLog` | Administrative and sensitive business-operation history |

## Important cross-table integrity rules

- `OrderItem` and quotation line rows use composite foreign keys so the selected selling unit must belong to the referenced SKU.
- The inventory application service verifies that each `StockReservationItem` points to an inventory level at the same location as its parent reservation.
- `InventoryLevel` is unique by `(locationId, variantId)`.
- `VariantSalesUnit` is unique by `(variantId, sellingUomId)`.
- Historical order, quote and invoice lines store snapshots instead of depending on mutable catalogue values.
- A quotation can be linked to at most one order through the unique `Order.quotationId` field.
- Wholesale accounts and return requests receive additional composite foreign-key checks so their referenced user and application/order owner must match.
- Only one active cart per user/guest token and one active stock reservation per order/location are allowed; historical inactive records are retained.

## Not in the initial schema

Purchase orders, goods-received notes, supplier invoices, POS terminal/session management, store staffing, and stock transfers are deferred. The location-aware inventory and sales-channel fields provide the foundation for these later modules without implementing them prematurely.
