'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { RFQ } from '@shree/contracts';
import { Alert, Badge, EmptyState, StatusPill } from '@shree/ui';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';

type Estimate = { digest: string; subtotal: string; delivery: string; tax: string; total: string };

const formatIst = (date: string) =>
  new Date(date).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });

function Builder({ r }: { r: RFQ }) {
  const [preview, set] = useState<Estimate | null>(null);
  const previous = r.quotations[0];
  return (
    <details className="account-disclosure">
      <summary>{previous ? 'Revise quotation' : 'Build quotation'}</summary>
      {!r.enabled && (
        <Alert tone="warning">
          {r.address
            ? 'Sending requires approved delivery, tax and reservation rules.'
            : 'Customer must resubmit with an address.'}
        </Alert>
      )}
      <Form
        label={preview ? 'Send quotation' : 'Review totals'}
        disabled={!r.enabled}
        confirm={preview ? 'Send this version and withdraw any previous offer?' : undefined}
        run={async (f) => {
          const input = {
            addressId: r.addressId,
            requestId: r.id,
            validUntil: new Date(value(f, 'expires') + '+05:30').toISOString(),
            terms: value(f, 'terms'),
            prices: r.items.map((i) => ({
              unitId: i.salesUnitId,
              unitPrice: value(f, i.salesUnitId),
            })),
          };
          if (preview) {
            try {
              await send('admin/quotes', { ...input, digest: preview.digest });
            } finally {
              set(null);
            }
          } else set(await send<Estimate>('admin/quotes/preview', input));
        }}
      >
        <fieldset className="stack" disabled={!r.enabled} onChange={() => set(null)}>
          {r.items.map((i) => (
            <Field
              key={i.salesUnitId}
              name={i.salesUnitId}
              label={i.skuSnapshot + ' · ₹ per ' + i.sellingUnitCodeSnapshot + ' before tax'}
              inputMode="decimal"
              defaultValue={previous?.items.find((v) => v.salesUnitId === i.salesUnitId)?.unitPrice}
            />
          ))}
          <Field label="Valid until (IST)" name="expires" type="datetime-local" />
          <label>
            Terms
            <textarea name="terms" required maxLength={1500} defaultValue={previous?.terms} />
          </label>
        </fieldset>
        {preview && (
          <div role="status" className="panel stack-tight">
            <p>
              Subtotal ₹{preview.subtotal} · Delivery ₹{preview.delivery} · Tax ₹{preview.tax}
            </p>
            <strong>Total ₹{preview.total}</strong>
          </div>
        )}
      </Form>
    </details>
  );
}

type CompareRow = {
  key: string;
  label: string;
  meta?: string;
  base: string;
  target: string;
  changed: boolean;
  delta?: string;
};

