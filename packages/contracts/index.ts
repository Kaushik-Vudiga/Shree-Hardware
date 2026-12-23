import { z } from 'zod';
export type ResponseBody<T> =
  { data: T; requestId: string } | { error: { code: string; message: string }; requestId: string };
export type Health = { status: 'ok' };
export const email = z.email().max(320).toLowerCase();
export const password = z.string().min(12).max(128);
export const credentials = z.strictObject({ email, password });
export const name = z.string().trim().min(1).max(100);
export const registration = credentials.extend({ firstName: name, consent: z.literal(true) });
export const confirmEmail = z.strictObject({ token: z.string().regex(/^[a-f0-9]{64}$/) });
export type StaffSummary = {
  id: string;
  status: string;
  firstName: string;
  roles: { name: string; assignedAt: string }[];
  permissions: string[];
};
export type Member = {
  emailVerified: boolean;
  id: string;
  email: string;
  firstName: string;
  permissions: string[];
};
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
  priceId?: string;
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
export const categoryChange = z.strictObject({
  name,
  parentId: id.nullable(),
  isActive: z.boolean(),
  revision: z.iso.datetime(),
});
export type ManagedCategory = Category & {
  parentId: string | null;
  isActive: boolean;
  updatedAt: string;
};
export const productChange = z.union([
  z.strictObject({ archive: z.literal(true), revision: z.iso.datetime() }),
  z.strictObject({
    name,
    description: z.string().max(500),
    isFeatured: z.boolean().optional(),
    brand: z.string().trim().min(1).max(120).nullable().optional(),
    revision: z.iso.datetime(),
  }),
]);
export type Product = Category & {
  revision: string;
  isFeatured: boolean;
  matchedUnit?: string;
  brand?: string;
  images: ProductPhoto[];
  saved: boolean;
  categorySlug: string;
  description: string;
  variants: Variant[];
  category: string;
};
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

export const profile = z.strictObject({ firstName: name });
export const address = z.strictObject({
  recipientName: name,
  phone: z.string().regex(/^\+?\d{7,15}$/),
  addressLine1: name,
  city: name,
  state: name,
  stateCode: name.toUpperCase().regex(/^[A-Z0-9-]{2,10}$/),
  pincode: z.string().regex(/^[1-9]\d{5}$/),
});
export const defaultAddress = z.strictObject({ kind: z.enum(['shipping', 'billing']) });
export type Address = z.infer<typeof address> & {
  id: string;
  isDefaultShipping?: boolean;
  isDefaultBilling?: boolean;
};
export const confirmPassword = z.strictObject({ currentPassword: password });
export const passwordChange = confirmPassword
  .extend({ newPassword: password })
  .refine((v) => v.currentPassword !== v.newPassword, 'Choose a different password');
export type SessionSummary = { createdAt: string; expiresAt: string; others: number };
export const apply = z.strictObject({
  businessName: name,
  businessType: z.enum([
    'RETAILER',
    'CONTRACTOR',
    'BUILDER',
    'ELECTRICIAN',
    'PLUMBER',
    'INSTITUTION',
    'OTHER',
  ]),
  addressId: id,
});
export const review = z.strictObject({
  decision: z.enum(['APPROVED', 'REJECTED', 'SUSPENDED', 'REINSTATED']),
  expected: z.iso.datetime().optional(),
  reason: z.string().trim().min(3).max(400),
});
export const tiers = z.strictObject({
  expected: id.optional(),
  effectiveAt: z.iso.datetime().optional(),
  unitId: id,
  bands: z
    .array(z.strictObject({ minimum: qty, price: money }))
    .min(1)
    .max(12),
});
export type Application = {
  proofMaxBytes?: number;
  documents: { id: string; documentType: string }[];
  id: string;
  businessName: string;
  businessType: string;
  city: string;
  status: string;
  account: {
    status: string;
    updatedAt: string;
    approvedAt: string;
    suspendedAt: string | null;
  } | null;
};
export type Delivery = {
  status: 'UNCONFIGURED' | 'OUTSIDE' | 'COVERED';
  fee: string | null;
  minimum: string | null;
  freeAbove: string | null;
};
export const requestFilter = z.strictObject({
  q: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z
    .enum(['ALL', 'SUBMITTED', 'UNDER_REVIEW', 'QUOTED', 'CLOSED', 'CANCELLED'])
    .default('ALL'),
});
export const rfq = z.strictObject({
  addressId: id,
  notes: z.string().trim().max(500),
  lines: z.array(lineInput).min(1).max(50),
});

