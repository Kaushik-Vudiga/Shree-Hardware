import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { refundFilter, type RefundReview } from '@shree/contracts';
import { SimulationAction } from '../../../components/simulation';
import { formatMoney } from '../../../lib/quantity';
import { demo, get, me } from '../../../lib/server';
import { Lookup } from './lookup';

export default async function Review({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('payments.read')) return <h1>Payment access required</h1>;
  const input = refundFilter.safeParse(await searchParams);
  if (!input.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Refunds' }]} />
        <h1>Refund review</h1>
        <Alert tone="error" title="Invalid refund filters">
          Check your date range, refund status, and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/refunds">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { page, status, from, to } = input.data;
  const path = (n: number) => '?' + new URLSearchParams({ from, to, page: String(n), status });
  const { rows, more, lookupEnabled } = await get<{
    lookupEnabled: boolean;
    rows: RefundReview[];
    more: boolean;
  }>('admin/refunds' + path(page));
  const filtered = Boolean(status !== 'OPEN' || from || to);

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Refunds' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Refund review</h1>
          <small className="summary-muted">
            Verify processing or failed refunds against the provider before any further action.
          </small>
        </div>
      </div>

      <Alert tone="info">
        Pending funds are reserved locally. This screen cannot send payments.
      </Alert>

      <form
        key={from + '|' + to + '|' + status + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Updated from (IST)
          <input name="from" type="date" defaultValue={from} />
        </label>
        <label>
          Updated through (IST)
          <input name="to" type="date" defaultValue={to} />
        </label>
        <label>
          Refund status
          <select name="status" defaultValue={status}>
            {['OPEN', 'PENDING', 'PROCESSING', 'FAILED', 'SUCCEEDED', 'CANCELLED'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Show refunds
          </button>
          {filtered && (
            <Link className="outline" href="/admin/refunds">
              Reset
            </Link>
          )}
        </div>
      </form>

      {!rows.length ? (
        <EmptyState
          title="No matching refunds"
          description={
            filtered ? 'Try another status or clear date filters.' : 'No open refunds right now.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/refunds">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        rows.map((row) => (
          <article key={row.id} className="panel admin-record-card">
            <div className="between">
              <h2 className="gold tabular-nums">₹{formatMoney(row.amount)}</h2>
              <StatusPill status={row.status} />
            </div>
            <div className="admin-record-meta">
              {row.paymentAttempt?.order.orderNumber && (
                <Link
                  className="gold admin-ref"
                  href={'/admin/orders?q=' + encodeURIComponent(row.paymentAttempt.order.orderNumber)}
                >
                  {row.paymentAttempt.order.orderNumber}
                </Link>
              )}
              {row.paymentAttempt && (
                <span>{row.returnRequest?.requestNumber ?? 'No associated return'}</span>
              )}
            </div>
            <small className="admin-ref">
              Refund {row.id} · Updated{' '}
              {new Date(row.updatedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </small>
            {demo && row.status === 'PENDING' && user.permissions.includes('payments.refund') && (
              <SimulationAction
                path={'refunds/' + row.id + '/start'}
                label="Start simulated refund"
              />
            )}
            {row.status === 'FAILED' && (
              <Alert tone="error">Manual review required. Do not resubmit automatically.</Alert>
            )}
            {row.status === 'PROCESSING' && (
              <>
                <Alert tone="warning">
                  Awaiting a verified provider result. Funds remain held.
                </Alert>
                {user.permissions.includes('payments.refund') && (
                  <Lookup id={row.id} enabled={lookupEnabled} />
                )}
              </>
            )}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={more && page < 10000}
        prevHref={page > 1 ? path(page - 1) : undefined}
        nextHref={more && page < 10000 ? path(page + 1) : undefined}
        label="Refund pages"
      />
    </section>
  );
}
