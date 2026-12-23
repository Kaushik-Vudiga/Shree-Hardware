import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { directoryQuery, type DirectoryCustomer, type PageSlice } from '@shree/contracts';
import { get, me } from '../../../lib/server';

export default async function Customers({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await me())?.permissions.includes('customers.manage'))
    return <h1>Customer access required</h1>;
  const parsed = directoryQuery.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Customers' }]} />
        <h1>Customers</h1>
        <Alert tone="error" title="Invalid customer filters">
          Check the full account ID, status and page.
        </Alert>
        <div>
          <Link className="outline" href="/admin/customers">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { account = '', page, status } = parsed.data;
  const url = (n: number) => '?' + new URLSearchParams({ account, status, page: String(n) });
  const { items, more } = await get<PageSlice<DirectoryCustomer>>('admin/customers' + url(page));
  const filtered = Boolean(account || status !== 'ALL');

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Customers' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Customers</h1>
          <small className="summary-muted">
            Read-only customer directory. Targeted lookup requires the full account ID.
          </small>
        </div>
      </div>

      <form
        key={account + '|' + status + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Account ID
          <input
            name="account"
            placeholder="Full account ID"
            maxLength={36}
            defaultValue={account}
          />
        </label>
        <label>
          Account status
          <select name="status" defaultValue={status}>
            <option value="ALL">All accounts</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Search customers
          </button>
          <Link className="outline" href="/admin/customers">
            Clear
          </Link>
        </div>
      </form>

      {!items.length ? (
        <EmptyState
          title="No matching customers on this page."
          description={
            filtered
              ? 'Check the full account ID or clear filters to browse all accounts.'
              : 'No customer records are available.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/customers">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        items.map((row) => (
          <article key={row.id} className="panel between">
            <div className="stack">
              <div className="admin-status-bar">
                <h2>{row.customerProfile.firstName}</h2>
                <StatusPill status={row.status} />
              </div>
              <small className="summary-muted">
                Joined{' '}
                {new Date(row.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}{' '}
                IST
              </small>
              <small className="admin-ref">{row.id}</small>
            </div>
            <Link className="outline" prefetch={false} href={'/admin/customers/' + row.id}>
              Review customer<span className="sr-only"> {row.id}</span>
            </Link>
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={more && page < 10000}
        prevHref={page > 1 ? url(page - 1) : undefined}
        nextHref={more && page < 10000 ? url(page + 1) : undefined}
        label="Customer pages"
      />
    </section>
  );
}
