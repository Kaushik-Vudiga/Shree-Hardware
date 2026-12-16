import { me, get } from '../../../lib/server';
import { MarkRead } from '../../../components/order-actions';
import type { PageSlice, Notice } from '@shree/contracts';
import Link from 'next/link';
export default async function Inbox({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; page?: string }>;
}) {
  const user = await me();
  if (
    !user?.permissions.some((p) =>
      ['orders.read', 'wholesale.read', 'quotations.manage', 'payments.read'].includes(p),
    )
  )
    return <h1>Operational access required</h1>;
  const { view = 'ALL', page = '1' } = await searchParams;
  const n = Number(page);
  if (!['ALL', 'UNREAD', 'READ'].includes(view) || !Number.isInteger(n) || n < 1 || n > 10000)
    return <Link href="/admin/notifications">Reset inbox</Link>;
  const path = (p: number) => '?' + new URLSearchParams({ view, page: String(p) });
  const { items, more } = await get<PageSlice<Notice & { href: string; createdAt: string }>>(
    'admin/notifications' + path(n),
  );
  return (
    <section className="stack">
      <h1>Notifications</h1>
      <nav className="row" aria-label="Notification filters">
        {['ALL', 'UNREAD', 'READ'].map((v) => (
          <Link
            key={v}
            className={view === v ? 'action' : 'outline'}
            aria-current={view === v ? 'page' : undefined}
            href={'?view=' + v}
          >
            {v}
          </Link>
        ))}
      </nav>
      {!items.length && <p>No notifications in this view.</p>}
      {items.map((item) => {
        const searchable =
          item.href === '/admin/quotations' ||
          (item.href === '/admin/orders' && !item.subject.startsWith('RT-'));
        const path = item.href + (searchable ? '?q=' + encodeURIComponent(item.subject) : '');
        return (
          <article className="panel stack" key={item.id}>
            <small>
              {item.readAt ? 'Read' : 'Unread'} ·{' '}
              {new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </small>
            <b>{item.subject}</b>
            <p>{item.body}</p>
            <div className="between">
              <Link href={path} className="gold">
                Open queue →
              </Link>
              {!item.readAt && <MarkRead id={item.id} />}
            </div>
          </article>
        );
      })}
      <nav aria-label="Notification pages" className="between">
        {n > 1 && <Link href={path(n - 1)}>Previous</Link>}
        {more && n < 10000 && <Link href={path(n + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
