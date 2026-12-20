-- Optional reference data for a single online-only launch.
-- Run only after the initial Prisma migration and post-migration hardening SQL.
-- Review the permission matrix before assigning the ADMIN role to any user.

INSERT INTO roles (id, name, description)
VALUES
  (gen_random_uuid(), 'CUSTOMER_RETAIL', 'Approved retail customer role'),
  (gen_random_uuid(), 'CUSTOMER_WHOLESALE', 'Approved wholesale customer role'),
  (gen_random_uuid(), 'ADMIN', 'Platform administrator')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (id, key, description)
VALUES
  (gen_random_uuid(), 'operations.read', 'Read local worker health and aggregate queues'),
  (gen_random_uuid(), 'configuration.draft', 'Draft inactive commercial proposals'),
  (gen_random_uuid(), 'configuration.review', 'Review proposals by other staff'),
  (gen_random_uuid(), 'catalog.read', 'View catalogue records'),
  (gen_random_uuid(), 'catalog.manage', 'Create and manage catalogue records'),
  (gen_random_uuid(), 'pricing.read', 'View pricing configuration'),
  (gen_random_uuid(), 'pricing.manage', 'Manage retail and wholesale pricing'),
  (gen_random_uuid(), 'inventory.read', 'View inventory'),
  (gen_random_uuid(), 'inventory.adjust', 'Adjust inventory and record reasons'),
  (gen_random_uuid(), 'orders.read', 'View orders'),
  (gen_random_uuid(), 'orders.manage', 'Process orders and update statuses'),
  (gen_random_uuid(), 'payments.read', 'View payment records'),
  (gen_random_uuid(), 'payments.refund', 'Initiate and manage refunds'),
  (gen_random_uuid(), 'wholesale.read', 'Review wholesale applications and accounts'),
  (gen_random_uuid(), 'wholesale.approve', 'Approve, reject or suspend wholesale accounts'),
  (gen_random_uuid(), 'quotations.manage', 'Prepare and manage quotations'),
  (gen_random_uuid(), 'tax.manage', 'Manage tax classifications and effective tax rates'),
  (gen_random_uuid(), 'suppliers.manage', 'Manage supplier records'),
  (gen_random_uuid(), 'delivery.manage', 'Manage delivery zones and shipments'),
  (gen_random_uuid(), 'customers.manage', 'Manage customer accounts'),
  (gen_random_uuid(), 'reports.read', 'View business reports'),
  (gen_random_uuid(), 'audit.read', 'View administrative audit records'),
  (gen_random_uuid(), 'staff.read', 'Review permanent staff assignments and permissions'),
  (gen_random_uuid(), 'roles.manage', 'Manage roles and permissions')
ON CONFLICT (key) DO NOTHING;

-- Administrators receive all seeded permissions. Add administrator users to the
-- ADMIN role through a controlled, audited operational process; do not auto-create
-- or auto-promote an administrator from a public registration endpoint.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
CROSS JOIN permissions p
WHERE r.name = 'ADMIN'
ON CONFLICT (role_id, permission_id) DO NOTHING;

INSERT INTO units_of_measure (id, code, name, dimension, decimal_precision, is_active)
VALUES
  (gen_random_uuid(), 'PCS', 'Piece', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'PAIR', 'Pair', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'SET', 'Set', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'PACK', 'Pack', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'BOX', 'Box', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'BUNDLE', 'Bundle', 'COUNT', 0, TRUE),
  (gen_random_uuid(), 'G', 'Gram', 'MASS', 0, TRUE),
  (gen_random_uuid(), 'KG', 'Kilogram', 'MASS', 3, TRUE),
  (gen_random_uuid(), 'MM', 'Millimetre', 'LENGTH', 0, TRUE),
  (gen_random_uuid(), 'CM', 'Centimetre', 'LENGTH', 1, TRUE),
  (gen_random_uuid(), 'M', 'Metre', 'LENGTH', 3, TRUE),
  (gen_random_uuid(), 'ML', 'Millilitre', 'VOLUME', 0, TRUE),
  (gen_random_uuid(), 'L', 'Litre', 'VOLUME', 3, TRUE),
  (gen_random_uuid(), 'SQM', 'Square metre', 'AREA', 3, TRUE)
ON CONFLICT (code) DO NOTHING;

INSERT INTO inventory_locations (
  id, code, name, type, is_active, created_at, updated_at
)
VALUES (
  gen_random_uuid(),
  'ONLINE_FULFILLMENT',
  'Online Fulfillment Location',
  'ONLINE_FULFILLMENT',
  TRUE,
  NOW(),
  NOW()
)
ON CONFLICT (code) DO NOTHING;
