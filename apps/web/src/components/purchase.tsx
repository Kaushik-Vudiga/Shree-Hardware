'use client';
import { useId, useState, useTransition, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Minus, Package, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import type { Basket, Product, Unit, Variant } from '@shree/contracts';
import { Alert, Badge, Button } from '@shree/ui';
import { ConfirmDialog } from '@shree/ui/client';
import { send } from '../lib/api';
import { formatMoney, isAtMinimum, stepQuantity, validateQuantity } from '../lib/quantity';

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

function CartLineRow({ line: l }: { line: Basket['lines'][number] }) {
  const router = useRouter();
  const qtyId = useId();
  const [qty, setQty] = useState(l.quantity);
  const [pending, start] = useTransition();
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const unchanged = qty.trim() === l.quantity;
  const atMin = isAtMinimum(qty, '1');

  function nudge(direction: 1 | -1) {
    if (pending) return;
    setNotice(null);
    setQty((prev) => stepQuantity(prev, '1', '1', direction));
  }

  function updateQuantity(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (pending) return;
    const trimmed = qty.trim();
    if (!/^(0|[1-9]\d{0,10})(\.\d{1,6})?$/.test(trimmed) || /^0(\.0{1,6})?$/.test(trimmed)) {
      setNotice({ tone: 'error', text: 'Enter a positive quantity (up to 6 decimal places).' });
      return;
    }
    setNotice(null);
    start(async () => {
      try {
        await send('cart/items', { unitId: l.unitId, quantity: trimmed }, 'PATCH');
        setNotice({ tone: 'success', text: 'Quantity updated.' });
        router.refresh();
      } catch (err) {
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Unable to update quantity.',
        });
      }
    });
  }

  function removeLine() {
    if (pending) return;
    setNotice(null);
    start(async () => {
      try {
        await send('cart/items/' + l.unitId, {}, 'DELETE');
        setConfirmRemove(false);
        router.refresh();
      } catch (err) {
        setConfirmRemove(false);
        setNotice({
          tone: 'error',
          text: err instanceof Error ? err.message : 'Unable to remove item.',
        });
      }
    });
  }

  return (
    <article className="panel cart-item">
      <div className="cart-item-top">
        <div className="cart-item-thumb" aria-hidden="true">
          <Package size={24} strokeWidth={1.5} />
        </div>
        <div className="cart-item-meta">
          <h3>{l.name}</h3>
          <small className="cart-item-sku">
            {l.sku} · {l.price ? '₹' + formatMoney(l.price) : 'Price unavailable'} / {l.unit}
          </small>
          {l.warning && <Alert tone="error">{l.warning}</Alert>}
        </div>
        <div className="cart-item-total">
          <small>Line total</small>
          <b>{l.total ? '₹' + formatMoney(l.total) : '—'}</b>
        </div>
      </div>

      <div className="cart-item-controls">
        <form className="cart-qty-form" onSubmit={updateQuantity} noValidate>
          <label htmlFor={qtyId} className="sr-only">
            Quantity for {l.name} ({l.unit})
          </label>
          <div className="cart-qty-stepper">
            <button
              type="button"
              className="outline pdp-qty-step"
              aria-label={'Decrease quantity for ' + l.name}
              disabled={pending || atMin}
              onClick={() => nudge(-1)}
            >
              <Minus size={16} aria-hidden />
            </button>
            <input
              id={qtyId}
              name="quantity"
              type="number"
              inputMode="decimal"
              min="0.000001"
              step="any"
              value={qty}
              disabled={pending}
              onChange={(e) => {
                setQty(e.target.value);
                if (notice) setNotice(null);
              }}
            />
            <button
              type="button"
              className="outline pdp-qty-step"
              aria-label={'Increase quantity for ' + l.name}
              disabled={pending}
              onClick={() => nudge(1)}
            >
              <Plus size={16} aria-hidden />
            </button>
          </div>
          <Button
            type="submit"
            variant="secondary"
            disabled={pending || unchanged}
            loading={pending}
          >
            {pending ? 'Working…' : 'Update'}
          </Button>
        </form>

        <Button
          type="button"
          variant="ghost"
          className="cart-remove-btn"
          disabled={pending}
          onClick={() => setConfirmRemove(true)}
        >
          <Trash2 size={16} aria-hidden />
          <span>Remove</span>
        </Button>
      </div>

      {notice && <Alert tone={notice.tone}>{notice.text}</Alert>}

      <ConfirmDialog
        open={confirmRemove}
        title="Remove item"
        description={'Remove ' + l.name + ' (' + l.unit + ') from your cart?'}
        confirmLabel="Remove"
        tone="danger"
        pending={pending}
        onCancel={() => {
          if (!pending) setConfirmRemove(false);
        }}
        onConfirm={removeLine}
      />
    </article>
  );
}

export function CartLines({ basket }: { basket: Basket }) {
  const router = useRouter();
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, startClear] = useTransition();
  const [clearError, setClearError] = useState('');

  function clearCart() {
    if (clearing) return;
    setClearError('');
    startClear(async () => {
      try {
        await send('cart', {}, 'DELETE');
        setConfirmClear(false);
        router.refresh();
      } catch (err) {
        setConfirmClear(false);
        setClearError(err instanceof Error ? err.message : 'Unable to clear cart.');
      }
    });
  }

  return (
    <div className="stack">
      {basket.lines.map((l) => (
        <CartLineRow key={l.unitId + ':' + l.quantity + ':' + (l.total ?? '')} line={l} />
      ))}
      <div className="cart-clear-row">
        <Button
          type="button"
          variant="secondary"
          disabled={clearing}
          onClick={() => setConfirmClear(true)}
        >
          Clear cart
        </Button>
      </div>
      {clearError && <Alert tone="error">{clearError}</Alert>}
      <ConfirmDialog
        open={confirmClear}
        title="Clear cart"
        description="Remove all items from your cart?"
        confirmLabel="Clear cart"
        tone="danger"
        pending={clearing}
        onCancel={() => {
          if (!clearing) setConfirmClear(false);
        }}
        onConfirm={clearCart}
      />
    </div>
  );
}
