import Image from 'next/image';
import Link from 'next/link';
import { Glyph, Empty } from './shell';
import { browse, type Category, type Listing, type Product } from '@shree/contracts';
import { get } from '../lib/server';
import { ArrowUpRight } from 'lucide-react';
export function Cards({ items }: { items: Product[] }) {
  return (
    <div className="cards">
      {items.map((p) => {
        const v = p.variants[0],
          u = v.units[0],
          photo = p.images.find((i) => i.primary);
        return (
          <Link href={'/products/' + p.slug} key={p.id} className="panel product">
            <div className="art">
              {photo ? (
                <Image
                  src={'/placeholders/' + photo.view + '.svg'}
                  alt={photo.alt}
                  unoptimized
                  fill
                  style={{ objectFit: 'contain' }}
                />
              ) : (
                <Glyph label={p.category} size={64} />
              )}
              <ArrowUpRight className="arrow" size={18} />
            </div>
            <div className="copy">
              <small>{p.category}</small>
              <h3>{p.name}</h3>
              <p>{v.sku}</p>
              <div>
                <b>{u.price ? '₹' + u.price : 'Price unavailable'}</b> / {u.code}
              </div>
              <small className={u.available ? 'success' : ''}>
                {u.available ? 'In stock' : 'Out of stock'}
              </small>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
export async function Browse({
  query,
  category,
}: {
  query: Record<string, string | undefined>;
  category?: string;
}) {
  const params = new URLSearchParams();
  for (const k of ['q', 'sort', 'page']) if (query[k]) params.set(k, query[k]!);
  if (category) params.set('category', category);
  if (!category && query.category) params.set('category', query.category);
  if (!browse.safeParse(Object.fromEntries(params)).success)
    return <Link href="/search">Reset invalid filters</Link>;
  const [list, groups] = await Promise.all([
    get<Listing>('products?' + params),
    category ? [] : get<Category[]>('categories'),
  ]);
  const path = category ? '/categories/' + category : '/search';
  function page(n: number) {
    const p = new URLSearchParams(params);
    p.set('page', String(n));
    return path + '?' + p;
  }
  return (
    <>
      <Link className="gold" href="/">
        Home
      </Link>
      <div className="between heading">
        <h1>
          {query.q
            ? 'Results for “' + query.q + '”'
            : category?.replaceAll('-', ' ') || 'All products'}{' '}
          <small>({list.count})</small>
        </h1>
        <form action={path} className="filters">
          {!category && (
            <label>
              Category
              <select name="category" defaultValue={query.category ?? ''}>
                <option value="">All categories</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.slug}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          {query.q && <input type="hidden" name="q" value={query.q} />}
          <select name="sort" aria-label="Sort products" defaultValue={query.sort}>
            <option value="recent">Newest first</option>
            <option value="name">Name A–Z</option>
          </select>
          <button className="outline">Apply filters</button>
        </form>
      </div>
      {list.items.length ? (
        <Cards items={list.items} />
      ) : (
        <Empty href="/search" action="Clear filters">
          No matching products
        </Empty>
      )}
      <div className="between heading">
        {list.page > 1 && <Link href={page(list.page - 1)}>Previous</Link>}
        {list.pages > 1 && (
          <span>
            Page {list.page} of {list.pages}
          </span>
        )}
        {list.pages > list.page && <Link href={page(list.page + 1)}>Next</Link>}
      </div>
    </>
  );
}
