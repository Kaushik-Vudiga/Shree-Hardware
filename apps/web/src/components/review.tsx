'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, useTransition } from 'react';
import { MapPin, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import type { Address, Preview } from '@shree/contracts';
import { Alert, Badge, Button } from '@shree/ui';
import { ConfirmDialog } from '@shree/ui/client';
import { send } from '../lib/api';
import { formatMoney } from '../lib/quantity';

type PreviewState = Preview & {
  addressId: string;
  coupon?: string;
  submissionKey: string;
};

export function Review({
  addresses,
  customer,
}: {
  addresses: Address[];
  customer: { firstName: string; email: string };
}) {
  const defaultAddressId =
    addresses.find((a) => a.isDefaultShipping)?.id ?? addresses[0]?.id ?? '';
  const [selectedAddressId, setSelectedAddressId] = useState(defaultAddressId);
  const [couponInput, setCouponInput] = useState('');
  const [preview, setPreview] = useState<PreviewState | null>(null);
  const [stale, setStale] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [checking, startCheck] = useTransition();
  const [placing, startPlace] = useTransition();
  const [notice, setNotice] = useState<{ tone: 'error' | 'info'; text: string } | null>(null);
  const router = useRouter();
  const revision = useRef(0);

  const selectedAddress = addresses.find((a) => a.id === selectedAddressId) ?? addresses[0];

  function invalidate() {
    revision.current++;
    setPreview(null);
    setStale(false);
    setConfirmOpen(false);
    setNotice(null);
  }

  function runPreview(addressId: string, rawCoupon: string) {
    if (checking || placing) return;
    invalidate();
    const version = revision.current;
    const trimmed = rawCoupon.trim();
    const input = {
      addressId,
      coupon: trimmed ? trimmed.toUpperCase() : undefined,
    };
    startCheck(async () => {
      try {
        const result = await send<Preview>('checkout/preview', input);
        if (version === revision.current) {
          setPreview({ ...result, ...input, submissionKey: crypto.randomUUID() });
        }
      } catch (err) {
        if (version === revision.current) {
          setNotice({
            tone: 'error',
            text:
              err instanceof Error
                ? err.message
                : 'Unable to check delivery and pricing right now.',
          });
        }
      }
    });
  }

  function submitOrder() {
    if (!preview || !preview.digest || preview.blocked || stale || placing) return;
    setNotice(null);
    startPlace(async () => {
      try {
        const { addressId, submissionKey, coupon, digest } = preview;
        const orderId = await send<string>('checkout/place', {
          addressId,
          submissionKey,
          coupon,
          digest,
        });
        setConfirmOpen(false);
        router.push('/orders/' + orderId + '/confirmation');
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Unable to place your order. Please try again.';
        setConfirmOpen(false);
        if (/updated prices|cart|stock|changed|coupon|reused/i.test(msg)) {
          setStale(true);
        }
        setNotice({ tone: 'error', text: msg });
      }
    });
  }

  const isZeroTotal =
    preview?.total !== null &&
    preview?.total !== undefined &&
    /^0(\.0{1,2})?$/.test(preview.total.trim());
  const canPlace = !!preview && !preview.blocked && !!preview.digest && !stale && !checking && !placing;

  return (
    <div className="columns checkout-flow">
      <div className="stack">
        <section className="panel stack" aria-label="Account details">
          <div className="checkout-step-head">
            <UserCheck size={18} aria-hidden className="gold" />
            <h2>1. Customer account</h2>
            <Badge tone="neutral">Known</Badge>
          </div>
          <dl className="summary-list">
            <div className="summary-row">
              <dt>Name</dt>
              <dd>{customer.firstName}</dd>
            </div>
            <div className="summary-row">
              <dt>Email</dt>
              <dd className="checkout-email">{customer.email}</dd>
            </div>
          </dl>
        </section>

        <section className="panel stack" aria-label="Delivery address and coupon">
          <div className="checkout-step-head">
            <MapPin size={18} aria-hidden className="gold" />
            <h2>2. Delivery details</h2>
            <Badge tone="gold">Required</Badge>
          </div>
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              runPreview(selectedAddressId, couponInput);
            }}
          >
            <label>
              Delivery address
              <select
                name="addressId"
                value={selectedAddressId}
                disabled={checking || placing}
                onChange={(e) => {
                  setSelectedAddressId(e.target.value);
                  invalidate();
                }}
              >
                {addresses.map((a) => (
                  <option value={a.id} key={a.id}>
                    {a.addressLine1} · {a.pincode}
                    {a.isDefaultShipping ? ' (Default)' : ''}
                  </option>
                ))}
              </select>
            </label>

            {selectedAddress && (
              <div className="checkout-address-card">
                <div className="between">
                  <strong>{selectedAddress.recipientName}</strong>
                  <Badge tone="neutral">PIN {selectedAddress.pincode}</Badge>
                </div>
                <p>
                  {selectedAddress.addressLine1}, {selectedAddress.city}, {selectedAddress.state} (
                  {selectedAddress.stateCode}) · {selectedAddress.phone}
                </p>
                <Link href="/account/addresses" className="gold checkout-inline-link">
                  Manage saved addresses
                </Link>
              </div>
            )}

            <label>
              Coupon code (optional)
              <input
                name="coupon"
                maxLength={60}
                value={couponInput}
                disabled={checking || placing}
                placeholder="Enter code if available"
                onChange={(e) => {
                  setCouponInput(e.target.value);
                  invalidate();
                }}
              />
            </label>

            <Button type="submit" disabled={checking || placing} loading={checking}>
              {checking ? 'Checking delivery…' : 'Check delivery'}
            </Button>
          </form>

          <small className="summary-note">
            Checking delivery validates PIN coverage and current prices without reserving stock or
            placing an order.
          </small>

          {notice && !preview && (
            <Alert tone="error" title="Unable to check delivery">
              {notice.text}
            </Alert>
          )}

          <Link href="/cart" className="gold">
            Back to cart
          </Link>
        </section>
      </div>

      <section className="panel stack checkout-review-panel" aria-label="Order review">
        <div className="checkout-step-head">
          <ShieldCheck size={18} aria-hidden className="gold" />
          <h2>3. Current prices &amp; review</h2>
        </div>

        {!preview ? (
          <div className="checkout-placeholder">
            <p>
              Select your delivery address and choose <strong>Check delivery</strong> to load
              authoritative server-calculated prices, tax, delivery charges, and stock availability.
            </p>
          </div>
        ) : (
          <div className="stack">
            {stale && notice && (
              <Alert tone="error" title="Prices or cart changed — review required">
                <div className="stack">
                  <p>{notice.text}</p>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={checking || placing}
                    loading={checking}
                    onClick={() => runPreview(preview.addressId, preview.coupon ?? '')}
                  >
                    <RefreshCw size={16} aria-hidden />
                    <span>Refresh prices &amp; delivery</span>
                  </Button>
                </div>
              </Alert>
            )}

            {!stale && notice && (
              <Alert tone="error" title="Order not placed">
                {notice.text}
              </Alert>
            )}

            <ul className="checkout-lines" role="list">
              {preview.basket.lines.map((l) => (
                <li key={l.unitId} className="checkout-line">
                  <div>
                    <strong>{l.name}</strong>
                    <small>
                      {l.quantity} {l.unit} · {l.sku}
                    </small>
                  </div>
                  <b>{l.total ? '₹' + formatMoney(l.total) : '—'}</b>
                </li>
              ))}
            </ul>

            <dl className="summary-list">
              <div className="summary-row">
                <dt>Subtotal</dt>
                <dd className="summary-amount">
                  {preview.basket.subtotal ? '₹' + formatMoney(preview.basket.subtotal) : '—'}
                </dd>
              </div>
              {preview.blocked || !preview.digest ? (
                <>
                  <div className="summary-row">
                    <dt>Local delivery</dt>
                    <dd className="summary-muted">Unavailable</dd>
                  </div>
                  <div className="summary-row">
                    <dt>Tax</dt>
                    <dd className="summary-muted">Unavailable</dd>
                  </div>
                </>
              ) : (
                <>
                  <div className="summary-row">
                    <dt>
                      Discount
                      {preview.coupon ? ' (' + preview.coupon + ')' : ''}
                    </dt>
                    <dd className="summary-amount">
                      −₹{preview.discount ? formatMoney(preview.discount) : '0.00'}
                    </dd>
                  </div>
                  <div className="summary-row">
                    <dt>Taxable merchandise</dt>
                    <dd className="summary-amount">
                      ₹{preview.taxable ? formatMoney(preview.taxable) : '0.00'}
                    </dd>
                  </div>
                  <div className="summary-row">
                    <dt>Delivery</dt>
                    <dd className="summary-amount">
                      ₹{preview.fee ? formatMoney(preview.fee) : '0.00'}
                    </dd>
                  </div>
                  <div className="summary-row">
                    <dt>Tax</dt>
                    <dd className="summary-amount">
                      ₹{preview.tax ? formatMoney(preview.tax) : '0.00'}
                    </dd>
                  </div>
                  <div className="summary-row summary-total">
                    <dt>Order total</dt>
                    <dd className="summary-amount gold">
                      ₹{preview.total ? formatMoney(preview.total) : '0.00'}
                    </dd>
                  </div>
                </>
              )}
            </dl>

            {preview.blocked && (
              <Alert
                tone={preview.delivery.status === 'OUTSIDE' ? 'error' : 'warning'}
                title={
                  preview.delivery.status === 'OUTSIDE'
                    ? 'Outside delivery area'
                    : preview.delivery.status === 'UNCONFIGURED'
                      ? 'Delivery not configured'
                      : 'Checkout blocked'
                }
              >
                {preview.blocked}
              </Alert>
            )}

            {preview.blocked || !preview.digest ? (
              <small className="summary-note">
                Tax, delivery and grand total are unavailable until delivery and settlement rules
                are active.
              </small>
            ) : (
              <>
                <Alert tone={isZeroTotal ? 'info' : 'gold'}>
                  {isZeroTotal
                    ? 'No payment is required for this ₹0.00 order. Placing it confirms the order directly.'
                    : 'Local testing only. Payments are disabled — placing creates an unpaid order awaiting payment.'}
                </Alert>

                <Button
                  type="button"
                  disabled={!canPlace}
                  loading={placing}
                  className="checkout-place-btn"
                  onClick={() => {
                    if (canPlace) setConfirmOpen(true);
                  }}
                >
                  {placing ? 'Working…' : 'Place local test order'}
                </Button>

                <ConfirmDialog
                  open={confirmOpen}
                  title="Place local test order"
                  description={
                    isZeroTotal
                      ? 'Reserve these items and confirm this ₹0.00 local test order?'
                      : 'Reserve these items and submit a local test order? No payment will be made.'
                  }
                  confirmLabel="Place local test order"
                  pending={placing}
                  onCancel={() => {
                    if (!placing) setConfirmOpen(false);
                  }}
                  onConfirm={submitOrder}
                />
              </>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
