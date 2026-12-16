import { redirect } from 'next/navigation';
import { id, type OrderDetail } from '@shree/contracts';
import { me, get } from '../../../../lib/server';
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
          <p>Payment · {order.paymentStatus.replaceAll('_', ' ')}</p>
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
      {order.status === 'DELIVERED' && (
        <ReturnPanel
          queue={await get<ReturnQueue>('orders/' + order.id + '/returns')}
          order={order}
        />
      )}{' '}
    </>
  );
}
