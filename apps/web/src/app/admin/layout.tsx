import { redirect } from 'next/navigation';
import { WorkspaceSearch } from '../../components/workspace-search';
import { me } from '../../lib/server';
import { AdminNavLinks, type AdminNavItem } from './admin-nav';
import { StaffMenu } from './staff-menu';

const links: ReadonlyArray<AdminNavItem & { permission: string }> = [
  { name: 'Dashboard', href: '/admin', icon: 'dashboard', permission: '' },
  { name: 'Products', href: '/admin/products', icon: 'products', permission: 'catalog.manage' },
  { name: 'Orders', href: '/admin/orders', icon: 'orders', permission: 'orders.read' },
  { name: 'Inventory', href: '/admin/inventory', icon: 'inventory', permission: 'inventory.read' },
  { name: 'Customers', href: '/admin/customers', icon: 'customers', permission: 'customers.manage' },
  { name: 'Wholesale', href: '/admin/wholesale', icon: 'wholesale', permission: 'wholesale.read' },
  {
    name: 'Quotations',
    href: '/admin/quotations',
    icon: 'quotations',
    permission: 'quotations.manage',
  },
  { name: 'Promotions', href: '/admin/promotions', icon: 'promotions', permission: 'pricing.read' },
  { name: 'Reports', href: '/admin/reports', icon: 'reports', permission: 'reports.read' },
  { name: 'Returns', href: '/admin/returns', icon: 'returns', permission: 'orders.read' },
  {
    name: 'Payment review',
    href: '/admin/payments/review',
    icon: 'payments',
    permission: 'payments.read',
  },
  { name: 'Refunds', href: '/admin/refunds', icon: 'refunds', permission: 'payments.read' },
  {
    name: 'Diagnostics',
    href: '/admin/diagnostics',
    icon: 'diagnostics',
    permission: 'operations.read',
  },
  { name: 'Audit', href: '/admin/audit', icon: 'audit', permission: 'audit.read' },
  { name: 'Staff access', href: '/admin/staff', icon: 'staff', permission: 'staff.read' },
];

export default async function Admin({ children }: { children: React.ReactNode }) {
  const u = await me();
  if (!u) redirect('/login');
  if (!u.permissions.length) return <h1>Staff access required</h1>;
  const visible: AdminNavItem[] = links
    .filter((item) => !item.permission || u.permissions.includes(item.permission))
    .map(({ name, href, icon }) => ({ name, href, icon }));
  if (u.permissions.some((p) => ['configuration.draft', 'configuration.review'].includes(p))) {
    visible.push({
      name: 'Configuration',
      href: '/admin/configuration',
      icon: 'configuration',
    });
  }
  if (
    u.permissions.some((p) =>
      ['orders.read', 'wholesale.read', 'quotations.manage', 'payments.read'].includes(p),
    )
  ) {
    visible.push({
      name: 'Notifications',
      href: '/admin/notifications',
      icon: 'notifications',
    });
  }
  const primaryMobile = visible.slice(0, 4);
  return (
    <div className="workspace">
      <aside className="panel stack" id="tools" aria-label="Admin workspace navigation">
        <small className="admin-sidebar-label">Admin workspace</small>
        <AdminNavLinks items={visible} />
      </aside>
      <section className="admin-main">
        <WorkspaceSearch permissions={u.permissions} />
        {children}
      </section>
      <nav className="mobile staff-mobile" aria-label="Staff navigation">
        <AdminNavLinks items={primaryMobile} />
        <StaffMenu>
          <AdminNavLinks items={visible} />
        </StaffMenu>
      </nav>
    </div>
  );
}
