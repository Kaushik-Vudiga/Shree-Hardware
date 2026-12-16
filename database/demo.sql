-- Optional synthetic fixtures. Intentionally no users, provider credentials, tax rates or delivery zones.
DO $$
DECLARE
  sample record;
  product_key uuid;
  variant_key uuid;
  category_key uuid;
  selling_key uuid;
  base_key uuid;
  location_key uuid;
  tax_key uuid;
BEGIN
  IF current_database() NOT IN ('shree_hardware_dev','shree_hardware_demo') OR current_user <> 'shree_migrator' THEN
    RAISE EXCEPTION 'Local development only';
  END IF;
  SELECT id INTO STRICT location_key FROM inventory_locations WHERE code='ONLINE_FULFILLMENT' AND is_active;
  SELECT id INTO STRICT tax_key FROM tax_categories WHERE code='DEV_UNCLASSIFIED' AND NOT is_active;
  FOR sample IN SELECT * FROM (VALUES
    ('Hand tools','claw-hammer','Claw hammer','PCS',299.95,12),
    ('Power tools','cordless-drill','Cordless drill','PCS',3499.00,8),
    ('Measuring tools','tape','Measuring tape','PCS',149.50,20),
    ('Plumbing','pipe-elbow','Pipe elbow','PCS',22.75,56),
    ('Electrical','cable-clips','Cable clips','PACK',85.00,0),
    ('Safety','work-gloves','Work gloves','PAIR',199.00,14)
  ) AS sample_rows(category,slug,title,uom,price,stock) LOOP
    IF EXISTS(SELECT FROM products WHERE slug='demo-'||sample.slug) THEN CONTINUE; END IF;
    product_key:=gen_random_uuid();
    variant_key:=gen_random_uuid();
    selling_key:=gen_random_uuid();
    category_key:=gen_random_uuid();
    SELECT id INTO STRICT base_key FROM units_of_measure WHERE code=sample.uom AND is_active;
    INSERT INTO categories(id,name,slug,updated_at) VALUES
      (category_key,sample.category,'demo-'||lower(replace(sample.category,' ','-')),now());
    INSERT INTO products(id,name,slug,description,status,published_at,updated_at) VALUES
      (product_key,'Demo · '||sample.title,'demo-'||sample.slug,'Synthetic local fixture. No live sale or product claims.','ACTIVE',now(),now());
    INSERT INTO product_categories(product_id,category_id) VALUES(product_key,category_key);
    INSERT INTO product_variants(id,product_id,sku,variant_name,base_uom_id,tax_category_id,is_default,updated_at)
      VALUES(variant_key,product_key,'DEV-'||upper(sample.slug),'Demo',base_key,tax_key,true,now());
    INSERT INTO variant_sales_units(id,variant_id,selling_uom_id,base_units_per_selling_unit,is_default,updated_at)
      VALUES(selling_key,variant_key,base_key,1,true,now());
    INSERT INTO retail_prices(id,sales_unit_id,unit_price) VALUES(gen_random_uuid(),selling_key,sample.price);
    INSERT INTO inventory_levels(id,location_id,variant_id,on_hand_quantity,updated_at)
      VALUES(gen_random_uuid(),location_key,variant_key,sample.stock,now());
    IF sample.stock>0 THEN
      INSERT INTO inventory_transactions(id,location_id,variant_id,transaction_type,on_hand_delta,on_hand_after,reserved_after,reason)
        VALUES(gen_random_uuid(),location_key,variant_key,'OPENING_BALANCE',sample.stock,sample.stock,0,'Synthetic development fixture');
    END IF;
    INSERT INTO audit_logs(id,action,entity_type,entity_id) VALUES(gen_random_uuid(),'operator.demo','Product',product_key);
  END LOOP;
END $$;
