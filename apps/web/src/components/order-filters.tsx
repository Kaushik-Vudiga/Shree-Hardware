import { orderFilters, type OrderFilters } from '@shree/contracts';
import Link from 'next/link';
export const orderPath = ({ status, q, page }: OrderFilters) =>
  '?' + new URLSearchParams({ q, status, page: String(page) });
export function OrderFiltersForm({ filters, path }: { filters: OrderFilters; path: string }) {
  return (
    <form action={path} className="filters">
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
      <button className="action">Filter orders</button>
      <Link href={path}>Reset</Link>
    </form>
  );
}
export function OrderPages({ filters, more }: { filters: OrderFilters; more: boolean }) {
  const { page } = filters;
  return (
    <nav className="between" aria-label="Order pages">
      {page > 1 && <Link href={orderPath({ ...filters, page: page - 1 })}>Previous</Link>}
      <span>Page {page}</span>
      {more && page < 10000 && <Link href={orderPath({ ...filters, page: page + 1 })}>Next</Link>}
    </nav>
  );
}
