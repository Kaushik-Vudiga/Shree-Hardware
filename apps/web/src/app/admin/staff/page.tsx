import Link from 'next/link';
import { directoryQuery, type StaffSummary, type PageSlice } from '@shree/contracts';
import { get, me } from '../../../lib/server';
export default async function Staff({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const actor = await me();
  if (!actor?.permissions.includes('staff.read')) return <h1>Staff access permission required</h1>;
  const query = directoryQuery.safeParse(await searchParams);
  if (!query.success) return <Link href="/admin/staff">Clear invalid filters</Link>;
  const { page, account, status } = query.data;
  const path = (p: number) =>
    '?' + new URLSearchParams({ page: String(p), status, ...(account ? { account } : {}) });
  const rows = await get<PageSlice<StaffSummary>>('admin/staff' + path(page));
  return (
    <section className="stack">
      <h1>Staff access</h1>
      <p>
        Permanent staff assignments and effective permissions. Temporary demo access is excluded.
      </p>
      <form className="filters">
        <label>
          Account ID
          <input name="account" maxLength={36} defaultValue={account ?? ''} />
        </label>
        <button className="action">Find staff</button>
        <Link href="/admin/staff">Clear filters</Link>
      </form>
      {!rows.items.length && <p>No matching assignments.</p>}
      {rows.items.map((row) => (
        <details key={row.id} className="panel">
          <summary>
            {row.firstName || 'Staff'} · {row.id.slice(0, 8)} · {row.status}
          </summary>
          <p style={{ overflowWrap: 'anywhere' }}>{row.id}</p>
          <h2>Assigned roles</h2>
          <ul>
            {row.roles.map((r) => (
              <li key={r.name}>
                {r.name} ·{' '}
                {new Date(r.assignedAt).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' })}
              </li>
            ))}
          </ul>
          <h2>Effective permissions</h2>
          <p style={{ overflowWrap: 'anywhere' }}>
            {row.permissions.join(' · ') || 'No active permissions'}
          </p>
        </details>
      ))}
      <nav className="between">
        {page > 1 && <Link href={path(page - 1)}>Previous</Link>}
        {rows.more && <Link href={path(page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
