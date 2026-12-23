import Link from 'next/link';
import { Lock } from 'lucide-react';
import { Alert, Breadcrumbs, Button, EmptyState } from '@shree/ui';
import type { Basket } from '@shree/contracts';
import { get } from '../../lib/server';
import { formatMoney } from '../../lib/quantity';
import { CartLines } from '../../components/purchase';

export default async function Cart() {
  const basket = await get<Basket>('cart');
  const flagged = basket.lines.filter((l) => !!l.warning).length;
  return (
    <div className="stack">
      <Breadcrumbs items={[{ label: 'Home', href: '/' }, { label: 'Cart' }]} />
      <div className="between heading cart-heading">
        <h1>
          Your cart <small>({basket.lines.length})</small>
        </h1>
        <Link href="/search" className="gold">
          Keep shopping
        </Link>
      </div>
      {!basket.lines.length ? (
        <EmptyState
          title="Your cart is empty"
          description="Browse tools and building materials to add items for local delivery."
          action={
            <Link href="/search" className="action">
              Explore products
            </Link>
          }
        />
      ) : (
        <div className="split cart-layout">
          <CartLines basket={basket} />
          <aside className="panel stack cart-summary" aria-label="Order summary">
            <h2>Order summary</h2>
            {flagged > 0 && (
              <Alert tone="error" title="Review cart items">
                {flagged} {flagged === 1 ? 'item needs' : 'items need'} attention before you can
                continue.
              </Alert>
            )}
            <dl className="summary-list">
              <div className="summary-row">
                <dt>
                  Subtotal ({basket.lines.length} {basket.lines.length === 1 ? 'line' : 'lines'})
                </dt>
                <dd className="summary-amount">
                  {basket.subtotal ? '₹' + formatMoney(basket.subtotal) : 'Review items'}
                </dd>
              </div>
              <div className="summary-row">
                <dt>Discount</dt>
                <dd className="summary-muted">Checked at delivery review</dd>
              </div>
              <div className="summary-row">
                <dt>Local delivery</dt>
                <dd className="summary-muted">Calculated by PIN code</dd>
              </div>
              <div className="summary-row">
                <dt>Tax</dt>
                <dd className="summary-muted">Calculated at delivery review</dd>
              </div>
            </dl>
            <p className="summary-note">
              Server pricing is rechecked at delivery review. Cart items are not reserved.
            </p>
            <Link className="outline cart-review-btn" href="/checkout">
              Review delivery
            </Link>
            <Button disabled className="cart-disabled-btn">
              <Lock size={16} aria-hidden />
              <span>Checkout unavailable</span>
            </Button>
            <small className="summary-note">
              Tax, local delivery and payment rules are awaiting owner confirmation.
            </small>
          </aside>
        </div>
      )}
    </div>
  );
}
