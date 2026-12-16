import Link from 'next/link';
import { get, me } from '../../../lib/server';
import type { Application } from '@shree/contracts';
import { QuoteHistory } from '../../../components/quote-history';
export default async function History({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me()) || (await get<Application | null>('wholesale'))?.account?.status !== 'ACTIVE')
    return <Link href="/wholesale">Wholesale approval required</Link>;
  return (
    <>
      <div className="between heading">
        <h1>My quotations</h1>
        <Link className="action" href="/wholesale/quotations/new">
          New request
        </Link>
      </div>
      <QuoteHistory query={await searchParams} />
    </>
  );
}
