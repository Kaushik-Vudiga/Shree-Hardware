'use client';
import type { CouponRow, Product } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
const date = (s: string) => new Date(s + '+05:30').toISOString();
const local = (s?: string) =>
  s ? new Date(Date.parse(s) + 330 * 60000).toISOString().slice(0, 16) : '';
export function CancelSchedule({
  kind,
  unitId,
  expected,
}: {
  kind: 'WHOLESALE' | 'RETAIL';
  unitId: string;
  expected: string;
}) {
  return (
    <Form
      secondary
      label={kind === 'WHOLESALE' ? 'Cancel scheduled bands' : 'Cancel scheduled price'}
      confirm="Cancel the whole future schedule for this unit? Existing prices will continue."
      run={() => send('admin/price-schedules/cancel', { kind, unitId, expected })}
    />
  );
}
export function RetailForm({ item }: { item: Product }) {
  return (
    <details>
      <summary>Retail prices</summary>
      <p>
        Amounts per selling unit before tax. Leave the effective date blank to apply now. Scheduled
        prices cannot be overwritten here.
      </p>
      {item.variants.flatMap((v) =>
        v.units.map((u) => (
          <Form
            key={u.id + '-' + u.price}
            label="Set retail price"
            disabled={!u.price || !u.priceId}
            confirm="End the existing price and set this new price?"
            success="Price recorded."
            run={(f) => {
              const when = value(f, 'when');
              return send('admin/retail-prices', {
                unitId: u.id,
                expected: u.price,
                expectedId: u.priceId,
                price: value(f, 'price'),
                effectiveAt: when ? date(when) : undefined,
              });
            }}
          >
            <b>
              {v.sku} · {u.code} · {u.price ? '₹' + u.price : 'No active retail price'}
            </b>
            <Field label={'New price (₹) per ' + u.code} name="price" inputMode="decimal" />
            <Field
              label="Effective from (IST)"
              name="when"
              required={false}
              type="datetime-local"
            />
          </Form>
        )),
      )}
    </details>
  );
}
export function CouponEditor({ row }: { row?: CouponRow }) {
  return (
    <details className="panel">
      <summary>{row ? 'Edit terms' : 'Create coupon draft'}</summary>
      <Form
        label={row ? 'Save terms' : 'Create draft'}
        success="Coupon saved."
        run={(f) => {
          const draft = {
            code: value(f, 'code'),
            name: value(f, 'name'),
            type: value(f, 'type'),
            value: value(f, 'amount'),
            minimumOrderAmount: value(f, 'min') || null,
            maximumDiscount: value(f, 'max') || null,
            startsAt: date(value(f, 'starts')),
            endsAt: date(value(f, 'ends')),
            usageLimit: Number(value(f, 'limit')),
            perCustomerLimit: Number(value(f, 'userLimit')),
          };
          return row
            ? send('admin/promotions/' + row.id, { draft, revision: row.updatedAt }, 'PATCH')
            : send('admin/promotions', draft);
        }}
      >
        <div className="columns">
          <Field
            label="Coupon code"
            name="code"
            readOnly={!!row}
            maxLength={60}
            defaultValue={row?.coupon.code}
          />
          <Field label="Campaign name" name="name" maxLength={100} defaultValue={row?.name} />
          <label>
            Discount type
            <select name="type" defaultValue={row?.type}>
              <option value="PERCENTAGE">Percentage</option>
              <option value="FIXED_AMOUNT">Fixed amount (₹)</option>
            </select>
          </label>
          <Field
            label="Discount value"
            name="amount"
            inputMode="decimal"
            defaultValue={row?.value}
          />
          <Field
            label="Minimum subtotal (₹)"
            name="min"
            required={false}
            inputMode="decimal"
            defaultValue={row?.minimumOrderAmount ?? ''}
          />
          <Field
            label="Maximum discount (₹)"
            name="max"
            required={false}
            inputMode="decimal"
            defaultValue={row?.maximumDiscount ?? ''}
          />
          <Field
            label="Starts (IST)"
            name="starts"
            type="datetime-local"
            defaultValue={local(row?.startsAt)}
          />
          <Field
            label="Ends (IST)"
            name="ends"
            type="datetime-local"
            defaultValue={local(row?.endsAt)}
          />
          <Field
            label="Total uses"
            name="limit"
            type="number"
            min="1"
            defaultValue={row?.usageLimit ?? ''}
          />
          <Field
            label="Uses per customer"
            name="userLimit"
            type="number"
            min="1"
            defaultValue={row?.perCustomerLimit ?? ''}
          />
        </div>
      </Form>
    </details>
  );
}
export function Toggle({ row, enabled }: { row: CouponRow; enabled: boolean }) {
  const active = row.status === 'ACTIVE';
  return (
    <Form
      label={active ? 'Pause coupon' : 'Activate coupon'}
      disabled={!active && !enabled}
      confirm={
        active ? 'Stop future redemptions?' : 'Enable this coupon within its validity period?'
      }
      run={() =>
        send('admin/promotions/' + row.id + '/status', {
          revision: row.updatedAt,
          status: active ? 'PAUSED' : 'ACTIVE',
        })
      }
    />
  );
}
