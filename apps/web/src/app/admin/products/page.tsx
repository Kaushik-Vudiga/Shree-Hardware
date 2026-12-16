import { get, me } from '../../../lib/server';
import type { Category, Listing } from '@shree/contracts';
import { Publish, Edit } from '../../../components/admin';
import Link from 'next/link';
export default async function Products({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const u = await me();
  if (!u?.permissions.includes('catalog.manage')) return <h1>Product access required</h1>;
  const { page = '1' } = await searchParams;
  const [categories, units, list] = await Promise.all([
    get<Category[]>('categories'),
    get<{ code: string; dimension: string }[]>('admin/units'),
    get<Listing>('products?page=' + encodeURIComponent(page)),
  ]);
  return (
    <div className="stack">
      <h1>Products</h1>
      {u.permissions.includes('pricing.manage') && (
        <Publish categories={categories} units={units} />
      )}
      <h2>Published ({list.count})</h2>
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
        {list.page > 1 && <Link href={'?page=' + (list.page - 1)}>Previous</Link>}
        {list.page < list.pages && <Link href={'?page=' + (list.page + 1)}>Next</Link>}
      </div>
    </div>
  );
}
