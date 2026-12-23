import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { Alert, Badge, Breadcrumbs, StatusPill } from '@shree/ui';
import { paymentLabel, id, type OrderDetail, type ReturnQueue } from '@shree/contracts';
import { CancelOrder } from '../../../../components/order-actions';
import { Simulation } from '../../../../components/simulation';
import { ReturnPanel } from '../../../../components/returns';
import { formatMoney } from '../../../../lib/quantity';
import { demo, me, get } from '../../../../lib/server';

export default async function Order({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())) redirect('/login');
  const parsed = id.safeParse((await params).id);
  if (!parsed.success) notFound();

  const order = await get<OrderDetail>('orders/' + parsed.data);
  const payment = paymentLabel(order);
  const latestShipment = order.shipments[order.shipments.length - 1] ?? null;

  let returnsQueue: ReturnQueue | null = null;
  let returnsFailed = false;
  if (['DELIVERED', 'PARTIALLY_RETURNED', 'RETURNED'].includes(order.status)) {
    try {
      returnsQueue = await get<ReturnQueue>('orders/' + order.id + '/returns');
    } catch {
      returnsFailed = true;
    }
  }

  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'My orders', href: '/account/orders' },
          { label: 'Order details' },
        ]}
      />
      <div className="between heading account-heading">
        <div>
          <h1>Order details</h1>
          <small className="confirm-ref">{order.orderNumber}</small>
        </div>
        <div className="row">
          <Link href={'/orders/' + order.id + '/confirmation'} className="outline">
            Order confirmation
          </Link>
          <Link href="/account/orders" className="gold">
            ← My orders
          </Link>
        </div>
      </div>

      <div className="columns">
        <section className="panel stack">
          <div className="stack-tight">
            <h2>{order.status.replaceAll('_', ' ')}</h2>
            <p>Payment · {payment}</p>
          </div>

          <div className="confirm-statuses" aria-label="Order statuses">
            <div className="confirm-status-item">
              <small>Order</small>
              <StatusPill status={order.status} />
            </div>
            <div className="confirm-status-item">
              <small>Payment</small>
              <StatusPill status={order.paymentStatus} label={payment} />
            </div>
            <div className="confirm-status-item">
              <small>Fulfilment</small>
              <StatusPill
                status={latestShipment ? latestShipment.status : 'PENDING'}
                label={latestShipment ? latestShipment.status.replaceAll('_', ' ') : 'Not dispatched'}
              />
            </div>
          </div>

          {demo && <Simulation order={order} />}

          {order.inventoryReservations.map((hold, i) => (
            <Alert tone="info" key={i}>
              Reserved until{' '}
              {new Date(hold.expiresAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </Alert>
          ))}

          {order.status === 'PENDING_PAYMENT' &&
            order.paymentAttempts.length === 1 &&
            order.paymentAttempts[0].status === 'CREATED' && <CancelOrder id={order.id} />}

          {order.addresses.map((a, i) => (
            <div className="checkout-address-card" key={i}>
              <div className="between">
                <strong>Deliver to {a.recipientName}</strong>
                <Badge tone="neutral">PIN {a.pincode}</Badge>
              </div>
              <p>
                {a.addressLine1}, {a.city} · {a.pincode}
              </p>
            </div>
          ))}

          {order.shipments.map((s, i) => (
            <Alert tone="info" key={i}>
              Local delivery · {s.status.replaceAll('_', ' ')}
              {s.carrierName ? ' · ' + s.carrierName : ''}
            </Alert>
          ))}

          <ul className="checkout-lines" role="list">
            {order.items.map((l) => (
              <li className="checkout-line" key={l.id}>
                <div>
                  <strong>{l.productNameSnapshot}</strong>
                  <small>
                    {l.skuSnapshot} · {l.quantitySelling} {l.sellingUnitCodeSnapshot}
                  </small>
                </div>
                <b>₹{formatMoney(l.lineTotal)}</b>
              </li>
            ))}
          </ul>

          <dl className="summary-list">
            <div className="summary-row">
              <dt>Subtotal</dt>
              <dd className="summary-amount">₹{formatMoney(order.subtotalAmount)}</dd>
            </div>
            <div className="summary-row">
              <dt>Discount</dt>
              <dd className="summary-amount">−₹{formatMoney(order.discountAmount)}</dd>
            </div>
            <div className="summary-row">
              <dt>Delivery</dt>
              <dd className="summary-amount">₹{formatMoney(order.deliveryAmount)}</dd>
            </div>
            <div className="summary-row">
              <dt>Total tax</dt>
              <dd className="summary-amount">₹{formatMoney(order.taxAmount)}</dd>
            </div>
            <div className="summary-row summary-total">
              <dt>Order total</dt>
              <dd className="summary-amount gold">₹{formatMoney(order.grandTotal)}</dd>
            </div>
          </dl>
        </section>

        <section className="panel stack">
          <h2>Status history</h2>
          <ol className="activity-timeline" role="list">
            {order.statusHistory.map((s, i) => (
              <li className="activity-step" key={i}>
                <span className="activity-dot" aria-hidden />
                <div className="between activity-copy">
                  <strong>{s.newStatus.replaceAll('_', ' ')}</strong>
                  <small>
                    {new Date(s.changedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })}{' '}
                    IST
                  </small>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {returnsFailed ? (
        <Alert tone="error" title="Returns unavailable">
          Unable to load return requests for this order right now.
        </Alert>
      ) : (
        returnsQueue && <ReturnPanel queue={returnsQueue} order={order} />
      )}
    </div>
  );
}
