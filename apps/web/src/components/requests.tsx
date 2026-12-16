'use client';
import type { RFQ } from '@shree/contracts';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
type Estimate = { digest: string; subtotal: string; delivery: string; tax: string; total: string };
function Builder({ r }: { r: RFQ }) {
  const [preview, set] = useState<Estimate | null>(null);
  const previous = r.quotations[0];
  return (
    <details>
      <summary>{previous ? 'Revise quotation' : 'Build quotation'}</summary>
      {!r.enabled && (
        <p>
          {r.address
            ? 'Sending requires approved delivery, tax and reservation rules.'
            : 'Customer must resubmit with an address.'}
        </p>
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
          <div role="status">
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
export function Requests({
  items,
  staff = false,
  detail = false,
}: {
  items: RFQ[];
  staff?: boolean;
  detail?: boolean;
}) {
  const router = useRouter();
  return (
    <section className="stack">
      <h2>Quotation requests</h2>
      {!items.length && <p>No requests yet.</p>}
      {items.map((r) => (
        <article key={r.id} className="panel stack quote">
          <small>{r.requestNumber}</small>
          <div className="between">
            <strong>{r.status.replaceAll('_', ' ')}</strong>
            {r.address && (
              <span>
                {r.address.city} · {r.address.pincode}
              </span>
            )}
          </div>
          {r.items.map((i) => (
            <div key={i.salesUnitId} className="between">
              <div>
                {i.productNameSnapshot}
                <p>{i.skuSnapshot}</p>
              </div>
              <b>
                {i.requestedQuantity} {i.sellingUnitCodeSnapshot}
              </b>
            </div>
          ))}
          {r.customerNotes && <p>{r.customerNotes}</p>}
          {staff && !['CLOSED', 'CANCELLED'].includes(r.status) && (
            <Builder key={r.quotations[0]?.id} r={r} />
          )}
          {!staff && !detail ? (
            <Link href={'/wholesale/quotations/' + r.id} className="outline">
              {r.quotations[0]?.status === 'SENT' ? 'Review offer' : 'View request'}
            </Link>
          ) : (
            r.quotations.map((q) => (
              <section className="stack offer" key={q.id}>
                <h3>
                  Version {q.version} · {q.status}
                </h3>
                <small>
                  Valid until{' '}
                  {new Date(q.validUntil).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                </small>
                {q.items.map((i) => {
                  const line = r.items.find((l) => l.salesUnitId === i.salesUnitId);
                  return (
                    <div key={i.salesUnitId} className="between">
                      <span>
                        {line?.skuSnapshot} · {line?.requestedQuantity} × ₹{i.unitPrice}
                        <br />
                        Includes ₹{i.taxAmount} tax in line total
                      </span>
                      <b>₹{i.lineTotal}</b>
                    </div>
                  );
                })}
                <p>
                  Subtotal ₹{q.subtotalAmount} · Delivery ₹{q.deliveryAmount} · Total tax ₹
                  {q.taxAmount}
                </p>
                <div className="between">
                  <strong>Total including tax</strong>
                  <strong className="gold">₹{q.grandTotal}</strong>
                </div>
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
                        <p>
                          Acceptance unavailable. A valid address and settlement rules are required.
                        </p>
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
      ))}
    </section>
  );
}
