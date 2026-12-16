import { z } from 'zod';
export type ResponseBody<T> =
  { data: T; requestId: string } | { error: { code: string; message: string }; requestId: string };
export type Health = { status: 'ok' };
export const email = z.email().max(320).toLowerCase();
export const password = z.string().min(12).max(128);
export const credentials = z.strictObject({ email, password });
export const name = z.string().trim().min(1).max(100);
export const registration = credentials.extend({ firstName: name, consent: z.literal(true) });
export type Member = { id: string; email: string; firstName: string; permissions: string[] };
export const id = z.uuid();

export const qty = z.string().regex(/^(0|[1-9]\d{0,10})(\.\d{1,6})?$/);
export const money = z.string().regex(/^(0|[1-9]\d{0,10})(\.\d{1,2})?$/);
export const slug = z
  .string()
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
export const category = z.strictObject({ name, slug, parentId: id.optional() });
export const unitInput = z.strictObject({
  code: name,
  factor: qty,
  price: money,
  step: qty.default('1'),
  minimum: qty.default('1'),
});
export const productInput = z.strictObject({
  name,
  slug,
  categoryId: id,
  description: z.string().trim().max(500),
  variants: z
    .array(
      z.strictObject({
        sku: name.max(80),
        label: name,
        base: name,
        units: z.array(unitInput).min(1).max(10),
        specs: z
          .array(z.strictObject({ name, value: name }))
          .max(15)
          .default([]),
      }),
    )
    .min(1)
    .max(20),
});
export const adjust = z.strictObject({
  variantId: id,
  delta: z.string().regex(/^-?(0|[1-9]\d{0,10})(\.\d{1,6})?$/),
  reason: z.string().trim().min(3).max(300),
  operationId: id,
});
export const lineInput = z.strictObject({ unitId: id, quantity: qty });
export const browse = z.strictObject({
  q: z.string().trim().max(100).default(''),
  category: slug.optional(),
  page: z.coerce.number().int().min(1).max(5000).default(1),
  sort: z.enum(['recent', 'name']).default('recent'),
});
export type Category = { id: string; name: string; slug: string };
export type Unit = {
  id: string;
  code: string;
  minimum: string;
  step: string;
  factor: string;
  price: string | null;
  available: boolean;
  tiers: { minimum: string; maximum: string | null; price: string }[];
};
export type Variant = {
  id: string;
  sku: string;
  label: string;
  base: string;
  units: Unit[];
  specs: { name: string; value: string }[];
};
export type Product = Category & { description: string; variants: Variant[]; category: string };
export type Listing = { items: Product[]; page: number; count: number; pages: number };
export type Stock = {
  id: string;
  name: string;
  sku: string;
  base: string;
  onHand: string;
  reserved: string;
  available: string;
};
export type Basket = {
  lines: {
    unitId: string;
    name: string;
    sku: string;
    unit: string;
    quantity: string;
    price: string | null;
    total: string | null;
    warning: string | null;
  }[];
  subtotal: string | null;
};
