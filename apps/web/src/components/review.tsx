'use client';
import { useState } from 'react';
import type { Address, Preview } from '@shree/contracts';
import { Form, value } from './forms';
import { send } from '../lib/api';
import Link from 'next/link';
export function Review({ addresses }: { addresses: Address[] }) {
  const [preview, show] = useState<Preview | null>(null);
  return (
    <div className="columns">
      <div className="panel stack">
        <Form
          label="Check delivery"
          run={async (f) => {
            show(null);
            show(await send<Preview>('checkout/preview', { addressId: value(f, 'addressId') }));
          }}
        >
          <label>
            Delivery address
            <select name="addressId" onChange={() => show(null)}>
              {addresses.map((a) => (
                <option value={a.id} key={a.id}>
                  {a.addressLine1} · {a.pincode}
                </option>
              ))}
            </select>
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
          <p>Tax, delivery and grand total are unavailable.</p>
        </section>
      )}
    </div>
  );
}
