import Link from 'next/link';
import { get, me } from '../../../../lib/server';
import { movementFilter, type Movement, type PageSlice } from '@shree/contracts';
export default async function Movements({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('inventory.read'))
    return <h1>Inventory access required</h1>;
  const query = movementFilter.safeParse(await searchParams);
  if (!query.success) return <Link href="/admin/inventory/movements">Clear invalid filters</Link>;
  const { page, q, type, from, to } = query.data;
  const url = (n: number) => '?' + new URLSearchParams({ q, type, from, to, page: String(n) });
  const rows = await get<PageSlice<Movement>>('admin/inventory/movements' + url(page));
  return (
    <section className="stack">
      <h1>Inventory movements</h1>
      <form className="filters">
        <label>
          SKU, product, reason or reference
          <input name="q" defaultValue={q} maxLength={80} />
        </label>
        <label>
          Movement type
          <select name="type" defaultValue={type}>
            {movementFilter.shape.type.unwrap().options.map((t) => (
              <option key={t}>{t}</option>
            ))}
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
        <button className="action">Find movements</button>
      </form>
      {!rows.items.length && <p>No matching movements.</p>}
      {rows.items.map((m) => (
        <article className="panel stack" key={m.id}>
          <div className="between">
            <strong>
              {m.variant.sku} · {m.variant.product.name}
            </strong>
            <span>
              {new Date(m.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </span>
          </div>
          <p>
            {m.transactionType.replaceAll('_', ' ')} · {m.variant.baseUom.code}
          </p>
          <p>
            On hand {m.onHandAfter} (change {m.onHandDelta}) · Reserved {m.reservedAfter} (change{' '}
            {m.reservedDelta})
          </p>
          {m.reason && <p>{m.reason}</p>}
          {m.referenceId && (
            <small>
              {m.referenceType} · {m.referenceId}
            </small>
          )}
        </article>
      ))}
      <nav className="between">
        {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {rows.more && page < 10000 && <Link href={url(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
