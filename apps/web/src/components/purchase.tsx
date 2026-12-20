'use client';
import { useState } from 'react';
import type { Product, Basket } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
import Link from 'next/link';
export function Purchase({ product: p, preferred }: { product: Product; preferred?: string }) {
  const initial = Math.max(
    0,
    p.variants.findIndex((v) => v.units.some((u) => u.id === preferred)),
  );
  const [variant, select] = useState(initial),
    [unit, choose] = useState(
      Math.max(
        0,
        p.variants[initial].units.findIndex((u) => u.id === preferred),
      ),
    );
  const v = p.variants[variant],
    u = v.units[unit];
  return (
    <div className="stack">
      <div>
        <small>{p.category}</small>
        <h1>{p.name}</h1>
        <p>{p.description}</p>
      </div>
      <label>
        Variant &amp; SKU
        <select
          value={variant}
          onChange={(e) => {
            select(+e.target.value);
            choose(0);
          }}
        >
          {p.variants.map((v, i) => (
            <option key={v.id} value={i}>
              {v.label} · {v.sku}
            </option>
          ))}
        </select>
      </label>
      {v.specs.map((s) => (
        <div className="between" key={s.name}>
          <span>{s.name}</span>
          {s.value}
        </div>
      ))}
      <label>
        Selling unit
        <select value={unit} onChange={(e) => choose(+e.target.value)}>
          {v.units.map((u, i) => (
            <option key={u.id} value={i}>
              {u.code} · {u.factor} {v.base}
            </option>
          ))}
        </select>
      </label>
      <div>
        <h2>
          {u.price ? '₹' + u.price : 'Price unavailable'} <small>/ {u.code} · Retail</small>
        </h2>
        <p>Before tax and delivery</p>
      </div>
      {u.tiers.map((t) => (
        <p key={t.minimum}>
          Wholesale from {t.minimum}
          {t.maximum ? ' to under ' + t.maximum : ''} {u.code} · ₹{t.price} each
        </p>
      ))}
      <p className={u.available ? 'success' : ''}>{u.available ? 'In stock' : 'Out of stock'}</p>
      <Form
        key={u.id}
        label="Add to cart"
        disabled={!u.price || !u.available}
        success="Added. Review current prices in your cart."
        run={(f) => send('cart/items', { unitId: u.id, quantity: value(f, 'quantity') })}
      >
        <Field
          name="quantity"
          label="Quantity"
          type="number"
          min={u.minimum}
          defaultValue={u.minimum}
          step={u.step}
        />
      </Form>
      <Link href="/cart" className="gold">
        View cart →
      </Link>
    </div>
  );
}
export function CartLines({ basket }: { basket: Basket }) {
  return (
    <div className="stack">
      {basket.lines.map((l) => (
        <section key={l.unitId} className="panel cartline">
          <div>
            <h3>{l.name}</h3>
            <p>
              {l.sku} · {l.price ? '₹' + l.price : 'Unavailable'} / {l.unit}
            </p>
            {l.warning && (
              <p role="alert" className="error">
                {l.warning}
              </p>
            )}
          </div>
          <Form
            key={l.quantity}
            label="Update"
            secondary
            run={(f) =>
              send('cart/items', { unitId: l.unitId, quantity: value(f, 'quantity') }, 'PATCH')
            }
          >
            <Field
              label="Quantity"
              name="quantity"
              type="number"
              min="0.000001"
              step="any"
              defaultValue={l.quantity}
            />
          </Form>
          <b>{l.total ? '₹' + l.total : '—'}</b>
          <Form
            label="Remove"
            secondary
            confirm={'Remove ' + l.name + '?'}
            run={() => send('cart/items/' + l.unitId, {}, 'DELETE')}
          />
        </section>
      ))}
      <Form
        label="Clear cart"
        secondary
        confirm="Remove all items from your cart?"
        run={() => send('cart', {}, 'DELETE')}
      />
    </div>
  );
}
