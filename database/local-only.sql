-- Development only. An inactive placeholder is required by the reviewed variant FK.
INSERT INTO tax_categories(id,code,name,is_active) VALUES
(gen_random_uuid(),'DEV_UNCLASSIFIED','Development only - classification pending',false)
ON CONFLICT (code) DO NOTHING;
