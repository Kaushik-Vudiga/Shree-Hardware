import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState, Pagination, StatusPill } from '@shree/ui';
import { promotionSearch, type CouponRow } from '@shree/contracts';
import { CouponEditor, Toggle } from '../../../components/prices';
import { formatMoney } from '../../../lib/quantity';
import { get, me } from '../../../lib/server';

export default async function Promotions({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await me();
  if (!user?.permissions.includes('pricing.read')) return <h1>Pricing access required</h1>;
  const edit = user.permissions.includes('pricing.manage');
  const parsed = promotionSearch.safeParse(await searchParams);
  if (!parsed.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Promotions' }]} />
        <h1>Retail coupons</h1>
        <Alert tone="error" title="Invalid promotion filters">
          Check your coupon code, campaign status, and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/promotions">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { q, status, page } = parsed.data;
  const url = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });
  const result = await get<{ asOf: number; rows: CouponRow[]; more: boolean; enabled: boolean }>(
    'admin/promotions' + url(page),
  );
  const show = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  const filtered = Boolean(q || status !== 'ALL');

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Promotions' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Retail coupons</h1>
          <small className="summary-muted">
            One coupon per retail order. Applies across the catalogue to merchandise before tax.
            Prices for wholesale customers are excluded.
          </small>
        </div>
      </div>

      {!result.enabled && (
        <Alert tone="warning">
          Coupon activation and redemption are disabled until the store approves its settlement
          policy.
        </Alert>
      )}

      {edit && <CouponEditor />}

      <form
        key={q + '|' + status + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Code or campaign
          <input name="q" type="search" maxLength={80} defaultValue={q} />
        </label>
        <label>
          Campaign status
          <select name="status" defaultValue={status}>
            {promotionSearch.shape.status.unwrap().options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Find coupons
          </button>
          {filtered && (
            <Link className="outline" href="/admin/promotions">
              Reset
            </Link>
          )}
        </div>
      </form>

      {!result.rows.length ? (
        <EmptyState
          title="No coupons on this page."
          description={
            filtered ? 'Try clearing your search or status filter.' : 'Create a draft coupon above.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/promotions">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        result.rows.map((r) => (
          <article key={r.id} className="panel admin-record-card">
            <div className="between">
              <div className="admin-status-bar">
                <h2 className="gold">{r.coupon.code}</h2>
                <StatusPill status={r.status} />
              </div>
              <Link prefetch={false} className="outline" href={'/admin/promotions/' + r.id}>
                Redemption history
              </Link>
            </div>
            <p>
              {r.name} ·{' '}
              {r.type === 'PERCENTAGE' ? r.value + '%' : '₹' + formatMoney(r.value)} off
            </p>
            <small className="summary-muted">
              {show(r.startsAt)} – {show(r.endsAt)} IST
            </small>
            <small className="summary-muted tabular-nums">
              {r.coupon._count.redemptions} of {r.usageLimit ?? 'unspecified'} uses ·{' '}
              {r.perCustomerLimit ?? 'Unspecified'} per customer
              {r.minimumOrderAmount && ' · Min subtotal ₹' + formatMoney(r.minimumOrderAmount)}
              {r.maximumDiscount && ' · Max discount ₹' + formatMoney(r.maximumDiscount)}
            </small>
            {edit && ['DRAFT', 'PAUSED'].includes(r.status) && !r.coupon._count.redemptions && (
              <CouponEditor key={r.updatedAt} row={r} />
            )}
            {edit && ['DRAFT', 'PAUSED', 'ACTIVE'].includes(r.status) && (
              <Toggle
                key={r.status}
                row={r}
                enabled={result.enabled && Date.parse(r.endsAt) > result.asOf}
              />
            )}
          </article>
        ))
      )}

      <Pagination
        page={page}
        more={result.more && page < 10000}
        prevHref={page > 1 ? url(page - 1) : undefined}
        nextHref={result.more && page < 10000 ? url(page + 1) : undefined}
        label="Promotion pages"
      />
    </section>
  );
}
