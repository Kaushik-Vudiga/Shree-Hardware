import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import type { Category, ManagedCategory } from '@shree/contracts';
import { CategoryForm } from '../../../components/category-form';
import { get, me } from '../../../lib/server';

export default async function Categories({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const user = await me();
  if (!user?.permissions.includes('catalog.manage')) return <h1>Catalogue access required</h1>;
  const { q = '', page = '1' } = await searchParams;
  if (
    typeof q !== 'string' ||
    q.length > 100 ||
    !/^\d{1,5}$/.test(page) ||
    +page < 1 ||
    +page > 10000
  ) {
    return (
      <section className="stack">
        <Breadcrumbs
          items={[
            { label: 'Admin', href: '/admin' },
            { label: 'Products', href: '/admin/products' },
            { label: 'Categories' },
          ]}
        />
        <h1>Categories</h1>
        <Alert tone="error" title="Invalid category filters">
          Check your search text and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/categories">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const n = Number(page);
  const path = (p: number) => '?' + new URLSearchParams({ q, page: String(p) });
  const [data, parents] = await Promise.all([
    get<{ items: ManagedCategory[]; more: boolean }>('admin/categories' + path(n)),
    get<Category[]>('categories'),
  ]);
  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Admin', href: '/admin' },
          { label: 'Products', href: '/admin/products' },
          { label: 'Categories' },
        ]}
      />
      <div className="admin-page-head">
        <div>
          <h1>Categories</h1>
          <small className="summary-muted">
            Archive linked products and move active subcategories before hiding a category. Existing
            links keep their original slug.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/products">
            Back to products
          </Link>
        </div>
      </div>

      {parents.length >= 100 && (
        <Alert tone="info">
          Parent category selectors show the first 100 published categories returned by the API.
        </Alert>
      )}

      <CategoryForm parents={parents} />

      <form key={q + '|' + page} className="panel filters admin-filters">
        <label>
          Find category
          <input name="q" type="search" maxLength={100} defaultValue={q} />
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Search
          </button>
          {q && (
            <Link className="outline" href="/admin/categories">
              Reset
            </Link>
          )}
        </div>
      </form>

      {!data.items.length ? (
        <EmptyState
          title="No matching categories"
          description={q ? 'Try another search term or clear your filter.' : 'No categories found.'}
          action={
            q ? (
              <Link className="outline" href="/admin/categories">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        data.items.map((row) => (
          <CategoryForm key={row.id + row.updatedAt} row={row} parents={parents} />
        ))
      )}

      <Pagination
        page={n}
        more={data.more && n < 10000}
        prevHref={n > 1 ? path(n - 1) : undefined}
        nextHref={data.more && n < 10000 ? path(n + 1) : undefined}
        label="Category pages"
      />
    </div>
  );
}
