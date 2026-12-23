import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, StatusPill } from '@shree/ui';
import { orderFilters, paymentLabel, type PageSlice, type QueueOrder } from '@shree/contracts';
import { Advance } from '../../../components/order-actions';
import { OrderFiltersForm, OrderPages, orderPath } from '../../../components/order-filters';
import { Simulation } from '../../../components/simulation';
import { formatMoney } from '../../../lib/quantity';
import { demo, get, me } from '../../../lib/server';

export default async function Queue({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  if (!user?.permissions.includes('orders.read')) return <h1>Order access required</h1>;
  const filters = orderFilters.safeParse(await searchParams);
  if (!filters.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Orders' }]} />
        <h1>Recent orders</h1>
        <Alert tone="error" title="Invalid order filters">
          Check your search query, status selection and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/orders">
            Clear invalid order filters
          </Link>
        </div>
      </section>
    );
  }
  const { items: list, more } = await get<PageSlice<QueueOrder>>(
    'admin/order-history' + orderPath(filters.data),
  );
  const filtered = Boolean(filters.data.q || filters.data.status !== 'ALL');
  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Orders' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Recent orders</h1>
          <small className="summary-muted">
            Order, payment, and fulfilment statuses are tracked separately.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/returns">
            Review return requests
          </Link>
        </div>
      </div>

      <OrderFiltersForm filters={filters.data} path="/admin/orders" />

      {!list.length ? (
        <EmptyState
          title={filtered ? 'No matching orders' : 'No orders to process'}
          description={
            filtered
              ? 'Try clearing your search or choosing another status filter.'
              : 'Orders placed on the storefront will appear here.'
          }
          action={
            filtered ? (
              <Link className="outline" href="/admin/orders">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="stack">
          {list.map((o) => (
            <details key={o.id} className="panel admin-record-card">
              <summary className="between">
                <span>
                  {o.orderNumber} · {o.status.replaceAll('_', ' ')}
                </span>
                <strong className="gold tabular-nums">₹{formatMoney(o.grandTotal)}</strong>
              </summary>
              <div className="stack">
                <div className="admin-status-bar">
                  <StatusPill status={o.status} label={'Order · ' + o.status.replaceAll('_', ' ')} />
                  <Badge tone={o.paymentStatus === 'PAID' ? 'success' : 'neutral'}>
                    Payment · {paymentLabel(o)}
                  </Badge>
                  <Badge tone="neutral">
                    Fulfilment · {o.fulfillmentStatus.replaceAll('_', ' ')}
                  </Badge>
                  {o.invoice && <Badge tone="gold">Invoice {o.invoice.invoiceNumber}</Badge>}
                </div>
                {demo && <Simulation order={o} permissions={user.permissions} />}
                <div className="admin-lines" aria-label="Order line items">
                  {o.items.map((l, i) => (
                    <div key={i}>
                      <span className="admin-ref">{l.skuSnapshot}</span>
                      <b className="tabular-nums">
                        {l.quantityBase} {l.baseUnitCodeSnapshot}
                      </b>
                    </div>
                  ))}
                </div>
                {user.permissions.includes('orders.manage') &&
                  user.permissions.includes('delivery.manage') && <Advance order={o} />}
              </div>
            </details>
          ))}
        </div>
      )}

      <OrderPages filters={filters.data} more={more} />
    </section>
  );
}
