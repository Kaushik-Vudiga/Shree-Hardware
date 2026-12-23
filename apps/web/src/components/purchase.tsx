'use client';
import { useId, useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Plus, ShoppingCart } from 'lucide-react';
import type { Basket, Product, Unit, Variant } from '@shree/contracts';
import { Alert, Badge, Button } from '@shree/ui';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
import { isAtMinimum, stepQuantity, validateQuantity } from '../lib/quantity';

function AddToCartForm({ variant, unit }: { variant: Variant; unit: Unit }) {
  const router = useRouter();
  const qtyId = useId();
  const hintId = useId();
  const [quantity, setQuantity] = useState(unit.minimum);
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const canBuy = !!unit.price && unit.available;
  const atMin = isAtMinimum(quantity, unit.minimum);

  function nudge(direction: 1 | -1) {
    if (!canBuy || pending) return;
    setNotice(null);
    setQuantity((prev) => stepQuantity(prev, unit.minimum, unit.step, direction));
  }

  function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!canBuy || pending) return;
    const checked = validateQuantity(quantity, unit.minimum, unit.step);
    if (!checked.ok) {
      setNotice({ tone: 'error', text: checked.message });
      return;
    }
    setNotice(null);
    setQuantity(checked.normalized);
    start(async () => {
      try {
        await send('cart/items', { unitId: unit.id, quantity: checked.normalized });
        setNotice({
          tone: 'success',
          text: 'Added. Review current prices in your cart.',
        });
        router.refresh();
      } catch (err) {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Unable to add item to cart.',
        });
      }
    });
  }

  const showConversion = unit.factor !== '1' || unit.code !== variant.base;

  return (
    <form className="stack pdp-buy-form" onSubmit={handleSubmit} noValidate>
      <div className="pdp-qty-block">
        <label htmlFor={qtyId}>
          Quantity ({unit.code})
        </label>
        <div className="pdp-qty-control">
          <button
            type="button"
            className="outline pdp-qty-step"
            aria-label="Decrease quantity"
            disabled={!canBuy || pending || atMin}
            onClick={() => nudge(-1)}
          >
            <Minus size={18} aria-hidden />
          </button>
          <input
            id={qtyId}
            name="quantity"
            type="number"
            inputMode="decimal"
            min={unit.minimum}
            step={unit.step}
            value={quantity}
            disabled={!canBuy || pending}
            aria-describedby={hintId}
            onChange={(e) => {
              setQuantity(e.target.value);
              if (notice?.tone === 'error') setNotice(null);
            }}
          />
          <button
            type="button"
            className="outline pdp-qty-step"
            aria-label="Increase quantity"
            disabled={!canBuy || pending}
            onClick={() => nudge(1)}
          >
            <Plus size={18} aria-hidden />
          </button>
        </div>
        <small id={hintId} className="pdp-qty-hint">
          Minimum {unit.minimum} {unit.code}
          {unit.step !== '1' ? ' · steps of ' + unit.step + ' ' + unit.code : ''}
          {showConversion ? ' · 1 ' + unit.code + ' = ' + unit.factor + ' ' + variant.base : ''}
        </small>
      </div>

      <Button type="submit" disabled={!canBuy || pending} loading={pending} className="pdp-atc">
        <ShoppingCart size={18} aria-hidden />
        <span>{pending ? 'Adding…' : 'Add to cart'}</span>
      </Button>

      {!canBuy && (
        <small className="pdp-disabled-reason">
          {!unit.price
            ? 'Retail price is currently unavailable for this selling unit.'
            : 'Currently out of stock for the minimum order quantity.'}
        </small>
      )}

      {notice && (
        <Alert tone={notice.tone}>
          <div className="between">
            <span>{notice.text}</span>
          </div>
        </Alert>
      )}
    </form>
  );
}

