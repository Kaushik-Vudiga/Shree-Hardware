import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Badge, Breadcrumbs, EmptyState, StatusPill } from '@shree/ui';
import { id, type CustomerView } from '@shree/contracts';
import { get, me } from '../../../../lib/server';

export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())?.permissions.includes('customers.manage'))
    return <h1>Customer access required</h1>;
  const key = id.safeParse((await params).id);
  if (!key.success) notFound();
  const row = await get<CustomerView>('admin/customers/' + key.data);
  return (
    <section className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Customers', href: '/admin/customers' },
          { label: row.customerProfile.firstName },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>{row.customerProfile.firstName}</h1>
          <small className="summary-muted">Access to this record is logged.</small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/customers">
            All customers
          </Link>
        </div>
      </div>

      <article className="panel admin-record-card">
        <div className="between">
          <h2>Account overview</h2>
          <div className="admin-status-bar">
            <StatusPill status={row.status} />
            <Badge tone={row.verified ? 'success' : 'warning'}>
              Email {row.verified ? 'verified' : 'unverified'}
            </Badge>
          </div>
        </div>
        <dl className="admin-dl">
          <div>
            <dt>Account ID</dt>
            <dd className="admin-ref">{row.id}</dd>
          </div>
          {row.wholesaleAccount !== undefined && (
            <div>
              <dt>Wholesale</dt>
              <dd>Wholesale account · {row.wholesaleAccount?.status ?? 'None'}</dd>
            </div>
          )}
        </dl>
      </article>

      {row.orders && (
        <section className="stack">
          <h2>Recent orders</h2>
          {!row.orders.length ? (
            <EmptyState title="No orders yet" description="This customer has no placed orders." />
          ) : (
            row.orders.map((o) => (
              <Link
                className="panel between"
                key={o.orderNumber}
                href={'/admin/orders?q=' + encodeURIComponent(o.orderNumber)}
              >
                <div className="stack">
                  <strong className="gold admin-ref">{o.orderNumber}</strong>
                  <small className="summary-muted">
                    {new Date(o.createdAt).toLocaleDateString('en-IN', {
                      timeZone: 'Asia/Kolkata',
                    })}{' '}
                    IST
                  </small>
                </div>
                <StatusPill status={o.status} />
              </Link>
            ))
          )}
        </section>
      )}
    </section>
  );
}
