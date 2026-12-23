import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { directoryQuery, type PageSlice, type StaffSummary } from '@shree/contracts';
import { get, me } from '../../../lib/server';

export default async function Staff({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const actor = await me();
  if (!actor?.permissions.includes('staff.read')) return <h1>Staff access permission required</h1>;
  const query = directoryQuery.safeParse(await searchParams);
  if (!query.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Staff access' }]} />
        <h1>Staff access</h1>
        <Alert tone="error" title="Invalid staff filters">
          Check the account ID and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/staff">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { page, account, status } = query.data;
  const path = (p: number) =>
    '?' + new URLSearchParams({ page: String(p), status, ...(account ? { account } : {}) });
  const rows = await get<PageSlice<StaffSummary>>('admin/staff' + path(page));

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Staff access' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Staff access</h1>
          <small className="summary-muted">
            Permanent staff assignments and effective permissions. Temporary demo access is
            excluded.
          </small>
        </div>
      </div>

      <form key={(account ?? '') + '|' + status + '|' + page} className="panel filters admin-filters">
        <label>
          Account ID
          <input
            name="account"
            type="search"
            placeholder="Full account ID"
            maxLength={36}
            defaultValue={account ?? ''}
          />
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Find staff
          </button>
          <Link className="outline" href="/admin/staff">
            Clear filters
          </Link>
        </div>
      </form>

      {!rows.items.length ? (
        <EmptyState
          title="No matching assignments"
          description={
            account ? 'Check the full account ID or clear filters.' : 'No staff assignments found.'
          }
          action={
            account ? (
              <Link className="outline" href="/admin/staff">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        rows.items.map((row) => (
          <details key={row.id} className="panel admin-record-card">
            <summary>
              {row.firstName || 'Staff'} · {row.id.slice(0, 8)} · {row.status}
            </summary>
            <div className="stack">
              <div className="between">
                <small className="admin-ref">{row.id}</small>
                <StatusPill status={row.status} />
              </div>
              <div className="stack">
                <h2>Assigned roles</h2>
                <div className="admin-perm-list">
                  {row.roles.map((r) => (
                    <Badge key={r.name} tone="gold">
                      {r.name} ·{' '}
                      {new Date(r.assignedAt).toLocaleDateString('en-IN', {
                        timeZone: 'Asia/Kolkata',
                      })}
                    </Badge>
                  ))}
                </div>
              </div>
              <div className="stack">
                <h2>Effective permissions</h2>
                {row.permissions.length ? (
                  <div className="admin-perm-list">
                    {row.permissions.map((perm) => (
                      <Badge key={perm} tone="neutral">
                        {perm}
                      </Badge>
                    ))}
                  </div>
                ) : (
                  <small className="summary-muted">No active permissions</small>
                )}
              </div>
            </div>
          </details>
        ))
      )}

      <Pagination
        page={page}
        more={rows.more && page < 10000}
        prevHref={page > 1 ? path(page - 1) : undefined}
        nextHref={rows.more && page < 10000 ? path(page + 1) : undefined}
        label="Staff pages"
      />
    </section>
  );
}
