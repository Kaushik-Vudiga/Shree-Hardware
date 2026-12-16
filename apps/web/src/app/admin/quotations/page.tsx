import { get, me } from '../../../lib/server';
import type { RFQ } from '@shree/contracts';
import { Requests } from '../../../components/requests';
export default async function Quotes() {
  if (!(await me())?.permissions.includes('quotations.manage'))
    return <h1>Quotation access required</h1>;
  return (
    <>
      <h1>Quotations</h1>
      <Requests staff items={await get<RFQ[]>('admin/rfqs')} />
    </>
  );
}
