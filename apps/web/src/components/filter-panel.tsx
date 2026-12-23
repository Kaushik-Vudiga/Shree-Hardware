'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { SlidersHorizontal } from 'lucide-react';
import { Badge } from '@shree/ui';
import { Drawer } from '@shree/ui/client';
import { CATEGORY_API_LIMIT, type CategoryNode } from '../lib/category';

type FilterValues = {
  q?: string;
  category?: string;
  sort?: string;
  collection?: string;
  stock?: string;
  brand?: string;
  minPrice?: string;
  maxPrice?: string;
  attribute?: string;
  value?: string;
};

function FilterFields({
  values,
  groups,
  showCategory,
  categoryTruncated,
}: {
  values: FilterValues;
  groups: CategoryNode[];
  showCategory: boolean;
  categoryTruncated: boolean;
}) {
  return (
    <>
      {values.q && <input type="hidden" name="q" value={values.q} />}
      {showCategory && (
        <label>
          Category
          <select name="category" defaultValue={values.category ?? ''}>
            <option value="">All categories</option>
            {groups.map((g) => (
              <option key={g.id} value={g.slug}>
                {g.name}
              </option>
            ))}
          </select>
          {categoryTruncated && (
            <small className="filter-hint">
              Showing first {CATEGORY_API_LIMIT} published categories.
            </small>
          )}
        </label>
      )}
      <label>
        Sort products
        <select name="sort" defaultValue={values.sort ?? 'recent'}>
          <option value="recent">Newest first</option>
          <option value="name">Name A–Z</option>
          <option value="price-asc">Retail price · low to high</option>
          <option value="price-desc">Retail price · high to low</option>
        </select>
      </label>
      <label>
        Collection
        <select name="collection" defaultValue={values.collection ?? ''}>
          <option value="">All products</option>
          <option value="featured">Featured products</option>
        </select>
      </label>
      <label>
        Stock
        <select name="stock" defaultValue={values.stock ?? ''}>
          <option value="">All stock</option>
          <option value="available">In stock</option>
          <option value="unavailable">Out of stock</option>
        </select>
      </label>
      <label>
        Brand
        <input name="brand" maxLength={120} defaultValue={values.brand} />
      </label>
      <label>
        Minimum retail price (₹)
        <input name="minPrice" inputMode="decimal" maxLength={14} defaultValue={values.minPrice} />
      </label>
      <label>
        Maximum retail price (₹)
        <input name="maxPrice" inputMode="decimal" maxLength={14} defaultValue={values.maxPrice} />
      </label>
      <label>
        Specification
        <input name="attribute" maxLength={100} defaultValue={values.attribute} placeholder="Size" />
      </label>
      <label>
        Specification value
        <input name="value" maxLength={100} defaultValue={values.value} />
      </label>
    </>
  );
}

export function CatalogueFilters({
  path,
  formKey,
  values,
  groups,
  showCategory,
  activeCount,
  sortLabel,
}: {
  path: string;
  formKey: string;
  values: FilterValues;
  groups: CategoryNode[];
  showCategory: boolean;
  activeCount: number;
  sortLabel: string;
}) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const categoryTruncated = groups.length >= CATEGORY_API_LIMIT;

  return (
    <>
      <div className="filters-mobile-bar">
        <button
          ref={triggerRef}
          type="button"
          className="outline row"
          aria-haspopup="dialog"
          aria-expanded={drawerOpen}
          onClick={() => setDrawerOpen(true)}
        >
          <SlidersHorizontal size={18} aria-hidden />
          <span>Filters</span>
          {activeCount > 0 && <Badge tone="gold">{activeCount}</Badge>}
        </button>
        <small className="filters-mobile-sort">{sortLabel}</small>
      </div>

      <form action={path} className="filters panel mb-5 filters-desktop" key={formKey}>
        <FilterFields
          values={values}
          groups={groups}
          showCategory={showCategory}
          categoryTruncated={categoryTruncated}
        />
        <div className="filters-actions">
          <button type="submit" className="action">
            Apply filters
          </button>
          <Link className="outline" href={path}>
            Reset filters
          </Link>
        </div>
      </form>

      <Drawer
        open={drawerOpen}
        title="Filter & sort products"
        side="bottom"
        closeLabel="Close filters"
        returnFocusRef={triggerRef}
        onClose={() => setDrawerOpen(false)}
      >
        <form action={path} className="stack filters-drawer-form" key={'drawer-' + formKey}>
          <FilterFields
            values={values}
            groups={groups}
            showCategory={showCategory}
            categoryTruncated={categoryTruncated}
          />
          <div className="filters-drawer-actions">
            <button type="submit" className="action">
              Apply filters
            </button>
            <Link className="outline" href={path} onClick={() => setDrawerOpen(false)}>
              Reset filters
            </Link>
          </div>
        </form>
      </Drawer>
    </>
  );
}
