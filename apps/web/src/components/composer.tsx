'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Address, Basket, Listing, ResponseBody } from '@shree/contracts';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
type Line = Pick<Basket['lines'][number], 'unitId' | 'name' | 'unit' | 'quantity' | 'sku'>;
export function Composer({ addresses, basket }: { addresses: Address[]; basket: Basket }) {
  const [lines, set] = useState<Line[]>(basket.lines);
  const [found, results] = useState<Listing | null>(null);
  const router = useRouter();
  return (
    <div className="columns">
      <section className="panel stack">
        <h2>Find a product</h2>
        <Form
          label="Find selling units"
          secondary
          run={async (f) => {
            results(null);
            const response = await fetch(
              '/api/v1/products?q=' + encodeURIComponent(value(f, 'query').trim()),
              { cache: 'no-store', signal: AbortSignal.timeout(8000) },
            ).catch(() => null);
            const body: ResponseBody<Listing> | null = await response?.json().catch(() => null);
            if (!body || 'error' in body) throw Error('Search unavailable. Try again.');
            results(body.data);
          }}
        >
          <Field label="Product or SKU" name="query" maxLength={60} type="search" />
        </Form>
        {found && (
          <p role="status">
            {found.count === 0
              ? 'No matching products.'
              : found.pages > 1
                ? 'First page shown. Narrow your search to find more.'
                : found.count === 1
                  ? '1 product found.'
                  : found.count + ' products found.'}
          </p>
        )}
        {found?.items.flatMap((p) =>
          p.variants.flatMap((v) =>
            v.units.map((u) => {
              const added = lines.some((l) => l.unitId === u.id);
              return (
                <div className="stack" key={u.id}>
                  <strong>
                    {p.name} · {v.sku}
                  </strong>
                  <small>
                    Minimum {u.minimum} {u.code} · Step {u.step}
                  </small>
                  <button
                    type="button"
                    className="outline"
                    disabled={added || lines.length >= 50}
                    onClick={() =>
                      set([
                        ...lines,
                        {
                          unitId: u.id,
                          name: p.name,
                          sku: v.sku,
                          unit: u.code,
                          quantity: u.minimum,
                        },
                      ])
                    }
                  >
                    {added ? 'Added' : 'Add'} {v.sku} · {u.code}
                  </button>
                </div>
              );
            }),
          ),
        )}
      </section>
      <section className="panel stack">
        <h2>Request details · {lines.length}/50</h2>
        {!lines.length && <p>Add at least one selling unit.</p>}
        <Form
          label="Submit quotation request"
          disabled={!lines.length || lines.length > 50}
          confirm="Submit this request for review?"
          run={async (f) => {
            const result = await send<{ id: string }>('rfqs', {
              addressId: value(f, 'addressId'),
              notes: value(f, 'notes'),
              lines: lines.map((l) => ({ unitId: l.unitId, quantity: value(f, l.unitId) })),
            });
            router.push('/wholesale/quotations/' + result.id);
          }}
        >
          {lines.map((l) => (
            <div className="stack" key={l.unitId}>
              <b>{l.name}</b>
              <Field
                label={l.sku + ' quantity in ' + l.unit}
                name={l.unitId}
                inputMode="decimal"
                defaultValue={l.quantity}
              />
              <button
                className="outline"
                type="button"
                onClick={() => set(lines.filter((r) => r.unitId !== l.unitId))}
              >
                Remove {l.sku} · {l.unit}
              </button>
            </div>
          ))}
          <label>
            Delivery address
            <select name="addressId">
              {addresses.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.addressLine1} · {a.pincode}
                </option>
              ))}
            </select>
          </label>
          <Field name="notes" label="Project notes" maxLength={500} required={false} />
        </Form>
      </section>
    </div>
  );
}
