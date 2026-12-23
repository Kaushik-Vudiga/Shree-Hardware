import { CancelSchedule } from '../../../../../components/prices';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tierPage, id, type PageSlice } from '@shree/contracts';
import { get, me } from '../../../../../lib/server';
export default async function RetailHistory({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('pricing.read') || !user.permissions.includes('pricing.manage'))
    return <h1>Pricing access required</h1>;
  const unit = id.safeParse((await params).id),
    query = tierPage.safeParse(await searchParams);
  if (!unit.success || !query.success) notFound();
  const { page } = query.data;
  const { items, more, asOf } = await get<
    PageSlice<{
      id: string;
      unitPrice: string;
      validFrom: string;
      validTo: string | null;
      isTaxInclusive: boolean;
      cancelledAt: string | null;
    }> & { asOf: number }
  >('admin/retail-prices/' + unit.data + '?page=' + page);
  const time = (value: string) =>
    new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return (
    <section className="stack">
      <h1>Retail price history</h1>
      <Link className="gold" style={{ textDecoration: 'underline' }} href="/admin/products">
        All products
      </Link>
      <p>Unit {unit.data} · IST · End dates exclusive</p>
      {!items.length && <p>No retail prices found.</p>}
      {items.map((x) => (
        <article className="panel stack" key={x.id}>
          <strong>
            ₹{x.unitPrice} · {x.isTaxInclusive ? 'Tax included' : 'Before tax'}
          </strong>
          <p>
            {time(x.validFrom)} – {x.validTo ? time(x.validTo) : 'Open end'}
          </p>
          {x.cancelledAt ? (
            <p>Cancelled · {time(x.cancelledAt)}</p>
          ) : (
            !x.validTo &&
            Date.parse(x.validFrom) > asOf && (
              <CancelSchedule unitId={unit.data} kind="RETAIL" expected={x.id} />
            )
          )}
        </article>
      ))}
      <nav className="between">
        {page > 1 && <Link href={'?page=' + (page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={'?page=' + (page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