export type RFQ = {
  id: string;
  requestNumber: string;
  status: string;
  enabled: boolean;
  addressId: string | null;
  address: { city: string; pincode: string } | null;
  quotations: {
    id: string;
    version: number;
    status: string;
    terms: string;
    validUntil: string;
    subtotalAmount: string;
    deliveryAmount: string;
    taxAmount: string;
    grandTotal: string;
    convertedOrder: { id: string } | null;
    items: { salesUnitId: string; unitPrice: string; lineTotal: string; taxAmount: string }[];
  }[];
  customerNotes: string | null;
  items: {
    salesUnitId: string;
    productNameSnapshot: string;
    skuSnapshot: string;
    requestedQuantity: string;
    sellingUnitCodeSnapshot: string;
  }[];
};
export const previewInput = z.strictObject({
  addressId: id,
  coupon: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9_-]{1,60}$/)
    .optional(),
});
export const orderInput = previewInput.extend({
  digest: z.string().regex(/^[a-f0-9]{64}$/),
  submissionKey: id,
});
export type Preview = {
  discount: string | null;
  taxable: string | null;
  basket: Basket;
  delivery: Delivery;
  fee: string | null;
  tax: string | null;
  total: string | null;
  blocked: string | null;
  digest: string | null;
};
export function paymentLabel(
  order: Pick<OrderSummary, 'status' | 'paymentStatus' | 'paymentAttempts'>,
) {
  if (order.paymentAttempts.some((a) => a.status === 'REQUIRES_REVIEW'))
    return 'Verification required';
  if (order.status === 'CANCELLED' && order.paymentStatus === 'PENDING') return 'Closed unpaid';
  if (order.paymentStatus === 'FAILED') return 'Failed';
  return order.paymentStatus.replaceAll('_', ' ');
}
export type OrderSummary = {
  paymentAttempts: { status: string }[];
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  grandTotal: string;
  createdAt: string;
};
export type OrderDetail = OrderSummary & {
  invoice: { invoiceNumber: string } | null;
  discountAmount: string;
  paymentAttempts: { status: string }[];
  inventoryReservations: { expiresAt: string }[];
  addresses: { recipientName: string; addressLine1: string; city: string; pincode: string }[];
  shipments: { carrierName: string | null; status: string; deliveredAt: string | null }[];
  subtotalAmount: string;
  taxAmount: string;
  deliveryAmount: string;
  items: {
    id: string;
    quantityBase: string;
    baseUnitCodeSnapshot: string;
    productNameSnapshot: string;
    skuSnapshot: string;
    quantitySelling: string;
    sellingUnitCodeSnapshot: string;
    lineTotal: string;
  }[];
  statusHistory: { newStatus: string; changedAt: string }[];
};
export type QueueOrder = Omit<OrderSummary, 'createdAt'> & {
  invoice: { invoiceNumber: string } | null;
  paymentAttempts: { status: string }[];
  fulfillmentStatus: string;
  items: { skuSnapshot: string; quantityBase: string; baseUnitCodeSnapshot: string }[];
};
export type Notice = { id: string; subject: string; body: string; readAt: string | null };
export const returnStates = [
  'ALL',
  'REQUESTED',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'PICKUP_SCHEDULED',
  'RECEIVED',
  'INSPECTED',
  'REFUND_PENDING',
  'COMPLETED',
  'CANCELLED',
] as const;
const calendar = z
  .union([z.iso.date().refine((s) => s >= '1900-01-01' && s <= '9999-12-30'), z.literal('')])
  .default('');
