import { id, tierPage, type CouponHistory } from '@shree/contracts';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { me, get } from '../../../../lib/server';
export default async function History({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('pricing.read')) return <h1>Pricing access required</h1>;
  const query = tierPage.safeParse(await searchParams),
    key = id.safeParse((await params).id);
  if (!query.success || !key.success) notFound();
  const { page } = query.data;
  const { code, items, more, changes } = await get<CouponHistory>(
    'admin/promotions/' + key.data + '/history?page=' + page,
  );
  const when = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return (
    <section className="stack">
      <Link className="gold" href="/admin/promotions">
        Retail coupons
      </Link>
      <h1>Redemptions · {code}</h1>
      <p>Recorded uses include cancelled orders. Times shown in IST.</p>
      {!items.length && <p>No redemptions on this page.</p>}
      {items.map((x, i) => (
        <article key={i} className="panel between">
          <span>{when(x.redeemedAt)}</span>
          {x.order && (
            <Link
              className="gold"
              href={'/admin/orders?q=' + encodeURIComponent(x.order.orderNumber)}
            >
              {x.order.orderNumber} · {x.order.status}
            </Link>
          )}
        </article>
      ))}
      <nav className="between">
        {page > 1 && <Link href={'?page=' + (page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={'?page=' + (page + 1)}>Next</Link>}
      </nav>
      {changes && (
        <section className="panel stack">
          <h2>Latest changes</h2>
          {!changes.length && <p>No changes recorded.</p>}
          {changes.map((c, i) => (
            <p key={i}>
              {when(c.createdAt)} · {c.action}
            </p>
          ))}
        </section>
      )}
    </section>
  );
}
