import Link from 'next/link';
import type { AuditEntry } from '@shree/contracts';
import { get, me } from '../../../lib/server';
export default async function Audit({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; action?: string }>;
}) {
  if (!(await me())?.permissions.includes('audit.read')) return <h1>Audit access required</h1>;
  const { page = '1', action = '' } = await searchParams;
  const n = Number(page);
  if (
    !Number.isInteger(n) ||
    n < 1 ||
    n > 10000 ||
    typeof action !== 'string' ||
    !/^[a-zA-Z0-9._-]{0,80}$/.test(action)
  )
    return <Link href="/admin/audit">Clear invalid filters</Link>;
  const rows = await get<AuditEntry[]>('admin/audit?' + new URLSearchParams({ page, action }));
  return (
    <section className="stack">
      <h1>Audit history</h1>
      <form className="filters">
        <label>
          Exact action
          <input
            name="action"
            placeholder="inventory.adjust"
            maxLength={80}
            defaultValue={action}
          />
        </label>
        <button className="action">Filter events</button>
        <Link className="outline" href="/admin/audit">
          Clear
        </Link>
      </form>
      {!rows.length && <p>No matching events.</p>}
      {rows.map((r) => (
        <article className="panel" key={r.id}>
          <div className="between">
            <Link className="gold" href={'?action=' + encodeURIComponent(r.action)}>
              {r.action}
            </Link>
            <small>
              {new Date(r.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
            </small>
          </div>
          <p>
            {r.entityType} · {r.entityId}
          </p>
          <small>Actor · {r.actorUserId ?? 'System'}</small>
        </article>
      ))}
      <nav className="between" aria-label="Event pages">
        {n > 1 && <Link href={'?action=' + action + '&page=' + (n - 1)}>Previous</Link>}
        {rows.length === 30 && n < 10000 && (
          <Link href={'?action=' + action + '&page=' + (n + 1)}>Next</Link>
        )}
      </nav>
    </section>
  );
}
