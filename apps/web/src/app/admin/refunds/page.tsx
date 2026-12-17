import { Lookup } from './lookup';
import Link from 'next/link';
import { SimulationAction } from '../../../components/simulation';
import { demo, me, get } from '../../../lib/server';
import { refundFilter, type RefundReview } from '@shree/contracts';
export default async function Review({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('payments.read')) return <h1>Payment access required</h1>;
  const input = refundFilter.safeParse(await searchParams);
  if (!input.success) return <Link href="/admin/refunds">Clear invalid filters</Link>;
  const { page, status, from, to } = input.data;
  const path = (n: number) => '?' + new URLSearchParams({ from, to, page: String(n), status });
  const { rows, more, lookupEnabled } = await get<{
    lookupEnabled: boolean;
    rows: RefundReview[];
    more: boolean;
  }>('admin/refunds' + path(page));
  return (
    <section className="stack">
      <h1>Refund review</h1>
      <p>
        Pending funds are reserved locally. Verify processing or failed refunds against the provider
        before any further action. This screen cannot send payments.
      </p>
      <form className="filters">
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
        <button className="action">Show refunds</button>
      </form>
      {!rows.length && <p>No matching refunds.</p>}
      {rows.map((row) => (
        <article key={row.id} className="panel stack">
          <div className="between">
            <h2 className="gold">₹{row.amount}</h2>
            <strong>{row.status}</strong>
          </div>
          <div>
            {row.paymentAttempt?.order.orderNumber}
            {row.paymentAttempt && (
              <p>{row.returnRequest?.requestNumber ?? 'No associated return'}</p>
            )}
          </div>
          <small>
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
            <p className="error">Manual review required. Do not resubmit automatically.</p>
          )}
          {row.status === 'PROCESSING' && (
            <>
              <p>Awaiting a verified provider result. Funds remain held.</p>
              {user.permissions.includes('payments.refund') && (
                <Lookup id={row.id} enabled={lookupEnabled} />
              )}
            </>
          )}
        </article>
      ))}
      <nav className="between" aria-label="Refund pages">
        {page > 1 && <Link href={path(page - 1)}>Previous</Link>}
        {more && page < 10000 && <Link href={path(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
