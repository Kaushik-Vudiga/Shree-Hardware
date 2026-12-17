'use client';
import { asset, type Product } from '@shree/contracts';
import { useState } from 'react';
import { Form, value, Field } from './forms';
import { send } from '../lib/api';

export function Gallery({ item }: { item: Product }) {
  const current = item.images;
  return (
    <details>
      <summary>Product images</summary>
      <p>
        Only local illustrations are available. Choose distinct views in display order and mark one
        primary. Choose None to remove an image.
      </p>
      <Form
        key={current.map((i) => i.id).join()}
        label="Save gallery"
        confirm="Replace this product’s placeholder gallery?"
        success="Gallery updated."
        run={(f) => {
          const images = [0, 1, 2].flatMap((n) =>
            value(f, 'view' + n)
              ? [
                  {
                    view: value(f, 'view' + n),
                    alt: value(f, 'alt' + n),
                    primary: value(f, 'primary') === String(n),
                  },
                ]
              : [],
          );
          if (images.length && images.filter((i) => i.primary).length !== 1)
            throw new Error('Mark one selected view as primary.');
          if (
            images.some((i) => i.alt.trim().length < 3) ||
            new Set(images.map((i) => i.view)).size !== images.length
          )
            throw new Error(
              'Choose different views and describe each in at least three characters.',
            );
          return send(
            'admin/products/' + item.id + '/images',
            { images, expected: current.map((i) => i.id) },
            'PUT',
          );
        }}
      >
        {[0, 1, 2].map((n) => (
          <fieldset key={n}>
            <legend>Position {n + 1}</legend>
            <label>
              View {n + 1}
              <select name={'view' + n} defaultValue={current[n]?.view ?? ''}>
                <option value="">None</option>
                {asset.options.map((v) => (
                  <option key={v} value={v}>
                    {v} placeholder
                  </option>
                ))}
              </select>
            </label>
            <label>
              Alternative text {n + 1}
              <input name={'alt' + n} maxLength={200} defaultValue={current[n]?.alt} />
            </label>
            <label className="row">
              <input
                type="radio"
                name="primary"
                value={n}
                defaultChecked={current[n]?.primary ?? (!n && !current.length)}
              />
              Primary {n + 1}
            </label>
          </fieldset>
        ))}
      </Form>
    </details>
  );
}
export function Specs() {
  return (
    <fieldset>
      <legend>Specifications (optional)</legend>
      {[1, 2, 3].map((i) => (
        <div className="row" key={i}>
          <Field name={'attr' + i} label={'Attribute ' + i} maxLength={100} required={false} />
          <Field name={'val' + i} label={'Value ' + i} maxLength={100} required={false} />
        </div>
      ))}
    </fieldset>
  );
}
export const specs = (f: FormData) =>
  [1, 2, 3].flatMap((i) => {
    const name = value(f, 'attr' + i),
      v = value(f, 'val' + i);
    return name || v ? [{ name, value: v }] : [];
  });
export function AddVariant({
  item,
  units,
}: {
  item: Product;
  units: { code: string; dimension: string }[];
}) {
  const [base, change] = useState(item.variants[0].base);
  return (
    <details>
      <summary>Add SKU</summary>
      <Form
        key={item.variants.length}
        label="Publish SKU"
        success="SKU published."
        confirm="Add this SKU with zero stock? Unit conversions cannot be edited later."
        run={(f) => {
          const pack = value(f, 'pack');
          return send('admin/products/' + item.id + '/variants', {
            sku: value(f, 'sku'),
            label: value(f, 'label'),
            base,
            specs: specs(f),
            units: [
              { code: base, factor: '1', price: value(f, 'price') },
              ...(pack
                ? [{ code: pack, factor: value(f, 'factor'), price: value(f, 'packPrice') }]
                : []),
            ],
          });
        }}
      >
        <Field label="New SKU" name="sku" />
        <Field label="New variant" name="label" />
        <label>
          Base unit
          <select value={base} onChange={(e) => change(e.target.value)}>
            {units.map((u) => (
              <option key={u.code}>{u.code}</option>
            ))}
          </select>
        </label>
        <Field label="Initial unit price (₹)" name="price" />
        <label>
          Additional selling unit
          <select key={base} name="pack">
            <option value="">None</option>
            {units
              .filter(
                (u) =>
                  u.code !== base && u.dimension === units.find((b) => b.code === base)?.dimension,
              )
              .map((u) => (
                <option key={u.code}>{u.code}</option>
              ))}
          </select>
        </label>
        <Field label="Base units per pack" name="factor" required={false} />
        <Field label="Initial pack price (₹)" name="packPrice" required={false} />
        <Specs />
      </Form>
    </details>
  );
}
