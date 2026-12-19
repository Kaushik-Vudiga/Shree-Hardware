-- New checkout metadata only. Null explicitly means there is no reliable snapshot.
ALTER TABLE orders ADD COLUMN customer_segment_snapshot varchar(16)
 CHECK (customer_segment_snapshot IN ('RETAIL','WHOLESALE'));
ALTER TABLE order_items ADD COLUMN category_slug_snapshot varchar(150)
 CHECK (category_slug_snapshot IS NULL OR length(btrim(category_slug_snapshot)) > 0);
CREATE FUNCTION protect_reporting_snapshot() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF TG_TABLE_NAME='orders' THEN
   IF NEW.customer_segment_snapshot IS DISTINCT FROM OLD.customer_segment_snapshot THEN
     RAISE EXCEPTION 'Cannot change order segment' USING ERRCODE='23514';
   END IF;
 ELSE
   IF NEW.category_slug_snapshot IS DISTINCT FROM OLD.category_slug_snapshot THEN
     RAISE EXCEPTION 'Cannot change order category' USING ERRCODE='23514';
   END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER immutable_order_segment BEFORE UPDATE OF customer_segment_snapshot ON orders
FOR EACH ROW EXECUTE FUNCTION protect_reporting_snapshot();
CREATE TRIGGER immutable_line_category BEFORE UPDATE OF category_slug_snapshot ON order_items
FOR EACH ROW EXECUTE FUNCTION protect_reporting_snapshot();
REVOKE ALL ON FUNCTION protect_reporting_snapshot() FROM PUBLIC;