export function Purchase({ product: p, preferred }: { product: Product; preferred?: string }) {
  const initialVariant = Math.max(
    0,
    p.variants.findIndex((v) => v.units.some((u) => u.id === preferred)),
  );
  const initialUnit = Math.max(
    0,
    p.variants[initialVariant].units.findIndex((u) => u.id === preferred),
  );
  const [variantIndex, setVariantIndex] = useState(initialVariant);
  const [unitIndex, setUnitIndex] = useState(initialUnit);

  const v = p.variants[variantIndex] ?? p.variants[0];
  const u = v.units[unitIndex] ?? v.units[0];
  const showConversion = u.factor !== '1' || u.code !== v.base;

  return (
    <div className="stack pdp-info">
      <div className="pdp-header">
        <div className="pdp-eyebrow-row">
          <small className="pdp-meta">
            {p.brand ? p.brand + ' · ' : ''}
            {p.category}
          </small>
          {p.isFeatured && <Badge tone="gold">Featured</Badge>}
        </div>
        <h1>{p.name}</h1>
        <div className="pdp-id-row">
          <span className="pdp-sku">SKU: {v.sku}</span>
          <Badge tone={u.available ? 'success' : 'error'}>
            {u.available ? 'In stock' : 'Out of stock'}
          </Badge>
        </div>
        {p.description && <p className="pdp-description">{p.description}</p>}
      </div>

      <div className="pdp-price-box">
        <div className="pdp-price-line">
          <strong className="pdp-price">
            {u.price ? '₹' + u.price : 'Price unavailable'}
          </strong>
          <span className="pdp-price-unit">/ {u.code} · Retail</span>
        </div>
        <small className="pdp-price-note">Excludes tax and local delivery</small>
      </div>

      {p.variants.length > 1 ? (
        <label>
          Variant &amp; SKU
          <select
            value={variantIndex}
            onChange={(e) => {
              setVariantIndex(Number(e.target.value));
              setUnitIndex(0);
            }}
          >
            {p.variants.map((item, i) => {
              const hasStock = item.units.some((x) => x.available);
              return (
                <option key={item.id} value={i}>
                  {item.label} · {item.sku}
                  {!hasStock ? ' (Out of stock)' : ''}
                </option>
              );
            })}
          </select>
        </label>
      ) : null}

      {v.units.length > 1 ? (
        <label>
          Selling unit
          <select value={unitIndex} onChange={(e) => setUnitIndex(Number(e.target.value))}>
            {v.units.map((item, i) => (
              <option key={item.id} value={i}>
                {item.code}
                {item.factor !== '1' || item.code !== v.base
                  ? ' · ' + item.factor + ' ' + v.base
                  : ''}
                {!item.available ? ' (Out of stock)' : ''}
              </option>
            ))}
          </select>
        </label>
      ) : (
        <div className="pdp-unit-summary">
          <span>Selling unit</span>
          <strong>
            {u.code}
            {showConversion ? ' (' + u.factor + ' ' + v.base + ')' : ''}
          </strong>
        </div>
      )}

      {u.tiers.length > 0 ? (
        <section className="pdp-tiers" aria-label="Wholesale pricing tiers">
          <h2>Wholesale pricing ({u.code})</h2>
          <p className="pdp-tiers-note">
            Authorized trade pricing for your approved wholesale account. Excludes tax and delivery.
          </p>
          <table className="pdp-tiers-table">
            <thead>
              <tr>
                <th scope="col">Quantity ({u.code})</th>
                <th scope="col">Unit price</th>
              </tr>
            </thead>
            <tbody>
              {u.tiers.map((t) => (
                <tr key={t.minimum}>
                  <td>
                    From {t.minimum}
                    {t.maximum ? ' to under ' + t.maximum : ' and above'}
                  </td>
                  <td>₹{t.price}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ) : (
        <p className="pdp-wholesale-note">
          Buying in bulk?{' '}
          <Link href="/wholesale" className="gold">
            Explore wholesale accounts
          </Link>
          .
        </p>
      )}

      <AddToCartForm key={u.id} variant={v} unit={u} />

      <div className="pdp-cart-row">
        <Link href="/cart" className="gold row">
          View cart →
        </Link>
      </div>

      {v.specs.length > 0 && (
        <section className="pdp-specs" aria-label="Specifications">
          <h2>Specifications</h2>
          <dl className="pdp-spec-list">
            {v.specs.map((s) => (
              <div className="pdp-spec-row" key={s.name}>
                <dt>{s.name}</dt>
                <dd>{s.value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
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
