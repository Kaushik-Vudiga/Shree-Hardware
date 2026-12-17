import { Simulation } from '../../../components/simulation';
import { demo, me, get } from '../../../lib/server';
import Link from 'next/link';
import { OrderFiltersForm, OrderPages, orderPath } from '../../../components/order-filters';
import { paymentLabel, orderFilters, type PageSlice, type QueueOrder } from '@shree/contracts';
import { Advance } from '../../../components/order-actions';

export default async function Queue({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('orders.read')) return <h1>Order access required</h1>;
  const filters = orderFilters.safeParse(await searchParams);
  if (!filters.success) return <Link href="/admin/orders">Clear invalid order filters</Link>;
  const { items: list, more } = await get<PageSlice<QueueOrder>>(
    'admin/order-history' + orderPath(filters.data),
  );
  return (
    <section className="stack">
      <h1>Recent orders</h1>
      <OrderFiltersForm filters={filters.data} path="/admin/orders" />
      {!list.length && <p>No orders to process.</p>}
      {list.map((o) => (
        <details key={o.id} className="panel">
          <summary>
            {o.orderNumber} · {o.status.replaceAll('_', ' ')}
          </summary>
          <p>
            Payment {paymentLabel(o)} · Fulfillment {o.fulfillmentStatus} · ₹{o.grandTotal}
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
      <OrderPages filters={filters.data} more={more} />
      <Link className="outline" href="/admin/returns">
        Review return requests
      </Link>
    </section>
  );
}
