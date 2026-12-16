CREATE EXTENSION IF NOT EXISTS btree_gist;
ALTER TABLE retail_prices ADD CONSTRAINT retail_no_overlap EXCLUDE USING gist
(sales_unit_id WITH =, currency_code WITH =, tstzrange(valid_from,valid_to,'[)') WITH &&);
ALTER TABLE wholesale_price_tiers ADD CONSTRAINT wholesale_no_overlap EXCLUDE USING gist
(sales_unit_id WITH =, currency_code WITH =, tstzrange(valid_from,valid_to,'[)') WITH &&,
 numrange(minimum_quantity, maximum_quantity,'[)') WITH &&) WHERE (is_active);
ALTER TABLE tax_rates ADD CONSTRAINT tax_no_overlap EXCLUDE USING gist
(tax_category_id WITH =, supply_type WITH =, component_type WITH =, daterange(effective_from,effective_to,'[)') WITH &&) WHERE (is_active);
CREATE UNIQUE INDEX stock_adjustment_once ON inventory_transactions(reference_id) WHERE reference_type='Adjustment';
CREATE UNIQUE INDEX one_open_application ON wholesale_applications(user_id) WHERE status IN ('SUBMITTED','UNDER_REVIEW');
