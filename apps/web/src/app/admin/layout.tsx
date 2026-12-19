import { StaffMenu } from './staff-menu';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Activity,
  Settings,
  ShieldAlert,
  Undo2,
  Users,
  Bell,
  Ticket,
  Receipt,
  Package,
  Warehouse,
  ChartColumn,
  Truck,
  BriefcaseBusiness,
  FileText,
  History,
  LayoutDashboard,
} from 'lucide-react';
import { WorkspaceSearch } from '../../components/workspace-search';
import { me } from '../../lib/server';
const links = [
  ['Dashboard', '/admin', '', LayoutDashboard],
  ['Products', '/admin/products', 'catalog.manage', Package],
  ['Orders', '/admin/orders', 'orders.read', Truck],
  ['Inventory', '/admin/inventory', 'inventory.read', Warehouse],
  ['Customers', '/admin/customers', 'customers.manage', Users],
  ['Wholesale', '/admin/wholesale', 'wholesale.read', BriefcaseBusiness],
  ['Quotations', '/admin/quotations', 'quotations.manage', FileText],
  ['Promotions', '/admin/promotions', 'pricing.read', Ticket],
  ['Reports', '/admin/reports', 'reports.read', ChartColumn],
  ['Returns', '/admin/returns', 'orders.read', Undo2],
  ['Payment review', '/admin/payments/review', 'payments.read', ShieldAlert],
  ['Refunds', '/admin/refunds', 'payments.read', Receipt],
  ['Diagnostics', '/admin/diagnostics', 'operations.read', Activity],
  ['Audit', '/admin/audit', 'audit.read', History],
] as const;
export default async function Admin({ children }: { children: React.ReactNode }) {
  const u = await me();
  if (!u) redirect('/login');
  if (!u.permissions.length) return <h1>Staff access required</h1>;
  const items = links.map(([name, href, permission, Icon]) =>
    !permission || u.permissions.includes(permission) ? (
      <Link prefetch={false} href={href} key={name} className="row">
        <Icon aria-hidden="true" size={20} />
        {name}
      </Link>
    ) : null,
  );
  const tools = (
    <>
      {items}
      {u.permissions.some((p) => ['configuration.draft', 'configuration.review'].includes(p)) && (
        <Link prefetch={false} className="row" href="/admin/configuration">
          <Settings size={20} aria-hidden />
          Configuration
        </Link>
      )}
      {u.permissions.some((p) =>
        ['orders.read', 'wholesale.read', 'quotations.manage', 'payments.read'].includes(p),
      ) && (
        <Link prefetch={false} className="row" href="/admin/notifications">
          <Bell size={20} aria-hidden />
          Notifications
        </Link>
      )}
    </>
  );
  return (
    <div className="workspace">
      <aside className="panel stack" id="tools">
        <small>Admin workspace</small>
        {tools}
      </aside>
      <section>
        <WorkspaceSearch permissions={u.permissions} />
        {children}
      </section>
      <nav className="mobile staff-mobile" aria-label="Staff navigation">
        {items.slice(0, 4)}
        <StaffMenu>{tools}</StaffMenu>
      </nav>
    </div>
  );
}
