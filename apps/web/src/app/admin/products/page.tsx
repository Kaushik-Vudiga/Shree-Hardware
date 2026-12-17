import { get, me } from '../../../lib/server';
import { browse, type Category, type Listing } from '@shree/contracts';
import { Publish, Edit } from '../../../components/admin';
import Link from 'next/link';
export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ page?: string; q?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('catalog.manage')) return <h1>Product access required</h1>;
  const search = browse.pick({ q: true, page: true }).safeParse(await searchParams);
  if (!search.success) return <Link href="/admin/products">Clear invalid filters</Link>;
  const { page, q } = search.data;
  const path = (n: number) => '?' + new URLSearchParams({ q, page: String(n) });
  const [categories, units, list] = await Promise.all([
    get<Category[]>('categories'),
    get<{ code: string; dimension: string }[]>('admin/units'),
    get<Listing>('products' + path(page)),
  ]);
  return (
    <div className="stack">
      <h1>Products</h1>
      {u.permissions.includes('pricing.manage') && (
        <Publish categories={categories} units={units} />
      )}
      <h2>Published ({list.count})</h2>
      {q && (
        <p>
          Results for {q} ·{' '}
          <Link className="gold" href="/admin/products">
            Clear search
          </Link>
        </p>
      )}
      {list.count === 0 && <p>No published products found.</p>}
      {list.items.map((p) => (
        <Edit
          pricing={
            u.permissions.includes('pricing.manage') && u.permissions.includes('pricing.read')
          }
          key={p.id}
          item={p}
        />
      ))}
      <div className="between">
        {list.page > 1 && <Link href={path(list.page - 1)}>Previous</Link>}
        {list.page < list.pages && <Link href={path(list.page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
