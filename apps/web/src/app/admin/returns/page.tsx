import Link from 'next/link';
import { returnFilters, returnStates, type ReturnQueue } from '@shree/contracts';
import { ReturnPanel } from '../../../components/returns';
import { me, get } from '../../../lib/server';
export default async function Returns({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('orders.read')) return <h1>Order access required</h1>;
  const input = returnFilters.safeParse(await searchParams);
  if (!input.success) return <Link href="/admin/returns">Clear invalid filters</Link>;
  const { q, page, status, from, to } = input.data;
  const path = (n: number) => '?' + new URLSearchParams({ from, to, q, status, page: String(n) });
  const queue = await get<ReturnQueue>('admin/returns' + path(page));
  return (
    <section className="stack">
      <h1>Return requests</h1>
      <form className="filters">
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
          <input name="q" defaultValue={q} maxLength={80} />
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
        <button className="action">Filter returns</button>
        <Link href="/admin/returns">Clear</Link>
      </form>
      <ReturnPanel queue={queue} permissions={user.permissions} />
      <nav className="between" aria-label="Return pages">
        {page > 1 && <Link href={path(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {queue.more && page < 10000 && <Link href={path(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