const dates = { from: calendar, to: calendar };
const orderedDays = (q: { from: string; to: string }) => !q.from || !q.to || q.from <= q.to;
export function istBounds(from: string, to: string) {
  return {
    gte: from ? new Date(from + 'T00:00:00+05:30') : undefined,
    lt: to ? new Date(Date.parse(to + 'T00:00:00+05:30') + 86400000) : undefined,
  };
}
export const movementFilter = z
  .strictObject({
    ...dates,
    page: requestFilter.shape.page,
    q: requestFilter.shape.q,
    type: z
      .enum([
        'ALL',
        'OPENING_BALANCE',
        'PURCHASE_RECEIPT',
        'MANUAL_ADJUSTMENT',
        'SALE_COMMIT',
        'RETURN_RESTOCK',
        'TRANSFER_IN',
        'TRANSFER_OUT',
        'RESERVATION',
        'RESERVATION_RELEASE',
        'RESERVATION_COMMIT',
      ])
      .default('ALL'),
  })
  .refine(orderedDays);
export type Movement = {
  id: string;
  transactionType: string;
  createdAt: string;
  onHandDelta: string;
  reservedDelta: string;
  onHandAfter: string;
  reservedAfter: string;
  referenceType: string | null;
  referenceId: string | null;
  reason: string | null;
  variant: { sku: string; product: { name: string }; baseUom: { code: string } };
};

export const returnFilters = z
  .strictObject({
    ...dates,
    page: z.coerce.number().int().min(1).max(10000).default(1),
    status: z.enum(returnStates).default('ALL'),
    q: z
      .string()
      .trim()
      .max(80)
      .regex(/^[a-zA-Z0-9-]*$/)
      .default(''),
  })
  .refine(orderedDays);
export type ReturnQueue = {
  more: boolean;
  enabled: boolean;
  rows: {
    id: string;
    requestNumber: string;
    order: { orderNumber: string };
    requestedAt: string;
    history?: { newStatus: string; changedAt: string }[];
    reason: string;
    status: string;
    items: {
      quantityBase: string;
      condition: string;
      orderItem: { skuSnapshot: string; baseUnitCodeSnapshot: string };
    }[];
    refunds: { amount: string; status: string }[];
  }[];
};
const istDay = (offset: number) =>
  new Date(Date.now() + 19800000 + offset * 86400000).toISOString().slice(0, 10);
const reportDate = z.iso.date().refine((d) => d >= '1900-01-01');
export const range = z.strictObject({
  from: reportDate.default(() => istDay(-29)),
  to: reportDate.default(() => istDay(0)),
});
export type Metrics = {
  from: string;
  to: string;
  orders: number;
  count: number;
  cancelled: number;
  gross: string;
  average: string;
  days: { date: string; orders: number; paid: number; cancelled: number; gross: string }[];
};
export type AuditEntry = {
  id: string;
  entityType: string;
  action: string;
  createdAt: string;
  actorUserId: string | null;
  entityId: string | null;
};
export const refundFilter = z
  .strictObject({
    ...dates,
    page: z.coerce.number().int().min(1).max(10000).default(1),
    status: z
      .enum(['OPEN', 'PENDING', 'PROCESSING', 'FAILED', 'SUCCEEDED', 'CANCELLED'])
      .default('OPEN'),
  })
  .refine(orderedDays);
export type RefundReview = {
  id: string;
  status: string;
  amount: string;
  updatedAt: string;
  returnRequest: { requestNumber: string } | null;
  paymentAttempt?: { order: { orderNumber: string } };
};

const positiveMoney = money.refine((v) => /[1-9]/.test(v), 'Enter a positive amount.');
export const cancelSchedule = z.strictObject({
  unitId: id,
  expected: id,
  kind: z.enum(['RETAIL', 'WHOLESALE']),
});
export const retailChange = z.strictObject({
  expectedId: id,
  unitId: id,
  expected: money,
  price: positiveMoney,
  effectiveAt: z.iso.datetime().optional(),
});
export const couponDraft = z
  .strictObject({
    code: previewInput.shape.coupon.unwrap(),
    name: name.max(160),
    type: z.enum(['FIXED_AMOUNT', 'PERCENTAGE']),
    value: positiveMoney,
    minimumOrderAmount: money.nullable(),
    maximumDiscount: positiveMoney.nullable(),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    usageLimit: z.number().int().positive().max(2147483647),
    perCustomerLimit: z.number().int().positive().max(2147483647),
  })
  .refine(
    (x) =>
      x.perCustomerLimit <= x.usageLimit &&
      Date.parse(x.endsAt) > Date.parse(x.startsAt) &&
      (x.type !== 'PERCENTAGE' || /^(?:[0-9]{1,2}(?:\.[0-9]{1,2})?|100(?:\.00?)?)$/.test(x.value)),
    'Check limits, dates and percentage.',
  );
