import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Package, Warehouse, ChartColumn, Truck } from 'lucide-react';
import { me } from '../../lib/server';
export default async function Admin({ children }: { children: React.ReactNode }) {
  const u = await me();
  if (!u) redirect('/login');
  if (!u.permissions.length) return <h1>Staff access required</h1>;
  return (
    <div className="workspace">
      <aside className="panel stack">
        <small>Admin workspace</small>
        {u.permissions.includes('catalog.manage') && (
          <Link className="row" href="/admin/products">
            <Package />
            Products
          </Link>
        )}
        {u.permissions.includes('inventory.read') && (
          <Link className="row" href="/admin/inventory">
            <Warehouse />
            Inventory
          </Link>
        )}
        {(u.permissions.includes('wholesale.read') ||
          u.permissions.includes('quotations.manage')) && (
          <Link href="/admin/wholesale" className="row">
            <Package />
            Wholesale
          </Link>
        )}
        {u.permissions.includes('quotations.manage') && (
          <Link className="row" href="/admin/quotations">
            <Package />
            Quotations
          </Link>
        )}
        {u.permissions.includes('orders.read') && (
          <Link className="row" href="/admin/orders">
            <Truck />
            Orders
          </Link>
        )}
        {u.permissions.includes('reports.read') && (
          <Link className="row" href="/admin/reports">
            <ChartColumn />
            Reports
          </Link>
        )}
      </aside>
      <section>{children}</section>
    </div>
  );
}
