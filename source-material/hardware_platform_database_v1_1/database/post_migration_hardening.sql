-- PostgreSQL hardening constraints for the initial Prisma-generated migration.
-- Apply this as a follow-up migration AFTER generating and applying the baseline
-- migration from schema.prisma. Do not run this file before the tables exist.
-- The constraints are intentionally kept in SQL because Prisma Schema Language
-- does not express every PostgreSQL CHECK / partial-index requirement.

-- ---------------------------------------------------------------------------
-- Identity and customer data
-- ---------------------------------------------------------------------------
ALTER TABLE users
  ADD CONSTRAINT users_email_lowercase_ck CHECK (email = lower(email));

ALTER TABLE wholesale_documents
  ADD CONSTRAINT wholesale_documents_file_size_positive_ck CHECK (file_size_bytes > 0);

-- A user may keep historical carts, but only one live cart of each ownership
-- kind should be active at a time. Guest tokens can be re-used after abandonment.
CREATE UNIQUE INDEX carts_one_active_per_user_uq
  ON carts (user_id)
  WHERE user_id IS NOT NULL AND status = 'ACTIVE';

CREATE UNIQUE INDEX carts_one_active_per_guest_token_uq
  ON carts (guest_token_hash)
  WHERE guest_token_hash IS NOT NULL AND status = 'ACTIVE';

CREATE UNIQUE INDEX customer_addresses_one_default_shipping_uq
  ON customer_addresses (user_id)
  WHERE is_default_shipping = TRUE;

CREATE UNIQUE INDEX customer_addresses_one_default_billing_uq
  ON customer_addresses (user_id)
  WHERE is_default_billing = TRUE;

-- ---------------------------------------------------------------------------
-- Product catalogue, variants, sales units and pricing
-- ---------------------------------------------------------------------------
ALTER TABLE categories
  ADD CONSTRAINT categories_not_own_parent_ck
  CHECK (parent_id IS NULL OR parent_id <> id);

ALTER TABLE product_images
  ADD CONSTRAINT product_images_exactly_one_owner_ck
  CHECK ((product_id IS NOT NULL) <> (variant_id IS NOT NULL));

CREATE UNIQUE INDEX product_variants_one_default_per_product_uq
  ON product_variants (product_id)
  WHERE is_default = TRUE;

CREATE UNIQUE INDEX variant_sales_units_one_default_per_variant_uq
  ON variant_sales_units (variant_id)
  WHERE is_default = TRUE;

CREATE UNIQUE INDEX product_images_one_primary_per_product_uq
  ON product_images (product_id)
  WHERE product_id IS NOT NULL AND is_primary = TRUE;

CREATE UNIQUE INDEX product_images_one_primary_per_variant_uq
  ON product_images (variant_id)
  WHERE variant_id IS NOT NULL AND is_primary = TRUE;

ALTER TABLE variant_sales_units
  ADD CONSTRAINT variant_sales_units_conversion_positive_ck
  CHECK (base_units_per_selling_unit > 0),
  ADD CONSTRAINT variant_sales_units_minimum_quantity_positive_ck
  CHECK (minimum_order_quantity > 0),
  ADD CONSTRAINT variant_sales_units_quantity_step_positive_ck
  CHECK (order_quantity_step > 0);

ALTER TABLE retail_prices
  ADD CONSTRAINT retail_prices_nonnegative_ck CHECK (unit_price >= 0),
  ADD CONSTRAINT retail_prices_valid_period_ck
  CHECK (valid_to IS NULL OR valid_to > valid_from);

ALTER TABLE wholesale_price_tiers
  ADD CONSTRAINT wholesale_price_tiers_minimum_positive_ck CHECK (minimum_quantity > 0),
  ADD CONSTRAINT wholesale_price_tiers_maximum_gt_minimum_ck
  CHECK (maximum_quantity IS NULL OR maximum_quantity > minimum_quantity),
  ADD CONSTRAINT wholesale_price_tiers_price_nonnegative_ck CHECK (unit_price >= 0),
  ADD CONSTRAINT wholesale_price_tiers_valid_period_ck
  CHECK (valid_to IS NULL OR valid_to > valid_from);

