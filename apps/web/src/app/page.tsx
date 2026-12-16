import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, Layers } from 'lucide-react';
import type { Listing, Category } from '@shree/contracts';
import { get } from '../lib/server';
import { Glyph, Empty } from '../components/shell';
import { Cards } from '../components/catalogue';
export default async function Home() {
  const [categories, list] = await Promise.all([
    get<Category[]>('categories'),
    get<Listing>('products'),
  ]);
  return (
    <>
      <section className="hero">
        <Image src="/workshop.png" alt="" fill preload sizes="(max-width:1450px) 100vw, 1400px" />
        <div>
          <strong className="eyebrow">Shree Hardware</strong>
          <h1>
            Tools &amp; materials
            <br />
            for every build
          </h1>
          <Link className="action" href="/search">
            Shop all products <ArrowRight size={18} />
          </Link>
        </div>
      </section>
      <div className="between heading" id="categories">
        <h2>Shop by category</h2>
        <Link href="/search" className="gold row">
          View all <ArrowRight size={18} />
        </Link>
      </div>
      {categories.length ? (
        <div className="categories">
          {categories.map((c) => (
            <Link className="panel" key={c.id} href={'/categories/' + c.slug}>
              <Glyph label={c.name} />
              {c.name}
            </Link>
          ))}
        </div>
      ) : (
        <p>No categories published yet.</p>
      )}
      <div className="between heading">
        <h2>Latest products</h2>
      </div>
      {list.count ? (
        <Cards items={list.items.slice(0, 8)} />
      ) : (
        <Empty href="/account" action="Go to account">
          No products published yet
        </Empty>
      )}
      <Link href="/wholesale" className="panel wholesale row">
        <Layers />
        <strong>Wholesale accounts</strong>
        <span className="grow" />
        <ArrowRight />
      </Link>
    </>
  );
}
