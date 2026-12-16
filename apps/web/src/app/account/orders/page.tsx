import Link from 'next/link';
import { redirect } from 'next/navigation';
import type { OrderSummary, Notice } from '@shree/contracts';
import { Empty } from '../../../components/shell';
import { MarkRead } from '../../../components/order-actions';
import { me, get } from '../../../lib/server';
export default async function Orders() {
  if (!(await me())) redirect('/login');
  const [orders, alerts] = await Promise.all([
    get<OrderSummary[]>('orders'),
    get<Notice[]>('notifications'),
  ]);
  return (
    <>
      <h1>My orders</h1>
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
                    ? 'Closed unpaid'
                    : o.paymentStatus.replaceAll('_', ' ')}
                </p>
              </Link>
            ))
          ) : (
            <Empty>No orders yet</Empty>
          )}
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
