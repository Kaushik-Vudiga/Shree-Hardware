import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Alert, Badge, Breadcrumbs, EmptyState, StatusPill } from '@shree/ui';
import {
  paymentLabel,
  orderFilters,
  type PageSlice,
  type OrderSummary,
  type Notice,
} from '@shree/contracts';
import { OrderFiltersForm, OrderPages, orderPath } from '../../../components/order-filters';
import { MarkRead } from '../../../components/order-actions';
import { formatMoney } from '../../../lib/quantity';
import { me, get } from '../../../lib/server';

export default async function Orders({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())) redirect('/login');

  const filters = orderFilters.safeParse(await searchParams);
  if (!filters.success) {
    return (
      <div className="stack">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Account', href: '/account' },
            { label: 'My orders' },
          ]}
        />
        <Alert tone="error" title="Invalid order filters">
          Check your search text or status selection and try again.
        </Alert>
        <div>
          <Link className="outline" href="/account/orders">
            Clear invalid order filters
          </Link>
        </div>
      </div>
    );
  }

  const [ordersResult, alertsResult] = await Promise.allSettled([
    get<PageSlice<OrderSummary>>('order-history' + orderPath(filters.data)),
    get<Notice[]>('notifications'),
  ]);

  const ordersData = ordersResult.status === 'fulfilled' ? ordersResult.value : null;
  const alerts = alertsResult.status === 'fulfilled' ? alertsResult.value : null;
  const hasActiveFilter = !!filters.data.q || filters.data.status !== 'ALL';

  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'My orders' },
        ]}
      />
      <div className="between heading account-heading">
        <h1>My orders</h1>
        <Link href="/account" className="gold">
          ← Account
        </Link>
      </div>

      <OrderFiltersForm filters={filters.data} path="/account/orders" />

      <div className="columns account-orders-layout">
        <section className="stack" aria-label="Order history">
          {ordersResult.status === 'rejected' || !ordersData ? (
            <Alert tone="error" title="Orders unavailable">
              Unable to load your order history right now. Please try again.
            </Alert>
          ) : ordersData.items.length ? (
            <>
              {ordersData.items.map((o) => {
                const payment = paymentLabel(o);
                return (
                  <Link
                    className="panel stack account-order-card"
                    href={'/account/orders/' + o.id}
                    key={o.id}
                  >
                    <div className="between account-order-top">
                      <small className="confirm-ref">
                        {o.orderNumber} ·{' '}
                        {new Date(o.createdAt).toLocaleDateString('en-IN', {
                          timeZone: 'Asia/Kolkata',
                        })}
                      </small>
                      <strong className="account-order-total">₹{formatMoney(o.grandTotal)}</strong>
                    </div>
                    <div className="account-order-statuses">
                      <div className="account-status-chip">
                        <small>Order</small>
                        <StatusPill status={o.status} />
                      </div>
                      <div className="account-status-chip">
                        <small>Payment</small>
                        <StatusPill status={o.paymentStatus} label={payment} />
                      </div>
                    </div>
                    <small className="summary-note">
                      Open order details for fulfilment and tracking.
                    </small>
                  </Link>
                );
              })}
              <OrderPages filters={filters.data} more={ordersData.more} />
            </>
          ) : (
            <EmptyState
              title="No matching orders"
              description={
                hasActiveFilter
                  ? 'No orders matched your current search or status filter.'
                  : 'Orders you place will appear here.'
              }
              action={
                hasActiveFilter ? (
                  <Link href="/account/orders" className="outline">
                    Clear filters
                  </Link>
                ) : (
                  <Link href="/search" className="action">
                    Explore products
                  </Link>
                )
              }
            />
          )}
        </section>

        <section className="stack" aria-label="Notifications">
          <h2>Notifications</h2>
          {alertsResult.status === 'rejected' || !alerts ? (
            <Alert tone="error" title="Notifications unavailable">
              Unable to load account notifications right now.
            </Alert>
          ) : !alerts.length ? (
            <EmptyState
              title="No notifications yet"
              description="Order and account updates will appear here."
            />
          ) : (
            alerts.map((a) => (
              <article
                key={a.id}
                className={a.readAt ? 'panel stack account-notice' : 'panel stack account-notice-unread'}
              >
                <div className="between">
                  <strong>{a.subject}</strong>
                  {!a.readAt && <Badge tone="gold">Unread</Badge>}
                </div>
                <p>{a.body}</p>
                {!a.readAt && <MarkRead id={a.id} />}
              </article>
            ))
          )}
        </section>
      </div>
    </div>
  );
}
