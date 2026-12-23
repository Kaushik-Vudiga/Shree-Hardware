import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import type { AuditEntry } from '@shree/contracts';
import { get, me } from '../../../lib/server';

export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string }>;
}) {
  if (!(await me())?.permissions.includes('audit.read')) return <h1>Audit access required</h1>;
  const { page = '1', action = '' } = await searchParams;
  const n = Number(page);
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 10000 ||
    typeof action !== 'string' ||
    !/^[a-zA-Z0-9._-]{0,80}$/.test(action)
  ) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Audit' }]} />
        <h1>Audit history</h1>
        <Alert tone="error" title="Invalid audit filters">
          Use an exact audit action code and a valid page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/audit">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const rows = await get<AuditEntry[]>('admin/audit?' + new URLSearchParams({ page, action }));
  const url = (p: number) => '?' + new URLSearchParams({ action, page: String(p) });

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Audit' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Audit history</h1>
          <small className="summary-muted">
            Append-only log of sensitive staff and system actions (IST).
          </small>
        </div>
      </div>

      <form key={action + '|' + page} className="panel filters admin-filters">
        <label>
          Exact action
          <input
            name="action"
            type="search"
            placeholder="inventory.adjust"
            maxLength={80}
            defaultValue={action}
          />
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Filter events
          </button>
          <Link className="outline" href="/admin/audit">
            Clear
          </Link>
        </div>
      </form>

      {!rows.length ? (
        <EmptyState
          title="No matching events"
          description={
            action ? 'Check the exact action code or clear your filter.' : 'No audit events found.'
          }
          action={
            action ? (
              <Link className="outline" href="/admin/audit">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        rows.map((r) => (
          <article className="panel admin-record-card" key={r.id}>
            <div className="between">
              <Link className="gold" href={'?action=' + encodeURIComponent(r.action)}>
                <Badge tone="gold">{r.action}</Badge>
              </Link>
              <small className="summary-muted">
                {new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
            </div>
            <div className="admin-record-meta">
              <span className="admin-ref">
                {r.entityType} · {r.entityId}
              </span>
            </div>
            <small className="admin-ref">Actor · {r.actorUserId ?? 'System'}</small>
          </article>
        ))
      )}

      <Pagination
        page={n}
        more={rows.length === 30 && n < 10000}
        prevHref={n > 1 ? url(n - 1) : undefined}
        nextHref={rows.length === 30 && n < 10000 ? url(n + 1) : undefined}
        label="Event pages"
      />
    </section>
  );
}
