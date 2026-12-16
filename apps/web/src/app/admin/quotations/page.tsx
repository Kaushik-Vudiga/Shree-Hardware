import { me } from '../../../lib/server';
import { QuoteHistory } from '../../../components/quote-history';
export default async function Quotes({
  searchParams,
}: {
  searchParams: Promise<Record<string, string>>;
}) {
  if (!(await me())?.permissions.includes('quotations.manage'))
    return <h1>Quotation access required</h1>;
  return (
    <>
      <h1>Quotations</h1>
      <QuoteHistory staff query={await searchParams} />
    </>
  );
}
