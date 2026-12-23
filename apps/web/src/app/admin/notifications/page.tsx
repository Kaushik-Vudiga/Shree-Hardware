import Link from 'next/link';
import { Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import type { Notice, PageSlice } from '@shree/contracts';
import { MarkRead } from '../../../components/order-actions';
import { get, me } from '../../../lib/server';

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
  if (!['ALL', 'UNREAD', 'READ'].includes(view) || !Number.isInteger(n) || n < 1 || n > 10000) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Notifications' }]} />
        <h1>Notifications</h1>
        <div>
          <Link className="outline" href="/admin/notifications">
            Reset inbox
          </Link>
        </div>
      </section>
    );
  }
  const path = (p: number) => '?' + new URLSearchParams({ view, page: String(p) });
  const { items, more } = await get<PageSlice<Notice & { href: string; createdAt: string }>>(
    'admin/notifications' + path(n),
  );

  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Notifications' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Notifications</h1>
          <small className="summary-muted">
            In-app operational alerts filtered to your assigned permissions.
          </small>
        </div>
        <nav className="admin-tabs" aria-label="Notification filters">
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
      </div>

      {!items.length ? (
        <EmptyState
          title="No notifications in this view"
          description={
            view === 'ALL'
              ? 'Operational events will appear here when triggered.'
              : 'Switch to ALL to see other notifications.'
          }
        />
      ) : (
        items.map((item) => {
          const searchable =
            item.href === '/admin/quotations' ||
            (item.href === '/admin/orders' && !item.subject.startsWith('RT-'));
          const href = item.href + (searchable ? '?q=' + encodeURIComponent(item.subject) : '');
          return (
            <article className="panel admin-record-card" key={item.id}>
              <div className="between">
                <Badge tone={item.readAt ? 'neutral' : 'gold'}>
                  {item.readAt ? 'Read' : 'Unread'}
                </Badge>
                <small className="summary-muted">
                  {new Date(item.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}{' '}
                  IST
                </small>
              </div>
              <b>{item.subject}</b>
              <p>{item.body}</p>
              <div className="between">
                <Link href={href} className="gold">
                  Open queue →
                </Link>
                {!item.readAt && <MarkRead id={item.id} />}
              </div>
            </article>
          );
        })
      )}

      <Pagination
        page={n}
        more={more && n < 10000}
        prevHref={n > 1 ? path(n - 1) : undefined}
        nextHref={more && n < 10000 ? path(n + 1) : undefined}
        label="Notification pages"
      />
    </section>
  );
}
