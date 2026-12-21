-- Only objects used by implemented modules. Reapply after each migration.
GRANT USAGE ON SCHEMA public TO RUNTIME_ROLE;
GRANT EXECUTE ON FUNCTION take_auth_attempt(text),issue_email_verification(uuid,text),consume_email_verification(uuid,text) TO RUNTIME_ROLE;
GRANT SELECT,DELETE ON email_verifications TO RUNTIME_ROLE;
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


-- Replace table-wide updates on earlier installations. Runtime can advance
-- workflow state, never rewrite these identities, amounts or expiry windows.
REVOKE UPDATE ON orders, quotation_requests, quotations, payment_attempts, webhook_events,
 refunds, wholesale_price_tiers, retail_prices, users, user_sessions, stock_reservations,
 notifications, return_requests, return_request_items FROM RUNTIME_ROLE;
GRANT UPDATE (status, payment_status, fulfillment_status, updated_at) ON orders TO RUNTIME_ROLE;
GRANT UPDATE (status, updated_at) ON quotation_requests TO RUNTIME_ROLE;
GRANT UPDATE (status, accepted_at, updated_at) ON quotations TO RUNTIME_ROLE;
GRANT UPDATE (status, provider_order_id, provider_payment_id, failure_code, updated_at) ON payment_attempts TO RUNTIME_ROLE;
GRANT UPDATE (processing_status, processed_at) ON webhook_events TO RUNTIME_ROLE;
GRANT UPDATE (status, provider_refund_id, updated_at) ON refunds TO RUNTIME_ROLE;
GRANT UPDATE (valid_to, updated_at, cancelled_at) ON wholesale_price_tiers TO RUNTIME_ROLE;
GRANT UPDATE (valid_to, cancelled_at) ON retail_prices TO RUNTIME_ROLE;
REVOKE INSERT ON users FROM RUNTIME_ROLE;
GRANT INSERT (id,email,password_hash,status,created_at,updated_at) ON users TO RUNTIME_ROLE;
GRANT UPDATE (last_login_at, password_hash, updated_at) ON users TO RUNTIME_ROLE;
GRANT UPDATE (last_seen_at, revoked_at) ON user_sessions TO RUNTIME_ROLE;
GRANT UPDATE (status, committed_at, released_at) ON stock_reservations TO RUNTIME_ROLE;
GRANT UPDATE (status, read_at) ON notifications TO RUNTIME_ROLE;
GRANT UPDATE (status, completed_at, updated_at) ON return_requests TO RUNTIME_ROLE;
GRANT UPDATE (condition, inspection_notes) ON return_request_items TO RUNTIME_ROLE;

-- Phase 8 Slice 4: remove unneeded trigger EXECUTE and narrow remaining broad UPDATE grants.
REVOKE ALL ON FUNCTION guard_scheduled_price() FROM PUBLIC, RUNTIME_ROLE;
REVOKE UPDATE ON product_variants, variant_sales_units, wholesale_applications,
  wholesale_accounts, shipments, inventory_levels, carts, invoice_sequences FROM RUNTIME_ROLE;
GRANT UPDATE (status, reviewed_at, reviewed_by_user_id, review_notes, updated_at) ON wholesale_applications TO RUNTIME_ROLE;
GRANT UPDATE (status, suspended_at, updated_at) ON wholesale_accounts TO RUNTIME_ROLE;
GRANT UPDATE (status, carrier_name, dispatched_at, delivered_at, updated_at) ON shipments TO RUNTIME_ROLE;
GRANT UPDATE (on_hand_quantity, reserved_quantity, reorder_level, updated_at) ON inventory_levels TO RUNTIME_ROLE;
GRANT UPDATE (status, updated_at) ON carts TO RUNTIME_ROLE;
GRANT UPDATE (last_number) ON invoice_sequences TO RUNTIME_ROLE;
-- Required for SELECT ... FOR UPDATE serialization in pricing/schedule changes; keeps SKU/unit/factor columns immutable.
GRANT UPDATE (updated_at) ON variant_sales_units TO RUNTIME_ROLE;
