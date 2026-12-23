'use client';
import { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  ChevronRight,
  Heart,
  House,
  Layers,
  LayoutGrid,
  Search,
  ShoppingCart,
  UserRound,
  Warehouse,
} from 'lucide-react';
import { Alert, EmptyState } from '@shree/ui';
import { Drawer } from '@shree/ui/client';
import {
  CATEGORY_API_LIMIT,
  buildCategoryTree,
  rootCategories,
  type CategoryNode,
} from '../lib/category';

function isActivePath(pathname: string, href: string) {
  if (href === '/') return pathname === '/';
  const base = href.split('#')[0];
  return pathname === base || pathname.startsWith(base + '/');
}

export function CategoryDrawerButton({
  categories,
  failed,
  label = 'Categories',
  className = '',
  side = 'left',
}: {
  categories: CategoryNode[];
  failed?: boolean;
  label?: string;
  className?: string;
  side?: 'left' | 'bottom';
}) {
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState('');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();
  const isTruncated = categories.length >= CATEGORY_API_LIMIT;

  const trimmed = filter.trim().toLowerCase();
  const tree = useMemo(() => {
    if (!trimmed) return buildCategoryTree(categories);
    const matching = categories.filter((c) => c.name.toLowerCase().includes(trimmed));
    return matching.map((node) => ({ node, children: [] as CategoryNode[] }));
  }, [categories, trimmed]);

  const close = () => {
    setOpen(false);
    setFilter('');
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-current={pathname.startsWith('/categories/') ? 'page' : undefined}
        onClick={() => setOpen(true)}
      >
        <LayoutGrid size={18} aria-hidden />
        <span>{label}</span>
      </button>
      <Drawer
        open={open}
        title="Shop by category"
        side={side}
        closeLabel="Close categories"
        returnFocusRef={triggerRef}
        onClose={close}
      >
        <div className="stack category-drawer">
          <Link
            href="/search"
            className="category-drawer-all"
            aria-current={pathname === '/search' ? 'page' : undefined}
            onClick={close}
          >
            <span>All products</span>
            <ChevronRight size={16} aria-hidden />
          </Link>
          {failed ? (
            <Alert tone="error" title="Categories unavailable">
              Unable to load categories right now. You can still{' '}
              <Link href="/search" className="gold" onClick={close}>
                browse all products
              </Link>
              .
            </Alert>
          ) : (
            <>
              {categories.length > 6 && (
                <label>
                  Filter categories
                  <input
                    type="search"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Type a category name"
                  />
                </label>
              )}
              {isTruncated && (
                <Alert tone="info">
                  Showing the first {CATEGORY_API_LIMIT} published categories. Use{' '}
                  <Link href="/search" className="gold" onClick={close}>
                    product search
                  </Link>{' '}
                  by name or SKU to discover more.
                </Alert>
              )}
              {tree.length ? (
                <ul className="category-tree" role="list">
                  {tree.map(({ node, children }) => {
                    const href = '/categories/' + node.slug;
                    const active = isActivePath(pathname, href);
                    return (
                      <li key={node.id}>
                        <Link
                          href={href}
                          className="category-tree-link"
                          aria-current={active ? 'page' : undefined}
                          onClick={close}
                        >
                          <span className="truncate">{node.name}</span>
                          <ChevronRight size={16} aria-hidden />
                        </Link>
                        {children.length > 0 && (
                          <ul className="category-subtree" role="list">
                            {children.map((child) => {
                              const childHref = '/categories/' + child.slug;
                              return (
                                <li key={child.id}>
                                  <Link
                                    href={childHref}
                                    className="category-tree-link"
                                    aria-current={
                                      isActivePath(pathname, childHref) ? 'page' : undefined
                                    }
                                    onClick={close}
                                  >
                                    <span className="truncate">{child.name}</span>
                                    <ChevronRight size={14} aria-hidden />
                                  </Link>
                                </li>
                              );
                            })}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <EmptyState
                  title={trimmed ? 'No matching categories' : 'No categories published yet'}
                  description={
                    trimmed
                      ? 'Try a different keyword or browse all products.'
                      : 'Check back soon or search by product name or SKU.'
                  }
                  action={
                    trimmed ? (
                      <button type="button" className="outline" onClick={() => setFilter('')}>
                        Clear category filter
                      </button>
                    ) : (
                      <Link href="/search" className="outline" onClick={close}>
                        Browse all products
                      </Link>
                    )
                  }
                />
              )}
            </>
          )}
        </div>
      </Drawer>
    </>
  );
}

export function StoreSubNav({
  categories,
  categoriesFailed,
  signedIn,
  isStaff,
}: {
  categories: CategoryNode[];
  categoriesFailed: boolean;
  signedIn: boolean;
  isStaff: boolean;
}) {
  const pathname = usePathname();
  const quickLinks = rootCategories(categories).slice(0, 3);
  return (
    <nav className="wrap sub" aria-label="Store">
      <CategoryDrawerButton
        categories={categories}
        failed={categoriesFailed}
        label="Categories"
        className="sub-trigger"
        side="left"
      />
      <Link
        href="/search"
        className="sub-link"
        aria-current={pathname === '/search' ? 'page' : undefined}
      >
        All products
      </Link>
      {quickLinks.map((c, index) => {
        const href = '/categories/' + c.slug;
        return (
          <Link
            key={c.id}
            href={href}
            className={'sub-link sub-cat-' + (index + 1)}
            title={c.name}
            aria-current={isActivePath(pathname, href) ? 'page' : undefined}
          >
            <span className="truncate">{c.name}</span>
          </Link>
        );
      })}
      <span className="grow" />
      {signedIn && (
        <Link
          href="/account/wishlist"
          className="sub-link"
          aria-current={isActivePath(pathname, '/account/wishlist') ? 'page' : undefined}
        >
          <Heart size={18} aria-hidden /> Wishlist
        </Link>
      )}
      {isStaff && (
        <Link
          href="/admin"
          className="sub-link"
          aria-current={isActivePath(pathname, '/admin') ? 'page' : undefined}
        >
          <Warehouse size={18} aria-hidden /> Admin
        </Link>
      )}
      <Link
        href="/wholesale"
        className="sub-link sub-wholesale"
        aria-current={isActivePath(pathname, '/wholesale') ? 'page' : undefined}
      >
        <Layers size={18} aria-hidden /> Wholesale
      </Link>
    </nav>
  );
}

export function MobileStoreNav({
  categories,
  categoriesFailed,
  cartCount,
}: {
  categories: CategoryNode[];
  categoriesFailed: boolean;
  cartCount: number;
}) {
  const pathname = usePathname();
  return (
    <nav className="mobile" aria-label="Mobile navigation">
      <Link href="/" aria-current={pathname === '/' ? 'page' : undefined}>
        <House aria-hidden />
        <span>Home</span>
      </Link>
      <CategoryDrawerButton
        categories={categories}
        failed={categoriesFailed}
        label="Categories"
        className="mobile-trigger"
        side="bottom"
      />
      <Link href="/search#search" aria-current={pathname === '/search' ? 'page' : undefined}>
        <Search aria-hidden />
        <span>Search</span>
      </Link>
      <Link
        href="/cart"
        className="mobile-cart"
        aria-current={pathname === '/cart' ? 'page' : undefined}
      >
        <ShoppingCart aria-hidden />
        <span>Cart</span>
        {cartCount > 0 && (
          <b className="mobile-count">
            {cartCount}
            <span className="sr-only"> items in cart</span>
          </b>
        )}
      </Link>
      <Link href="/account" aria-current={isActivePath(pathname, '/account') ? 'page' : undefined}>
        <UserRound aria-hidden />
        <span>Account</span>
      </Link>
    </nav>
  );
}
