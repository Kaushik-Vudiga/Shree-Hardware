import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import {
  paymentReviewQuery,
  reviewStates,
  type PageSlice,
  type PaymentEvidence,
} from '@shree/contracts';
import { get, me } from '../../../../lib/server';

const classTone: Record<PaymentEvidence['classification'], 'error' | 'warning' | 'info' | 'neutral'> =
  {
    MISMATCH: 'error',
    LATE: 'warning',
    UNMATCHED: 'warning',
    REVIEW: 'info',
  };

export default async function Review({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('payments.read')) return <h1>Payment access required</h1>;
  const input = paymentReviewQuery.safeParse(await searchParams);
  if (!input.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Payment review' }]} />
        <h1>Payment exceptions</h1>
        <Alert tone="error" title="Invalid review filters">
          Check your exception status, evidence source, date range, and page.
        </Alert>
        <div>
          <Link className="outline" href="/admin/payments/review">
            Clear invalid review filters
          </Link>
        </div>
      </section>
    );
  }
  const { status, page, source, from, to } = input.data;
  const path = (n: number) =>
    '?' + new URLSearchParams({ status, source, from, to, page: String(n) });
  const { items, more } = await get<PageSlice<PaymentEvidence>>(
    'admin/payments/review' + path(page),
  );
  const filtered = Boolean(status !== 'ALL' || source !== 'ALL' || from || to);

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Payment review' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Payment exceptions</h1>
          <small className="summary-muted">
            Dates use event receipt or the last attempt update. Linked attempts appear with the
            event.
          </small>
        </div>
      </div>

      <Alert tone="info">
        Read-only evidence. A failed capture event does not establish whether money moved. Verify
        with the provider before taking action.
      </Alert>

      <form
        key={status + '|' + source + '|' + from + '|' + to + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Exception
          <select name="status" defaultValue={status}>
            {reviewStates.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label>
          Evidence
          <select name="source" defaultValue={source}>
            <option>ALL</option>
            <option>EVENT</option>
            <option>ATTEMPT</option>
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
            Filter exceptions
          </button>
          <Link className="outline" href="/admin/payments/review">
            Clear
          </Link>
        </div>
      </form>

      {!items.length ? (
        <EmptyState
          title="No matching exceptions"
          description={
            filtered ? 'Try changing or clearing your exception filters.' : 'No exceptions logged.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/payments/review">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        items.map((row) => (
          <article key={row.source + row.id} className="panel admin-record-card">
            <div className="between">
              <div className="admin-status-bar">
                <h2>{row.classification}</h2>
                <Badge tone={classTone[row.classification]}>{row.source}</Badge>
              </div>
              <small className="summary-muted">
                {new Date(row.observedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
            </div>
            <small className="admin-ref">{row.id}</small>
            <div className="between">
              {row.attemptStatus ? (
                <StatusPill status={row.attemptStatus} />
              ) : (
                <Badge tone="neutral">No linked attempt</Badge>
              )}
              <strong className="gold tabular-nums">
                {row.reported
                  ? row.reportedCurrency + ' ' + row.reported
                  : row.expected
                    ? row.currency + ' ' + row.expected
                    : 'Amount unavailable'}
              </strong>
              <Link
                prefetch={false}
                className="outline"
                href={'/admin/payments/review/' + row.source + '/' + row.id}
              >
                Review evidence<span className="sr-only"> {row.id}</span>
              </Link>
            </div>
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={more && page < 10000}
        prevHref={page > 1 ? path(page - 1) : undefined}
        nextHref={more && page < 10000 ? path(page + 1) : undefined}
        label="Payment review pages"
      />
    </section>
  );
}
