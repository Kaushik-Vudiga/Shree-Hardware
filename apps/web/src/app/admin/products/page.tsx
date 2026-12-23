import Link from 'next/link';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import { adminCatalogue, type Category, type Listing } from '@shree/contracts';
import { Edit, Publish } from '../../../components/admin';
import { get, me } from '../../../lib/server';

export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('catalog.manage')) return <h1>Product access required</h1>;
  const filters = (await searchParams) as Record<string, string>;
  const search = adminCatalogue.safeParse({ ...filters, category: filters.category || undefined });
  if (!search.success) {
    return (
      <section className="stack">
        <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Products' }]} />
        <h1>Products</h1>
        <Alert tone="error" title="Invalid catalogue filters">
          Check your search query, category, state, sort order, and page number.
        </Alert>
        <div>
          <Link className="outline" href="/admin/products">
            Clear invalid filters
          </Link>
        </div>
      </section>
    );
  }
  const { page, q, category, state, sort } = search.data;
  const path = (n: number) =>
    '?' +
    new URLSearchParams({ q, state, sort, ...(category ? { category } : {}), page: String(n) });
  const [categories, brands, units, list] = await Promise.all([
    get<Category[]>('categories'),
    get<{ name: string }[]>('admin/brands'),
    get<{ code: string; dimension: string }[]>('admin/units'),
    get<Listing>('admin/products' + path(page)),
  ]);
  const hasFilters = Boolean(q || category || state !== 'ACTIVE' || sort !== 'recent');

  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Products' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Products</h1>
          <small className="summary-muted">
            Catalogue publishing, variants, images, retail prices, and wholesale tiers.
          </small>
        </div>
        <div className="admin-page-actions">
          <Link className="outline" href="/admin/categories">
            Manage categories
          </Link>
        </div>
      </div>

      {categories.length >= 100 && (
        <Alert tone="info">
          Category dropdowns display the first 100 published categories returned by the API.
        </Alert>
      )}

      {u.permissions.includes('pricing.manage') && (
        <Publish categories={categories} units={units} />
      )}

      <form
        key={q + '|' + (category ?? '') + '|' + state + '|' + sort + '|' + page}
        className="panel filters admin-filters"
      >
        <label>
          Name or SKU
          <input name="q" type="search" defaultValue={q} maxLength={100} />
        </label>
        <label>
          Category filter
          <select name="category" defaultValue={category ?? ''}>
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Publication
          <select name="state" defaultValue={state}>
            <option value="ACTIVE">Published</option>
            <option value="ARCHIVED">Archived</option>
          </select>
        </label>
        <label>
          Sort catalogue
          <select name="sort" defaultValue={sort}>
            <option value="recent">Newest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </label>
        <div className="admin-filter-actions">
          <button type="submit" className="action">
            Filter catalogue
          </button>
          {hasFilters && (
            <Link className="outline" href="/admin/products">
              Reset
            </Link>
          )}
        </div>
      </form>

      <div className="between">
        <h2>
          {state === 'ACTIVE' ? 'Published' : 'Archived'} ({list.count})
        </h2>
        {q && (
          <p className="row">
            <small className="summary-muted">Results for {q}</small>
            <Link className="gold" style={{ textDecoration: 'underline' }} href="/admin/products">
              Clear search
            </Link>
          </p>
        )}
      </div>

      {list.count === 0 ? (
        <EmptyState
          title="No matching products found"
          description="Try clearing filters or publishing a new product above."
          action={
            hasFilters ? (
              <Link className="outline" href="/admin/products">
                Clear filters
              </Link>
            ) : undefined
          }
        />
      ) : (
        list.items.map((p) =>
          state === 'ARCHIVED' ? (
            <article key={p.id} className="panel admin-record-card">
              <div className="between">
                <strong>{p.name}</strong>
                <Badge tone="neutral">Archived</Badge>
              </div>
              <small className="summary-muted">{p.category}</small>
              <div className="admin-lines">
                {p.variants.map((v) => (
                  <div key={v.id}>
                    <span className="admin-ref">{v.sku}</span>
                    <span>{v.base}</span>
                  </div>
                ))}
              </div>
            </article>
          ) : (
            <Edit
              brands={brands}
              units={units}
              pricing={
                u.permissions.includes('pricing.manage') && u.permissions.includes('pricing.read')
              }
              key={p.id + p.revision}
              item={p}
            />
          ),
        )
      )}

      <Pagination
        page={list.page}
        pages={list.pages}
        prevHref={list.page > 1 ? path(list.page - 1) : undefined}
        nextHref={list.page < list.pages ? path(list.page + 1) : undefined}
        label="Product pages"
      />
    </div>
  );
}
