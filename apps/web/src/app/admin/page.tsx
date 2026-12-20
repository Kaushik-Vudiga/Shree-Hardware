import Link from 'next/link';
import { me, get } from '../../lib/server';
import { Indicators } from '../../components/metrics';
import type { Metrics, QueueOrder, RFQ, Application } from '@shree/contracts';
export default async function Dashboard() {
  const user = await me();
  const can = (p: string) => user?.permissions.includes(p);
  const [report, orders, apps, requests] = await Promise.all([
    can('reports.read') ? get<Metrics>('admin/reports') : null,
    can('orders.read') ? get<QueueOrder[]>('admin/orders') : null,
    can('wholesale.read') ? get<Application[]>('admin/wholesale') : null,
    can('quotations.manage') ? get<RFQ[]>('admin/rfqs') : null,
  ]);
  return (
    <section className="stack">
      <h1>Dashboard</h1>
      {can('staff.read') && (
        <Link className="gold" href="/admin/staff">
          Staff access
        </Link>
      )}
      {report && (
        <>
          <div className="between">
            <span>Online sales · Last 30 days</span>
            <Link href="/admin/reports" className="gold">
              Full report →
            </Link>
          </div>
          <Indicators report={report} />
        </>
      )}
      {(apps || requests) && (
        <div className="columns">
          {apps && (
            <Link className="panel stack" href="/admin/wholesale">
              <b>Wholesale applications</b>
              <span className="gold">
                {apps.filter((a) => a.status === 'SUBMITTED').length} awaiting review in the first
                50 →
              </span>
            </Link>
          )}
          {requests && (
            <Link className="panel stack" href="/admin/quotations">
              <b>Quotation requests</b>
              <span className="gold">
                {requests.filter((a) => ['SUBMITTED', 'UNDER_REVIEW'].includes(a.status)).length}{' '}
                awaiting pricing in the latest 40 →
              </span>
            </Link>
          )}
        </div>
      )}
      {orders && (
        <section className="panel stack">
          <div className="between">
            <h2>Latest orders</h2>
            <Link className="gold" href="/admin/orders">
              Open orders →
            </Link>
          </div>
          {!orders.length && <p>No orders yet.</p>}
          {orders.slice(0, 5).map((o) => (
            <div className="between dashboard-row" key={o.id}>
              <div>
                <small>{o.orderNumber}</small>
                <p>{o.status.replaceAll('_', ' ')}</p>
              </div>
              <strong>₹{o.grandTotal}</strong>
            </div>
          ))}
        </section>
      )}
      {!report && !orders && !requests && !apps && <p>Choose a workspace from the navigation.</p>}
    </section>
  );
}
