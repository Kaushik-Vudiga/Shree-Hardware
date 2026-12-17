import Link from 'next/link';
import { ReviewProof } from '../../../components/proofs';
import { get, me } from '../../../lib/server';
import type { Application, RFQ } from '@shree/contracts';
import { Decision } from '../../../components/customer';
import { Requests } from '../../../components/requests';
export default async function Wholesale() {
  const user = await me();
  const list = user?.permissions.includes('wholesale.read')
    ? await get<Application[]>('admin/wholesale')
    : null;
  return (
    <div className="stack">
      <h1>Wholesale review</h1>
      {list && (
        <nav className="row gold">
          <Link href="/admin/wholesale/applications">Applications</Link>
          <Link href="/admin/wholesale/accounts">Wholesale accounts</Link>
        </nav>
      )}
      <p>Local testing only. Only use synthetic applications and documents.</p>
      {list?.length === 0 && <p>No active applications or accounts.</p>}
      {list?.map((a) => (
        <details key={a.id} className="panel">
          <summary>
            {a.businessName} · {a.account?.status ?? a.status}
          </summary>
          <p>
            {a.businessType} · {a.city}
          </p>
          {user?.permissions.includes('wholesale.approve') &&
            user.permissions.includes('wholesale.proofs.read') &&
            a.status === 'SUBMITTED' &&
            a.documents.map((d) => <ReviewProof key={d.id} doc={d.id} />)}
          {user?.permissions.includes('wholesale.approve') && <Decision application={a} />}
        </details>
      ))}
      {user?.permissions.includes('quotations.manage') && (
        <Requests staff items={await get<RFQ[]>('admin/rfqs')} />
      )}
    </div>
  );
}
