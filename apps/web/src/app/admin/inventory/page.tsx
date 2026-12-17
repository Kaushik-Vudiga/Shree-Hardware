import { get, me } from '../../../lib/server';
import { id, type Stock } from '@shree/contracts';
import { Reorder } from '../../../components/reorder';
import { Adjustment } from '../../../components/admin';
import Link from 'next/link';
export default async function Inventory({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; item?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('inventory.read')) return <h1>Inventory access required</h1>;
  const { page = '1', item } = await searchParams;
  const stock = await get<Stock[]>('admin/inventory?page=' + encodeURIComponent(page));
  const movements = item
    ? await get<
        {
          id: string;
          transactionType: string;
          reservedAfter: string;
          onHandDelta: string;
          onHandAfter: string;
          reason: string;
          createdAt: string;
        }[]
      >('admin/inventory/' + id.parse(item))
    : [];
  return (
    <div className="stack">
      <div className="between">
        <h1>Inventory</h1>
        <Link className="outline" href="/admin/inventory/movements">
          All stock movements
        </Link>
        <Link className="outline" href="/admin/inventory/alerts">
          Stock alerts
        </Link>
      </div>
      {!stock.length && <p>No stock records on this page.</p>}
      {stock.map((s) => (
        <section key={s.id} className="panel stack">
          <div className="between">
            <h3>
              {s.name} · {s.sku}
            </h3>
            <b className="gold">
              {s.available} {s.base} available
            </b>
          </div>
          <p>
            On hand {s.onHand} · Reserved {s.reserved}
          </p>
          {u.permissions.includes('inventory.adjust') && (
            <>
              <Adjustment item={s} />
              <Reorder item={s} />
            </>
          )}
          <Link className="gold" href={'?page=' + Number(page) + '&item=' + s.id}>
            Movement history
          </Link>
          {item === s.id &&
            (movements.length ? (
              movements.map((m) => (
                <p key={m.id}>
                  {m.createdAt.slice(0, 10)} · {m.transactionType.replaceAll('_', ' ')} · Change{' '}
                  {m.onHandDelta} → {m.onHandAfter} · Reserved {m.reservedAfter} · {m.reason}
                </p>
              ))
            ) : (
              <p>No movements yet.</p>
            ))}
        </section>
      ))}
      <div className="between">
        {+page > 1 && <Link href={'?page=' + (+page - 1)}>Previous</Link>}
        {stock.length === 30 && <Link href={'?page=' + (+page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
