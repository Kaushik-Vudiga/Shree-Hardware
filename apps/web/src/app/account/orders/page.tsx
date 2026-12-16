import Link from 'next/link';
import { redirect } from 'next/navigation';
import { OrderFiltersForm, OrderPages, orderPath } from '../../../components/order-filters';
import { orderFilters, type PageSlice, type OrderSummary, type Notice } from '@shree/contracts';
import { Empty } from '../../../components/shell';
import { MarkRead } from '../../../components/order-actions';
import { me, get } from '../../../lib/server';
export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())) redirect('/login');
  const filters = orderFilters.safeParse(await searchParams);
  if (!filters.success) return <Link href="/account/orders">Clear invalid order filters</Link>;
  const [{ items: orders, more }, alerts] = await Promise.all([
    get<PageSlice<OrderSummary>>('order-history' + orderPath(filters.data)),
    get<Notice[]>('notifications'),
  ]);
  return (
    <>
      <h1>My orders</h1>
      <OrderFiltersForm filters={filters.data} path="/account/orders" />
      <div className="columns">
        <section className="stack">
          {orders.length ? (
            orders.map((o) => (
              <Link className="panel stack" href={'/account/orders/' + o.id} key={o.id}>
                <small>
                  {o.orderNumber} · {o.createdAt.slice(0, 10)}
                </small>
                <b>
                  {o.status.replaceAll('_', ' ')} · ₹{o.grandTotal}
                </b>
                <p>
                  Payment ·{' '}
                  {o.status === 'CANCELLED'
                    ? o.paymentStatus === 'FAILED'
                      ? 'Failed'
                      : 'Closed unpaid'
                    : o.paymentStatus.replaceAll('_', ' ')}
                </p>
              </Link>
            ))
          ) : (
            <Empty>No matching orders</Empty>
          )}
          <OrderPages filters={filters.data} more={more} />
        </section>
        <section className="stack">
          <h2>Notifications</h2>
          {!alerts.length && <p>No notifications yet.</p>}
          {alerts.map((a) => (
            <div key={a.id} className="panel stack">
              <b>{a.subject}</b>
              {a.body}
              {!a.readAt && <MarkRead id={a.id} />}
            </div>
          ))}
        </section>
      </div>
    </>
  );
}
