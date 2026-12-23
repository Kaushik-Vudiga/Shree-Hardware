import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight, X } from 'lucide-react';
import { storeFilters, type Listing, type Product } from '@shree/contracts';
import { Alert, Badge, Breadcrumbs, EmptyState, Pagination } from '@shree/ui';
import { get } from '../lib/server';
import { childCategories, type CategoryNode } from '../lib/category';
import { Glyph } from './shell';
import { CatalogueFilters } from './filter-panel';

const sortLabels: Record<string, string> = {
  recent: 'Newest first',
  name: 'Name A–Z',
  'price-asc': 'Price · low to high',
  'price-desc': 'Price · high to low',
};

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
              {p.isFeatured && (
                <Badge tone="gold" className="product-featured-badge">
                  Featured
                </Badge>
              )}
              {photo ? (
                <Image
                  src={'/placeholders/' + photo.view + '.svg'}
                  alt={photo.alt}
                  unoptimized
                  fill
                  className="product-art-img"
                />
              ) : (
                <Glyph label={p.category} size={56} />
              )}
              <ArrowUpRight className="arrow" size={18} aria-hidden />
            </div>
            <div className="copy">
              <small className="product-meta">
                {p.brand ? p.brand + ' · ' : ''}
                {p.category}
              </small>
              <h3 className="product-title">{p.name}</h3>
              <p className="product-sku">{v.sku}</p>
              <div className="product-footer">
                <div className="product-price">
                  <b>{u.price ? '₹' + u.price : 'Price unavailable'}</b>
                  <span> / {u.code}</span>
                </div>
                <Badge tone={u.available ? 'success' : 'error'}>
                  {u.available ? 'In stock' : 'Out of stock'}
                </Badge>
              </div>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

