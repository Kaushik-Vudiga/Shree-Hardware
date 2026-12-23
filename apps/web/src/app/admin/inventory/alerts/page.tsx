import Link from 'next/link';
import { Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import type { StockAlerts } from '@shree/contracts';
import { Reorder } from '../../../../components/reorder';
import { get, me } from '../../../../lib/server';

export default async function Alerts({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await me();
  if (!user?.permissions.includes('inventory.read')) return <h1>Inventory access required</h1>;
  const page = Number((await searchParams).page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000) {
    return (
      <section className="stack">
        <Breadcrumbs
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'Inventory', href: '/admin/inventory' },
            { label: 'Stock alerts' },
          ]}
        />
        <h1>Stock alerts</h1>
        <Link className="outline" href="/admin/inventory/alerts">
          Reset page
        </Link>
      </section>
    );
  }
  const report = await get<StockAlerts>('admin/inventory/alerts?page=' + page);
  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Inventory', href: '/admin/inventory' },
          { label: 'Stock alerts' },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Stock alerts</h1>
          <small className="summary-muted">
            Online location · Available stock excludes reservations. Low stock means a positive
            balance at or below the SKU reorder level.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/inventory">
            Inventory
          </Link>
        </div>
      </div>

      <div className="columns">
        <div className={report.out > 0 ? 'panel admin-stat-error' : 'panel'}>
          <small className="summary-muted">Out of stock</small>
          <h2 className="tabular-nums">{report.out}</h2>
        </div>
        <div className={report.low > 0 ? 'panel admin-stat-warning' : 'panel'}>
          <small className="summary-muted">Low stock</small>
          <h2 className="tabular-nums">{report.low}</h2>
        </div>
      </div>

      {!report.items.length ? (
        <EmptyState
          title="No stock alerts on this page"
          description="No SKUs currently fall at or below their configured reorder threshold."
        />
      ) : (
        report.items.map((s) => (
          <article className="panel admin-record-card" key={s.id}>
            <div className="between">
              <h2>
                {s.name} · {s.sku}
              </h2>
              <Badge tone={Number(s.available) <= 0 ? 'error' : 'warning'} className="tabular-nums">
                {s.available} {s.base} available · Reorder {s.reorder}
              </Badge>
            </div>
            <small className="summary-muted tabular-nums">
              On hand {s.onHand} · Reserved {s.reserved}
            </small>
            {user.permissions.includes('inventory.adjust') && <Reorder item={s} />}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={report.more && page < 10000}
        prevHref={page > 1 ? '?page=' + (page - 1) : undefined}
        nextHref={report.more && page < 10000 ? '?page=' + (page + 1) : undefined}
        label="Stock alert pages"
      />
    </section>
  );
}
