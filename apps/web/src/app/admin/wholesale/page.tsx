import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState, StatusPill } from '@shree/ui';
import type { Application, RFQ } from '@shree/contracts';
import { Decision } from '../../../components/customer';
import { ReviewProof } from '../../../components/proofs';
import { Requests } from '../../../components/requests';
import { get, me } from '../../../lib/server';

export default async function Wholesale() {
  const user = await me();
  const list = user?.permissions.includes('wholesale.read')
    ? await get<Application[]>('admin/wholesale')
    : null;
  const rfqs = user?.permissions.includes('quotations.manage')
    ? await get<RFQ[]>('admin/rfqs')
    : null;

  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Admin', href: '/admin' }, { label: 'Wholesale' }]} />
      <div className="admin-page-head">
        <div>
          <h1>Wholesale review</h1>
          <small className="summary-muted">
            Combined review queue for wholesale applications, accounts, and quotation requests.
          </small>
        </div>
        {list && (
          <nav className="admin-tabs" aria-label="Wholesale directories">
            <Link className="outline" href="/admin/wholesale/applications">
              Applications
            </Link>
            <Link className="outline" href="/admin/wholesale/accounts">
              Wholesale accounts
            </Link>
          </nav>
        )}
      </div>

      <Alert tone="warning">
        Local testing only. Only use synthetic applications and documents.
      </Alert>

      {list?.length === 0 && (
        <EmptyState
          title="No active applications or accounts"
          description="Submitted wholesale applications will appear here for review."
        />
      )}

      {list?.map((a) => (
        <details key={a.id} className="panel admin-record-card">
          <summary>
            {a.businessName} · {a.account?.status ?? a.status}
          </summary>
          <div className="stack">
            <div className="admin-status-bar">
              <StatusPill status={a.status} label={'Application · ' + a.status} />
              {a.account && (
                <StatusPill status={a.account.status} label={'Account · ' + a.account.status} />
              )}
            </div>
            <p className="summary-muted">
              {a.businessType.replaceAll('_', ' ')} · {a.city}
            </p>
            {user?.permissions.includes('wholesale.approve') &&
              user.permissions.includes('wholesale.proofs.read') &&
              a.status === 'SUBMITTED' &&
              a.documents.map((d) => <ReviewProof key={d.id} doc={d.id} />)}
            {user?.permissions.includes('wholesale.approve') && <Decision application={a} />}
          </div>
        </details>
      ))}

      {rfqs && <Requests staff items={rfqs} />}
    </div>
  );
}