export type CouponRow = Omit<
  z.infer<typeof couponDraft>,
  'code' | 'usageLimit' | 'perCustomerLimit'
> & {
  usageLimit: number | null;
  perCustomerLimit: number | null;
  id: string;
  status: string;
  updatedAt: string;
  coupon: { code: string; _count: { redemptions: number } };
};

export const orderFilters = z.strictObject({
  q: z.string().trim().max(80).default(''),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z
    .enum([
      'ALL',
      'PENDING_PAYMENT',
      'CONFIRMED',
      'PROCESSING',
      'PACKED',
      'PARTIALLY_DISPATCHED',
      'OUT_FOR_DELIVERY',
      'DELIVERED',
      'CANCELLED',
      'PARTIALLY_RETURNED',
      'RETURNED',
    ])
    .default('ALL'),
});
export type OrderFilters = z.infer<typeof orderFilters>;
export type PageSlice<T> = { items: T[]; more: boolean };
export type StockAlerts = PageSlice<Stock & { reorder: string }> & { low: number; out: number };
export const directoryQuery = z.strictObject({
  account: z.union([id, z.literal('')]).optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  status: z.enum(['ALL', 'ACTIVE', 'PENDING_VERIFICATION', 'SUSPENDED']).default('ALL'),
});
export type DirectoryCustomer = {
  id: string;
  createdAt: string;
  status: string;
  customerProfile: { firstName: string };
};
export type CustomerView = DirectoryCustomer & {
  verified: boolean;
  orders?: { orderNumber: string; status: string; createdAt: string }[];
  wholesaleAccount?: { status: string } | null;
};

// Staff payment exception evidence. Dates refer to local receipt or attempt update in IST.
export const reviewStates = ['ALL', 'LATE', 'MISMATCH', 'UNMATCHED', 'REVIEW'] as const;
export const evidenceSource = z.enum(['EVENT', 'ATTEMPT']);
const optionalDay = z.union([reportDate, z.literal('')]).default('');
export const paymentReviewQuery = z
  .strictObject({
    page: z.coerce.number().int().min(1).max(10000).default(1),
    status: z.enum(reviewStates).default('ALL'),
    source: z.enum(['ALL', 'EVENT', 'ATTEMPT']).default('ALL'),
    from: optionalDay,
    to: optionalDay,
  })
  .refine((v) => !v.from || !v.to || v.from <= v.to);
export const paymentEvidence = z.strictObject({
  id,
  source: evidenceSource,
  classification: z.enum(['LATE', 'MISMATCH', 'UNMATCHED', 'REVIEW']),
  observedAt: z.iso.datetime(),
  attemptId: id.nullable(),
  attemptStatus: z.string().nullable(),
  reservationStatus: z.string().nullable(),
  expected: z.string().nullable(),
  currency: z.string().nullable(),
  reported: z.string().nullable(),
  reportedCurrency: z.string().nullable(),
  providerOrder: z.string().nullable(),
  providerPayment: z.string().nullable(),
  orderNumber: z.string().optional(),
});
export type PaymentEvidence = z.infer<typeof paymentEvidence>;
export const topics = ['SELLER', 'TAX', 'DELIVERY', 'OPERATIONS', 'SUPPORT'] as const;
export const configTopic = z.enum(topics);
export type ConfigTopic = z.infer<typeof configTopic>;
const proposalCode = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9_-]{1,40}$/);
const plain = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (v) =>
      !/(?:rzp_(?:test|live)_|-----BEGIN |postgres(?:ql)?:\/\/|(?:secret|token|password|api[_ -]?key)\s*[:=])/i.test(
        v,
      ),
    'Do not include credentials',
  );
