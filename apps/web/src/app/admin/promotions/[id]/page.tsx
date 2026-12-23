import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { id, tierPage, type CouponHistory } from '@shree/contracts';
import { get, me } from '../../../../lib/server';

export default async function History({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('pricing.read')) return <h1>Pricing access required</h1>;
  const query = tierPage.safeParse(await searchParams);
  const key = id.safeParse((await params).id);
  if (!query.success || !key.success) notFound();
  const { page } = query.data;
  const { code, items, more, changes } = await get<CouponHistory>(
    'admin/promotions/' + key.data + '/history?page=' + page,
  );
  const when = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Promotions', href: '/admin/promotions' },
          { label: code },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Redemptions · {code}</h1>
          <small className="summary-muted">
            Recorded uses include cancelled orders. Times shown in IST.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/promotions">
            Retail coupons
          </Link>
        </div>
      </div>

      {!items.length ? (
        <EmptyState
          title="No redemptions on this page."
          description="Coupon redemptions will appear here once recorded."
        />
      ) : (
        items.map((x, i) => (
          <article key={i} className="panel between">
            <small className="summary-muted">{when(x.redeemedAt)} IST</small>
            {x.order && (
              <Link
                className="gold row"
                href={'/admin/orders?q=' + encodeURIComponent(x.order.orderNumber)}
              >
                <span className="admin-ref">{x.order.orderNumber}</span>
                <StatusPill status={x.order.status} />
              </Link>
            )}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={more && page < 10000}
        prevHref={page > 1 ? '?page=' + (page - 1) : undefined}
        nextHref={more && page < 10000 ? '?page=' + (page + 1) : undefined}
        label="Redemption pages"
      />

      {changes && (
        <section className="panel admin-record-card">
          <h2>Latest changes</h2>
          {!changes.length ? (
            <small className="summary-muted">No changes recorded.</small>
          ) : (
            <div className="admin-lines">
              {changes.map((c, i) => (
                <div key={i}>
                  <Badge tone="neutral">{c.action}</Badge>
                  <small className="summary-muted">{when(c.createdAt)} IST</small>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </section>
  );
}
