import Link from 'next/link';
import { orderFilters, type OrderFilters } from '@shree/contracts';
import { Pagination } from '@shree/ui';

export const orderPath = ({ status, q, page }: OrderFilters) =>
  '?' + new URLSearchParams({ q, status, page: String(page) });

export function OrderFiltersForm({ filters, path }: { filters: OrderFilters; path: string }) {
  return (
    <form
      key={filters.q + '|' + filters.status + '|' + filters.page}
      action={path}
      className="panel filters order-filters-panel"
    >
      <label>
        Order, product or SKU
        <input name="q" type="search" maxLength={80} defaultValue={filters.q} />
      </label>
      <label>
        Order status
        <select name="status" defaultValue={filters.status}>
          {orderFilters.shape.status.unwrap().options.map((o) => (
            <option value={o} key={o}>
              {o.replaceAll('_', ' ')}
            </option>
          ))}
        </select>
      </label>
      <div className="order-filter-actions">
        <button type="submit" className="action">
          Filter orders
        </button>
        <Link href={path} className="outline">
          Reset
        </Link>
      </div>
    </form>
  );
}

export function OrderPages({ filters, more }: { filters: OrderFilters; more: boolean }) {
  const { page } = filters;
  return (
    <Pagination
      page={page}
      more={more && page < 10000}
      prevHref={page > 1 ? orderPath({ ...filters, page: page - 1 }) : undefined}
      nextHref={more && page < 10000 ? orderPath({ ...filters, page: page + 1 }) : undefined}
      label="Order pages"
    />
  );
}
