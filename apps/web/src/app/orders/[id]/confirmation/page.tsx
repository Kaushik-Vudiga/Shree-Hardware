import Link from 'next/link';
import { redirect, notFound } from 'next/navigation';
import { id, paymentLabel, type OrderDetail } from '@shree/contracts';
import { Alert, Badge, Breadcrumbs, StatusPill } from '@shree/ui';
import { demo, me, get } from '../../../../lib/server';
import { formatMoney } from '../../../../lib/quantity';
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
  const latestShipment = order.shipments[order.shipments.length - 1] ?? null;

  return (
    <div className="stack checkout-flow">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'My orders', href: '/account/orders' },
          { label: 'Order confirmation' },
        ]}
      />
      <div className="columns">
        <section className="panel stack">
          <div className="stack-tight">
            <small className="confirm-ref">Order · {order.orderNumber}</small>
            <h1>
              {payment === 'Verification required'
                ? 'Payment needs review'
                : confirmed
                  ? 'Order confirmed'
                  : pending
                    ? 'Awaiting payment'
                    : order.status.replaceAll('_', ' ')}
            </h1>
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

          {payment === 'Verification required' && (
            <Alert tone="warning" title="Manual review required">
              Do not pay again. Staff need to reconcile this order before fulfilment can proceed.
            </Alert>
          )}
          {pending && (
            <Alert tone="info" title="Payment not completed">
              The order is awaiting confirmation. Check the current status before attempting payment
              again.
            </Alert>
          )}
          {confirmed && order.paymentStatus === 'NOT_REQUIRED' && (
            <Alert tone="success" title="No payment required">
              This order was confirmed with a ₹0.00 balance. Track its status in your account.
            </Alert>
          )}
          {confirmed && order.paymentStatus === 'PAID' && (
            <Alert tone="success" title="Payment verified">
              Your order is confirmed and ready for fulfilment updates.
            </Alert>
          )}

          {demo && <Simulation order={order} />}

          <div className="stack">
            <h2>Order activity</h2>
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
          </div>

          <div className="confirm-actions">
            <Link prefetch={false} href={'/account/orders/' + order.id} className="action">
              Track order
            </Link>
            <Link href="/search" className="outline">
              Continue shopping
            </Link>
          </div>
        </section>

        <section className="panel stack">
          <h2>Order summary</h2>
          <ul className="checkout-lines" role="list">
            {order.items.map((l) => (
              <li key={l.id} className="checkout-line">
                <div>
                  <strong>{l.productNameSnapshot}</strong>
                  <small>
                    {l.quantitySelling} {l.sellingUnitCodeSnapshot} · {l.skuSnapshot}
                  </small>
                </div>
                <b>₹{formatMoney(l.lineTotal)}</b>
              </li>
            ))}
          </ul>
          <small className="summary-note">Line totals include item tax and discounts.</small>
          <dl className="summary-list">
            <div className="summary-row">
              <dt>Before tax and discounts</dt>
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
              <dt>Tax</dt>
              <dd className="summary-amount">₹{formatMoney(order.taxAmount)}</dd>
            </div>
            <div className="summary-row summary-total">
              <dt>Order total</dt>
              <dd className="summary-amount gold">₹{formatMoney(order.grandTotal)}</dd>
            </div>
          </dl>

          <div className="stack">
            <h2>Local delivery</h2>
            {order.addresses.map((a, i) => (
              <div key={i} className="checkout-address-card">
                <div className="between">
                  <strong>{a.recipientName}</strong>
                  <Badge tone="neutral">PIN {a.pincode}</Badge>
                </div>
                <p>
                  {a.addressLine1}, {a.city}
                </p>
              </div>
            ))}
            {latestShipment?.carrierName && (
              <small className="summary-note">Courier: {latestShipment.carrierName}</small>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
