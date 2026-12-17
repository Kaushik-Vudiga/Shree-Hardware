-- Only objects used by implemented modules. Reapply after each migration.
GRANT USAGE ON SCHEMA public TO RUNTIME_ROLE;
GRANT USAGE,SELECT ON ALL SEQUENCES IN SCHEMA public TO RUNTIME_ROLE;
GRANT SELECT ON roles, permissions, role_permissions, user_roles, units_of_measure,
 inventory_locations, tax_categories, tax_rates, brands, product_images,
 product_attributes, attribute_values, variant_attribute_values, delivery_zones, delivery_pin_codes TO RUNTIME_ROLE;
GRANT SELECT, INSERT, UPDATE ON wholesale_applications, wholesale_accounts, users, customer_profiles, user_sessions, products,
 categories, product_variants, variant_sales_units, retail_prices, wholesale_price_tiers,
 inventory_levels, carts TO RUNTIME_ROLE;
GRANT SELECT, INSERT ON quotation_requests, quotation_request_items, product_attributes, attribute_values, variant_attribute_values, product_categories, inventory_transactions, audit_logs TO RUNTIME_ROLE;
GRANT SELECT, INSERT, UPDATE, DELETE ON password_resets, cart_items, customer_addresses TO RUNTIME_ROLE;
GRANT SELECT,INSERT,UPDATE ON quotations,quotation_requests,stock_reservations,orders,payment_attempts,webhook_events TO RUNTIME_ROLE;
GRANT SELECT,INSERT ON quotation_items,quotation_item_tax_lines,quotation_charge_tax_lines,quotation_status_history,notification_outbox,stock_reservation_items,order_items,order_addresses,order_item_tax_lines,order_charge_tax_lines,order_status_history,payment_transactions TO RUNTIME_ROLE;
GRANT SELECT,INSERT,UPDATE ON invoice_sequences,shipments,return_requests,return_request_items,refunds,notifications TO RUNTIME_ROLE;
GRANT SELECT,INSERT ON invoices,invoice_items,invoice_item_tax_lines,invoice_charges,invoice_charge_tax_lines,shipment_items,shipment_status_history,return_status_history TO RUNTIME_ROLE;
GRANT SELECT,INSERT ON wholesale_documents TO RUNTIME_ROLE;
GRANT UPDATE (status, attempt_count, available_at, processed_at, last_error) ON notification_outbox TO RUNTIME_ROLE;
GRANT SELECT ON promotions, coupons, promotion_variants, promotion_categories TO RUNTIME_ROLE;
GRANT UPDATE(updated_at) ON promotions TO RUNTIME_ROLE;
GRANT SELECT, INSERT ON order_promotions,coupon_redemptions TO RUNTIME_ROLE;
GRANT SELECT,INSERT,DELETE ON wishlist_items TO RUNTIME_ROLE;
-- FR-06. Codes and redemption rows cannot be edited. Campaign changes are audited.
GRANT INSERT ON promotions,coupons TO RUNTIME_ROLE;
GRANT UPDATE(name,type,status,value,maximum_discount,minimum_order_amount,usage_limit,per_customer_limit,starts_at,ends_at) ON promotions TO RUNTIME_ROLE;
GRANT SELECT, INSERT ON configuration_drafts, configuration_reviews TO RUNTIME_ROLE;

-- Product-level synthetic galleries are replaced atomically. No updates to image owners.
GRANT INSERT, DELETE ON product_images TO RUNTIME_ROLE;