ALTER TABLE promotions
  ADD CONSTRAINT promotions_value_positive_ck CHECK (value > 0),
  ADD CONSTRAINT promotions_percent_max_100_ck
  CHECK (type <> 'PERCENTAGE' OR value <= 100),
  ADD CONSTRAINT promotions_valid_period_ck CHECK (ends_at > starts_at),
  ADD CONSTRAINT promotions_usage_limit_positive_ck
  CHECK (usage_limit IS NULL OR usage_limit > 0),
  ADD CONSTRAINT promotions_per_customer_limit_positive_ck
  CHECK (per_customer_limit IS NULL OR per_customer_limit > 0);

ALTER TABLE tax_rates
  ADD CONSTRAINT tax_rates_between_zero_and_100_ck CHECK (rate >= 0 AND rate <= 100),
  ADD CONSTRAINT tax_rates_valid_period_ck
  CHECK (effective_to IS NULL OR effective_to > effective_from);

ALTER TABLE business_profile
  ADD CONSTRAINT business_profile_financial_year_month_ck
  CHECK (financial_year_start_month BETWEEN 1 AND 12);

-- Preserve expired/released reservation rows for audit history while ensuring
-- only one active reservation exists for an order at a given location.
CREATE UNIQUE INDEX stock_reservations_one_active_per_order_location_uq
  ON stock_reservations (order_id, location_id)
  WHERE status = 'ACTIVE';

-- ---------------------------------------------------------------------------
-- Inventory: never allow negative stock or reservations above on-hand stock
-- ---------------------------------------------------------------------------
ALTER TABLE inventory_levels
  ADD CONSTRAINT inventory_levels_on_hand_nonnegative_ck CHECK (on_hand_quantity >= 0),
  ADD CONSTRAINT inventory_levels_reserved_nonnegative_ck CHECK (reserved_quantity >= 0),
  ADD CONSTRAINT inventory_levels_reorder_nonnegative_ck CHECK (reorder_level >= 0),
  ADD CONSTRAINT inventory_levels_reserved_not_above_on_hand_ck
  CHECK (reserved_quantity <= on_hand_quantity);

ALTER TABLE inventory_transactions
  ADD CONSTRAINT inventory_transactions_on_hand_after_nonnegative_ck CHECK (on_hand_after >= 0),
  ADD CONSTRAINT inventory_transactions_reserved_after_nonnegative_ck CHECK (reserved_after >= 0),
  ADD CONSTRAINT inventory_transactions_reserved_after_not_above_on_hand_ck
  CHECK (reserved_after <= on_hand_after);

ALTER TABLE stock_reservation_items
  ADD CONSTRAINT stock_reservation_items_quantity_positive_ck CHECK (quantity_base > 0);

-- ---------------------------------------------------------------------------
-- Cart, order and money invariants
-- ---------------------------------------------------------------------------
ALTER TABLE carts
  ADD CONSTRAINT carts_exactly_one_owner_ck
  CHECK ((user_id IS NOT NULL) <> (guest_token_hash IS NOT NULL));

ALTER TABLE cart_items
  ADD CONSTRAINT cart_items_quantity_positive_ck CHECK (quantity > 0);

ALTER TABLE orders
  ADD CONSTRAINT orders_subtotal_nonnegative_ck CHECK (subtotal_amount >= 0),
  ADD CONSTRAINT orders_discount_nonnegative_ck CHECK (discount_amount >= 0),
  ADD CONSTRAINT orders_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT orders_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT orders_delivery_nonnegative_ck CHECK (delivery_amount >= 0),
  ADD CONSTRAINT orders_grand_total_nonnegative_ck CHECK (grand_total >= 0),
  ADD CONSTRAINT orders_discount_not_above_subtotal_ck
  CHECK (discount_amount <= subtotal_amount),
  ADD CONSTRAINT orders_grand_total_reconciles_ck
  CHECK (grand_total = taxable_amount + tax_amount + delivery_amount);

