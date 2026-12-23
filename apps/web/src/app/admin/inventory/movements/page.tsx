import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import { movementFilter, type Movement, type PageSlice } from '@shree/contracts';
import { get, me } from '../../../../lib/server';

export default async function Movements({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('inventory.read'))
    return <h1>Inventory access required</h1>;
  const query = movementFilter.safeParse(await searchParams);
  if (!query.success) {
    return (
      <section className="stack">
        <Breadcrumbs
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'Inventory', href: '/admin/inventory' },
            { label: 'Movements' },
          ]}
        />
        <h1>Inventory movements</h1>
        <Alert tone="error" title="Invalid movement filters">
          Check your search text, movement type, and date range.
        </Alert>
        <div>
          <Link className="outline" href="/admin/inventory/movements">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { page, q, type, from, to } = query.data;
  const url = (n: number) => '?' + new URLSearchParams({ q, type, from, to, page: String(n) });
  const rows = await get<PageSlice<Movement>>('admin/inventory/movements' + url(page));
  const filtered = Boolean(q || type !== 'ALL' || from || to);

  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Inventory', href: '/admin/inventory' },
          { label: 'Movements' },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Inventory movements</h1>
          <small className="summary-muted">
            Audited stock ledger across reservations, releases, commits, and manual adjustments.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/inventory">
            Back to inventory
          </Link>
        </div>
      </div>

      <form
        key={q + '|' + type + '|' + from + '|' + to + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          SKU, product, reason or reference
          <input name="q" type="search" defaultValue={q} maxLength={80} />
        </label>
        <label>
          Movement type
          <select name="type" defaultValue={type}>
            {movementFilter.shape.type.unwrap().options.map((t) => (
              <option key={t}>{t}</option>
            ))}
          </select>
        </label>
        <label>
          From (IST)
          <input name="from" type="date" defaultValue={from} />
        </label>
        <label>
          Through (IST)
          <input name="to" type="date" defaultValue={to} />
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Find movements
          </button>
          {filtered && (
            <Link className="outline" href="/admin/inventory/movements">
              Reset
            </Link>
          )}
        </div>
      </form>

      {!rows.items.length ? (
        <EmptyState
          title="No matching movements"
          description={
            filtered
              ? 'Try widening your date range or clearing filters.'
              : 'No inventory ledger entries have been recorded yet.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/inventory/movements">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        rows.items.map((m) => (
          <article className="panel admin-record-card" key={m.id}>
            <div className="between">
              <div>
                <strong>
                  {m.variant.sku} · {m.variant.product.name}
                </strong>
                <div className="admin-status-bar">
                  <Badge tone="neutral">{m.transactionType.replaceAll('_', ' ')}</Badge>
                  <Badge tone="neutral">{m.variant.baseUom.code}</Badge>
                </div>
              </div>
              <small className="summary-muted">
                {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
            </div>
            <p className="tabular-nums">
              On hand {m.onHandAfter} (change {m.onHandDelta}) · Reserved {m.reservedAfter} (change{' '}
              {m.reservedDelta})
            </p>
            {m.reason && <p>{m.reason}</p>}
            {m.referenceId && (
              <small className="admin-ref">
                {m.referenceType} · {m.referenceId}
              </small>
            )}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={rows.more && page < 10000}
        prevHref={page > 1 ? url(page - 1) : undefined}
        nextHref={rows.more && page < 10000 ? url(page + 1) : undefined}
        label="Movement pages"
      />
    </section>
  );
}
