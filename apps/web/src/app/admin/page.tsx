import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Alert, Badge, EmptyState, StatusPill } from '@shree/ui';
import { paymentLabel, type Application, type Metrics, type QueueOrder, type RFQ } from '@shree/contracts';
import { Indicators } from '../../components/metrics';
import { formatMoney } from '../../lib/quantity';
import { get, me } from '../../lib/server';

export default async function Dashboard() {
  const user = await me();
  const can = (p: string) => Boolean(user?.permissions.includes(p));

  const [reportRes, ordersRes, appsRes, requestsRes] = await Promise.allSettled([
    can('reports.read') ? get<Metrics>('admin/reports') : Promise.resolve(null),
    can('orders.read') ? get<QueueOrder[]>('admin/orders') : Promise.resolve(null),
    can('wholesale.read') ? get<Application[]>('admin/wholesale') : Promise.resolve(null),
    can('quotations.manage') ? get<RFQ[]>('admin/rfqs') : Promise.resolve(null),
  ]);

  const report = reportRes.status === 'fulfilled' ? reportRes.value : null;
  const orders = ordersRes.status === 'fulfilled' ? ordersRes.value : null;
  const apps = appsRes.status === 'fulfilled' ? appsRes.value : null;
  const requests = requestsRes.status === 'fulfilled' ? requestsRes.value : null;

  const failedSections = [
    reportRes.status === 'rejected' && 'Sales metrics',
    ordersRes.status === 'rejected' && 'Latest orders',
    appsRes.status === 'rejected' && 'Wholesale applications',
    requestsRes.status === 'rejected' && 'Quotation requests',
  ].filter(Boolean) as string[];

  const pendingApps = apps?.filter((a) => a.status === 'SUBMITTED').length ?? 0;
  const pendingRfqs =
    requests?.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length ?? 0;

  const shortcuts = [
    can('inventory.read') && { label: 'Stock alerts', href: '/admin/inventory/alerts' },
    can('inventory.read') && { label: 'All stock movements', href: '/admin/inventory/movements' },
    can('orders.read') && { label: 'Return requests', href: '/admin/returns' },
    can('payments.read') && { label: 'Payment review', href: '/admin/payments/review' },
    can('payments.read') && { label: 'Refund review', href: '/admin/refunds' },
    can('operations.read') && { label: 'Worker diagnostics', href: '/admin/diagnostics' },
    can('catalog.manage') && { label: 'Manage categories', href: '/admin/categories' },
    can('audit.read') && { label: 'Audit history', href: '/admin/audit' },
    user?.permissions.some((p) => ['configuration.draft', 'configuration.review'].includes(p)) && {
      label: 'Configuration drafts',
      href: '/admin/configuration',
    },
    user?.permissions.some((p) =>
      ['orders.read', 'wholesale.read', 'quotations.manage', 'payments.read'].includes(p),
    ) && { label: 'Staff notifications', href: '/admin/notifications' },
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <section className="stack">
      <div className="admin-page-head">
        <div>
          <h1>Dashboard</h1>
          <small className="summary-muted">
            Operational overview based strictly on live database records and your assigned
            permissions.
          </small>
        </div>
        {can('reports.read') && (
          <div className="admin-page-actions">
            <Link prefetch={false} href="/admin/reports" className="outline">
              Full report →
            </Link>
          </div>
        )}
      </div>

      {failedSections.length > 0 && (
        <Alert tone="error" title="Some dashboard data could not be loaded">
          Unavailable right now: {failedSections.join(', ')}. Failed sections are hidden rather than
          shown as zero.
        </Alert>
      )}

      {report && (
        <section className="stack" aria-label="Online sales summary">
          <div className="between">
            <h2>Online sales · Last 30 days</h2>
            <small className="summary-muted">IST · Paid INR orders</small>
          </div>
          <Indicators report={report} />
        </section>
      )}

      {(apps || requests) && (
        <section className="stack" aria-label="Action queues">
          <h2>Queues awaiting review</h2>
          <div className="admin-queue-grid">
            {apps && (
              <Link prefetch={false} className="panel admin-queue-card" href="/admin/wholesale">
                <div className="between">
                  <b>Wholesale applications</b>
                  <Badge tone={pendingApps > 0 ? 'warning' : 'neutral'}>
                    {pendingApps} pending
                  </Badge>
                </div>
                <span className="gold">
                  {pendingApps} awaiting review in the first 50 →
                </span>
              </Link>
            )}
            {requests && (
              <Link prefetch={false} className="panel admin-queue-card" href="/admin/quotations">
                <div className="between">
                  <b>Quotation requests</b>
                  <Badge tone={pendingRfqs > 0 ? 'gold' : 'neutral'}>
                    {pendingRfqs} awaiting
                  </Badge>
                </div>
                <span className="gold">
                  {pendingRfqs} awaiting pricing in the latest 40 →
                </span>
              </Link>
            )}
          </div>
        </section>
      )}

      {orders && (
        <section className="panel stack" aria-label="Latest orders">
          <div className="between">
            <h2>Latest orders</h2>
            <Link prefetch={false} className="gold" href="/admin/orders">
              Open orders →
            </Link>
          </div>
          {!orders.length ? (
            <EmptyState title="No orders yet" description="New orders will appear here once placed." />
          ) : (
            <div>
              {orders.slice(0, 5).map((o) => (
                <Link
                  key={o.id}
                  prefetch={false}
                  href={'/admin/orders?q=' + encodeURIComponent(o.orderNumber)}
                  className="admin-order-row"
                >
                  <div>
                    <small className="admin-ref">{o.orderNumber}</small>
                    <div className="admin-status-bar">
                      <StatusPill status={o.status} />
                      <Badge tone="neutral">{paymentLabel(o)}</Badge>
                    </div>
                  </div>
                  <strong className="gold tabular-nums">₹{formatMoney(o.grandTotal)}</strong>
                </Link>
              ))}
            </div>
          )}
        </section>
      )}

      {shortcuts.length > 0 && (
        <section className="stack" aria-label="Operations shortcuts">
          <h2>Operations</h2>
          <div className="admin-shortcuts">
            {shortcuts.map((item) => (
              <Link
                key={item.href}
                prefetch={false}
                href={item.href}
                className="admin-shortcut-link"
              >
                <span>{item.label}</span>
                <ArrowRight size={16} aria-hidden="true" className="gold" />
              </Link>
            ))}
          </div>
        </section>
      )}

      {!report && !orders && !requests && !apps && failedSections.length === 0 && (
        <EmptyState
          title="Choose a workspace"
          description="Use the navigation menu to open an authorized operational screen."
        />
      )}
    </section>
  );
}
