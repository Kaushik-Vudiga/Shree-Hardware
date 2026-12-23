import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { slug, type Listing, type Product } from '@shree/contracts';
import { Alert, Breadcrumbs } from '@shree/ui';
import { get, me } from '../../../lib/server';
import type { CategoryNode } from '../../../lib/category';
import { Glyph } from '../../../components/shell';
import { ProductGallery } from '../../../components/product-gallery';
import { Purchase } from '../../../components/purchase';
import { SaveProduct } from '../../../components/wishlist';
import { Cards } from '../../../components/catalogue';

export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ unit?: string }>;
}) {
  const { unit } = await searchParams;
  const p = await get<Product>('products/' + slug.parse((await params).slug));

  const [viewerResult, relatedResult, categoriesResult] = await Promise.allSettled([
    me(),
    get<Listing>('products?category=' + encodeURIComponent(p.categorySlug)),
    get<CategoryNode[]>('categories'),
  ]);

  const viewer = viewerResult.status === 'fulfilled' ? viewerResult.value : null;
  const related = relatedResult.status === 'fulfilled' ? relatedResult.value : null;
  const relatedFailed = relatedResult.status === 'rejected';
  const categories = categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];

  const currentCat = categories.find((c) => c.slug === p.categorySlug);
  const parentCat = currentCat?.parentId
    ? categories.find((c) => c.id === currentCat.parentId)
    : undefined;

  const crumbs = [
    { label: 'Home', href: '/' },
    { label: 'All products', href: '/search' },
    ...(parentCat ? [{ label: parentCat.name, href: '/categories/' + parentCat.slug }] : []),
    { label: p.category, href: '/categories/' + p.categorySlug },
    { label: p.name },
  ];

  const similar = related ? related.items.filter((r) => r.id !== p.id).slice(0, 4) : [];

  return (
    <div className="stack">
      <Breadcrumbs items={crumbs} />

      <div className="pdp-grid">
        <ProductGallery images={p.images} fallback={<Glyph label={p.category} size={96} />} />

        <section className="panel pdp-buy-panel">
          <Purchase key={p.id + (unit ?? '')} product={p} preferred={unit} />
          <div className="pdp-secondary-actions">
            {viewer ? (
              <SaveProduct product={p} />
            ) : (
              <Link className="outline pdp-save-link" href="/login">
                Sign in to save this product
              </Link>
            )}
          </div>
        </section>
      </div>

      {relatedFailed ? (
        <section className="heading">
          <h2>More in {p.category}</h2>
          <Alert tone="error" title="Related products unavailable">
            Unable to load other products in this category right now.
          </Alert>
        </section>
      ) : similar.length > 0 ? (
        <section className="pdp-related">
          <div className="between heading">
            <h2>More in {p.category}</h2>
            <Link href={'/categories/' + p.categorySlug} className="gold row">
              <span>View all in {p.category}</span>
              <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <Cards items={similar} />
        </section>
      ) : null}
    </div>
  );
}