function Compare({ r }: { r: RFQ }) {
  const newest = r.quotations[0];
  const earlierDefault = r.quotations[1] ?? r.quotations[0];
  const [baseId, setBaseId] = useState(earlierDefault.id);
  const [targetId, setTargetId] = useState(newest.id);
  const [changedOnly, setChangedOnly] = useState(false);

  const base = r.quotations.find((q) => q.id === baseId) ?? earlierDefault;
  const target = r.quotations.find((q) => q.id === targetId) ?? newest;

  const baseLabel = 'Version ' + base.version + ' · ' + base.status;
  const targetLabel = 'Version ' + target.version + ' · ' + target.status;

  const fmtMoney = (v?: string) => (v !== undefined ? '₹' + v : 'Unavailable');

  const rows: CompareRow[] = [
    {
      key: 'revision',
      label: 'Revision number',
      base: 'Version ' + base.version,
      target: 'Version ' + target.version,
      changed: base.version !== target.version,
    },
    {
      key: 'status',
      label: 'Quote status',
      base: base.status,
      target: target.status,
      changed: base.status !== target.status,
    },
    {
      key: 'validity',
      label: 'Valid until (IST)',
      base: formatIst(base.validUntil),
      target: formatIst(target.validUntil),
      changed: base.validUntil !== target.validUntil,
    },
    ...r.items.flatMap((line): CompareRow[] => {
      const a = base.items.find((x) => x.salesUnitId === line.salesUnitId);
      const b = target.items.find((x) => x.salesUnitId === line.salesUnitId);
      const unitMeta = line.requestedQuantity + ' ' + line.sellingUnitCodeSnapshot;
      const changedPrice = a?.unitPrice !== b?.unitPrice;
      const changedTax = a?.taxAmount !== b?.taxAmount;
      const changedLine = a?.lineTotal !== b?.lineTotal;
      return [
        {
          key: line.salesUnitId + ':unit',
          label: line.skuSnapshot + ' per ' + line.sellingUnitCodeSnapshot,
          meta: line.productNameSnapshot + ' · ' + unitMeta,
          base: fmtMoney(a?.unitPrice),
          target: fmtMoney(b?.unitPrice),
          changed: changedPrice,
          delta:
            changedPrice && a?.unitPrice !== undefined && b?.unitPrice !== undefined
              ? '₹' + a.unitPrice + ' → ₹' + b.unitPrice
              : undefined,
        },
        {
          key: line.salesUnitId + ':tax',
          label: line.skuSnapshot + ' line tax',
          meta: unitMeta,
          base: fmtMoney(a?.taxAmount),
          target: fmtMoney(b?.taxAmount),
          changed: changedTax,
          delta:
            changedTax && a?.taxAmount !== undefined && b?.taxAmount !== undefined
              ? '₹' + a.taxAmount + ' → ₹' + b.taxAmount
              : undefined,
        },
        {
          key: line.salesUnitId + ':total',
          label: line.skuSnapshot + ' line total',
          meta: unitMeta + ' (incl. tax)',
          base: fmtMoney(a?.lineTotal),
          target: fmtMoney(b?.lineTotal),
          changed: changedLine,
          delta:
            changedLine && a?.lineTotal !== undefined && b?.lineTotal !== undefined
              ? '₹' + a.lineTotal + ' → ₹' + b.lineTotal
              : undefined,
        },
      ];
    }),
    {
      key: 'subtotal',
      label: 'Subtotal',
      base: fmtMoney(base.subtotalAmount),
      target: fmtMoney(target.subtotalAmount),
      changed: base.subtotalAmount !== target.subtotalAmount,
      delta:
        base.subtotalAmount !== target.subtotalAmount
          ? '₹' + base.subtotalAmount + ' → ₹' + target.subtotalAmount
          : undefined,
    },
    {
      key: 'delivery',
      label: 'Delivery',
      base: fmtMoney(base.deliveryAmount),
      target: fmtMoney(target.deliveryAmount),
      changed: base.deliveryAmount !== target.deliveryAmount,
      delta:
        base.deliveryAmount !== target.deliveryAmount
          ? '₹' + base.deliveryAmount + ' → ₹' + target.deliveryAmount
          : undefined,
    },
    {
      key: 'tax',
      label: 'Total tax',
      base: fmtMoney(base.taxAmount),
      target: fmtMoney(target.taxAmount),
      changed: base.taxAmount !== target.taxAmount,
      delta:
        base.taxAmount !== target.taxAmount
          ? '₹' + base.taxAmount + ' → ₹' + target.taxAmount
          : undefined,
    },
    {
      key: 'grandTotal',
      label: 'Quote total (incl. tax)',
      base: fmtMoney(base.grandTotal),
      target: fmtMoney(target.grandTotal),
      changed: base.grandTotal !== target.grandTotal,
      delta:
        base.grandTotal !== target.grandTotal
          ? '₹' + base.grandTotal + ' → ₹' + target.grandTotal
          : undefined,
    },
  ];

  const visibleRows = changedOnly ? rows.filter((row) => row.changed) : rows;
  const anyAmountChanged = rows
    .filter((row) => !['revision', 'status', 'validity'].includes(row.key))
    .some((row) => row.changed);

  return (
    <details className="panel account-disclosure">
      <summary>Compare quotation versions</summary>
      <div className="stack quote-compare">
        <small className="summary-note">
          Compares revisions of this RFQ only (identical items, quantities, and selling units).
          Exact server decimal strings are shown without client recalculation or best-price
          rankings.
        </small>

        <div className="quote-compare-controls">
          <label>
            Base version
            <select value={base.id} onChange={(e) => setBaseId(e.target.value)}>
              {r.quotations.map((q) => (
                <option key={q.id} value={q.id}>
                  Version {q.version} · {q.status}
                </option>
              ))}
            </select>
          </label>
          <label>
            Compare with
            <select value={target.id} onChange={(e) => setTargetId(e.target.value)}>
              {r.quotations.map((q) => (
                <option key={q.id} value={q.id}>
                  Version {q.version} · {q.status}
                </option>
              ))}
            </select>
          </label>
          <label className="row quote-compare-toggle">
            <input
              type="checkbox"
              checked={changedOnly}
              onChange={(e) => setChangedOnly(e.target.checked)}
            />
            <span>Show changed fields only</span>
          </label>
        </div>

        <div aria-live="polite" className="stack">
          <div className="between">
            <strong>
              Version {base.version} → Version {target.version}
            </strong>
            {!anyAmountChanged && <Badge tone="neutral">Prices and totals unchanged</Badge>}
          </div>

          <table className="quote-compare-table">
            <caption className="sr-only">
              Comparison of {baseLabel} and {targetLabel} for {r.requestNumber}
            </caption>
            <thead>
              <tr>
                <th scope="col">Field / Item</th>
                <th scope="col">{baseLabel}</th>
                <th scope="col">{targetLabel}</th>
                <th scope="col">Change</th>
              </tr>
            </thead>
            <tbody>
              {!visibleRows.length ? (
                <tr>
                  <td colSpan={4} className="quote-compare-empty">
                    No fields changed between these versions.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => (
                  <tr
                    key={row.key}
                    className={row.changed ? 'quote-compare-row-changed' : undefined}
                  >
                    <th scope="row">
                      <span>{row.label}</span>
                      {row.meta && <small className="quote-compare-meta">{row.meta}</small>}
                    </th>
                    <td data-label={baseLabel}>{row.base}</td>
                    <td data-label={targetLabel}>{row.target}</td>
                    <td data-label="Change">
                      {row.delta ? (
                        <span className="quote-compare-delta">{row.delta}</span>
                      ) : row.changed ? (
                        <Badge tone="gold">Changed</Badge>
                      ) : (
                        <span className="summary-muted">Unchanged</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>

          {base.terms !== target.terms ? (
            <div className="columns quote-terms-compare">
              <div className="checkout-address-card">
                <small className="summary-note">Version {base.version}</small>
                <p className="terms">Previous terms · {base.terms}</p>
              </div>
              <div className="checkout-address-card">
                <small className="summary-note">Version {target.version}</small>
                <p className="terms">Latest terms · {target.terms}</p>
              </div>
            </div>
          ) : (
            <small className="summary-note">Terms unchanged.</small>
          )}
        </div>
      </div>
    </details>
  );
}

export function Requests({
  items,
  staff = false,
  detail = false,
  filtered = false,
  showEmptyAction = true,
}: {
  items: RFQ[];
  staff?: boolean;
  detail?: boolean;
  filtered?: boolean;
  showEmptyAction?: boolean;
}) {
  const router = useRouter();
  return (
    <section className="stack" aria-label="Quotation requests">
      <h2>Quotation requests</h2>
      {!items.length && (
        <EmptyState
          title={filtered ? 'No matching requests' : 'No requests yet'}
          description={
            filtered
              ? 'No quotation requests matched your current search or status filter.'
              : staff
                ? 'Incoming wholesale quotation requests will appear here.'
                : 'Submit a custom RFQ or request a quote from your cart to start.'
          }
          action={
            filtered ? (
              <Link
                href={staff ? '/admin/quotations' : '/wholesale/quotations'}
                className="outline"
              >
                Clear filters
              </Link>
            ) : !staff && showEmptyAction ? (
              <Link href="/wholesale/quotations/new" className="action">
                Build custom request
              </Link>
            ) : undefined
          }
        />
      )}
      {items.map((r) => {
        const latest = r.quotations[0];
        return (
          <article key={r.id} className="panel stack quote">
            <div className="between wholesale-app-head">
              <div className="stack-tight">
                <small className="confirm-ref">{r.requestNumber}</small>
                {r.address && (
                  <small className="summary-note">
                    {r.address.city} · PIN {r.address.pincode}
                  </small>
                )}
              </div>
              <div className="quote-badges">
                <div className="account-status-chip">
                  <small>Request</small>
                  <StatusPill status={r.status} />
                </div>
                {latest && (
                  <div className="account-status-chip">
                    <small>Latest quote (v{latest.version})</small>
                    <StatusPill status={latest.status} />
                  </div>
                )}
              </div>
            </div>

            <ul className="checkout-lines" role="list">
              {r.items.map((i) => (
                <li key={i.salesUnitId} className="checkout-line">
                  <div>
                    <strong>{i.productNameSnapshot}</strong>
                    <small>{i.skuSnapshot}</small>
                  </div>
                  <b>
                    {i.requestedQuantity} {i.sellingUnitCodeSnapshot}
                  </b>
                </li>
              ))}
            </ul>

            {r.customerNotes && (
              <div className="checkout-address-card">
                <small className="summary-note">Customer notes</small>
                <p>{r.customerNotes}</p>
              </div>
            )}

            {staff && !['CLOSED', 'CANCELLED'].includes(r.status) && (
              <Builder key={latest?.id} r={r} />
            )}

            {(staff || detail) && r.quotations.length > 1 && (
              <Compare key={latest?.id} r={r} />
            )}

            {!staff && !detail ? (
              <div className="between quote-card-footer">
                {latest ? (
                  <small className="summary-note">
                    {r.quotations.length}{' '}
                    {r.quotations.length === 1 ? 'revision' : 'revisions'} · Latest total ₹
                    {latest.grandTotal} · Valid until {formatIst(latest.validUntil)} IST
                  </small>
                ) : (
                  <small className="summary-note">
                    Not yet quoted. An RFQ is not a placed order.
                  </small>
                )}
                <Link href={'/wholesale/quotations/' + r.id} className="outline">
                  {latest?.status === 'SENT' ? 'Review offer' : 'View request'}
                </Link>
              </div>
            ) : (
              r.quotations.map((q) => (
                <section className="stack offer" key={q.id}>
                  <div className="between wholesale-app-head">
                    <h3>
                      Version {q.version} · {q.status}
                    </h3>
                    <StatusPill status={q.status} />
                  </div>
                  <small className="summary-note">
                    Valid until {formatIst(q.validUntil)} IST
                  </small>
                  {q.status === 'EXPIRED' && (
                    <Alert tone="warning">
                      This quotation version has expired and cannot be accepted. Request a revised
                      offer if needed.
                    </Alert>
                  )}
                  <ul className="checkout-lines" role="list">
                    {q.items.map((i) => {
                      const line = r.items.find((l) => l.salesUnitId === i.salesUnitId);
                      return (
                        <li key={i.salesUnitId} className="checkout-line">
                          <div>
                            <strong>
                              {line?.skuSnapshot ?? 'Item'} ·{' '}
                              {line
                                ? line.requestedQuantity + ' ' + line.sellingUnitCodeSnapshot
                                : 'Unavailable'}{' '}
                              × ₹{i.unitPrice}
                            </strong>
                            <small>Includes ₹{i.taxAmount} tax in line total</small>
                          </div>
                          <b>₹{i.lineTotal}</b>
                        </li>
                      );
                    })}
                  </ul>
                  <dl className="summary-list">
                    <div className="summary-row">
                      <dt>Subtotal</dt>
                      <dd className="summary-amount">₹{q.subtotalAmount}</dd>
                    </div>
                    <div className="summary-row">
                      <dt>Delivery</dt>
                      <dd className="summary-amount">₹{q.deliveryAmount}</dd>
                    </div>
                    <div className="summary-row">
                      <dt>Total tax</dt>
                      <dd className="summary-amount">₹{q.taxAmount}</dd>
                    </div>
                    <div className="summary-row summary-total">
                      <dt>Total including tax</dt>
                      <dd className="summary-amount gold">₹{q.grandTotal}</dd>
                    </div>
                  </dl>
                  <p className="terms">{q.terms}</p>
                  {q.status === 'SENT' &&
                    (staff ? (
                      <Form
                        label="Withdraw offer"
                        secondary
                        confirm="Withdraw this version?"
                        run={() => send('admin/quotes/' + q.id + '/withdraw')}
                      />
                    ) : (
                      <>
                        {!r.enabled && (
                          <Alert tone="warning">
                            Acceptance unavailable. A valid address and settlement rules are
                            required.
                          </Alert>
                        )}
                        <Form
                          label="Accept and create order"
                          disabled={!r.enabled}
                          confirm="Accept the displayed terms and create an order? No payment will be taken here."
                          run={async () => {
                            const id = await send<string>('quotes/' + q.id + '/accept', {
                              addressId: r.addressId,
                            });
                            router.push('/account/orders/' + id);
                          }}
                        />
                        <Form
                          label="Decline offer"
                          secondary
                          confirm="Decline this quote and close your request?"
                          run={() => send('quotes/' + q.id + '/decline')}
                        />
                      </>
                    ))}
                  {q.convertedOrder && (
                    <Link
                      className="action"
                      href={staff ? '/admin/orders' : '/account/orders/' + q.convertedOrder.id}
                    >
                      View order
                    </Link>
                  )}
                </section>
              ))
            )}
          </article>
        );
      })}
    </section>
  );
}
