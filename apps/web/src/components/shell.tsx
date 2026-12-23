import Link from 'next/link';
import {
  ShoppingCart,
  UserRound,
  Search,
  Truck,
  ArrowRight,
  Hammer,
  Layers,
  PackageOpen,
  Zap,
  PaintRoller,
  Wrench,
  Drill,
  Ruler,
  ShieldCheck,
  Leaf,
  Boxes,
} from 'lucide-react';
import { get, me } from '../lib/server';
import type { Basket } from '@shree/contracts';
import type { CategoryNode } from '../lib/category';
import { MobileStoreNav, StoreSubNav } from './store-nav';
export function Glyph({ label, size = 36 }: { label: string; size?: number }) {
  const Icon = /paint/i.test(label)
    ? PaintRoller
    : /electr/i.test(label)
      ? Zap
      : /plumb/i.test(label)
        ? Wrench
        : /power/i.test(label)
          ? Drill
          : /measur/i.test(label)
            ? Ruler
            : /safety/i.test(label)
              ? ShieldCheck
              : /garden/i.test(label)
                ? Leaf
                : /tool/i.test(label)
                  ? Hammer
                  : /build/i.test(label)
                    ? Layers
                    : Boxes;
  return <Icon size={size} strokeWidth={1.4} aria-hidden />;
}
export function Brand() {
  return (
    <Link href="/" className="brand">
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden>
        <path stroke="currentColor" strokeWidth="4" d="m2 21 20-17 20 17M9 19v19h26V19" />
        <path stroke="currentColor" strokeWidth="4" d="M22 36V20m-7 2v-3h11l4 3" />
      </svg>
      <span>
        SHREE <small>HARDWARE</small>
        <span className="sr-only"> home</span>
      </span>
    </Link>
  );
}
export async function Header() {
  const [cartResult, userResult, categoriesResult] = await Promise.allSettled([
    get<Basket>('cart'),
    me(),
    get<CategoryNode[]>('categories'),
  ]);
  const cart = cartResult.status === 'fulfilled' ? cartResult.value : null;
  const user = userResult.status === 'fulfilled' ? userResult.value : undefined;
  const categories = categoriesResult.status === 'fulfilled' ? categoriesResult.value : [];
  const categoriesFailed = categoriesResult.status === 'rejected';
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <div className="utility">
          <div className="wrap row">
            <Truck size={16} aria-hidden /> Local delivery <span className="grow" />
            <span>Development store · No live orders</span>
          </div>
        </div>
        <div className="wrap top">
          <Brand />
          <form className="search" action="/search" role="search">
            <input
              name="q"
              id="search"
              aria-label="Search products or SKU"
              maxLength={100}
              placeholder="Search tools or SKU"
            />
            <button aria-label="Search">
              <Search size={21} aria-hidden />
            </button>
          </form>
          <Link
            href="/account"
            className="row"
            aria-label={(user?.firstName ?? (user === null ? 'Sign in' : 'Account')) + ' · Account'}
          >
            <UserRound aria-hidden />
            <span>{user?.firstName ?? (user === null ? 'Sign in' : 'Account')}</span>
          </Link>
          <Link className="row" href="/cart">
            <ShoppingCart aria-hidden />
            <span className="cart-label">Cart</span>{' '}
            {cart && (
              <b className="count">
                {cart.lines.length}
                <span className="sr-only"> products</span>
              </b>
            )}
          </Link>
        </div>
        <StoreSubNav
          categories={categories}
          categoriesFailed={categoriesFailed}
          signedIn={!!user}
          isStaff={!!user?.permissions.length}
        />
      </header>
      <MobileStoreNav
        categories={categories}
        categoriesFailed={categoriesFailed}
        cartCount={cart?.lines.length ?? 0}
      />
    </>
  );
}
export function Empty({
  children,
  href = '/',
  action = 'Continue shopping',
}: {
  children: React.ReactNode;
  href?: string;
  action?: string;
}) {
  return (
    <section className="panel empty">
      <PackageOpen size={40} />
      <h2>{children}</h2>
      <Link href={href} className="gold row">
        {action} <ArrowRight size={18} />
      </Link>
    </section>
  );
}
export function Heading({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="between heading">
      <h1>{title}</h1>
      {children}
    </div>
  );
}