type Chip = { key: string; label: string; href: string };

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

  const path = category ? '/categories/' + category : '/search';
  const checked = storeFilters.safeParse(Object.fromEntries(params));
  if (!checked.success)
    return (
      <div className="stack">
        <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'All products', href: path }]} />
        <Alert tone="error" title="Check your filters">
          Enter a valid price range and pair each specification with a value.
        </Alert>
        <div>
          <Link className="outline" href={path}>
            Reset invalid filters
          </Link>
        </div>
      </div>
    );

  const [listResult, groupsResult] = await Promise.allSettled([
    get<Listing>('products?' + params),
    get<CategoryNode[]>('categories'),
  ]);

  const groups = groupsResult.status === 'fulfilled' ? groupsResult.value : [];
  const currentCategory = category ? groups.find((g) => g.slug === category) : undefined;
  const parentCategory = currentCategory?.parentId
    ? groups.find((g) => g.id === currentCategory.parentId)
    : undefined;
  const subcategories = currentCategory ? childCategories(groups, currentCategory.id) : [];

  const categoryHeading =
    currentCategory?.name ?? (category ? category.replaceAll('-', ' ') : 'All products');

  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'All products', href: '/search' },
    ...(parentCategory
      ? [{ label: parentCategory.name, href: '/categories/' + parentCategory.slug }]
      : []),
    ...(category ? [{ label: categoryHeading }] : []),
  ];

  function buildUrl(mutate: (p: URLSearchParams) => void) {
    const p = new URLSearchParams(params);
    if (category) p.delete('category');
    mutate(p);
    const qs = p.toString();
    return qs ? path + '?' + qs : path;
  }

  function pageHref(n: number) {
    return buildUrl((p) => {
      p.set('page', String(n));
    });
  }

  const chips: Chip[] = [];
  if (query.q)
    chips.push({
      key: 'q',
      label: 'Search: ' + query.q,
      href: buildUrl((p) => {
        p.delete('q');
        p.delete('page');
      }),
    });
  if (!category && query.category) {
    const label = groups.find((g) => g.slug === query.category)?.name ?? query.category;
    chips.push({
      key: 'category',
      label: 'Category: ' + label,
      href: buildUrl((p) => {
        p.delete('category');
        p.delete('page');
      }),
    });
  }
  if (query.collection === 'featured')
    chips.push({
      key: 'collection',
      label: 'Collection: Featured',
      href: buildUrl((p) => {
        p.delete('collection');
        p.delete('page');
      }),
    });
  if (query.stock) {
    const stockText = query.stock === 'available' ? 'In stock' : 'Out of stock';
    chips.push({
      key: 'stock',
      label: 'Stock: ' + stockText,
      href: buildUrl((p) => {
        p.delete('stock');
        p.delete('page');
      }),
    });
  }
  if (query.brand)
    chips.push({
      key: 'brand',
      label: 'Brand: ' + query.brand,
      href: buildUrl((p) => {
        p.delete('brand');
        p.delete('page');
      }),
    });
  if (query.minPrice)
    chips.push({
      key: 'minPrice',
      label: 'Min price: ₹' + query.minPrice,
      href: buildUrl((p) => {
        p.delete('minPrice');
        p.delete('page');
      }),
    });
  if (query.maxPrice)
    chips.push({
      key: 'maxPrice',
      label: 'Max price: ₹' + query.maxPrice,
      href: buildUrl((p) => {
        p.delete('maxPrice');
        p.delete('page');
      }),
    });
  if (query.attribute && query.value)
    chips.push({
      key: 'spec',
      label: query.attribute + ': ' + query.value,
      href: buildUrl((p) => {
        p.delete('attribute');
        p.delete('value');
        p.delete('page');
      }),
    });

  const activeCount = chips.length;
  const sortLabel = sortLabels[query.sort ?? 'recent'] ?? 'Newest first';
  const list = listResult.status === 'fulfilled' ? listResult.value : null;

  return (
    <div className="stack">
      <Breadcrumbs items={crumbs} />

      <div className="between heading catalogue-heading">
        <h1>
          {query.q ? 'Results for “' + query.q + '”' : categoryHeading}{' '}
          {list && <small>({list.count})</small>}
        </h1>
        {activeCount > 0 && (
          <Link className="outline" href={path}>
            Clear all filters
          </Link>
        )}
      </div>

      {subcategories.length > 0 && (
        <nav aria-label="Subcategories" className="subcategory-chips">
          {subcategories.map((sub) => (
            <Link key={sub.id} href={'/categories/' + sub.slug} className="outline brand-chip">
              {sub.name}
            </Link>
          ))}
        </nav>
      )}

      <CatalogueFilters
        key={params.toString()}
        path={path}
        formKey={params.toString()}
        values={query}
        groups={groups}
        showCategory={!category}
        activeCount={activeCount}
        sortLabel={sortLabel}
      />

      {chips.length > 0 && (
        <div className="active-filters" aria-label="Active filters">
          {chips.map((chip) => (
            <Link key={chip.key} href={chip.href} className="filter-chip">
              <span>{chip.label}</span>
              <span className="sr-only"> — remove filter</span>
              <X size={14} aria-hidden />
            </Link>
          ))}
        </div>
      )}

      {listResult.status === 'rejected' ? (
        <Alert tone="error" title="Unable to load products">
          Check your connection and try again, or{' '}
          <Link href={path} className="gold">
            reload this page
          </Link>
          .
        </Alert>
      ) : list && list.items.length ? (
        <>
          <Cards items={list.items} />
          <Pagination
            page={list.page}
            pages={list.pages}
            prevHref={list.page > 1 ? pageHref(list.page - 1) : undefined}
            nextHref={list.pages > list.page ? pageHref(list.page + 1) : undefined}
            label="Catalogue pagination"
          />
        </>
      ) : (
        <EmptyState
          title="No matching products"
          description={
            activeCount > 0
              ? 'No products matched your current filters. Remove a filter or reset to see the full catalogue.'
              : 'No products are published in this view yet.'
          }
          action={
            <div className="row">
              {activeCount > 0 && (
                <Link className="outline" href={path}>
                  Clear filters
                </Link>
              )}
              <Link className="gold" href="/search">
                Browse all products
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
