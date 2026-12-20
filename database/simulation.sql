-- Repeatable fixtures for the isolated offline simulation only.
DO $$
DECLARE
 zone uuid := gen_random_uuid();
 promo uuid := gen_random_uuid();
BEGIN
 IF current_database() <> 'shree_hardware_demo' OR current_user <> 'shree_migrator' THEN
  RAISE EXCEPTION 'Isolated simulation only';
 END IF;
 IF NOT EXISTS (SELECT FROM delivery_pin_codes WHERE pincode='500074') THEN
  INSERT INTO delivery_zones(id,name,delivery_charge,updated_at) VALUES(zone,'Demo · 2–3 days',50,now());
  INSERT INTO delivery_pin_codes(id,delivery_zone_id,pincode) VALUES(gen_random_uuid(),zone,'500074');
 END IF;
 IF NOT EXISTS(SELECT FROM coupons WHERE code='DEMO10') THEN
  INSERT INTO promotions(id,name,type,status,value,usage_limit,per_customer_limit,starts_at,ends_at,updated_at)
    VALUES(promo,'Demo · retail only','PERCENTAGE','ACTIVE',10,10000,100,now(),now()+interval '1 year',now());
  INSERT INTO coupons(id,promotion_id,code) VALUES(gen_random_uuid(),promo,'DEMO10');
 END IF;
 INSERT INTO wholesale_price_tiers(id,sales_unit_id,minimum_quantity,unit_price,updated_at)
 SELECT gen_random_uuid(),u.id,3,round(p.unit_price*0.9,2),now()
 FROM variant_sales_units u JOIN product_variants v ON v.id=u.variant_id JOIN retail_prices p ON p.sales_unit_id=u.id AND p.valid_from<=now() AND (p.valid_to IS NULL OR p.valid_to>now())
 WHERE v.sku LIKE 'DEV-%' AND p.cancelled_at IS NULL AND NOT EXISTS(SELECT FROM wholesale_price_tiers w WHERE w.sales_unit_id=u.id);
END $$;