ALTER TABLE order_items
  ADD CONSTRAINT order_items_quantity_selling_positive_ck CHECK (quantity_selling > 0),
  ADD CONSTRAINT order_items_quantity_base_positive_ck CHECK (quantity_base > 0),
  ADD CONSTRAINT order_items_conversion_positive_ck CHECK (base_units_per_selling_unit_snapshot > 0),
  ADD CONSTRAINT order_items_unit_price_nonnegative_ck CHECK (unit_price >= 0),
  ADD CONSTRAINT order_items_discount_nonnegative_ck CHECK (discount_amount >= 0),
  ADD CONSTRAINT order_items_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT order_items_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT order_items_line_total_nonnegative_ck CHECK (line_total >= 0),
  ADD CONSTRAINT order_items_line_total_reconciles_ck
  CHECK (line_total = taxable_amount + tax_amount);

ALTER TABLE order_charge_tax_lines
  ADD CONSTRAINT order_charge_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT order_charge_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT order_charge_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE order_item_tax_lines
  ADD CONSTRAINT order_item_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT order_item_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT order_item_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

-- Ownership-safe relationships: prevent an account from being linked to
-- another user's wholesale application, and prevent returns against another
-- customer's order, even if an application-level authorization check regresses.
ALTER TABLE wholesale_accounts
  ADD CONSTRAINT wholesale_accounts_application_owner_fk
  FOREIGN KEY (application_id, user_id)
  REFERENCES wholesale_applications (id, user_id)
  ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE return_requests
  ADD CONSTRAINT return_requests_order_customer_fk
  FOREIGN KEY (order_id, customer_id)
  REFERENCES orders (id, customer_id)
  ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Payments, refunds and quotations
-- ---------------------------------------------------------------------------
ALTER TABLE payment_attempts
  ADD CONSTRAINT payment_attempts_amount_positive_ck CHECK (amount > 0);

ALTER TABLE payment_transactions
  ADD CONSTRAINT payment_transactions_amount_positive_ck CHECK (amount > 0);

ALTER TABLE refunds
  ADD CONSTRAINT refunds_amount_positive_ck CHECK (amount > 0);

ALTER TABLE quotation_request_items
  ADD CONSTRAINT quotation_request_items_quantity_positive_ck CHECK (requested_quantity > 0),
  ADD CONSTRAINT quotation_request_items_conversion_positive_ck
  CHECK (base_units_per_selling_unit_snapshot > 0);

ALTER TABLE quotations
  ADD CONSTRAINT quotations_version_positive_ck CHECK (version > 0),
  ADD CONSTRAINT quotations_valid_until_after_creation_ck CHECK (valid_until > created_at),
  ADD CONSTRAINT quotations_subtotal_nonnegative_ck CHECK (subtotal_amount >= 0),
  ADD CONSTRAINT quotations_discount_nonnegative_ck CHECK (discount_amount >= 0),
  ADD CONSTRAINT quotations_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT quotations_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT quotations_delivery_nonnegative_ck CHECK (delivery_amount >= 0),
  ADD CONSTRAINT quotations_grand_total_nonnegative_ck CHECK (grand_total >= 0),
  ADD CONSTRAINT quotations_grand_total_reconciles_ck
  CHECK (grand_total = taxable_amount + tax_amount + delivery_amount);

ALTER TABLE quotation_item_tax_lines
  ADD CONSTRAINT quotation_item_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT quotation_item_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT quotation_item_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE quotation_charge_tax_lines
  ADD CONSTRAINT quotation_charge_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT quotation_charge_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT quotation_charge_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE quotation_items
  ADD CONSTRAINT quotation_items_quantity_positive_ck CHECK (quantity > 0),
  ADD CONSTRAINT quotation_items_base_quantity_positive_ck CHECK (quantity_base > 0),
  ADD CONSTRAINT quotation_items_conversion_positive_ck CHECK (base_units_per_selling_unit_snapshot > 0),
  ADD CONSTRAINT quotation_items_unit_price_nonnegative_ck CHECK (unit_price >= 0),
  ADD CONSTRAINT quotation_items_discount_nonnegative_ck CHECK (discount_amount >= 0),
  ADD CONSTRAINT quotation_items_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT quotation_items_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT quotation_items_line_total_nonnegative_ck CHECK (line_total >= 0),
  ADD CONSTRAINT quotation_items_line_total_reconciles_ck
  CHECK (line_total = taxable_amount + tax_amount);

