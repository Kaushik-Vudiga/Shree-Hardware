import Link from 'next/link';
import { requestFilter, type RFQ } from '@shree/contracts';
import { get } from '../lib/server';
import { Requests } from './requests';

export async function QuoteHistory({
  query,
  staff = false,
}: {
  query: Record<string, string>;
  staff?: boolean;
}) {
  const route = staff ? '/admin/quotations' : '/wholesale/quotations';
  const parsed = requestFilter.safeParse(query);
  if (!parsed.success) return <Link href={route}>Reset invalid filters</Link>;
  const { q, page, status } = parsed.data;
  const params = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });
  const { items, more } = await get<{ items: RFQ[]; more: boolean }>(
    (staff ? 'admin/' : '') + 'rfqs' + params(page),
  );
  return (
    <section className="stack">
      <form className="filters" action={route}>
        <label>
          Request, product or SKU
          <input name="q" type="search" maxLength={80} defaultValue={q} />
        </label>
        <label>
          Request status
          <select name="status" defaultValue={status}>
            {requestFilter.shape.status.unwrap().options.map((s) => (
              <option value={s} key={s}>
                {s.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <button className="action">Filter requests</button>
        <Link href={route}>Reset</Link>
      </form>
      <Requests staff={staff} items={items} />
      <nav className="between" aria-label="Request pages">
        {page > 1 && <Link href={route + params(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={route + params(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
