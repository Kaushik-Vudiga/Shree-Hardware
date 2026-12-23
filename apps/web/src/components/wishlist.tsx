'use client';
import type { Product } from '@shree/contracts';
import { useState } from 'react';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
export function SaveProduct({ product: p }: { product: Product }) {
  return (
    <Form
      secondary
      key={String(p.saved)}
      label={p.saved ? 'Remove from wishlist' : 'Save to wishlist'}
      run={() => send('wishlist/' + p.id, {}, p.saved ? 'DELETE' : 'POST')}
    />
  );
}
export function SavedItem({ product: p }: { product: Product }) {
  const options = p.variants.flatMap((v) => v.units.map((u) => ({ ...u, sku: v.sku })));
  const [selected, choose] = useState(options[0].id);
  const u = options.find((item) => item.id === selected) ?? options[0];
  return (
    <>
      <div className="stack">
        <label>
          SKU and unit
          <select value={u.id} onChange={(e) => choose(e.target.value)}>
            {options.map((item) => (
              <option key={item.id} value={item.id}>
                {item.sku} · {item.code}
              </option>
            ))}
          </select>
        </label>
        <strong>{u.price ? 'Retail ₹' + u.price + ' / ' + u.code : 'Price unavailable'}</strong>
        <span className={u.available ? 'success' : ''}>
          {u.available ? 'In stock' : 'Out of stock'}
        </span>
      </div>
      <Form
        key={u.id}
        label="Add to cart"
        disabled={!u.available || !u.price}
        success="Added. Review current prices in your cart."
        run={(f) => send('cart/items', { unitId: u.id, quantity: value(f, 'quantity') })}
      >
        <Field
          name="quantity"
          label="Quantity"
          type="number"
          min={u.minimum}
          step={u.step}
          defaultValue={u.minimum}
        />
      </Form>
      <SaveProduct product={p} />
    </>
  );
}
