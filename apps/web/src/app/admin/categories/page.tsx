import Link from 'next/link';
import type { ManagedCategory, Category } from '@shree/contracts';
import { get, me } from '../../../lib/server';
import { CategoryForm } from '../../../components/category-form';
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
  )
    return <Link href="/admin/categories">Clear invalid filters</Link>;
  const path = (p: number) => '?' + new URLSearchParams({ q, page: String(p) });
  const [data, parents] = await Promise.all([
    get<{ items: ManagedCategory[]; more: boolean }>('admin/categories' + path(+page)),
    get<Category[]>('categories'),
  ]);
  return (
    <div className="stack">
      <Link className="gold" href="/admin/products">
        Back to products
      </Link>
      <h1>Categories</h1>
      <CategoryForm parents={parents} />
      <form className="filters">
        <label>
          Find category
          <input name="q" maxLength={100} defaultValue={q} />
        </label>
        <button className="action">Search</button>
      </form>
      <p>
        Archive linked products and move active subcategories before hiding a category. Existing
        links keep their original slug.
      </p>
      {!data.items.length && <p>No matching categories.</p>}
      {data.items.map((row) => (
        <CategoryForm key={row.id + row.updatedAt} row={row} parents={parents} />
      ))}
      <div className="between">
        {+page > 1 && <Link href={path(+page - 1)}>Previous</Link>}
        {data.more && <Link href={path(+page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
