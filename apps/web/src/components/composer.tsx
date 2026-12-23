'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import type { Address, Basket, Listing, ResponseBody } from '@shree/contracts';
import { Alert, Badge, EmptyState } from '@shree/ui';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';

type Line = Pick<Basket['lines'][number], 'unitId' | 'name' | 'unit' | 'quantity' | 'sku'>;

export function Composer({ addresses, basket }: { addresses: Address[]; basket: Basket }) {
  const [lines, set] = useState<Line[]>(basket.lines);
  const [found, results] = useState<Listing | null>(null);
  const router = useRouter();
  return (
    <div className="columns">
      <section className="panel stack" aria-label="Find selling units">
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
          <Alert tone="info">
            {found.count === 0
              ? 'No matching products.'
              : found.pages > 1
                ? 'First page shown. Narrow your search to find more.'
                : found.count === 1
                  ? '1 product found.'
                  : found.count + ' products found.'}
          </Alert>
        )}
        {found?.items.flatMap((p) =>
          p.variants.flatMap((v) =>
            v.units.map((u) => {
              const added = lines.some((l) => l.unitId === u.id);
              return (
                <article className="checkout-address-card composer-result" key={u.id}>
                  <div className="between">
                    <strong>
                      {p.name} · {v.sku}
                    </strong>
                    <Badge tone={u.available ? 'success' : 'error'}>
                      {u.available ? 'In stock' : 'Out of stock'}
                    </Badge>
                  </div>
                  <small className="summary-note">
                    {u.code}
                    {u.factor !== '1' || u.code !== v.base
                      ? ' (1 ' + u.code + ' = ' + u.factor + ' ' + v.base + ')'
                      : ''}
                    {' · Min '}
                    {u.minimum} {u.code} · Step {u.step}
                  </small>
                  {u.price && (
                    <small className="summary-note">
                      Retail ₹{u.price} / {u.code}
                      {u.tiers.length > 0
                        ? ' · ' + u.tiers.length + ' wholesale tier(s) configured'
                        : ''}
                    </small>
                  )}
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
                </article>
              );
            }),
          ),
        )}
      </section>

      <section className="panel stack" aria-label="Quotation request lines">
        <div className="between">
          <h2>Request details</h2>
          <Badge tone={lines.length ? 'gold' : 'neutral'}>{lines.length}/50</Badge>
        </div>
        {!lines.length && (
          <EmptyState
            title="No selling units added"
            description="Add at least one selling unit from the search panel to submit a request."
          />
        )}
        <Form
          label="Submit quotation request"
          disabled={!lines.length || lines.length > 50}
          confirm="Submit this request for review? It does not place an order or reserve stock."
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
            <div className="checkout-address-card composer-line" key={l.unitId}>
              <strong>{l.name}</strong>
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
