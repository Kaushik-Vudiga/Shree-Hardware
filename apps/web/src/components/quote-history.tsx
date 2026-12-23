import Link from 'next/link';
import { requestFilter, type RFQ } from '@shree/contracts';
import { Alert, Pagination } from '@shree/ui';
import { get } from '../lib/server';
import { Requests } from './requests';

export async function QuoteHistory({
  query,
  staff = false,
}: {
  query: Record<string, string>;
  staff?: boolean;
}) {
  const route = staff ? '/admin/quotations' : '/wholesale/quotations';
  const parsed = requestFilter.safeParse(query);
  if (!parsed.success) {
    return (
      <div className="stack">
        <Alert tone="error" title="Invalid request filters">
          Check your search query or selected status and try again.
        </Alert>
        <div>
          <Link className="outline" href={route}>
            Reset invalid filters
          </Link>
        </div>
      </div>
    );
  }
  const { q, page, status } = parsed.data;
  const params = (n: number) => '?' + new URLSearchParams({ q, status, page: String(n) });

  let data: { items: RFQ[]; more: boolean } | null = null;
  try {
    data = await get<{ items: RFQ[]; more: boolean }>(
      (staff ? 'admin/' : '') + 'rfqs' + params(page),
    );
  } catch {
    data = null;
  }

  return (
    <section className="stack">
      <form
        key={q + '|' + status + '|' + page}
        className="panel filters order-filters-panel"
        action={route}
      >
        <label>
          Request, product or SKU
          <input name="q" type="search" maxLength={80} defaultValue={q} />
        </label>
        <label>
          Request status
          <select name="status" defaultValue={status}>
            {requestFilter.shape.status.unwrap().options.map((s) => (
              <option value={s} key={s}>
                {s.replaceAll('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <div className="order-filter-actions">
          <button type="submit" className="action">
            Filter requests
          </button>
          <Link href={route} className="outline">
            Reset
          </Link>
        </div>
      </form>
      {!data ? (
        <Alert tone="error" title="Quotations unavailable">
          Unable to load quotation requests right now. Please try again.
        </Alert>
      ) : (
        <>
          <Requests staff={staff} items={data.items} filtered={!!q || status !== 'ALL'} />
          <Pagination
            page={page}
            more={data.more && page < 10000}
            prevHref={page > 1 ? route + params(page - 1) : undefined}
            nextHref={data.more && page < 10000 ? route + params(page + 1) : undefined}
            label="Request pages"
          />
        </>
      )}
    </section>
  );
}
