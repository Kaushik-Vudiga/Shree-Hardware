import Link from 'next/link';
import {
  Heart,
  ShoppingCart,
  UserRound,
  LayoutGrid,
  Search,
  Truck,
  House,
  Warehouse,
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
import type { Basket, Category } from '@shree/contracts';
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
  const [cart, user, categories] = await Promise.all([
    get<Basket>('cart').catch(() => null),
    me().catch(() => undefined),
    get<Category[]>('categories').catch(() => []),
  ]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <header>
        <div className="utility">
          <div className="wrap row">
            <Truck size={16} /> Local delivery <span className="grow" />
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
              <Search size={21} />
            </button>
          </form>
          <Link
            href="/account"
            className="row"
            aria-label={(user?.firstName ?? (user === null ? 'Sign in' : 'Account')) + ' · Account'}
          >
            <UserRound />
            <span>{user?.firstName ?? (user === null ? 'Sign in' : 'Account')}</span>
          </Link>
          <Link className="row" href="/cart">
            <ShoppingCart />
            <span className="cart-label">Cart</span>{' '}
            {cart && (
              <b className="count">
                {cart.lines.length}
                <span className="sr-only"> products</span>
              </b>
            )}
          </Link>
        </div>
        <nav className="wrap sub" aria-label="Store">
          <Link href="/search">
            <LayoutGrid size={18} /> All products
          </Link>
          {categories.slice(0, 5).map((c) => (
            <Link key={c.id} href={'/categories/' + c.slug}>
              {c.name}
            </Link>
          ))}
          <span className="grow" />
          {user && (
            <Link href="/account/wishlist">
              <Heart size={18} /> Wishlist
            </Link>
          )}
          {!!user?.permissions.length && (
            <Link href="/admin">
              <Warehouse size={18} /> Admin
            </Link>
          )}
          <Link href="/wholesale">
            <Layers size={18} /> Wholesale
          </Link>
        </nav>
      </header>
      <nav className="mobile" aria-label="Mobile navigation">
        <Link href="/">
          <House />
          Home
        </Link>
        <Link href="/#categories">
          <LayoutGrid />
          Categories
        </Link>
        <Link href="/search#search">
          <Search />
          Search
        </Link>
        <Link href="/cart">
          <ShoppingCart />
          Cart
        </Link>
        <Link href="/account">
          <UserRound />
          Account
        </Link>
      </nav>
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
