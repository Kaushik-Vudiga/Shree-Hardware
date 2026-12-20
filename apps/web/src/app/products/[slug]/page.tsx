import Image from 'next/image';
import { Purchase } from '../../../components/purchase';
import { Glyph } from '../../../components/shell';
import { SaveProduct } from '../../../components/wishlist';
import { Cards } from '../../../components/catalogue';
import type { Listing } from '@shree/contracts';
import { me, get } from '../../../lib/server';
import { slug, type Product } from '@shree/contracts';
import Link from 'next/link';
export default async function Detail({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ unit?: string }>;
}) {
  const { unit } = await searchParams;
  const p = await get<Product>('products/' + slug.parse((await params).slug));
  const [viewer, related] = await Promise.all([
    me(),
    get<Listing>('products?category=' + encodeURIComponent(p.categorySlug)),
  ]);
  const similar = related.items.filter((r) => r.id !== p.id).slice(0, 4);
  return (
    <>
      <Link href="/search" className="gold">
        ← All products
      </Link>
      <div className="columns">
        <div className="panel empty">
          {p.images.length ? (
            <div className="stack">
              {p.images.map((i) => (
                <figure key={i.id}>
                  <Image
                    unoptimized
                    src={'/placeholders/' + i.view + '.svg'}
                    width={300}
                    height={214}
                    alt={i.alt}
                  />
                  <figcaption>{i.primary ? 'Primary · ' : ''}Illustration only</figcaption>
                </figure>
              ))}
            </div>
          ) : (
            <>
              <Glyph label={p.category} size={112} />
              <p>Product photo unavailable</p>
            </>
          )}
        </div>
        <section className="panel">
          <Purchase key={p.id + unit} product={p} preferred={unit} />
          {viewer ? (
            <SaveProduct product={p} />
          ) : (
            <Link className="outline mt-3" href="/login">
              Sign in to save this product
            </Link>
          )}
        </section>
      </div>
      {similar.length > 0 && (
        <section className="stack">
          <h2>More in {p.category}</h2>
          <Cards items={similar} />
        </section>
      )}
    </>
  );
}