-- ---------------------------------------------------------------------------
-- Delivery, returns, supplier and invoicing invariants
-- ---------------------------------------------------------------------------
ALTER TABLE delivery_zones
  ADD CONSTRAINT delivery_zones_charge_nonnegative_ck CHECK (delivery_charge >= 0),
  ADD CONSTRAINT delivery_zones_minimum_nonnegative_ck
  CHECK (minimum_order_amount IS NULL OR minimum_order_amount >= 0),
  ADD CONSTRAINT delivery_zones_free_threshold_nonnegative_ck
  CHECK (free_delivery_threshold IS NULL OR free_delivery_threshold >= 0);

ALTER TABLE shipment_items
  ADD CONSTRAINT shipment_items_quantity_positive_ck CHECK (quantity_base > 0);

ALTER TABLE return_request_items
  ADD CONSTRAINT return_request_items_quantity_positive_ck CHECK (quantity_base > 0);

ALTER TABLE supplier_variants
  ADD CONSTRAINT supplier_variants_purchase_price_nonnegative_ck
  CHECK (purchase_price IS NULL OR purchase_price >= 0),
  ADD CONSTRAINT supplier_variants_minimum_order_positive_ck
  CHECK (minimum_order_qty IS NULL OR minimum_order_qty > 0),
  ADD CONSTRAINT supplier_variants_lead_time_nonnegative_ck
  CHECK (lead_time_days IS NULL OR lead_time_days >= 0);

ALTER TABLE invoice_item_tax_lines
  ADD CONSTRAINT invoice_item_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT invoice_item_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT invoice_item_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE invoice_items
  ADD CONSTRAINT invoice_items_quantity_positive_ck CHECK (quantity > 0),
  ADD CONSTRAINT invoice_items_unit_price_nonnegative_ck CHECK (unit_price >= 0),
  ADD CONSTRAINT invoice_items_discount_nonnegative_ck CHECK (discount_amount >= 0),
  ADD CONSTRAINT invoice_items_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT invoice_items_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT invoice_items_line_total_nonnegative_ck CHECK (line_total >= 0),
  ADD CONSTRAINT invoice_items_line_total_reconciles_ck
  CHECK (line_total = taxable_amount + tax_amount);

ALTER TABLE order_promotions
  ADD CONSTRAINT order_promotions_discount_nonnegative_ck CHECK (applied_discount_amount >= 0);

ALTER TABLE invoice_charges
  ADD CONSTRAINT invoice_charges_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT invoice_charges_tax_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE invoice_charge_tax_lines
  ADD CONSTRAINT invoice_charge_tax_lines_rate_nonnegative_ck CHECK (rate >= 0),
  ADD CONSTRAINT invoice_charge_tax_lines_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT invoice_charge_tax_lines_amount_nonnegative_ck CHECK (tax_amount >= 0);

ALTER TABLE invoices
  ADD CONSTRAINT invoices_taxable_nonnegative_ck CHECK (taxable_amount >= 0),
  ADD CONSTRAINT invoices_tax_nonnegative_ck CHECK (tax_amount >= 0),
  ADD CONSTRAINT invoices_grand_total_nonnegative_ck CHECK (grand_total >= 0),
  ADD CONSTRAINT invoices_total_reconciles_ck CHECK (grand_total = taxable_amount + tax_amount);

-- ---------------------------------------------------------------------------
-- Additional query indexes for common operational paths
-- ---------------------------------------------------------------------------
CREATE INDEX orders_created_at_desc_idx ON orders (created_at DESC);
CREATE INDEX inventory_transactions_variant_created_desc_idx
  ON inventory_transactions (variant_id, created_at DESC);
CREATE INDEX payment_attempts_status_created_idx
  ON payment_attempts (status, created_at);
CREATE INDEX quotations_request_status_idx
  ON quotations (request_id, status);
