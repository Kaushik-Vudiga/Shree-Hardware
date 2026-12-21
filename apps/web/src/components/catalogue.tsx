import Image from 'next/image';
import Link from 'next/link';
import { Glyph, Empty } from './shell';
import { storeFilters, type Category, type Listing, type Product } from '@shree/contracts';
import { get } from '../lib/server';
import { ArrowUpRight } from 'lucide-react';
export function Cards({ items }: { items: Product[] }) {
  return (
    <div className="cards">
      {items.map((p) => {
        const v =
            p.variants.find((v) => v.units.some((u) => u.id === p.matchedUnit)) ?? p.variants[0],
          u = v.units.find((u) => u.id === p.matchedUnit) ?? v.units[0],
          photo = p.images.find((i) => i.primary);
        return (
          <Link
            href={'/products/' + p.slug + (p.matchedUnit ? '?unit=' + p.matchedUnit : '')}
            key={p.id}
            className="panel product"
          >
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
              <small>
                {p.brand ? p.brand + ' · ' : ''}
                {p.category}
              </small>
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
  for (const k of [
    'q',
    'sort',
    'page',
    'stock',
    'minPrice',
    'maxPrice',
    'attribute',
    'value',
    'brand',
    'collection',
  ])
    if (query[k]) params.set(k, query[k]!);
  if (category) params.set('category', category);
  if (!category && query.category) params.set('category', query.category);
  const checked = storeFilters.safeParse(Object.fromEntries(params));
  if (!checked.success)
    return (
      <div className="panel stack">
        <h1>Check your filters</h1>
        <p role="alert">Enter a valid price range and pair each specification with a value.</p>
        <Link className="outline" href="/search">
          Reset invalid filters
        </Link>
      </div>
    );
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
      </div>
      <form action={path} className="filters panel mb-5" key={params.toString()}>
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
        <label>
          Sort products
          <select name="sort" defaultValue={query.sort}>
            <option value="recent">Newest first</option>
            <option value="name">Name A–Z</option>
            <option value="price-asc">Retail price · low to high</option>
            <option value="price-desc">Retail price · high to low</option>
          </select>
        </label>
        <label>
          Collection
          <select name="collection" defaultValue={query.collection ?? ''}>
            <option value="">All products</option>
            <option value="featured">Featured products</option>
          </select>
        </label>
        <label>
          Stock
          <select name="stock" defaultValue={query.stock ?? ''}>
            <option value="">All stock</option>
            <option value="available">In stock</option>
            <option value="unavailable">Out of stock</option>
          </select>
        </label>
        <label>
          Brand
          <input name="brand" maxLength={120} defaultValue={query.brand} />
        </label>
        <label>
          Minimum retail price (₹)
          <input name="minPrice" inputMode="decimal" maxLength={14} defaultValue={query.minPrice} />
        </label>
        <label>
          Maximum retail price (₹)
          <input name="maxPrice" inputMode="decimal" maxLength={14} defaultValue={query.maxPrice} />
        </label>
        <label>
          Specification
          <input
            name="attribute"
            maxLength={100}
            defaultValue={query.attribute}
            placeholder="Size"
          />
        </label>
        <label>
          Specification value
          <input name="value" maxLength={100} defaultValue={query.value} />
        </label>
        <button type="submit" className="action">
          Apply filters
        </button>
        <Link className="outline" href={path}>
          Reset filters
        </Link>
      </form>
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
