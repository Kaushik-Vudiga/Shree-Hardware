import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Search } from 'lucide-react';
import { id } from '@shree/contracts';
import { Alert } from '@shree/ui';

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
    <details className="panel admin-search-box">
      <summary className="row">
        <Search size={18} className="gold" aria-hidden="true" />
        <span>Search workspace</span>
      </summary>
      <form
        className="filters admin-filters"
        role="search"
        aria-label="Staff workspace"
        action="/admin/search"
      >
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
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Find records
          </button>
        </div>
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
        <Alert tone="error" title="Invalid search term">
          Use a full account ID, a valid reference number or an exact audit action for the selected
          workspace.
        </Alert>
        <div>
          <Link className="outline" href="/admin">
            Back to dashboard
          </Link>
        </div>
      </div>
    );
  redirect('/admin/' + target[2] + '?' + new URLSearchParams({ [target[3]]: query }));
}
