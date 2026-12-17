import Link from 'next/link';
import { notFound } from 'next/navigation';
import { id, type CustomerView } from '@shree/contracts';
import { me, get } from '../../../../lib/server';
export default async function Customer({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())?.permissions.includes('customers.manage'))
    return <h1>Customer access required</h1>;
  const key = id.safeParse((await params).id);
  if (!key.success) notFound();
  const row = await get<CustomerView>('admin/customers/' + key.data);
  return (
    <section className="stack">
      <Link className="gold" href="/admin/customers">
        All customers
      </Link>
      <h1>{row.customerProfile.firstName}</h1>
      <article className="panel stack">
        <h2>Account overview</h2>
        <p>{row.id}</p>
        <p>
          {row.status.replaceAll('_', ' ')} · Email {row.verified ? 'verified' : 'unverified'}
        </p>
        {row.wholesaleAccount !== undefined && (
          <p>Wholesale account · {row.wholesaleAccount?.status ?? 'None'}</p>
        )}
        <small>Access to this record is logged.</small>
      </article>
      {row.orders && (
        <section className="stack">
          <h2>Recent orders</h2>
          {!row.orders.length && <p>No orders yet.</p>}
          {row.orders.map((o) => (
            <Link
              className="panel between"
              key={o.orderNumber}
              href={'/admin/orders?q=' + encodeURIComponent(o.orderNumber)}
            >
              <strong className="gold">{o.orderNumber}</strong>
              <span>
                {o.status.replaceAll('_', ' ')} ·{' '}
                {new Date(o.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </span>
            </Link>
          ))}
        </section>
      )}
    </section>
  );
}
