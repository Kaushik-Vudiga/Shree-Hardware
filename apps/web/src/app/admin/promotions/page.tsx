import Link from 'next/link';
import { get, me } from '../../../lib/server';
import { promotionSearch, type CouponRow } from '@shree/contracts';
import { CouponEditor, Toggle } from '../../../components/prices';
export default async function Promotions({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const user = await me();
  if (!user?.permissions.includes('pricing.read')) return <h1>Pricing access required</h1>;
  const edit = user.permissions.includes('pricing.manage');
  const parsed = promotionSearch.safeParse(await searchParams);
  if (!parsed.success) return <Link href="/admin/promotions">Clear invalid filters</Link>;
  const { q, status, page } = parsed.data;
  const url = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });
  const result = await get<{ asOf: number; rows: CouponRow[]; more: boolean; enabled: boolean }>(
    'admin/promotions' + url(page),
  );
  const show = (s: string) => new Date(s).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  return (
    <section className="stack">
      <h1>Retail coupons</h1>
      <p>
        One coupon per retail order. Applies across the catalogue to merchandise before tax. Prices
        for wholesale customers are excluded.
      </p>
      {!result.enabled && (
        <p className="gold">
          Coupon activation and redemption are disabled until the store approves its settlement
          policy.
        </p>
      )}
      {edit && <CouponEditor />}
      <form className="filters">
        <label>
          Code or campaign
          <input name="q" maxLength={80} defaultValue={q} />
        </label>
        <label>
          Campaign status
          <select name="status" defaultValue={status}>
            {promotionSearch.shape.status.unwrap().options.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <button className="action">Find coupons</button>
      </form>
      {!result.rows.length && <p>No coupons on this page.</p>}
      {result.rows.map((r) => (
        <article key={r.id} className="panel stack">
          <div className="between">
            <h2 className="gold">{r.coupon.code}</h2>
            <b>{r.status}</b>
            <Link prefetch={false} className="outline" href={'/admin/promotions/' + r.id}>
              Redemption history
            </Link>
          </div>
          <p>
            {r.name} · {r.type === 'PERCENTAGE' ? r.value + '%' : '₹' + r.value} off
          </p>
          <p>
            {show(r.startsAt)} – {show(r.endsAt)} IST
          </p>
          <p>
            {r.coupon._count.redemptions} of {r.usageLimit ?? 'unspecified'} uses ·{' '}
            {r.perCustomerLimit ?? 'Unspecified'} per customer
          </p>
          {r.minimumOrderAmount && <p>Minimum subtotal ₹{r.minimumOrderAmount}</p>}
          {r.maximumDiscount && <p>Maximum discount ₹{r.maximumDiscount}</p>}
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
      ))}
      <nav className="between" aria-label="Promotion pages">
        {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
        {result.more && page < 10000 && <Link href={url(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
