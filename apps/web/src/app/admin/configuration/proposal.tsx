'use client';
import { useState } from 'react';
import type { ConfigTopic, ProposalRow } from '@shree/contracts';
import { Form, Field, value } from '../../../components/forms';
import { send } from '../../../lib/api';
const fields: Record<ConfigTopic, Record<string, string>> = {
  SELLER: {
    legalName: 'Legal name',
    address: 'Registered address',
    stateCode: 'State code (2 digits)',
    gstin: 'GSTIN if registered',
    invoicePrefix: 'Invoice prefix',
    financialYear: 'Financial year',
    firstNumber: 'First invoice number',
    invoiceHeading: 'Invoice heading',
  },
  TAX: {
    category: 'Category code',
    hsn: 'HSN (4, 6 or 8 digits)',
    sku: 'SKU reference',
    supply: 'Supply',
    component: 'Component',
    rate: 'Rate (%)',
  },
  DELIVERY: {
    zone: 'Zone',
    pin: 'Service PIN code',
    fee: 'Delivery fee (INR)',
    minimum: 'Optional minimum (INR)',
    opens: 'Window opens (IST)',
    closes: 'Window closes (IST)',
    availability: 'Zone availability',
  },
  OPERATIONS: {
    holdMinutes: 'Reservation minutes',
    wholesaleEligibility: 'Wholesale eligibility',
    returnEligibility: 'Return eligibility',
    cancellation: 'Cancellation policy',
    warranty: 'Warranty',
    refundPolicy: 'Refund policy reference',
    notificationConsent: 'Notification consent boundaries',
  },
  SUPPORT: {
    contact: 'Support email',
    delivery: 'Delivery terms',
    returns: 'Return terms',
    warranty: 'Warranty terms',
    privacy: 'Privacy notice',
    terms: 'Terms of sale',
  },
};
const choices: Record<string, string[]> = {
  supply: ['INTRA_STATE', 'INTER_STATE'],
  component: ['CGST', 'SGST', 'IGST', 'CESS'],
  availability: ['AVAILABLE', 'UNAVAILABLE'],
};
type Preview = { validFrom: string; validUntil: string; body: Record<string, string> };
export function Draft({
  topic,
  code,
  prior,
}: {
  topic: ConfigTopic;
  code: string;
  prior?: ProposalRow;
}) {
  const [preview, set] = useState<Preview>();
  const path = 'admin/configuration/';
  return (
    <details className="panel">
      <summary>
        {prior ? 'Propose revision' : 'New proposal'} · {code}
      </summary>
      <Form
        disabled={!!preview}
        label="Validate proposal"
        run={async (f) => {
          set(undefined);
          const body = Object.fromEntries(Object.keys(fields[topic]).map((k) => [k, value(f, k)]));
          set(
            await send<Preview>(path + 'preview', {
              topic,
              code,
              baseVersion: prior?.version ?? 0,
              body,
              validFrom: value(f, 'from'),
              validUntil: value(f, 'until'),
            }),
          );
        }}
      >
        <fieldset className="stack" disabled={!!preview}>
          <Field
            label="Proposed start (IST)"
            type="date"
            name="from"
            defaultValue={prior?.validFrom.slice(0, 10)}
          />
          <label>
            End date, exclusive (optional)
            <input type="date" name="until" defaultValue={prior?.validUntil?.slice(0, 10)} />
          </label>
          {Object.entries(fields[topic]).map(([k, label]) => (
            <label key={k}>
              {label}
              {choices[k] ? (
                <select name={k} required defaultValue={prior?.body[k] ?? ''}>
                  <option value="">Select</option>
                  {choices[k].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              ) : (
                <input
                  name={k}
                  required={!['minimum', 'gstin'].includes(k)}
                  type={
                    ['opens', 'closes'].includes(k) ? 'time' : k === 'contact' ? 'email' : 'text'
                  }
                  maxLength={500}
                  defaultValue={prior?.body[k]}
                />
              )}
            </label>
          ))}
        </fieldset>
      </Form>
      {preview && (
        <section className="stack">
          <h3>Validated preview · inactive</h3>
          <p>
            {preview.validFrom} – {preview.validUntil || 'Open end'}
          </p>
          {Object.entries(preview.body).map(([k, v]) => (
            <p key={k}>
              {fields[topic][k]} · {v || 'Unspecified'}
            </p>
          ))}
          <button className="outline" onClick={() => set(undefined)}>
            Edit proposal
          </button>
          <Form
            label="Save inactive draft"
            run={() => send(path + 'drafts', preview)}
            success="Draft saved."
          />
        </section>
      )}
    </details>
  );
}
export function Review({ id }: { id: string }) {
  return (
    <Form
      label="Record independent review"
      confirm="Record an inactive decision for this version?"
      run={(f) =>
        send('admin/configuration/' + id + '/review', {
          decision: value(f, 'decision'),
          note: value(f, 'note'),
        })
      }
    >
      <label>
        Decision
        <select name="decision" required defaultValue="">
          <option value="">Select</option>
          <option value="ENDORSED">Endorse draft</option>
          <option value="REJECTED">Reject draft</option>
        </select>
      </label>
      <Field label="Review note" name="note" minLength={3} maxLength={500} />
    </Form>
  );
}
