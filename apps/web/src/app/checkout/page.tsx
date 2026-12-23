import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState } from '@shree/ui';
import type { Address } from '@shree/contracts';
import { demo, get, me } from '../../lib/server';
import { Review } from '../../components/review';

export default async function Checkout() {
  const viewer = await me();
  if (!viewer)
    return (
      <div className="stack">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Cart', href: '/cart' },
            { label: 'Delivery review' },
          ]}
        />
        <EmptyState
          title="Review local delivery"
          description="Sign in to choose a saved delivery address. Items in your guest cart will be preserved."
          action={
            <div className="row">
              <Link href="/login" className="action">
                Sign in to choose an address
              </Link>
              <Link href="/cart" className="outline">
                Back to cart
              </Link>
            </div>
          }
        />
      </div>
    );

  const addresses = await get<Address[]>('addresses');
  return (
    <div className="stack">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Cart', href: '/cart' },
          { label: 'Delivery review' },
        ]}
      />
      <div className="heading checkout-heading">
        <h1>Delivery &amp; cart review</h1>
        <p className="checkout-subtitle">
          Verify your delivery address and review authoritative server-calculated totals before
          placing a test order.
        </p>
      </div>
      {demo && (
        <Alert tone="gold" title="Demonstration rules">
          Demo PIN 500074 · ₹50 delivery · 2–3 days · 18% synthetic tax on merchandise and delivery.
          Retail coupon DEMO10 gives 10% off merchandise.
        </Alert>
      )}
      {addresses.length ? (
        <Review
          addresses={addresses}
          customer={{ firstName: viewer.firstName, email: viewer.email }}
        />
      ) : (
        <EmptyState
          title="Add a delivery address"
          description="A saved delivery address and PIN code are required to check local delivery availability."
          action={
            <div className="row">
              <Link className="action" href="/account/addresses">
                Add a delivery address
              </Link>
              <Link href="/cart" className="outline">
                Back to cart
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
