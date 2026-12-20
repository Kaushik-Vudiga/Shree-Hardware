BEGIN;
-- Retain every scheduled amount and its original [from,to) period. Install
-- equivalent exclusion checks for all live rows before replacing the old ones.
ALTER TABLE retail_prices
  ADD COLUMN cancelled_at timestamptz(3),
  ADD CONSTRAINT retail_cancel_future CHECK (cancelled_at < valid_from),
  ADD CONSTRAINT retail_live_period EXCLUDE USING gist (
    sales_unit_id WITH =, currency_code WITH =, tstzrange(valid_from,valid_to,'[)') WITH &&
  ) WHERE (cancelled_at IS NULL);
ALTER TABLE wholesale_price_tiers
  ADD COLUMN cancelled_at timestamptz(3),
  ADD CONSTRAINT wholesale_cancel_future CHECK (cancelled_at < valid_from),
  ADD CONSTRAINT wholesale_live_period EXCLUDE USING gist (
    sales_unit_id WITH =, currency_code WITH =, tstzrange(valid_from,valid_to,'[)') WITH &&,
    numrange(minimum_quantity,maximum_quantity,'[)') WITH &&
  ) WHERE (is_active AND cancelled_at IS NULL);
ALTER TABLE retail_prices DROP CONSTRAINT retail_no_overlap;
ALTER TABLE retail_prices RENAME CONSTRAINT retail_live_period TO retail_no_overlap;
ALTER TABLE wholesale_price_tiers DROP CONSTRAINT wholesale_no_overlap;
ALTER TABLE wholesale_price_tiers RENAME CONSTRAINT wholesale_live_period TO wholesale_no_overlap;

-- Even a caller with column UPDATE cannot backdate a cancellation or revive a row.
CREATE FUNCTION guard_scheduled_price() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.cancelled_at IS NOT NULL THEN
      RAISE EXCEPTION 'Cannot insert cancelled prices' USING ERRCODE='23514';
    END IF;
  ELSIF OLD.cancelled_at IS NOT NULL OR OLD.valid_to <= clock_timestamp() THEN
    RAISE EXCEPTION 'Historical price is immutable' USING ERRCODE='23514';
  ELSIF NEW.cancelled_at IS NOT NULL THEN
    IF OLD.valid_to IS NOT NULL OR NEW.valid_to IS NOT NULL OR OLD.valid_from <= clock_timestamp() THEN
      RAISE EXCEPTION 'Only open future periods can be cancelled' USING ERRCODE='23514';
    END IF;
    NEW.cancelled_at := clock_timestamp();
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER retail_guard BEFORE INSERT OR UPDATE ON retail_prices
  FOR EACH ROW EXECUTE FUNCTION guard_scheduled_price();
CREATE TRIGGER tier_guard BEFORE INSERT OR UPDATE ON wholesale_price_tiers
  FOR EACH ROW EXECUTE FUNCTION guard_scheduled_price();
COMMIT;
