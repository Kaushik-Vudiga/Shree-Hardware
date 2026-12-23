import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Layers, Tag } from 'lucide-react';
import type { Listing } from '@shree/contracts';
import { Alert, EmptyState } from '@shree/ui';
import { get } from '../lib/server';
import {
  CATEGORY_API_LIMIT,
  rootCategories,
  type CategoryNode,
} from '../lib/category';
import { Glyph } from '../components/shell';
import { Cards } from '../components/catalogue';

export default async function Home() {
  const [categoriesResult, featuredResult, latestResult] = await Promise.allSettled([
    get<CategoryNode[]>('categories'),
    get<Listing>('products?collection=featured'),
    get<Listing>('products'),
  ]);

  const categories = categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
  const categoriesFailed = categoriesResult.status === 'rejected';
  const featured = featuredResult.status === 'fulfilled' ? featuredResult.value : null;
  const featuredFailed = featuredResult.status === 'rejected';
  const latest = latestResult.status === 'fulfilled' ? latestResult.value : null;
  const latestFailed = latestResult.status === 'rejected';

  const topCategories = rootCategories(categories).slice(0, 12);
  const categoryTruncated = categories.length >= CATEGORY_API_LIMIT;

  const displayedBrands = [
    ...new Set(
      [...(featured?.items.slice(0, 8) ?? []), ...(latest?.items.slice(0, 8) ?? [])]
        .map((p) => p.brand)
        .filter((b): b is string => !!b),
    ),
  ].sort((a, b) => a.localeCompare(b));

  return (
    <>
      <section className="hero">
        <Image src="/workshop.png" alt="" fill preload sizes="(max-width:1450px) 100vw, 1400px" />
        <div className="hero-content">
          <strong className="eyebrow">Shree Hardware</strong>
          <h1>
            Tools &amp; materials
            <br />
            for every build
          </h1>
          <div className="hero-actions">
            <Link className="action" href="/search">
              Shop all products <ArrowRight size={18} aria-hidden />
            </Link>
            {featured && featured.count > 0 ? (
              <Link className="outline" href="/search?collection=featured">
                View featured
              </Link>
            ) : (
              <Link className="outline" href="/wholesale">
                Wholesale accounts
              </Link>
            )}
          </div>
        </div>
      </section>

      <div className="between heading" id="categories">
        <h2>Shop by category</h2>
        <Link href="/search" className="gold row">
          View all <ArrowRight size={18} aria-hidden />
        </Link>
      </div>
      {categoriesFailed ? (
        <Alert tone="error" title="Categories unavailable">
          Unable to load published categories right now. Try refreshing or browse{' '}
          <Link href="/search" className="gold">
            all products
          </Link>
          .
        </Alert>
      ) : topCategories.length ? (
        <div className="stack">
          <div className="categories">
            {topCategories.map((c) => (
              <Link className="panel" key={c.id} href={'/categories/' + c.slug} title={c.name}>
                <Glyph label={c.name} />
                <span className="cat-name">{c.name}</span>
              </Link>
            ))}
          </div>
          {categoryTruncated && (
            <small className="category-limit-note">
              Showing {topCategories.length} of the first {CATEGORY_API_LIMIT} published categories.
              Open Categories in the navigation bar or search by product name or SKU for more.
            </small>
          )}
        </div>
      ) : (
        <EmptyState
          title="No categories published yet"
          description="Browse all products directly or check back once categories are published."
          action={
            <Link href="/search" className="outline">
              Shop all products
            </Link>
          }
        />
      )}

      {featuredFailed ? (
        <section className="heading">
          <h2>Featured products</h2>
          <Alert tone="error" title="Featured products unavailable">
            Unable to load featured products right now.
          </Alert>
        </section>
      ) : featured && featured.count > 0 ? (
        <section>
          <div className="between heading">
            <h2>Featured products</h2>
            <Link href="/search?collection=featured" className="gold row">
              View all featured <ArrowRight size={18} aria-hidden />
            </Link>
          </div>
          <Cards items={featured.items.slice(0, 8)} />
        </section>
      ) : null}

      <div className="between heading">
        <h2>Latest products</h2>
        {latest && latest.count > 0 && (
          <Link href="/search" className="gold row">
            Browse catalogue <ArrowRight size={18} aria-hidden />
          </Link>
        )}
      </div>
      {latestFailed ? (
        <Alert tone="error" title="Products unavailable">
          Unable to load the latest products right now. Check your connection and try again.
        </Alert>
      ) : latest && latest.count ? (
        <Cards items={latest.items.slice(0, 8)} />
      ) : (
        <EmptyState
          title="No products published yet"
          description="Visit your account or check back when products are available."
          action={
            <Link href="/account" className="outline">
              Go to account
            </Link>
          }
        />
      )}

      {displayedBrands.length > 0 && (
        <section aria-labelledby="brands-heading">
          <div className="between heading">
            <h2 id="brands-heading">Brands in displayed products</h2>
            <small>From currently shown items</small>
          </div>
          <div className="brand-chips">
            {displayedBrands.map((brand) => (
              <Link
                key={brand}
                href={'/search?brand=' + encodeURIComponent(brand)}
                className="outline brand-chip"
              >
                <Tag size={15} aria-hidden />
                <span>{brand}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <Link href="/wholesale" className="panel wholesale row">
        <Layers aria-hidden />
        <div className="stack-tight">
          <strong>Wholesale accounts</strong>
          <small>Apply for trade pricing tiers and submit RFQs for local delivery.</small>
        </div>
        <span className="grow" />
        <ArrowRight aria-hidden />
      </Link>
    </>
  );
}
