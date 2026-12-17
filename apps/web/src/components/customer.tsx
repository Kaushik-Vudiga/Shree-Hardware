'use client';
import { useState } from 'react';
import { apply, type Address, type Basket, type Application } from '@shree/contracts';
import { Field, Form, value } from './forms';
import { send } from '../lib/api';
export function Profile({ name }: { name: string }) {
  return (
    <details>
      <summary>Edit profile</summary>
      <Form
        label="Save profile"
        success="Profile saved."
        run={(f) => send('me', { firstName: value(f, 'name') }, 'PATCH')}
      >
        <Field name="name" label="First name" defaultValue={name} maxLength={100} />
      </Form>
    </details>
  );
}
export function AddressDefaults({ item }: { item: Address }) {
  return (
    <div className="stack">
      {(['shipping', 'billing'] as const).map((kind) =>
        (kind === 'shipping' ? item.isDefaultShipping : item.isDefaultBilling) ? (
          <strong key={kind} className="gold">
            Default {kind} address
          </strong>
        ) : (
          <Form
            key={kind}
            secondary
            label={'Use for ' + kind + ' by default'}
            run={() => send('addresses/' + item.id + '/default', { kind })}
          />
        ),
      )}
    </div>
  );
}
export function AddressForm({ address: a }: { address?: Address }) {
  const [revision, setRevision] = useState(0);
  return (
    <details key={revision} className="panel">
      <summary>{a ? 'Edit address' : 'Add address'}</summary>
      <Form
        label="Save address"
        success="Address saved."
        run={async (f) => {
          await send(
            a ? 'addresses/' + a.id : 'addresses',
            Object.fromEntries(f.entries()),
            a ? 'PATCH' : 'POST',
          );
          setRevision(revision + 1);
        }}
      >
        <Field label="Recipient name" name="recipientName" defaultValue={a?.recipientName} />
        <Field label="Phone" name="phone" type="tel" defaultValue={a?.phone} />
        <Field label="Street address" name="addressLine1" defaultValue={a?.addressLine1} />
        <Field label="City" name="city" defaultValue={a?.city} />
        <Field label="State" name="state" defaultValue={a?.state} />
        <Field label="State code" name="stateCode" maxLength={10} defaultValue={a?.stateCode} />
        <Field
          label="PIN code"
          name="pincode"
          inputMode="numeric"
          pattern="[1-9][0-9]{5}"
          defaultValue={a?.pincode}
        />
      </Form>
      {a && (
        <Form
          secondary
          label="Delete address"
          confirm="Delete this address?"
          run={() => send('addresses/' + a.id, {}, 'DELETE')}
        />
      )}
    </details>
  );
}
export function ApplicationForm({ addresses }: { addresses: Address[] }) {
  return (
    <Form
      label="Submit application"
      confirm="Submit these test business details for staff review?"
      run={(f) => send('wholesale', Object.fromEntries(f.entries()))}
    >
      <Field label="Business name" name="businessName" />
      <label>
        Business type
        <select name="businessType">
          {apply.shape.businessType.options.map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </label>
      <label>
        Business address and contact
        <select name="addressId">
          {addresses.map((a) => (
            <option key={a.id} value={a.id}>
              {a.recipientName} · {a.addressLine1}, {a.city} · {a.phone}
            </option>
          ))}
        </select>
      </label>
    </Form>
  );
}
export function Decision({ application: a }: { application: Application }) {
  return (
    <Form
      label="Record decision"
      confirm="Confirm the decision and reason? Account status changes revoke active sessions."
      run={(f) =>
        send('admin/wholesale/' + a.id, {
          ...Object.fromEntries(f.entries()),
          expected: a.account?.updatedAt,
        })
      }
    >
      <label>
        Decision
        <select required name="decision" defaultValue="">
          <option value="" disabled>
            Select decision
          </option>
          {a.account ? (
            a.account.status === 'SUSPENDED' ? (
              <option value="REINSTATED">Reinstate</option>
            ) : (
              <option value="SUSPENDED">Suspend</option>
            )
          ) : (
            <>
              <option value="APPROVED">Approve</option>
              <option value="REJECTED">Reject</option>
            </>
          )}
        </select>
      </label>
      <Field label="Reason" name="reason" minLength={3} />
    </Form>
  );
}
export function QuoteRequest({ basket, addresses }: { basket: Basket; addresses: Address[] }) {
  const [receipt, setReceipt] = useState('');
  return receipt ? (
    <p role="status" className="success">
      Request submitted. See your requests below.
    </p>
  ) : (
    <Form
      label="Request a quotation"
      confirm="Submit all listed quantities for a quotation? This does not reserve any stock."
      run={async (f) => {
        const result = await send<{ id: string }>('rfqs', {
          addressId: value(f, 'addressId'),
          notes: value(f, 'notes'),
          lines: basket.lines.map(({ unitId, quantity }) => ({ unitId, quantity })),
        });
        setReceipt(result.id);
      }}
    >
      {basket.lines.map((l) => (
        <div key={l.unitId} className="between">
          <strong>
            {l.name} · {l.sku}
          </strong>
          {l.quantity} {l.unit}
        </div>
      ))}
      <label>
        Delivery address
        <select name="addressId">
          {addresses.map((a) => (
            <option key={a.id} value={a.id}>
              {a.addressLine1} · {a.city} {a.pincode}
            </option>
          ))}
        </select>
      </label>
      <Field label="Project or delivery notes" name="notes" required={false} maxLength={500} />
    </Form>
  );
}
export function TierForm({ unitId, expected }: { unitId: string; expected?: string }) {
  const [count, rows] = useState(1);
  return (
    <details>
      <summary>Wholesale pricing</summary>
      <Form
        label="Replace tiers"
        confirm="End all current wholesale tiers on this selling unit and apply this schedule?"
        success="New prices saved."
        run={(f) =>
          send('admin/tiers', {
            unitId,
            expected,
            effectiveAt: value(f, 'effective')
              ? new Date(value(f, 'effective') + '+05:30').toISOString()
              : undefined,
            bands: Array.from({ length: count }, (_, i) => ({
              minimum: value(f, 'q' + i),
              price: value(f, 'p' + i),
            })),
          })
        }
      >
        <Field
          label="Effective start (IST, blank for now)"
          required={false}
          type="datetime-local"
          name="effective"
        />
        <p>Enter increasing minimum quantities. Each price applies up to the next minimum.</p>
        {Array.from({ length: count }, (_, i) => (
          <div className="row" key={i}>
            <Field label="Minimum" name={'q' + i} inputMode="decimal" />
            <Field label="Price (₹)" name={'p' + i} inputMode="decimal" />
          </div>
        ))}
        <button
          type="button"
          className="outline"
          disabled={count >= 12}
          onClick={() => rows(count + 1)}
        >
          Add tier
        </button>
        {count > 1 && (
          <button type="button" className="outline" onClick={() => rows(count - 1)}>
            Remove last tier
          </button>
        )}
      </Form>
    </details>
  );
}
