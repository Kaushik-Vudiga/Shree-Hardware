-- Development only. An inactive placeholder is required by the reviewed variant FK.
INSERT INTO tax_categories(id,code,name,is_active) VALUES
(gen_random_uuid(),'DEV_UNCLASSIFIED','Development only - classification pending',false)
ON CONFLICT (code) DO NOTHING;

-- Synthetic proof review is separated from application access and decisions.
INSERT INTO permissions(id,key,description)
VALUES(gen_random_uuid(),'wholesale.proofs.read','Review private registration proof')
ON CONFLICT (key) DO NOTHING;
INSERT INTO role_permissions (role_id,permission_id)
SELECT r.id,p.id FROM roles r CROSS JOIN permissions p
WHERE r.name='ADMIN' AND p.key='wholesale.proofs.read'
ON CONFLICT DO NOTHING;
