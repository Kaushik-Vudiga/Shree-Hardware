import Link from 'next/link';
import { Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import { id, type Stock } from '@shree/contracts';
import { Adjustment } from '../../../components/admin';
import { Reorder } from '../../../components/reorder';
import { get, me } from '../../../lib/server';

export default async function Inventory({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; item?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('inventory.read')) return <h1>Inventory access required</h1>;
  const { page = '1', item } = await searchParams;
  const n = Number(page);
  const stock = await get<Stock[]>('admin/inventory?page=' + encodeURIComponent(page));
  const movements = item
    ? await get<
        {
          id: string;
          transactionType: string;
          reservedAfter: string;
          onHandDelta: string;
          onHandAfter: string;
          reason: string;
          createdAt: string;
        }[]
      >('admin/inventory/' + id.parse(item))
    : [];
  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Inventory' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Inventory</h1>
          <small className="summary-muted">
            Single online stock location. Available stock excludes active order reservations.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/inventory/movements">
            All stock movements
          </Link>
          <Link className="outline" href="/admin/inventory/alerts">
            Stock alerts
          </Link>
        </div>
      </div>

      {!stock.length ? (
        <EmptyState
          title="No stock records on this page"
          description="Adjust pagination or create products to manage online inventory."
        />
      ) : (
        stock.map((s) => {
          const outOfStock = Number(s.available) <= 0;
          return (
            <section key={s.id} className="panel admin-record-card">
              <div className="between">
                <div>
                  <h3>
                    {s.name} · {s.sku}
                  </h3>
                  <small className="admin-record-meta tabular-nums">
                    <span>On hand {s.onHand}</span>
                    <span>·</span>
                    <span>Reserved {s.reserved}</span>
                    <span>·</span>
                    <span>Unit {s.base}</span>
                  </small>
                </div>
                <Badge tone={outOfStock ? 'error' : 'gold'} className="tabular-nums">
                  {s.available} {s.base} available
                </Badge>
              </div>
              {u.permissions.includes('inventory.adjust') && (
                <div className="columns">
                  <Adjustment item={s} />
                  <Reorder item={s} />
                </div>
              )}
              <div>
                <Link className="gold" href={'?page=' + n + '&item=' + s.id}>
                  Movement history
                </Link>
              </div>
              {item === s.id &&
                (movements.length ? (
                  <div className="admin-lines" aria-label="SKU movement history">
                    {movements.map((m) => (
                      <div key={m.id}>
                        <span>
                          {m.createdAt.slice(0, 10)} · {m.transactionType.replaceAll('_', ' ')} ·{' '}
                          {m.reason}
                        </span>
                        <span className="tabular-nums">
                          Change {m.onHandDelta} → {m.onHandAfter} · Reserved {m.reservedAfter}
                        </span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <small className="summary-muted">No movements yet.</small>
                ))}
            </section>
          );
        })
      )}

      <Pagination
        page={n}
        more={stock.length === 30}
        prevHref={n > 1 ? '?page=' + (n - 1) : undefined}
        nextHref={stock.length === 30 ? '?page=' + (n + 1) : undefined}
        label="Inventory pages"
      />
    </div>
  );
}
