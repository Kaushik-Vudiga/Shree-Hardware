import { Simulation } from '../../../components/simulation';
import { demo, me, get } from '../../../lib/server';
import type { QueueOrder } from '@shree/contracts';
import { Advance } from '../../../components/order-actions';
import { ReturnPanel } from '../../../components/returns';
import type { ReturnQueue } from '@shree/contracts';
export default async function Queue() {
  const user = await me();
  if (!user?.permissions.includes('orders.read')) return <h1>Order access required</h1>;
  const list = await get<QueueOrder[]>('admin/orders');
  return (
    <section className="stack">
      <h1>Recent orders</h1>
      {!list.length && <p>No orders to process.</p>}
      {list.map((o) => (
        <details key={o.id} className="panel">
          <summary>
            {o.orderNumber} · {o.status.replaceAll('_', ' ')}
          </summary>
          <p>
            Payment {o.paymentStatus} · Fulfillment {o.fulfillmentStatus} · ₹{o.grandTotal}
          </p>
          {demo && <Simulation order={o} permissions={user.permissions} />}
          {o.items.map((l, i) => (
            <div className="between" key={i}>
              {l.skuSnapshot}
              <b>
                {l.quantityBase} {l.baseUnitCodeSnapshot}
              </b>
            </div>
          ))}
          {user.permissions.includes('orders.manage') &&
            user.permissions.includes('delivery.manage') && <Advance order={o} />}
        </details>
      ))}
      <ReturnPanel
        permissions={user.permissions}
        queue={await get<ReturnQueue>('admin/returns')}
      />{' '}
    </section>
  );
}
