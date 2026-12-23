import Link from 'next/link';
import { Breadcrumbs, EmptyState } from '@shree/ui';
import type { Application } from '@shree/contracts';
import { get, me } from '../../../lib/server';
import { QuoteHistory } from '../../../components/quote-history';

export default async function History({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  const user = await me();
  const app = user ? await get<Application | null>('wholesale') : null;
  if (!user || app?.account?.status !== 'ACTIVE') {
    return (
      <div className="stack">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Wholesale', href: '/wholesale' },
            { label: 'My quotations' },
          ]}
        />
        <EmptyState
          title="Wholesale approval required"
          description="Only active approved wholesale accounts can view quotation history."
          action={
            <Link className="action" href="/wholesale">
              Wholesale approval required
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Wholesale', href: '/wholesale' },
          { label: 'My quotations' },
        ]}
      />
      <div className="between heading account-heading">
        <div>
          <h1>My quotations</h1>
          <small className="summary-note">
            Quotations are separate from placed orders until you explicitly accept a valid offer.
          </small>
        </div>
        <div className="row">
          <Link className="outline" href="/wholesale">
            ← Wholesale
          </Link>
          <Link className="action" href="/wholesale/quotations/new">
            New request
          </Link>
        </div>
      </div>
      <QuoteHistory query={await searchParams} />
    </div>
  );
}
