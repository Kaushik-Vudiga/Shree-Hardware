import { get, me } from '../../../lib/server';
import { redirect } from 'next/navigation';
import { AddressDefaults, AddressForm } from '../../../components/customer';
import type { Address, Delivery } from '@shree/contracts';
import Link from 'next/link';
async function Coverage({ pin }: { pin: string }) {
  const data = await get<Delivery>('delivery/' + encodeURIComponent(pin));
  return (
    <p>
      {data.status === 'UNCONFIGURED'
        ? 'Delivery coverage not configured.'
        : data.status === 'OUTSIDE'
          ? 'Outside current delivery coverage.'
          : 'Covered PIN · Base delivery fee ₹' + data.fee + ' before adjustments.'}
    </p>
  );
}
export default async function Addresses() {
  if (!(await me())) redirect('/login');
  const list = await get<Address[]>('addresses');
  return (
    <div className="stack">
      <Link className="gold" href="/account">
        ← Account
      </Link>
      <h1>Saved addresses</h1>
      <p>Use synthetic test details only.</p>
      <AddressForm />
      {list.length === 0 && <p>No saved addresses.</p>}
      <div className="cards">
        {list.map((a) => (
          <article key={a.id} className="panel stack">
            <h3>{a.recipientName}</h3>
            <p>
              {a.addressLine1}, {a.city}, {a.state} {a.pincode}
            </p>
            <p>{a.phone}</p>
            <Coverage pin={a.pincode} />
            <AddressDefaults item={a} />
            <AddressForm address={a} />
          </article>
        ))}
      </div>
      <Link className="gold" href="/wholesale">
        Wholesale applications →
      </Link>
    </div>
  );
}
