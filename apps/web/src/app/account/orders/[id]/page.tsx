import { CancelOrder } from '../../../../components/order-actions';
import { redirect } from 'next/navigation';
import { id, type OrderDetail } from '@shree/contracts';
import { Simulation } from '../../../../components/simulation';
import { demo, me, get } from '../../../../lib/server';
import { ReturnPanel } from '../../../../components/returns';
import type { ReturnQueue } from '@shree/contracts';
export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())) redirect('/login');
  const order = await get<OrderDetail>('orders/' + id.parse((await params).id));
  return (
    <>
      <h1>Order details</h1>
      <div className="columns">
        <section className="panel stack">
          <small>{order.orderNumber}</small>
          <h2>{order.status.replaceAll('_', ' ')}</h2>
          <p>
            Payment ·{' '}
            {order.status === 'CANCELLED'
              ? order.paymentStatus === 'FAILED'
                ? 'Failed · stock released'
                : 'Closed unpaid'
              : order.paymentStatus.replaceAll('_', ' ')}
          </p>
          {demo && <Simulation order={order} />}
          {order.inventoryReservations.map((hold, i) => (
            <p key={i}>
              Reserved until{' '}
              {new Date(hold.expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </p>
          ))}
          {order.status === 'PENDING_PAYMENT' &&
            order.paymentAttempts.length === 1 &&
            order.paymentAttempts[0].status === 'CREATED' && <CancelOrder id={order.id} />}
          {order.addresses.map((a, i) => (
            <div key={i}>
              <b>Deliver to {a.recipientName}</b>
              <p>
                {a.addressLine1}, {a.city} {a.pincode}
              </p>
            </div>
          ))}
          {order.shipments.map((s, i) => (
            <p key={i}>
              Local delivery · {s.status.replaceAll('_', ' ')} {s.carrierName}
            </p>
          ))}
          {order.items.map((l, i) => (
            <div className="between" key={i}>
              <div>
                <strong>{l.productNameSnapshot}</strong>
                <p>
                  {l.skuSnapshot} · {l.quantitySelling} {l.sellingUnitCodeSnapshot}
                </p>
              </div>
              ₹{l.lineTotal}
            </div>
          ))}
          <div className="between">
            Subtotal <b>₹{order.subtotalAmount}</b>
          </div>
          <div className="between">
            Discount<b>−₹{order.discountAmount}</b>
          </div>
          <div className="between">
            Delivery <b>₹{order.deliveryAmount}</b>
          </div>
          <div className="between">
            Total tax <b>₹{order.taxAmount}</b>
          </div>
          <div className="between">
            Order total <b>₹{order.grandTotal}</b>
          </div>
        </section>
        <section className="panel stack">
          <h2>Status history</h2>
          {order.statusHistory.map((s, i) => (
            <div key={i}>
              <small>
                {new Date(s.changedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
              <p>{s.newStatus.replaceAll('_', ' ')}</p>
            </div>
          ))}
        </section>
      </div>
      {['DELIVERED', 'PARTIALLY_RETURNED', 'RETURNED'].includes(order.status) && (
        <ReturnPanel
          queue={await get<ReturnQueue>('orders/' + order.id + '/returns')}
          order={order}
        />
      )}{' '}
    </>
  );
}
