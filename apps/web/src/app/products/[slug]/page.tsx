import { Purchase } from '../../../components/purchase';
import { Glyph } from '../../../components/shell';
import { get } from '../../../lib/server';
import { slug, type Product } from '@shree/contracts';
import Link from 'next/link';
export default async function Detail({ params }: { params: Promise<{ slug: string }> }) {
  const p = await get<Product>('products/' + slug.parse((await params).slug));
  return (
    <>
      <Link href="/search" className="gold">
        ← All products
      </Link>
      <div className="columns">
        <div className="panel empty">
          <Glyph label={p.category} size={112} />
          <p>Product photo unavailable</p>
        </div>
        <section className="panel">
          <Purchase product={p} />
        </section>
      </div>
    </>
  );
}
