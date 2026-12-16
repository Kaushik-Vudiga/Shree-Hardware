import { notFound, redirect } from 'next/navigation';
import { get, me } from '../../../../lib/server';
import { id, type Application, type RFQ } from '@shree/contracts';
import { Requests } from '../../../../components/requests';
import Link from 'next/link';
export default async function Detail({ params }: { params: Promise<{ id: string }> }) {
  if (!(await me())) redirect('/login');
  const key = id.safeParse((await params).id);
  if (!key.success || (await get<Application | null>('wholesale'))?.account?.status !== 'ACTIVE')
    notFound();
  const r = await get<RFQ | null>('rfqs/' + key.data);
  if (!r) notFound();
  return (
    <div className="stack">
      <Link className="gold" href="/wholesale">
        ← Wholesale
      </Link>
      <h1>Quotation history</h1>
      <Requests detail items={[r]} />
    </div>
  );
}
