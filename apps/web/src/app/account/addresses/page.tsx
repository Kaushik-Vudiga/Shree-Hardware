import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Alert, Badge, Breadcrumbs, EmptyState } from '@shree/ui';
import type { Address, Delivery } from '@shree/contracts';
import { get, me } from '../../../lib/server';
import { formatMoney } from '../../../lib/quantity';
import { AddressDefaults, AddressForm } from '../../../components/customer';

async function Coverage({ pin }: { pin: string }) {
  let data: Delivery | null = null;
  try {
    data = await get<Delivery>('delivery/' + encodeURIComponent(pin));
  } catch {
    data = null;
  }
  if (!data) {
    return (
      <Alert tone="error">
        Unable to check delivery coverage for PIN {pin} right now.
      </Alert>
    );
  }
  if (data.status === 'UNCONFIGURED') {
    return <Alert tone="info">Delivery coverage not configured.</Alert>;
  }
  if (data.status === 'OUTSIDE') {
    return <Alert tone="warning">Outside current delivery coverage.</Alert>;
  }
  return (
    <Alert tone="success">
      Covered PIN · Base delivery fee ₹{data.fee ? formatMoney(data.fee) : '0.00'} before
      adjustments.
    </Alert>
  );
}

export default async function Addresses() {
  if (!(await me())) redirect('/login');
  const list = await get<Address[]>('addresses');

  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Account', href: '/account' },
          { label: 'Saved addresses' },
        ]}
      />
      <div className="between heading account-heading">
        <div>
          <h1>Saved addresses</h1>
          <small className="summary-note">
            Use synthetic test details only. Delivery coverage reflects active server zones.
          </small>
        </div>
        <Link className="gold" href="/account">
          ← Account
        </Link>
      </div>

      <AddressForm />

      {list.length === 0 ? (
        <EmptyState
          title="No saved addresses"
          description="Add a local delivery address and PIN code to check delivery availability at checkout."
        />
      ) : (
        <div className="account-address-grid">
          {list.map((a) => (
            <article key={a.id} className="panel stack account-address-card">
              <div className="between account-address-head">
                <h2>{a.recipientName}</h2>
                <Badge tone="neutral">PIN {a.pincode}</Badge>
              </div>
              <p className="account-address-lines">
                {a.addressLine1}
                <br />
                {a.city}, {a.state} ({a.stateCode}) · {a.pincode}
                <br />
                {a.phone}
              </p>
              <Coverage pin={a.pincode} />
              <AddressDefaults item={a} />
              <AddressForm address={a} />
            </article>
          ))}
        </div>
      )}

      <div className="row">
        <Link className="gold" href="/wholesale">
          Wholesale applications →
        </Link>
      </div>
    </div>
  );
}
