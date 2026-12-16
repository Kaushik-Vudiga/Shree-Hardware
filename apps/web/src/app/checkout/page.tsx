import Link from 'next/link';
import { get, me } from '../../lib/server';
import type { Address } from '@shree/contracts';
import { Review } from '../../components/review';
export default async function Checkout() {
  if (!(await me()))
    return (
      <div className="panel stack">
        <h1>Review local delivery</h1>
        <Link href="/login" className="gold">
          Sign in to choose an address
        </Link>
      </div>
    );
  const addresses = await get<Address[]>('addresses');
  return (
    <>
      <h1>Delivery &amp; cart review</h1>
      {addresses.length ? (
        <Review addresses={addresses} />
      ) : (
        <Link className="action" href="/account/addresses">
          Add a delivery address
        </Link>
      )}
    </>
  );
}
