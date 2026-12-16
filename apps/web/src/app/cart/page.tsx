import { CartLines } from '../../components/purchase';
import { Heading, Empty } from '../../components/shell';
import { get } from '../../lib/server';
import type { Basket } from '@shree/contracts';
import { Button } from '@shree/ui';
import Link from 'next/link';
export default async function Cart() {
  const basket = await get<Basket>('cart');
  return (
    <>
      <Heading title={'Your cart (' + basket.lines.length + ')'}>
        <Link href="/search" className="gold">
          Keep shopping
        </Link>
      </Heading>
      {!basket.lines.length ? (
        <Empty href="/search" action="Explore products">
          Your cart is empty
        </Empty>
      ) : (
        <div className="split">
          <CartLines basket={basket} />
          <aside className="panel stack">
            <h2>Order summary</h2>
            <div className="between">
              Subtotal <strong>{basket.subtotal ? '₹' + basket.subtotal : 'Review items'}</strong>
            </div>
            <p>Review current prices. Items are not reserved.</p>
            <Link className="outline" href="/checkout">
              Review delivery
            </Link>
            <Button disabled>Checkout unavailable</Button>
            <p>Tax and local delivery rules are awaiting confirmation.</p>
          </aside>
        </div>
      )}
    </>
  );
}
