import { CancelSchedule } from '../../../../../components/prices';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { tierPage, id, type TierHistory } from '@shree/contracts';
import { get, me } from '../../../../../lib/server';
import { TierForm } from '../../../../../components/customer';
export default async function History({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('pricing.read') || !user.permissions.includes('pricing.manage'))
    return <h1>Pricing access required</h1>;
  const unitId = id.safeParse((await params).id),
    query = tierPage.safeParse(await searchParams);
  if (!unitId.success || !query.success) notFound();
  const { page } = query.data;
  const { unit, items, more, asOf } = await get<TierHistory>(
    'admin/tiers/' + unitId.data + '?page=' + page,
  );
  const time = (value: string) =>
    new Date(value).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return (
    <section className="stack">
      <h1>Wholesale tier history</h1>
      <h2>
        {unit.variant.sku} · {unit.sellingUom.code}
      </h2>
      <p>
        Prices per selling unit before tax. End dates and upper quantities are exclusive. Times
        shown in IST.
      </p>
      {page === 1 &&
        unit.isActive &&
        unit.variant.status === 'ACTIVE' &&
        unit.variant.product.status === 'ACTIVE' && (
          <TierForm key={items[0]?.id ?? 'new'} unitId={unitId.data} expected={items[0]?.id} />
        )}
      {!items.length && <p>No tiers found.</p>}
      {items.map((x) => (
        <article className="panel stack" key={x.id}>
          <strong>
            ₹{x.unitPrice} · From {x.minimumQuantity}
            {x.maximumQuantity ? ' to ' + x.maximumQuantity : ' and above'}
          </strong>
          <p>
            {!x.isActive && 'Disabled · '}
            {time(x.validFrom)} – {x.validTo ? time(x.validTo) : 'Open end'}
          </p>
          {x.cancelledAt ? (
            <p>Cancelled · {time(x.cancelledAt)}</p>
          ) : (
            page === 1 &&
            x === items[0] &&
            x.isActive &&
            !x.validTo &&
            Date.parse(x.validFrom) > asOf && (
              <CancelSchedule unitId={unitId.data} kind="WHOLESALE" expected={x.id} />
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
