import Link from 'next/link';
import { redirect } from 'next/navigation';
import { get, me } from '../../../lib/server';
import { browse, type Listing } from '@shree/contracts';
import { Glyph, Empty } from '../../../components/shell';
import { SavedItem } from '../../../components/wishlist';
export default async function Wishlist({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())) redirect('/login');
  const page = browse.safeParse({ page: (await searchParams).page });
  if (!page.success) return <Link href="/account/wishlist">Reset wishlist page</Link>;
  const list = await get<Listing>('wishlist?page=' + page.data.page);
  if (!list.items.length && list.page > 1) redirect('/account/wishlist');
  return (
    <section className="stack">
      <Link href="/account" className="gold">
        My account
      </Link>
      <div className="between">
        <h1>
          Wishlist <small>({list.count})</small>
        </h1>
        <Link className="outline" href="/cart">
          View cart
        </Link>
      </div>
      {!list.count && (
        <Empty href="/search" action="Explore products">
          No saved products yet
        </Empty>
      )}
      {list.items.map((p) => (
        <article className="panel saved-row" key={p.id}>
          <div className="row">
            <span className="gold">
              <Glyph label={p.category} />
            </span>
            <Link href={'/products/' + p.slug}>
              <small>{p.category}</small>
              <h2>{p.name}</h2>
            </Link>
          </div>
          <SavedItem product={p} />
        </article>
      ))}
      <nav className="between" aria-label="Wishlist pages">
        {list.page > 1 && <Link href={'?page=' + (list.page - 1)}>Previous</Link>}
        {list.pages > list.page && <Link href={'?page=' + (list.page + 1)}>Next</Link>}
      </nav>
    </section>
  );
}