const clockTime = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);
const optionalMoney = z.union([money, z.literal('')]);
const rate = z.string().regex(/^(?:0|[1-9]\d?)(?:\.\d{1,4})?$|^100(?:\.0{1,4})?$/);
const day = z.iso.date().refine((v) => v >= '1900-01-01');
const proposal = {
  SELLER: z
    .strictObject({
      legalName: plain,
      address: plain,
      stateCode: z.string().regex(/^\d{2}$/),
      gstin: z.union([z.literal(''), z.string().regex(/^\d{2}[A-Z0-9]{13}$/)]),
      invoicePrefix: z.string().regex(/^[A-Z0-9-]{1,20}$/),
      financialYear: plain,
      firstNumber: z.string().regex(/^[1-9]\d{0,8}$/),
      invoiceHeading: plain,
    })
    .refine((v) => !v.gstin || v.gstin.startsWith(v.stateCode), 'Check registration state'),
  TAX: z
    .strictObject({
      category: plain,
      hsn: z.string().regex(/^(?:\d{4}|\d{6}|\d{8})$/),
      sku: plain,
      supply: z.enum(['INTRA_STATE', 'INTER_STATE']),
      component: z.enum(['CGST', 'SGST', 'IGST', 'CESS']),
      rate,
    })
    .refine(
      (v) =>
        v.component === 'CESS' ||
        (v.supply === 'INTRA_STATE' ? v.component !== 'IGST' : v.component === 'IGST'),
      'Check tax component',
    ),
  DELIVERY: z
    .strictObject({
      zone: plain,
      pin: z.string().regex(/^[1-9]\d{5}$/),
      fee: money,
      minimum: optionalMoney,
      opens: clockTime,
      closes: clockTime,
      availability: z.enum(['AVAILABLE', 'UNAVAILABLE']),
    })
    .refine((v) => v.opens < v.closes, 'End time must follow start time'),
  OPERATIONS: z.strictObject({
    holdMinutes: z.string().regex(/^[1-9]\d{0,5}$/),
    wholesaleEligibility: plain,
    returnEligibility: plain,
    cancellation: plain,
    warranty: plain,
    refundPolicy: plain,
    notificationConsent: plain,
  }),
  SUPPORT: z.strictObject({
    contact: email,
    delivery: plain,
    returns: plain,
    warranty: plain,
    privacy: plain,
    terms: plain,
  }),
};
export const proposalSchemas = proposal;
export const draftQuery = z.strictObject({
  topic: configTopic,
  code: proposalCode.optional(),
  page: z.coerce.number().int().min(1).max(10000).default(1),
});
export const proposalInput = z
  .strictObject({
    topic: configTopic,
    code: proposalCode,
    baseVersion: z.int().min(0).max(2147483646),
    validFrom: day,
    validUntil: z.union([day, z.literal('')]),
    body: z.record(z.string(), z.string()),
  })
  .refine((v) => !v.validUntil || v.validUntil > v.validFrom, 'Check validity interval')
  .transform((v, ctx) => {
    const fields = proposal[v.topic].safeParse(v.body);
    if (!fields.success) {
      for (const issue of fields.error.issues)
        ctx.addIssue({ code: 'custom', message: issue.message, path: ['body', ...issue.path] });
      return z.NEVER;
    }
    return { ...v, body: fields.data };
  });
export const proposalReview = z.strictObject({
  decision: z.enum(['ENDORSED', 'REJECTED']),
  note: plain.refine((s) => s.length >= 3),
});
export type ProposalRow = {
  id: string;
  code: string;
  topic: ConfigTopic;
  version: number;
  createdAt: string;
  validFrom: string;
  validUntil: string | null;
  body: Record<string, string>;
  mine: boolean;
  review: null | { decision: string; note: string; createdAt: string };
};

export const wholesaleScope = z.enum(['accounts', 'applications']);
export const tierPage = z.strictObject({ page: requestFilter.shape.page });
export const applicationSearch = z.strictObject({
  ...tierPage.shape,
  q: requestFilter.shape.q,
  status: z
    .enum(['ALL', 'SUBMITTED', 'UNDER_REVIEW', 'REJECTED', 'APPROVED', 'WITHDRAWN', 'DRAFT'])
    .default('SUBMITTED'),
});
export const accountSearch = applicationSearch.extend({
  status: z.enum(['ALL', 'ACTIVE', 'SUSPENDED', 'CLOSED']).default('ALL'),
});
export type WholesaleRow = Omit<Application, 'documents'> & {
  submittedAt: string;
  reviewedAt: string | null;
};
export type WholesaleDetail = Application &
  WholesaleRow & {
    reviewNotes?: string | null;
    history?: { action: string; createdAt: string }[];
    applicant: {
      status: string;
      orders?: { orderNumber: string; status: string }[];
      quotationRequests?: { requestNumber: string; status: string }[];
    };
  };
