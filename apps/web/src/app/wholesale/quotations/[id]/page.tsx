import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { Breadcrumbs } from '@shree/ui';
import { id, type Application, type RFQ } from '@shree/contracts';
import { get, me } from '../../../../lib/server';
import { Requests } from '../../../../components/requests';

export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())) redirect('/login');
  const key = id.safeParse((await params).id);
  if (!key.success || (await get<Application | null>('wholesale'))?.account?.status !== 'ACTIVE')
    notFound();
  const r = await get<RFQ | null>('rfqs/' + key.data);
  if (!r) notFound();
  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Wholesale', href: '/wholesale' },
          { label: 'My quotations', href: '/wholesale/quotations' },
          { label: 'Quotation history' },
        ]}
      />
      <div className="between heading account-heading">
        <div>
          <h1>Quotation history</h1>
          <small className="confirm-ref">{r.requestNumber}</small>
        </div>
        <div className="row">
          <Link className="outline" href="/wholesale/quotations">
            My quotations
          </Link>
          <Link className="gold" href="/wholesale">
            ← Wholesale
          </Link>
        </div>
      </div>
      <Requests detail items={[r]} />
    </div>
  );
}
