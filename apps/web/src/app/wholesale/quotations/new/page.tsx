import Link from 'next/link';
import { Alert, Breadcrumbs, EmptyState } from '@shree/ui';
import type { Application, Address, Basket } from '@shree/contracts';
import { get, me } from '../../../../lib/server';
import { Composer } from '../../../../components/composer';

export default async function NewRequest() {
  const user = await me();
  const app = user ? await get<Application | null>('wholesale') : null;
  if (!user || app?.account?.status !== 'ACTIVE') {
    return (
      <div className="stack">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Wholesale', href: '/wholesale' },
            { label: 'My quotations', href: '/wholesale/quotations' },
            { label: 'New request' },
          ]}
        />
        <EmptyState
          title="Wholesale approval required"
          description="Only active approved wholesale accounts can submit quotation requests."
          action={
            <Link className="action" href="/wholesale">
              Wholesale approval required
            </Link>
          }
        />
      </div>
    );
  }

  const addresses = await get<Address[]>('addresses');
  if (!addresses.length) {
    return (
      <div className="stack">
        <Breadcrumbs
          items={[
            { label: 'Home', href: '/' },
            { label: 'Wholesale', href: '/wholesale' },
            { label: 'My quotations', href: '/wholesale/quotations' },
            { label: 'New request' },
          ]}
        />
        <EmptyState
          title="Add a delivery address first"
          description="A saved local delivery address is required before submitting a quotation request."
          action={
            <Link className="action" href="/account/addresses">
              Add a delivery address first
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <section className="stack rfq-composer">
      <Breadcrumbs
        items={[
          { label: 'Home', href: '/' },
          { label: 'Wholesale', href: '/wholesale' },
          { label: 'My quotations', href: '/wholesale/quotations' },
          { label: 'New request' },
        ]}
      />
      <div className="between heading account-heading">
        <h1>Request a quotation</h1>
        <Link href="/wholesale/quotations" className="gold">
          My quotations
        </Link>
      </div>
      <Alert tone="info">
        Start with your cart or search for selling units. Changes here leave your cart unchanged.
        Submitting a request does not place an order or reserve stock.
      </Alert>
      <Composer addresses={addresses} basket={await get<Basket>('cart')} />
    </section>
  );
}
