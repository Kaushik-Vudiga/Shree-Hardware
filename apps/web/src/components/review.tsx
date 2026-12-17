'use client';
import { useRouter } from 'next/navigation';
import { useRef, useState } from 'react';
import type { Address, Preview } from '@shree/contracts';
import { Form, value } from './forms';
import { send } from '../lib/api';
import Link from 'next/link';
export function Review({ addresses }: { addresses: Address[] }) {
  const [preview, show] = useState<
    (Preview & { addressId: string; coupon?: string; submissionKey: string }) | null
  >(null);
  const router = useRouter();
  const revision = useRef(0);
  function reset() {
    revision.current++;
    show(null);
  }
  return (
    <div className="columns checkout-flow">
      <div className="panel stack">
        <Form
          label="Check delivery"
          run={async (f) => {
            reset();
            const version = revision.current;
            const input = {
              addressId: value(f, 'addressId'),
              coupon: value(f, 'coupon').trim() || undefined,
            };
            const result = await send<Preview>('checkout/preview', input);
            if (version === revision.current)
              show({ ...result, ...input, submissionKey: crypto.randomUUID() });
          }}
        >
          <label>
            Delivery address
            <select name="addressId" onChange={reset}>
              {addresses.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.addressLine1} · {a.pincode}
                </option>
              ))}
            </select>
          </label>
          <label>
            Coupon code (optional)
            <input name="coupon" maxLength={60} onChange={reset} />
          </label>
        </Form>
        <p>Checking does not reserve stock or place an order.</p>
        <Link href="/cart" className="gold">
          Back to cart
        </Link>
      </div>
      {preview && (
        <section className="panel stack">
          <h2>Current prices</h2>
          {preview.basket.lines.map((l) => (
            <div key={l.unitId} className="between">
              <span>
                {l.quantity} {l.unit} × {l.name}
              </span>
              <b>₹{l.total}</b>
            </div>
          ))}
          <div className="between">
            Subtotal<b>₹{preview.basket.subtotal}</b>
          </div>
          {preview.blocked && (
            <p role="status" className="gold">
              {preview.blocked}
            </p>
          )}
          {preview.blocked || !preview.digest ? (
            <p>Tax, delivery and grand total are unavailable.</p>
          ) : (
            <>
              <div className="between">
                Discount<b>−₹{preview.discount}</b>
              </div>
              <div className="between">
                Taxable merchandise<b>₹{preview.taxable}</b>
              </div>
              <div className="between">
                Delivery<b>₹{preview.fee}</b>
              </div>
              <div className="between">
                Tax<b>₹{preview.tax}</b>
              </div>
              <div className="between">
                Order total<strong className="gold">₹{preview.total}</strong>
              </div>
              <Form
                label="Place local test order"
                confirm="Reserve these items and submit a local test order? No payment will be made."
                run={async () => {
                  const { addressId, submissionKey, coupon, digest } = preview;
                  const id = await send<string>('checkout/place', {
                    addressId,
                    submissionKey,
                    coupon,
                    digest,
                  });
                  router.push('/orders/' + id + '/confirmation');
                }}
              >
                <p>Local testing only. Payments are disabled.</p>
              </Form>
            </>
          )}
        </section>
      )}
    </div>
  );
}
