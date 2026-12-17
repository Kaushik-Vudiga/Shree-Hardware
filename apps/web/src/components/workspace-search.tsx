import Link from 'next/link';
import { redirect } from 'next/navigation';
import { id } from '@shree/contracts';
const scopes = [
  ['Products or SKU', 'catalog.manage', 'products', 'q'],
  ['Orders or SKU', 'orders.read', 'orders', 'q'],
  ['Return or order number', 'orders.read', 'returns', 'q'],
  ['Customer account ID', 'customers.manage', 'customers', 'account'],
  ['Exact audit action', 'audit.read', 'audit', 'action'],
] as const;
const allowed = (permissions: string[]) => scopes.filter((s) => permissions.includes(s[1]));
export function WorkspaceSearch({ permissions }: { permissions: string[] }) {
  const targets = allowed(permissions);
  if (!targets.length) return null;
  return (
    <details className="panel mb-4">
      <summary>Search workspace</summary>
      <form className="filters" role="search" aria-label="Staff workspace" action="/admin/search">
        <label>
          Search in
          <select name="scope">
            {targets.map(([name, , scope]) => (
              <option key={scope} value={scope}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Reference or keyword
          <input required maxLength={80} name="term" placeholder="Use IDs for accounts" />
        </label>
        <button className="action">Find records</button>
      </form>
    </details>
  );
}
export function routeSearch(permissions: string[], scope: unknown, term: unknown) {
  const target = allowed(permissions).find((s) => s[2] === scope);
  if (!target) return <h1>Search access required</h1>;
  const query = typeof term === 'string' ? term.trim() : '';
  if (
    !query ||
    query.length > 80 ||
    (scope === 'customers' && !id.safeParse(query).success) ||
    (scope === 'returns' && !/^[a-zA-Z0-9-]+$/.test(query)) ||
    (scope === 'audit' && !/^[a-zA-Z0-9._-]+$/.test(query))
  )
    return (
      <div className="stack">
        <h1>Check your search</h1>
        <p role="alert">
          Use a full account ID, a valid reference number or an exact audit action for the selected
          workspace.
        </p>
        <Link className="outline" href="/admin">
          Back to dashboard
        </Link>
      </div>
    );
  redirect('/admin/' + target[2] + '?' + new URLSearchParams({ [target[3]]: query }));
}
