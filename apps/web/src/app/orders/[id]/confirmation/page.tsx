import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { id, paymentLabel, type OrderDetail } from '@shree/contracts';
import { demo, me, get } from '../../../../lib/server';
import { Simulation } from '../../../../components/simulation';
export default async function Confirmation({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())) redirect('/login');
  const key = id.safeParse((await params).id);
  if (!key.success) notFound();
  const order = await get<OrderDetail>('orders/' + key.data);
  const payment = paymentLabel(order);
  const confirmed =
    ['CONFIRMED', 'PROCESSING', 'PACKED', 'OUT_FOR_DELIVERY', 'DELIVERED'].includes(order.status) &&
    ['PAID', 'NOT_REQUIRED'].includes(order.paymentStatus) &&
    payment !== 'Verification required';
  const pending =
    order.status === 'PENDING_PAYMENT' &&
    order.paymentStatus === 'PENDING' &&
    payment !== 'Verification required';
  return (
    <div className="columns checkout-flow">
      <section className="panel stack">
        <small>Order · {order.orderNumber}</small>
        <h1>
          {payment === 'Verification required'
            ? 'Payment needs review'
            : confirmed
              ? 'Order confirmed'
              : pending
                ? 'Awaiting payment'
                : order.status.replaceAll('_', ' ')}
        </h1>
        <p>Payment · {payment}</p>
        {pending && (
          <p>
            The order is awaiting confirmation. Check the current status before attempting payment
            again.
          </p>
        )}
        {payment === 'Verification required' && (
          <p>Do not pay again. Staff need to reconcile this order.</p>
        )}
        {demo && <Simulation order={order} />}
        <h2>Order activity</h2>
        <ol className="stack">
          {order.statusHistory.map((s, i) => (
            <li className="between" key={i}>
              <span>{s.newStatus.replaceAll('_', ' ')}</span>
              <small>
                {new Date(s.changedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
            </li>
          ))}
        </ol>
        <Link prefetch={false} href={'/account/orders/' + order.id} className="action">
          Track order
        </Link>
        <Link href="/search" className="outline">
          Continue shopping
        </Link>
      </section>
      <section className="panel stack">
        <h2>Order summary</h2>
        {order.items.map((l) => (
          <article key={l.id}>
            <strong>{l.productNameSnapshot}</strong>
            <div className="between">
              <span>
                {l.quantitySelling} {l.sellingUnitCodeSnapshot} · {l.skuSnapshot}
              </span>
              <b>₹{l.lineTotal}</b>
            </div>
          </article>
        ))}
        <small>Line totals include item tax and discounts.</small>
        <div className="between">
          Before tax and discounts<b>₹{order.subtotalAmount}</b>
        </div>
        <div className="between">
          Discount<b>−₹{order.discountAmount}</b>
        </div>
        <div className="between">
          Delivery<b>₹{order.deliveryAmount}</b>
        </div>
        <div className="between">
          Tax<b>₹{order.taxAmount}</b>
        </div>
        <div className="between">
          Order total<strong className="gold">₹{order.grandTotal}</strong>
        </div>
        <h2>Local delivery</h2>
        {order.addresses.map((a, i) => (
          <p key={i}>
            {a.recipientName}
            <br />
            {a.addressLine1}, {a.city} · {a.pincode}
          </p>
        ))}
      </section>
    </div>
  );
}
