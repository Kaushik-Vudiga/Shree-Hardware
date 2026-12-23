'use client';
import type { OrderDetail, ReturnQueue } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
export function ReturnPanel({
  queue,
  order,
  permissions = [],
}: {
  queue: ReturnQueue;
  order?: OrderDetail;
  permissions?: string[];
}) {
  return (
    <section className="stack">
      <h2>Returns</h2>
      {order &&
        order.status !== 'RETURNED' &&
        (queue.enabled ? (
          <details className="panel">
            <summary>Request a return</summary>
            <Form
              label="Submit return"
              confirm="Submit this quantity for review?"
              run={(f) =>
                send('returns', {
                  orderId: order.id,
                  itemId: value(f, 'itemId'),
                  quantityBase: value(f, 'quantity'),
                  reason: value(f, 'reason'),
                })
              }
            >
              <label>
                Purchased item
                <select name="itemId">
                  {order.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.skuSnapshot} · {i.quantityBase} {i.baseUnitCodeSnapshot} purchased
                    </option>
                  ))}
                </select>
              </label>
              <Field label="Quantity in the base unit shown" inputMode="decimal" name="quantity" />
              <Field label="Reason for return" name="reason" minLength={3} maxLength={300} />
            </Form>
          </details>
        ) : (
          <p>Return requests are unavailable until the store confirms its return terms.</p>
        ))}
      {!queue.rows.length && <p>No return requests.</p>}
      {queue.rows.map((r) => {
        const stages: Record<string, string[]> = {
          REQUESTED: ['APPROVED', 'REJECTED'],
          APPROVED: ['RECEIVED'],
          RECEIVED: ['INSPECTED'],
        };
        const next = stages[r.status];
        const path = 'admin/returns/' + r.id;
        return (
          <details className="panel" key={r.id}>
            <summary>
              {order ? r.requestNumber : r.order.orderNumber} · {r.status.replaceAll('_', ' ')}
            </summary>
            <div className="stack">
              <small>
                {r.requestNumber} · Requested{' '}
                {new Date(r.requestedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
              </small>
              {r.history?.map((h, i) => (
                <small key={i}>
                  {h.newStatus} ·{' '}
                  {new Date(h.changedAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' })} IST
                </small>
              ))}
              {r.items.map((i, k) => (
                <strong key={k}>
                  {i.orderItem.skuSnapshot} · {i.quantityBase} {i.orderItem.baseUnitCodeSnapshot} ·{' '}
                  {i.condition}
                </strong>
              ))}
              <p>{r.reason}</p>
              {r.refunds.map((f, k) => (
                <b key={k}>
                  Refund · ₹{f.amount} · {f.status}
                </b>
              ))}
              {permissions.includes('orders.manage') && next && (
                <Form
                  key={r.status}
                  label="Record decision"
                  confirm="Record this decision in return history?"
                  run={(f) => {
                    const reason = value(f, 'reason');
                    return send(path, {
                      to: value(f, 'stage'),
                      reason,
                      ...(r.status === 'RECEIVED'
                        ? { inspection: { condition: value(f, 'condition'), note: reason } }
                        : {}),
                    });
                  }}
                >
                  <label>
                    Next status
                    <select required name="stage" defaultValue="">
                      <option value="" disabled>
                        Choose action
                      </option>
                      {next.map((v) => (
                        <option key={v}>{v}</option>
                      ))}
                    </select>
                  </label>
                  {r.status === 'RECEIVED' && (
                    <label>
                      Physical condition
                      <select required defaultValue="" name="condition">
                        <option disabled value="">
                          Choose condition
                        </option>
                        {['SELLABLE', 'DAMAGED', 'DEFECTIVE', 'INCOMPLETE', 'NOT_RESTOCKABLE'].map(
                          (c) => (
                            <option key={c}>{c}</option>
                          ),
                        )}
                      </select>
                    </label>
                  )}
                  <Field label="Review notes" name="reason" minLength={3} maxLength={500} />
                </Form>
              )}
              {permissions.includes('payments.refund') && r.status === 'INSPECTED' && (
                <Form
                  label="Stage refund"
                  disabled={!queue.enabled}
                  confirm="Reserve refundable funds for review?"
                  run={() => send(path + '/refund')}
                >
                  <p>Staging reserves the amount locally. No payment is sent.</p>
                </Form>
              )}
            </div>
          </details>
        );
      })}
    </section>
  );
}
