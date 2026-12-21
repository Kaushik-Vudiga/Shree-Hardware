import { get, me } from '../../../lib/server';
import { adminCatalogue, type Category, type Listing } from '@shree/contracts';
import { Publish, Edit } from '../../../components/admin';
import Link from 'next/link';
export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('catalog.manage')) return <h1>Product access required</h1>;
  const filters = (await searchParams) as Record<string, string>;
  const search = adminCatalogue.safeParse({ ...filters, category: filters.category || undefined });
  if (!search.success) return <Link href="/admin/products">Clear invalid filters</Link>;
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
  return (
    <div className="stack">
      <h1>Products</h1>
      <Link className="gold" href="/admin/categories">
        Manage categories
      </Link>
      {u.permissions.includes('pricing.manage') && (
        <Publish categories={categories} units={units} />
      )}
      <form className="filters">
        <label>
          Name or SKU
          <input name="q" defaultValue={q} maxLength={100} />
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
        <button className="action">Filter catalogue</button>
      </form>
      <h2>
        {state === 'ACTIVE' ? 'Published' : 'Archived'} ({list.count})
      </h2>
      {q && (
        <p>
          Results for {q} ·{' '}
          <Link className="gold" style={{ textDecoration: 'underline' }} href="/admin/products">
            Clear search
          </Link>
        </p>
      )}
      {list.count === 0 && <p>No matching products found.</p>}
      {list.items.map((p) =>
        state === 'ARCHIVED' ? (
          <article key={p.id} className="panel">
            <strong>{p.name}</strong>
            <p>{p.category} · Archived</p>
            {p.variants.map((v) => (
              <p key={v.id}>
                {v.sku} · {v.base}
              </p>
            ))}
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
      )}
      <div className="between">
        {list.page > 1 && <Link href={path(list.page - 1)}>Previous</Link>}
        {list.page < list.pages && <Link href={path(list.page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
