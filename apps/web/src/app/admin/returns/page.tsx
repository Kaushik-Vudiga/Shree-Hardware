import Link from 'next/link';
import { Alert, Breadcrumbs, Pagination } from '@shree/ui';
import { returnFilters, returnStates, type ReturnQueue } from '@shree/contracts';
import { ReturnPanel } from '../../../components/returns';
import { get, me } from '../../../lib/server';

export default async function Returns({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('orders.read')) return <h1>Order access required</h1>;
  const input = returnFilters.safeParse(await searchParams);
  if (!input.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Returns' }]} />
        <h1>Return requests</h1>
        <Alert tone="error" title="Invalid return filters">
          Check your date range, search query, status, and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/returns">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { q, page, status, from, to } = input.data;
  const path = (n: number) => '?' + new URLSearchParams({ from, to, q, status, page: String(n) });
  const queue = await get<ReturnQueue>('admin/returns' + path(page));

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Returns' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Return requests</h1>
          <small className="summary-muted">
            Inspect returned items, record stage decisions, and stage refundable amounts for review.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/orders">
            Back to orders
          </Link>
        </div>
      </div>

      <form
        key={from + '|' + to + '|' + q + '|' + status + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Requested from (IST)
          <input name="from" type="date" defaultValue={from} />
        </label>
        <label>
          Requested through (IST)
          <input name="to" type="date" defaultValue={to} />
        </label>
        <label>
          Order or return number
          <input name="q" type="search" defaultValue={q} maxLength={80} />
        </label>
        <label>
          Return status
          <select name="status" defaultValue={status}>
            {returnStates.map((s) => (
              <option key={s} value={s}>
                {s.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Filter returns
          </button>
          <Link className="outline" href="/admin/returns">
            Clear
          </Link>
        </div>
      </form>

      <ReturnPanel queue={queue} permissions={user.permissions} />

      <Pagination
        page={page}
        more={queue.more && page < 10000}
        prevHref={page > 1 ? path(page - 1) : undefined}
        nextHref={queue.more && page < 10000 ? path(page + 1) : undefined}
        label="Return pages"
      />
    </section>
  );
}
