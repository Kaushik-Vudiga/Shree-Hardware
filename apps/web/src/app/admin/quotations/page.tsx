import { Breadcrumbs } from '@shree/ui';
import { QuoteHistory } from '../../../components/quote-history';
import { me } from '../../../lib/server';

export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('quotations.manage'))
    return <h1>Quotation access required</h1>;
  return (
    <section className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Quotations' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Quotations</h1>
          <small className="summary-muted">
            Review wholesale quotation requests, build revisions, and verify server-calculated
            totals.
          </small>
        </div>
      </div>
      <QuoteHistory staff query={await searchParams} />
    </section>
  );
}
