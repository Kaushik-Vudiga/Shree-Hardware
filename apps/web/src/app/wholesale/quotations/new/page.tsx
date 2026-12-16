import Link from 'next/link';
import { get, me } from '../../../../lib/server';
import type { Application, Address, Basket } from '@shree/contracts';
import { Composer } from '../../../../components/composer';
export default async function NewRequest() {
  if (!(await me()) || (await get<Application | null>('wholesale'))?.account?.status !== 'ACTIVE')
    return <Link href="/wholesale">Wholesale approval required</Link>;
  const addresses = await get<Address[]>('addresses');
  if (!addresses.length) return <Link href="/account/addresses">Add a delivery address first</Link>;
  return (
    <section className="stack rfq-composer">
      <Link href="/wholesale/quotations" className="gold">
        My quotations
      </Link>
      <h1>Request a quotation</h1>
      <p>
        Start with your cart or search for selling units. Changes here leave your cart unchanged.
        Submitting a request does not reserve stock.
      </p>
      <Composer addresses={addresses} basket={await get<Basket>('cart')} />
    </section>
  );
}
