import Link from 'next/link';
import type { StockAlerts } from '@shree/contracts';
import { me, get } from '../../../../lib/server';
import { Reorder } from '../../../../components/reorder';
export default async function Alerts({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await me();
  if (!user?.permissions.includes('inventory.read')) return <h1>Inventory access required</h1>;
  const page = Number((await searchParams).page ?? 1);
  if (!Number.isInteger(page) || page < 1 || page > 10000)
    return <Link href="/admin/inventory/alerts">Reset page</Link>;
  const report = await get<StockAlerts>('admin/inventory/alerts?page=' + page);
  return (
    <section className="stack">
      <Link className="gold" href="/admin/inventory">
        Inventory
      </Link>
      <h1>Stock alerts</h1>
      <div className="columns">
        <div className="panel">
          <small>Out of stock</small>
          <h2>{report.out}</h2>
        </div>
        <div className="panel">
          <small>Low stock</small>
          <h2>{report.low}</h2>
        </div>
      </div>
      <p>
        Online location · Available stock excludes reservations. Low stock means a positive balance
        at or below the SKU reorder level.
      </p>
      {!report.items.length && <p>No stock alerts on this page.</p>}
      {report.items.map((s) => (
        <article className="panel stack" key={s.id}>
          <h2>
            {s.name} · {s.sku}
          </h2>
          <strong className="gold">
            {s.available} {s.base} available · Reorder level {s.reorder}
          </strong>
          <p>
            On hand {s.onHand} · Reserved {s.reserved}
          </p>
          {user.permissions.includes('inventory.adjust') && <Reorder item={s} />}
        </article>
      ))}
      <nav className="between" aria-label="Stock alert pages">
        {page > 1 && <Link href={'?page=' + (page - 1)}>Previous</Link>}
        {report.more && page < 10000 && <Link href={'?page=' + (page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
