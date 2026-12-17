import Link from 'next/link';
import { directoryQuery, type DirectoryCustomer, type PageSlice } from '@shree/contracts';
import { me, get } from '../../../lib/server';
export default async function Customers({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await me())?.permissions.includes('customers.manage'))
    return <h1>Customer access required</h1>;
  const parsed = directoryQuery.safeParse(await searchParams);
  if (!parsed.success)
    return (
      <section className="stack">
        <h1>Customers</h1>
        <p role="alert">Check the full account ID, status and page.</p>
        <Link href="/admin/customers">Clear invalid filters</Link>
      </section>
    );
  const { account = '', page, status } = parsed.data;
  const url = (n: number) => '?' + new URLSearchParams({ account, status, page: String(n) });
  const { items, more } = await get<PageSlice<DirectoryCustomer>>('admin/customers' + url(page));
  return (
    <section className="stack">
      <h1>Customers</h1>
      <form className="filters">
        <label>
          Account ID
          <input
            name="account"
            placeholder="Full account ID"
            maxLength={36}
            defaultValue={account}
          />
        </label>
        <label>
          Account status
          <select name="status" defaultValue={status}>
            <option value="ALL">All accounts</option>
            <option value="ACTIVE">Active</option>
            <option value="PENDING_VERIFICATION">Pending verification</option>
            <option value="SUSPENDED">Suspended</option>
          </select>
        </label>
        <button className="action">Search customers</button>
        <Link href="/admin/customers">Clear</Link>
      </form>
      {!items.length && <p>No matching customers on this page.</p>}
      {items.map((row) => (
        <article key={row.id} className="panel between">
          <div>
            <h2>{row.customerProfile.firstName}</h2>
            <small>
              {row.status.replaceAll('_', ' ')} · Joined{' '}
              {new Date(row.createdAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
            </small>
            <p>{row.id}</p>
          </div>
          <Link className="outline" prefetch={false} href={'/admin/customers/' + row.id}>
            Review customer<span className="sr-only"> {row.id}</span>
          </Link>
        </article>
      ))}
      <nav className="between" aria-label="Customer pages">
        {page > 1 && <Link href={url(page - 1)}>Previous</Link>}
        <span>Page {page}</span>
        {more && page < 10000 && <Link href={url(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
