import Link from 'next/link';
import {
  paymentReviewQuery,
  reviewStates,
  type PaymentEvidence,
  type PageSlice,
} from '@shree/contracts';
import { get, me } from '../../../../lib/server';
export default async function Review({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('payments.read')) return <h1>Payment access required</h1>;
  const input = paymentReviewQuery.safeParse(await searchParams);
  if (!input.success)
    return <Link href="/admin/payments/review">Clear invalid review filters</Link>;
  const { status, page, source, from, to } = input.data;
  const path = (n: number) =>
    '?' + new URLSearchParams({ status, source, from, to, page: String(n) });
  const { items, more } = await get<PageSlice<PaymentEvidence>>(
    'admin/payments/review' + path(page),
  );
  return (
    <section className="stack">
      <h1>Payment exceptions</h1>
      <p>
        Read-only evidence. A failed capture event does not establish whether money moved. Verify
        with the provider before taking action.
      </p>
      <form className="filters">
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
        <button className="action">Filter exceptions</button>
        <Link href="/admin/payments/review">Clear</Link>
      </form>
      <small>
        Dates use event receipt or the last attempt update. Linked attempts appear with the event.
      </small>
      {!items.length && <p>No matching exceptions.</p>}
      {items.map((row) => (
        <article key={row.source + row.id} className="panel stack">
          <div className="between">
            <h2>{row.classification}</h2>
            <small>
              {new Date(row.observedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </small>
          </div>
          <p>
            {row.source} · {row.id}
          </p>
          <div className="between">
            <span>{row.attemptStatus?.replaceAll('_', ' ') ?? 'No linked attempt'}</span>
            <strong className="gold">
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
      ))}
      <nav className="between" aria-label="Payment review pages">
        {page > 1 && <Link href={path(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={path(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
