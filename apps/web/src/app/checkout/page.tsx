import Link from 'next/link';
import { demo, get, me } from '../../lib/server';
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
      {demo && (
        <p className="panel">
          Demo PIN 500074 · ₹50 delivery · 2–3 days · 18% synthetic tax on merchandise and delivery.
          Retail coupon DEMO10 gives 10% off merchandise.
        </p>
      )}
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