export type TierHistory = PageSlice<{
  cancelledAt: string | null;
  id: string;
  minimumQuantity: string;
  maximumQuantity: string | null;
  unitPrice: string;
  validFrom: string;
  validTo: string | null;
  isActive: boolean;
}> & {
  asOf: number;
  unit: {
    isActive: boolean;
    sellingUom: { code: string };
    variant: { sku: string; status: string; product: { status: string } };
  };
};

export const asset = z.enum(['front', 'side', 'detail']);
export const gallery = z
  .strictObject({
    expected: z.array(id).max(3),
    images: z
      .array(
        z.strictObject({
          view: asset,
          alt: z.string().trim().min(3).max(200),
          primary: z.boolean(),
        }),
      )
      .max(3),
  })
  .refine(
    ({ images }) =>
      new Set(images.map((i) => i.view)).size === images.length &&
      (!images.length || images.filter((i) => i.primary).length === 1),
    'Select different views and exactly one primary.',
  );
export type ProductPhoto = z.infer<typeof gallery>['images'][number] & { id: string };
const paise = (raw: string) => {
  if (!money.safeParse(raw).success) return BigInt(0);
  const [n, f = ''] = raw.split('.');
  return BigInt(n + f.padEnd(2, '0'));
};
export const storeFilters = browse
  .extend({
    collection: z.literal('featured').optional(),
    brand: z.string().trim().min(1).max(120).optional(),
    attribute: name.optional(),
    value: name.optional(),
    stock: z.enum(['available', 'unavailable']).optional(),
    sort: z.enum(['name', 'recent', 'price-asc', 'price-desc']).default('recent'),
    minPrice: money.optional(),
    maxPrice: money.optional(),
  })
  .refine((f) => !!f.attribute === !!f.value, 'Use a specification name and value together.')
  .refine(
    (f) => !f.minPrice || !f.maxPrice || paise(f.minPrice) <= paise(f.maxPrice),
    'Check the price range.',
  );
export type StoreFilters = z.infer<typeof storeFilters>;
export const adminCatalogue = browse.extend({
  state: z.enum(['ACTIVE', 'ARCHIVED']).default('ACTIVE'),
});

export const promotionSearch = z.strictObject({
  ...tierPage.shape,
  q: requestFilter.shape.q,
  status: z
    .enum(['ALL', 'DRAFT', 'SCHEDULED', 'ACTIVE', 'PAUSED', 'EXPIRED', 'ARCHIVED'])
    .default('ALL'),
});
export type CouponHistory = PageSlice<{
  redeemedAt: string;
  order?: { orderNumber: string; status: string };
}> & { code: string; changes?: { action: string; createdAt: string }[] };

export type StatusCount = { status: string; count: number };
export type Activity = {
  from: string;
  to: string;
  orders: StatusCount[];
  quoted: number;
  placed: string;
  customers?: number;
  segments: StatusCount[];
  categories: { category: string | null; total: string }[];
  inventory?: { available: number; low: number; out: number; movements: number };
  top: { sku: string; total: string }[];
  applications?: StatusCount[];
  quotations?: StatusCount[];
  returns?: StatusCount[];
  redemptions?: number;
  payments?: {
    attempts: StatusCount[];
    refunds: StatusCount[];
    captured: string;
    refunded: string;
    failedEvents: number;
  };
};

const tally = z.int().nonnegative();
const loopStatus = z.strictObject({
  enabled: z.boolean(),
  busy: z.boolean(),
  lastSuccess: z.iso.datetime().nullable(),
  lastFailure: z.iso.datetime().nullable(),
  durationMs: tally.nullable(),
  completed: tally,
  failed: tally.nullable(),
  due: tally,
  oldest: tally.nullable(),
});
export const workerSummary = z.strictObject({
  asOf: z.iso.datetime(),
  reservations: loopStatus,
  quotations: loopStatus,
  outbox: z.strictObject({
    external: z.literal(false),
    waiting: tally,
    oldest: tally.nullable(),
    exhausted: tally,
  }),
  financial: z.strictObject({ held: tally, events: tally, polling: z.literal(false) }).optional(),
});
export type WorkerSummary = z.infer<typeof workerSummary>;
