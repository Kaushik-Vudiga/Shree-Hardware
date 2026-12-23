'use client';
import { useState } from 'react';
import { apply, type Address, type Basket, type Application } from '@shree/contracts';
import { Alert, Badge } from '@shree/ui';
import { Field, Form, value } from './forms';
import { send } from '../lib/api';

export function Profile({ name }: { name: string }) {
  return (
    <details className="account-disclosure">
      <summary>Edit profile</summary>
      <Form
        label="Save profile"
        success="Profile saved."
        run={(f) => send('me', { firstName: value(f, 'name') }, 'PATCH')}
      >
        <Field
          name="name"
          label="First name"
          defaultValue={name}
          maxLength={100}
          autoComplete="given-name"
        />
        <small className="summary-note">Required · 1–100 characters.</small>
      </Form>
    </details>
  );
}

export function AddressDefaults({ item }: { item: Address }) {
  return (
    <div className="account-defaults">
      {(['shipping', 'billing'] as const).map((kind) =>
        (kind === 'shipping' ? item.isDefaultShipping : item.isDefaultBilling) ? (
          <Badge key={kind} tone="gold">
            Default {kind} address
          </Badge>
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
  const [savedText, setSavedText] = useState('');
  return (
    <div className="stack-tight">
      {savedText && !a && <Alert tone="success">{savedText}</Alert>}
      <details key={revision} className="panel account-disclosure">
        <summary>{a ? 'Edit address' : 'Add address'}</summary>
        <Form
          label="Save address"
          success="Address saved."
          run={async (f) => {
            setSavedText('');
            await send(
              a ? 'addresses/' + a.id : 'addresses',
              Object.fromEntries(f.entries()),
              a ? 'PATCH' : 'POST',
            );
            setSavedText('Address saved.');
            setRevision(revision + 1);
          }}
        >
          <Field
            label="Recipient name"
            name="recipientName"
            defaultValue={a?.recipientName}
            maxLength={100}
            autoComplete="name"
          />
          <Field
            label="Phone"
            name="phone"
            type="tel"
            inputMode="tel"
            defaultValue={a?.phone}
            autoComplete="tel"
          />
          <Field
            label="Street address"
            name="addressLine1"
            defaultValue={a?.addressLine1}
            maxLength={100}
            autoComplete="street-address"
          />
          <div className="account-form-pair">
            <Field
              label="City"
              name="city"
              defaultValue={a?.city}
              maxLength={100}
              autoComplete="address-level2"
            />
            <Field
              label="State"
              name="state"
              defaultValue={a?.state}
              maxLength={100}
              autoComplete="address-level1"
            />
          </div>
          <div className="account-form-pair">
            <Field
              label="State code"
              name="stateCode"
              maxLength={10}
              defaultValue={a?.stateCode}
              placeholder="e.g. TG"
            />
            <Field
              label="PIN code"
              name="pincode"
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              defaultValue={a?.pincode}
              autoComplete="postal-code"
              placeholder="6-digit PIN"
            />
          </div>
        </Form>
        {a && (
          <div className="account-address-delete">
            <Form
              secondary
              destructive
              label="Delete address"
              confirm={'Delete the saved address for ' + a.recipientName + ' (' + a.pincode + ')?'}
              run={() => send('addresses/' + a.id, {}, 'DELETE')}
            />
          </div>
        )}
      </details>
    </div>
  );
}
export function ApplicationForm({ addresses }: { addresses: Address[] }) {
  return (
    <Form
      label="Submit application"
      confirm="Submit these test business details for staff review?"
      run={(f) => send('wholesale', Object.fromEntries(f.entries()))}
    >
      <Field label="Business name" name="businessName" maxLength={100} />
      <label>
        Business type
        <select name="businessType">
          {apply.shape.businessType.options.map((o) => (
            <option key={o} value={o}>
              {o.replaceAll('_', ' ')}
            </option>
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
      <small className="summary-note">
        All fields are required. Approval requires independent staff review.
      </small>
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
      <ul className="checkout-lines" role="list">
        {basket.lines.map((l) => (
          <li key={l.unitId} className="checkout-line">
            <div>
              <strong>{l.name}</strong>
              <small>{l.sku}</small>
            </div>
            <b>
              {l.quantity} {l.unit}
            </b>
          </li>
        ))}
      </ul>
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
