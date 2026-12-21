'use client';
import { Gallery, Specs, specs, AddVariant } from './gallery';
import { useRef, useState } from 'react';
import { Form, Field, value } from './forms';
import { send } from '../lib/api';
import type { Category, Product, Stock } from '@shree/contracts';
export function Publish({
  categories,
  units,
}: {
  categories: Category[];
  units: { code: string; dimension: string }[];
}) {
  const [key, reset] = useState(0);
  const [base, change] = useState('PCS');
  const [multi, setMulti] = useState(false);
  return (
    <div className="stack" key={key}>
      <details className="panel">
        <summary>New category</summary>
        <Form
          label="Create category"
          run={async (f) => {
            await send('admin/categories', { name: value(f, 'name'), slug: value(f, 'slug') });
            reset(key + 1);
          }}
        >
          <Field label="Category name" name="name" />
          <Field label="URL slug" pattern="[a-z0-9]+(\-[a-z0-9]+)*" name="slug" />
        </Form>
      </details>
      {categories.length > 0 && (
        <details className="panel">
          <summary>New product</summary>
          <Form
            label="Publish product"
            run={async (f) => {
              const selling = [{ code: base, price: value(f, 'price'), factor: '1' }];
              if (multi)
                selling.push({
                  code: value(f, 'unit'),
                  price: value(f, 'unitPrice'),
                  factor: value(f, 'factor'),
                });
              await send('admin/products', {
                name: value(f, 'name'),
                slug: value(f, 'slug'),
                description: value(f, 'description'),
                categoryId: value(f, 'category'),
                variants: [
                  {
                    sku: value(f, 'sku'),
                    label: value(f, 'label'),
                    base,
                    specs: specs(f),
                    units: selling,
                  },
                ],
              });
              reset(key + 1);
            }}
          >
            <Field label="Product name" name="name" />
            <Field label="URL slug" name="slug" pattern="[a-z0-9]+(\-[a-z0-9]+)*" />
            <Field label="Description" name="description" maxLength={500} />
            <label>
              Category
              <select name="category">
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <Field label="SKU" name="sku" />
            <Field label="Variant name" name="label" />
            <label>
              Stock unit
              <select value={base} onChange={(e) => change(e.target.value)}>
                {units.map((u) => (
                  <option key={u.code}>{u.code}</option>
                ))}
              </select>
            </label>
            <Field label="Retail price per stock unit (₹)" name="price" inputMode="decimal" />
            <label className="row">
              <input type="checkbox" checked={multi} onChange={() => setMulti(!multi)} />
              Additional selling unit
            </label>
            {multi && (
              <>
                <label>
                  Sell as
                  <select name="unit" required>
                    {units
                      .filter(
                        (u) =>
                          u.code !== base &&
                          u.dimension === units.find((b) => b.code === base)?.dimension,
                      )
                      .map((u) => (
                        <option key={u.code}>{u.code}</option>
                      ))}
                  </select>
                </label>
                <Field label="Stock units per pack" name="factor" inputMode="decimal" />
                <Field label="Pack price (₹)" name="unitPrice" inputMode="decimal" />
              </>
            )}
            <Specs />
            <p>Starts with zero stock. Tax classification pending.</p>
          </Form>
        </details>
      )}
    </div>
  );
}
import { RetailForm } from './prices';
import Link from 'next/link';
export function Edit({
  brands,
  item,
  pricing,
  units,
}: {
  brands: { name: string }[];
  item: Product;
  pricing: boolean;
  units: { code: string; dimension: string }[];
}) {
  return (
    <details className="panel">
      <summary>
        {item.name} · {item.variants[0].sku}
      </summary>
      <Form
        label="Save details"
        success="Details saved."
        run={(f) =>
          send(
            'admin/products/' + item.id,
            {
              revision: item.revision,
              isFeatured: f.has('featured') === item.isFeatured ? undefined : f.has('featured'),
              brand:
                value(f, 'brand').trim() === (item.brand ?? '')
                  ? undefined
                  : value(f, 'brand').trim() || null,
              name: value(f, 'name'),
              description: value(f, 'description'),
            },
            'PATCH',
          )
        }
      >
        <Field label="Product name" name="name" defaultValue={item.name} />
        <label>
          <input name="featured" type="checkbox" defaultChecked={item.isFeatured} /> Include in
          featured collection
        </label>
        <Field
          label="Active brand name"
          name="brand"
          defaultValue={item.brand ?? ''}
          list={'brands-' + item.id}
          maxLength={120}
          required={false}
        />
        <datalist id={'brands-' + item.id}>
          {brands.map((b) => (
            <option key={b.name} value={b.name} />
          ))}
        </datalist>
        <small>Enter an existing brand exactly. Clear the field to remove the current brand.</small>
        <Field
          label="Description"
          name="description"
          required={false}
          defaultValue={item.description}
        />
      </Form>
      <Gallery item={item} />
      {item.variants.map((v) => (
        <p key={v.id}>
          {v.sku} ·{' '}
          {v.units.map((u) => '1 ' + u.code + ' = ' + u.factor + ' ' + v.base).join(' · ')}
        </p>
      ))}
      {pricing && (
        <>
          <AddVariant item={item} units={units} />
          <RetailForm item={item} />
          {item.variants.flatMap((v) =>
            v.units.map((u) => (
              <Link
                prefetch={false}
                className="row gold"
                key={u.id}
                href={'/admin/products/retail/' + u.id}
              >
                Retail history · {v.sku} · {u.code}
              </Link>
            )),
          )}
          {item.variants.flatMap((v) =>
            v.units.map((u) => (
              <Link className="row gold" key={u.id} href={'/admin/wholesale/pricing/' + u.id}>
                Wholesale pricing · {v.sku} · {u.code}
              </Link>
            )),
          )}
        </>
      )}
      <Form
        label="Archive"
        secondary
        confirm="Archive this product and remove it from the storefront?"
        run={() =>
          send('admin/products/' + item.id, { archive: true, revision: item.revision }, 'PATCH')
        }
      />
    </details>
  );
}
export function Adjustment({ item }: { item: Stock }) {
  const [key, setKey] = useState(0);
  const operation = useRef<string | null>(null);
  return (
    <details>
      <summary>Adjust stock</summary>
      <Form
        label="Apply adjustment"
        success="Stock adjusted."
        run={async (f) => {
          operation.current ??= crypto.randomUUID();
          await send('admin/inventory/adjustments', {
            variantId: item.id,
            delta: value(f, 'delta'),
            reason: value(f, 'reason'),
            operationId: operation.current,
          });
          operation.current = null;
          setKey(key + 1);
        }}
      >
        <div key={key} className="stack">
          <Field
            name="delta"
            label={'Change in ' + item.base + ' (+/−)'}
            type="number"
            step="any"
          />
          <Field name="reason" label="Reason" minLength={3} maxLength={300} />
        </div>
      </Form>
    </details>
  );
}
