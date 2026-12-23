import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { parseEnv } from 'node:util';
import { readFileSync } from 'node:fs';
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import AxeBuilder from '@axe-core/playwright';
async function auditPage(page, screen) {
  await expect(page).toHaveTitle(/\S/);
  const result = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect
    .soft(
      result.violations.map((v) => [v.id, v.nodes.slice(0, 2).map((n) => n.target)]),
      screen,
    )
    .toEqual([]);
}
async function confirmAction(scope, name) {
  await scope.getByRole('button', { name, exact: true }).click();
  const root = typeof scope.page === 'function' ? scope.page() : scope;
  const dialog = root.getByRole('dialog', { name });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await dialog.getByRole('button', { name, exact: true }).click();
  await expect(dialog).toBeHidden();
}
import pg from 'pg';
async function register(page) {
  const email = randomUUID() + '@example.invalid',
    password = randomUUID();
  await page.goto('/register');
  await page.getByLabel('First name').fill('Fixture');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page.getByText(email)).toBeVisible();
  return { email, password };
}
test('staff publishes and stocks a SKU, visitor shops and signs up with cart intact', async ({
  page,
  browser,
}, info) => {
  // Two sessions, selected accessibility scans and the complete refund lifecycle.
  test.setTimeout(300000);
  const account = await register(page);
  const env = parseEnv(readFileSync('.local/db.env', 'utf8'));
  const connectionString = env.MIGRATION_DATABASE_URL.replace(
    '/shree_hardware_dev',
    '/shree_hardware_test',
  );
  if (
    !/^postgresql:\/\/shree_migrator:[0-9a-f]{64}@127\.0\.0\.1:\d+\/shree_hardware_test$/.test(
      connectionString,
    )
  )
    throw Error('Test database required');
  const evidenceId = randomUUID();
  const c = new pg.Client({ connectionString });
  await c.connect();
  try {
    await c.query(
      "insert into webhook_events(id,provider,provider_event_id,event_type,processing_status,payload) values($1,'RAZORPAY',$2,'payment.captured','FAILED',$3)",
      [
        evidenceId,
        randomUUID(),
        { payment: { order_id: randomUUID(), id: randomUUID(), amount: 2900, currency: 'INR' } },
      ],
    );
    await c.query(
      "insert into user_roles select u.id,r.id,now() from users u, roles r where u.email=$1 and r.name='ADMIN'",
      [account.email],
    );
    await c.query(
      'update user_sessions set revoked_at=now() where user_id=(select id from users where email=$1)',
      [account.email],
    );
  } finally {
    await c.end();
  }
  await page.goto('/login');
  await page.getByLabel('Email').fill(account.email);
  await page.getByLabel('Password').fill(account.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('link', { name: 'Admin workspace' }).click();
  await expect(page.getByRole('heading', { name: 'Dashboard' })).toBeVisible();
  // Verify Phase 9 Slice 1 admin navigation across all supported widths (incl. 768px & 800px).
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'admin overflow at ' + width,
    ).toBeTruthy();
    if (width <= 800) {
      await expect(page.getByRole('navigation', { name: 'Staff navigation' })).toBeVisible();
      await expect(page.locator('aside#tools')).toBeHidden();
    } else {
      await expect(page.locator('aside#tools')).toBeVisible();
      await expect(page.getByRole('navigation', { name: 'Staff navigation' })).toBeHidden();
    }
    if ([390, 768, 800, 1440].includes(width))
      await page.screenshot({ path: info.outputPath('admin-nav-' + width + '.png') });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await expect(
    page.locator('aside#tools').getByRole('link', { name: 'Dashboard', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await auditPage(page, 'Admin dashboard');
  await page.screenshot({ path: info.outputPath('dashboard.png') });
  await page.getByRole('link', { name: 'Staff access', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Staff access', exact: true })).toBeVisible();
  const currentStaff = (await (await page.request.get('/api/v1/me')).json()).data;
  await page.getByLabel('Account ID', { exact: true }).fill(currentStaff.id);
  await page.getByRole('button', { name: 'Find staff' }).click();
  await page.waitForURL(/account=/);
  await page
    .locator('details.panel summary')
    .filter({ hasText: currentStaff.id.slice(0, 8) })
    .click();
  await expect(page.getByText(/staff\.read/)).toBeVisible();
  await auditPage(page, 'Staff permission review');
  await page.getByRole('link', { name: 'Diagnostics', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Worker diagnostics' })).toBeVisible();
  await expect(page.getByText(/External delivery disabled/)).toBeVisible();
  await expect(
    page.locator('aside#tools').getByRole('link', { name: 'Diagnostics', exact: true }),
  ).toHaveAttribute('aria-current', 'page');
  await auditPage(page, 'Worker diagnostics');
  await page.screenshot({ path: info.outputPath('admin-diagnostics-1440.png'), fullPage: true });
  const proposalCode = 'CASE-' + randomUUID().slice(0, 8).toUpperCase();
  await page.getByRole('link', { name: 'Configuration', exact: true }).click();
  await page.getByLabel('Topic').selectOption('OPERATIONS');
  await page.getByLabel('Proposal code').fill(proposalCode);
  await page.getByRole('button', { name: 'Open history' }).click();
  await page.getByText('New proposal · ' + proposalCode).click();
  await page.getByLabel('Proposed start (IST)').fill('2030-01-01');
  await page.getByLabel('Reservation minutes').fill('20');
  for (const label of [
    'Wholesale eligibility',
    'Return eligibility',
    'Cancellation policy',
    'Warranty',
    'Refund policy reference',
    'Notification consent boundaries',
  ])
    await page.getByLabel(label, { exact: true }).fill('Synthetic only');
  await page.getByRole('button', { name: 'Validate proposal' }).click();
  await expect(page.getByText('Validated preview · inactive')).toBeVisible();
  await auditPage(page, 'Inactive proposal preview');
  await page.getByRole('button', { name: 'Save inactive draft' }).click();
  await expect(page.getByText(proposalCode + ' · Version 1')).toBeVisible();
  await expect(page.getByText(/DRAFT · Inactive/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Record independent review' })).toHaveCount(0);
  await page.getByRole('link', { name: 'Payment review', exact: true }).click();
  await page.getByLabel('Exception', { exact: false }).first().selectOption('UNMATCHED');
  await page.getByRole('button', { name: 'Filter exceptions' }).click();
  await page.waitForURL(/status=UNMATCHED/);
  await auditPage(page, 'Payment exceptions');
  await page.getByRole('link', { name: 'Review evidence ' + evidenceId }).click();
  await expect(page.getByRole('heading', { name: 'Payment evidence' })).toBeVisible();
  await expect(page.getByText('INR 29.00')).toBeVisible();
  await expect(page.getByRole('link', { name: /View order/ })).toHaveCount(0);
  await page.setViewportSize({ width: 360, height: 800 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await auditPage(page, 'Mobile evidence');
  await page.screenshot({ path: info.outputPath('payment-evidence.png'), fullPage: true });
  const more = page.getByRole('button', { name: 'More', exact: true });
  await more.click();
  const tools = page.getByRole('dialog', { name: 'Admin workspace' });
  await expect(tools).toBeVisible();
  await auditPage(page, 'Mobile staff menu');
  await page.keyboard.press('Escape');
  await expect(more).toBeFocused();
  await more.click();
  await tools.getByRole('link', { name: 'Reports', exact: true }).click();
  await expect(tools).toBeHidden();
  await expect(page.locator('#tools')).toBeHidden();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.getByRole('heading', { name: 'Daily paid gross' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Successful ledger entries' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Top SKUs by paid line value' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Online inventory', exact: true })).toBeVisible();
  await auditPage(page, 'Reports');
  const csv = page.waitForEvent('download');
  await page.getByText('Export daily CSV').click();
  expect((await csv).suggestedFilename()).toMatch(/^orders-.*\.csv$/);
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    if (width < 800) await expect(page.locator('#tools')).toBeHidden();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    if ([320, 1440].includes(width))
      await page.screenshot({ path: info.outputPath('report-' + width + '.png'), fullPage: true });
  }
  await page.getByRole('link', { name: 'Audit', exact: true }).click();
  await expect(page.getByText('reports.export', { exact: true }).first()).toBeVisible();
  await page.getByRole('link', { name: 'Products', exact: true }).click();
  const code = 'test-' + randomUUID().slice(0, 8);
  await page.getByRole('link', { name: 'Manage categories' }).click();
  await expect(page.getByRole('heading', { name: 'Categories', exact: true })).toBeVisible();
  await auditPage(page, 'Category management');
  await page.getByRole('link', { name: 'Back to products' }).click();
  await page.getByText('New category', { exact: true }).click();
  const catName = '000 Hand tools ' + code;
  await page.getByLabel('Category name').fill(catName);
  await page.getByLabel('URL slug').first().fill(code);
  await page.getByRole('button', { name: 'Create category' }).click();
  await expect(
    page
      .locator('select[name=category]')
      .and(page.locator('details select'))
      .locator('option')
      .filter({ hasText: catName }),
  ).toHaveCount(1);
  await page.getByText('New product', { exact: true }).click();
  await page
    .getByLabel('Product name', { exact: true })
    .first()
    .fill('Fixture hammer ' + code);
  const form = page.locator('details').filter({ hasText: 'New product' });
  await form.getByLabel('URL slug').fill(code);
  await form.getByLabel('Description').fill('Synthetic test fixture');
  await form.getByLabel('Category').selectOption({ label: catName });
  await form.getByLabel('SKU').fill(code);
  await form.getByLabel('Attribute 1').fill('Fixture');
  await form.getByLabel('Value 1').fill('Synthetic');
  await form.getByLabel('Variant name').fill('Test');
  await form.getByLabel(/Retail price/).fill('100.00');
  await form.getByRole('button', { name: 'Publish product' }).click();
  await expect(page.getByText('Fixture hammer ' + code, { exact: false }).first()).toBeVisible();
  const editor = page
    .locator('details.panel')
    .filter({ hasText: 'Fixture hammer ' + code })
    .first();
  await editor.locator('summary').first().click();
  await editor.getByText('Retail prices', { exact: true }).click();
  await editor.getByLabel(/New price/).fill('99.95');
  await confirmAction(editor, 'Set retail price');
  await expect(editor.getByText(/PCS · ₹99.95/)).toBeVisible();
  await editor.getByLabel(/New price/).fill('109.95');
  await editor
    .getByLabel(/Effective from/)
    .fill(new Date(Date.now() + 172800000).toISOString().slice(0, 16));
  const scheduled = page.waitForResponse(
    (r) => r.url().endsWith('/retail-prices') && r.request().method() === 'POST',
  );
  await confirmAction(editor, 'Set retail price');
  expect((await scheduled).ok()).toBeTruthy();
  await editor
    .getByRole('link', { name: /Retail history/ })
    .first()
    .click();
  const cancelPrice = page.getByRole('button', { name: 'Cancel scheduled price' });
  await expect(cancelPrice).toBeVisible();
  const back = page.getByRole('link', { name: 'All products', exact: true });
  await back.focus();
  await expect(back).toBeFocused();
  await expect(back).toHaveCSS('text-decoration-line', 'underline');
  await auditPage(page, 'Future price history');
  // Test Escape dismisses ConfirmDialog safely and preserves the scheduled price.
  await cancelPrice.click();
  const cancelDialog = page.getByRole('dialog', { name: 'Cancel scheduled price' });
  await expect(cancelDialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(cancelDialog).toBeHidden();
  await expect(cancelPrice).toBeVisible();
  await confirmAction(page, 'Cancel scheduled price');
  await expect(page.getByText(/Cancelled ·/)).toBeVisible();
  await expect(cancelPrice).toHaveCount(0);
  await page.goto('/admin/products?q=' + encodeURIComponent(code));
  const clear = page.getByRole('link', { name: 'Clear search', exact: true });
  await clear.focus();
  await expect(clear).toBeFocused();
  await expect(clear).toHaveCSS('text-decoration-line', 'underline');
  await editor.locator('summary').first().click();
  await editor.getByText('Product images', { exact: true }).click();
  await editor.getByRole('combobox', { name: 'View 1' }).selectOption('front');
  await editor.getByLabel('Alternative text 1').fill('Box front placeholder');
  const savedGallery = page.waitForResponse(
    (r) => r.url().endsWith('/images') && r.request().method() === 'PUT',
  );
  await confirmAction(editor, 'Save gallery');
  expect((await savedGallery).ok()).toBeTruthy();
  await auditPage(page, 'Gallery editor');
  await page.screenshot({ path: info.outputPath('products.png') });
  // Verify Admin products across all 9 supported widths.
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'admin products overflow at ' + width,
    ).toBeTruthy();
    if ([390, 1440].includes(width))
      await page.screenshot({
        path: info.outputPath('admin-products-' + width + '.png'),
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
  await editor
    .getByRole('link', { name: /Wholesale pricing/ })
    .first()
    .click();
  await page.getByText('Wholesale pricing', { exact: true }).click();
  await page.getByLabel('Minimum', { exact: true }).fill('500');
  await page.getByLabel('Price (₹)', { exact: true }).fill('95.00');
  await confirmAction(page, 'Replace tiers');
  await expect(page.getByText('₹95 · From 500 and above')).toBeVisible();
  await auditPage(page, 'Tier history');
  await page.getByRole('link', { name: 'Promotions', exact: true }).click();
  await page.getByText('Create coupon draft', { exact: true }).click();
  const draft = page.locator('details').filter({ hasText: 'Create coupon draft' });
  for (const [label, value] of [
    ['Coupon code', code],
    ['Campaign name', 'Synthetic discount'],
    ['Discount value', '5'],
    ['Total uses', '3'],
    ['Uses per customer', '1'],
    ['Starts (IST)', new Date(Date.now() - 86400000).toISOString().slice(0, 16)],
    ['Ends (IST)', new Date(Date.now() + 86400000).toISOString().slice(0, 16)],
  ])
    await draft.getByLabel(label, { exact: true }).fill(value);
  await draft.getByRole('button', { name: 'Create draft' }).click();
  const coupon = page.locator('article').filter({ hasText: code.toUpperCase() });
  await expect(coupon.getByText('DRAFT', { exact: true })).toBeVisible();
  await expect(coupon.getByRole('button', { name: 'Activate coupon' })).toBeDisabled();
  await auditPage(page, 'Promotions');
  await page.setViewportSize({ width: 360, height: 800 });
  await page.getByLabel('Code or campaign').fill(code);
  await page.getByRole('combobox', { name: 'Campaign status' }).selectOption('DRAFT');
  await page.getByRole('button', { name: 'Find coupons' }).click();
  await page.waitForURL(/status=DRAFT/);
  await coupon.getByRole('link', { name: 'Redemption history' }).click();
  await expect(page.getByText('No redemptions on this page.')).toBeVisible();
  await expect(page.getByText(/coupon.create/)).toBeVisible();
  await auditPage(page, 'Coupon history');
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  await page.screenshot({ path: info.outputPath('coupon-mobile.png'), fullPage: true });
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'Inventory', exact: true }).click();
  const row = page.locator('section.panel').filter({ hasText: code }).first();
  await row.getByText('Adjust stock').click();
  await row.getByLabel(/Change in/).fill('10');
  await row.getByLabel('Reason').fill('Synthetic opening fixture');
  await row.getByRole('button', { name: 'Apply adjustment' }).click();
  await expect(row.getByText('10 PCS available')).toBeVisible();
  await row.getByText('Set low-stock alert').click();
  await row.getByLabel('Reorder level in PCS').fill('10');
  await row.getByRole('button', { name: 'Update threshold' }).click();
  await expect(row.getByText('Threshold saved.')).toBeVisible();
  await auditPage(page, 'Admin inventory');
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'admin inventory overflow at ' + width,
    ).toBeTruthy();
    if ([390, 1440].includes(width))
      await page.screenshot({
        path: info.outputPath('admin-inventory-' + width + '.png'),
        fullPage: true,
      });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole('link', { name: 'All stock movements', exact: true }).click();
  await page.getByLabel('SKU, product, reason or reference').fill(code);
  await page.getByRole('combobox', { name: 'Movement type' }).selectOption('MANUAL_ADJUSTMENT');
  await page.getByRole('button', { name: 'Find movements' }).click();
  await page.waitForURL(/type=MANUAL_ADJUSTMENT/);
  await expect(page.getByText('Synthetic opening fixture', { exact: true })).toBeVisible();
  await auditPage(page, 'Stock movement filters');
  await page.goto('/admin/inventory');
  await page.getByRole('link', { name: 'Stock alerts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Stock alerts' })).toBeVisible();
  await auditPage(page, 'Stock alerts');
  const shopContext = await browser.newContext({
    baseURL: 'http://127.0.0.1:3000',
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  const shopper = await shopContext.newPage();
  await shopper.goto('/');
  await shopper.getByLabel('Search products or SKU').fill(code);
  await shopper.getByLabel('Search products or SKU').press('Enter');
  // Mobile (390px) uses the accessible Filters drawer with Escape dismissal & focus restoration.
  const filtersTrigger = shopper.getByRole('button', { name: /Filters/ });
  await expect(filtersTrigger).toBeVisible();
  await filtersTrigger.click();
  const filterDrawer = shopper.getByRole('dialog', { name: 'Filter & sort products' });
  await expect(filterDrawer).toBeVisible();
  await shopper.keyboard.press('Escape');
  await expect(filterDrawer).toBeHidden();
  await expect(filtersTrigger).toBeFocused();
  await filtersTrigger.click();
  await expect(filterDrawer).toBeVisible();
  await filterDrawer.getByLabel('Minimum retail price').fill('99.95');
  await filterDrawer.getByLabel('Maximum retail price').fill('99.95');
  await filterDrawer
    .getByRole('combobox', { name: 'Stock', exact: true })
    .selectOption('available');
  const applyBtn = filterDrawer.getByRole('button', { name: 'Apply filters' });
  await expect(applyBtn).toHaveCSS('background-color', 'rgb(200, 169, 107)');
  await applyBtn.click();
  await shopper.waitForURL(/minPrice=99.95/);
  const stockChip = shopper.getByRole('link', { name: 'Stock: In stock — remove filter' });
  await expect(stockChip).toBeVisible();
  await auditPage(shopper, 'Mobile catalogue filters');
  expect(
    await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
  ).toBeTruthy();
  // Safe single-chip removal drops only stock filter while keeping price & search params.
  await stockChip.click();
  await shopper.waitForURL(
    (url) => url.searchParams.get('minPrice') === '99.95' && !url.searchParams.has('stock'),
  );
  await expect(stockChip).toHaveCount(0);
  await shopper
    .getByRole('link', { name: /Fixture hammer/ })
    .first()
    .click();
  const qtyInput = shopper.getByRole('spinbutton', { name: /Quantity/ });
  await expect(qtyInput).toBeVisible();
  // Single-image gallery must hide unnecessary prev/next/thumbnail controls.
  await expect(shopper.getByRole('button', { name: 'Previous image' })).toHaveCount(0);
  await expect(shopper.getByRole('button', { name: 'Next image' })).toHaveCount(0);
  await expect(shopper.getByRole('group', { name: 'Choose product view' })).toHaveCount(0);
  await expect(shopper.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
  // Verify PDP across all 9 supported widths without horizontal overflow.
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'pdp overflow at ' + width,
    ).toBeTruthy();
    if ([390, 768, 1440, 2560].includes(width))
      await shopper.screenshot({ path: info.outputPath('pdp-' + width + '.png') });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await auditPage(shopper, 'Product detail');
  // Test invalid quantity shows accessible inline error without losing input.
  await qtyInput.fill('0');
  await shopper.getByRole('button', { name: 'Add to cart' }).click();
  await expect(
    shopper.getByRole('alert').filter({ hasText: 'Quantity must be at least 1' }),
  ).toBeVisible();
  await expect(qtyInput).toHaveValue('0');
  // Test decimal-safe increment/decrement controls starting from minimum 1.
  await qtyInput.fill('1');
  await expect(shopper.getByRole('button', { name: 'Decrease quantity' })).toBeDisabled();
  await shopper.getByRole('button', { name: 'Increase quantity' }).click();
  await shopper.getByRole('button', { name: 'Increase quantity' }).click();
  await expect(qtyInput).toHaveValue('3');
  await expect(shopper.getByRole('button', { name: 'Decrease quantity' })).toBeEnabled();
  await shopper.getByRole('button', { name: 'Add to cart' }).click();
  await expect(shopper.getByRole('status')).toContainText('Added');
  await shopper.getByText('View cart →').click();
  await expect(shopper.getByText('₹299.85').first()).toBeVisible();
  const buyer = await register(shopper);
  const key = (await (await shopper.request.get('/api/v1/me')).json()).data.id;
  expect((await shopper.request.get('/api/v1/admin/customers/' + key)).status()).toBe(403);
  await page.goto('/admin');
  await page.getByText('Search workspace', { exact: true }).click();
  await page.getByRole('combobox', { name: 'Search in', exact: true }).selectOption('customers');
  await page.getByLabel('Reference or keyword').fill(key);
  await page.getByRole('button', { name: 'Find records' }).click();
  await expect(page.getByRole('textbox', { name: 'Account ID', exact: true })).toHaveValue(key);
  await page.getByRole('textbox', { name: 'Account ID', exact: true }).fill(key);
  await page.getByLabel('Account status').selectOption('ACTIVE');
  await page.getByRole('button', { name: 'Search customers' }).click();
  await expect(page).toHaveURL(/status=ACTIVE/);
  await expect(page.getByRole('link', { name: /Review customer/ })).toHaveCount(1);
  await auditPage(page, 'Customer directory');
  await page.goto(page.url() + '&page=2');
  await expect(page.getByText(/No matching customers/)).toBeVisible();
  await page.getByRole('link', { name: 'Previous' }).click();
  await page.screenshot({ path: info.outputPath('admin-customers-1440.png'), fullPage: true });
  await page.getByRole('link', { name: 'Clear', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/admin/customers' && !url.search);
  await expect(page.getByRole('textbox', { name: 'Account ID', exact: true })).toHaveValue('');
  await page.getByRole('textbox', { name: 'Account ID', exact: true }).fill(key);
  await page.getByRole('button', { name: 'Search customers' }).click();
  await expect(page.getByRole('link', { name: /Review customer/ })).toHaveCount(1);
  await page.getByRole('link', { name: /Review customer/ }).click();
  await expect(page.getByRole('heading', { name: 'Recent orders' })).toBeVisible();
  await expect(page.getByText('Wholesale account · None')).toBeVisible();
  await expect(page.getByText(buyer.email)).toHaveCount(0);
  await auditPage(page, 'Customer detail');
  await page.screenshot({ path: info.outputPath('directory.png'), fullPage: true });
  await page.goto('/admin/audit?action=customer.view');
  await expect(page.getByText('User · ' + key).first()).toBeVisible();
  await shopper.getByText('Review cart').click();
  await expect(shopper.getByText('₹299.85').first()).toBeVisible();
  await expect(shopper.getByRole('button', { name: 'Checkout unavailable' })).toBeDisabled();
  // Verify Cart across all 9 supported widths without horizontal overflow.
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'cart overflow at ' + width,
    ).toBeTruthy();
    if ([390, 768, 1440].includes(width))
      await shopper.screenshot({ path: info.outputPath('cart-' + width + '.png'), fullPage: true });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await auditPage(shopper, 'Cart');
  await shopper.screenshot({ path: info.outputPath('cart.png'), fullPage: true });
  // Exercise cart decimal-safe stepper & server-authoritative Update (3 -> 4 -> 3).
  const cartUpdate = shopper.getByRole('button', { name: 'Update', exact: true });
  await expect(cartUpdate).toBeDisabled();
  await shopper.getByRole('button', { name: /Increase quantity for Fixture hammer/ }).click();
  await expect(cartUpdate).toBeEnabled();
  await cartUpdate.click();
  await expect(shopper.getByText('₹399.80').first()).toBeVisible();
  await shopper.getByRole('button', { name: /Decrease quantity for Fixture hammer/ }).click();
  await cartUpdate.click();
  await expect(shopper.getByText('₹299.85').first()).toBeVisible();
  // Verify Clear cart Escape cancels safely without wiping items.
  await shopper.getByRole('button', { name: 'Clear cart', exact: true }).click();
  const clearDialog = shopper.getByRole('dialog', { name: 'Clear cart' });
  await expect(clearDialog).toBeVisible();
  await shopper.keyboard.press('Escape');
  await expect(clearDialog).toBeHidden();
  await expect(shopper.getByText('₹299.85').first()).toBeVisible();
  // Exercise full item removal confirmation -> Empty cart -> re-add 3 for downstream checkout.
  await shopper.getByRole('button', { name: 'Remove', exact: true }).click();
  const removeDialog = shopper.getByRole('dialog', { name: 'Remove item' });
  await expect(removeDialog).toBeVisible();
  await expect(removeDialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await removeDialog.getByRole('button', { name: 'Remove', exact: true }).click();
  await expect(shopper.getByText('Your cart is empty')).toBeVisible();
  await shopper.goto('/products/' + code);
  await shopper.getByRole('spinbutton', { name: /Quantity/ }).fill('3');
  await shopper.getByRole('button', { name: 'Add to cart' }).click();
  await expect(shopper.getByRole('status')).toContainText('Added');
  await shopper.goto('/cart');
  await expect(shopper.getByText('₹299.85').first()).toBeVisible();
  await shopper.goto('/products/' + code);
  await expect(shopper.getByRole('img', { name: 'Box front placeholder' })).toBeVisible();
  await expect(shopper.getByText('Primary · Illustration only')).toBeVisible();
  await shopper.getByRole('button', { name: 'Save to wishlist' }).click();
  await expect(shopper.getByRole('button', { name: 'Remove from wishlist' })).toBeVisible();
  // Staff adds 2nd and 3rd views to exercise multi-image gallery navigation & keyboard support.
  await page.goto('/admin/products?q=' + encodeURIComponent(code));
  await editor.locator('summary').first().click();
  await editor.getByText('Product images', { exact: true }).click();
  await editor.getByRole('combobox', { name: 'View 2' }).selectOption('side');
  await editor.getByLabel('Alternative text 2').fill('Box side placeholder');
  await editor.getByRole('combobox', { name: 'View 3' }).selectOption('detail');
  await editor.getByLabel('Alternative text 3').fill('Box detail placeholder');
  const savedMulti = page.waitForResponse(
    (r) => r.url().endsWith('/images') && r.request().method() === 'PUT',
  );
  await confirmAction(editor, 'Save gallery');
  expect((await savedMulti).ok()).toBeTruthy();
  await shopper.setViewportSize({ width: 1440, height: 900 });
  await shopper.goto('/products/' + code);
  const galleryRegion = shopper.getByRole('region', { name: 'Product images' });
  await expect(galleryRegion).toBeVisible();
  await expect(galleryRegion.getByText('1 of 3')).toBeVisible();
  await galleryRegion.getByRole('button', { name: 'Next image' }).click();
  await expect(galleryRegion.getByText('2 of 3')).toBeVisible();
  await expect(galleryRegion.getByRole('img', { name: 'Box side placeholder' })).toBeVisible();
  await shopper.keyboard.press('ArrowRight');
  await expect(galleryRegion.getByText('3 of 3')).toBeVisible();
  await shopper.keyboard.press('Home');
  await expect(galleryRegion.getByText('1 of 3')).toBeVisible();
  const thumb2 = galleryRegion.getByRole('button', { name: 'View image 2: Box side placeholder' });
  await thumb2.click();
  await expect(thumb2).toHaveAttribute('aria-pressed', 'true');
  await auditPage(shopper, 'Product multi-image gallery');
  await shopper.screenshot({ path: info.outputPath('pdp-gallery-1440.png') });
  await shopper.setViewportSize({ width: 390, height: 844 });
  await shopper.goto('/account/wishlist');
  await expect(shopper.getByRole('heading', { name: /Fixture hammer/ })).toBeVisible();
  await auditPage(shopper, 'Wishlist');
  await shopper.screenshot({ path: info.outputPath('wishlist.png'), fullPage: true });
  await shopper.getByRole('button', { name: 'Remove from wishlist' }).click();
  await expect(shopper.getByText('No saved products yet')).toBeVisible();
  await shopper.goto('/account/addresses');
  await shopper.getByText('Add address', { exact: true }).click();
  for (const [label, val] of [
    ['Recipient name', 'Synthetic'],
    ['Phone', '0000000000'],
    ['Street address', 'Fixture lane'],
    ['City', 'Test'],
    ['State', 'Test'],
    ['State code', 'XX'],
    ['PIN code', '999999'],
  ])
    await shopper.getByLabel(label, { exact: true }).fill(val);
  await shopper.getByRole('button', { name: 'Save address' }).click();
  await expect(shopper.getByText('Delivery coverage not configured.')).toBeVisible();
  await shopper.getByRole('button', { name: 'Use for shipping by default' }).click();
  await expect(shopper.getByText('Default shipping address')).toBeVisible();
  await shopper.getByRole('button', { name: 'Use for billing by default' }).click();
  await expect(shopper.getByText('Default billing address')).toBeVisible();
  // Verify Saved addresses across all 9 supported widths + secondary address edit/delete confirmation.
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'addresses overflow at ' + width,
    ).toBeTruthy();
    if ([390, 1440].includes(width))
      await shopper.screenshot({
        path: info.outputPath('addresses-' + width + '.png'),
        fullPage: true,
      });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await auditPage(shopper, 'Saved addresses');
  await shopper.getByText('Add address', { exact: true }).click();
  const addForm = shopper.locator('details').filter({ hasText: 'Add address' });
  for (const [label, val] of [
    ['Recipient name', 'Secondary Temp'],
    ['Phone', '0000000001'],
    ['Street address', 'Temp lane'],
    ['City', 'Test'],
    ['State', 'Test'],
    ['State code', 'XX'],
    ['PIN code', '888888'],
  ])
    await addForm.getByLabel(label, { exact: true }).fill(val);
  await addForm.getByRole('button', { name: 'Save address' }).click();
  const tempCard = shopper.locator('article').filter({ hasText: 'Secondary Temp' });
  await expect(tempCard).toBeVisible();
  await tempCard.getByText('Edit address', { exact: true }).click();
  await tempCard.getByLabel('Recipient name', { exact: true }).fill('Secondary Edited');
  await tempCard.getByRole('button', { name: 'Save address' }).click();
  const editedCard = shopper.locator('article').filter({ hasText: 'Secondary Edited' });
  await expect(editedCard).toBeVisible();
  await editedCard.getByText('Edit address', { exact: true }).click();
  await editedCard.getByRole('button', { name: 'Delete address', exact: true }).click();
  const delDialog = shopper.getByRole('dialog', { name: 'Delete address' });
  await expect(delDialog).toBeVisible();
  await expect(delDialog.getByRole('button', { name: 'Cancel', exact: true })).toBeFocused();
  await shopper.keyboard.press('Escape');
  await expect(delDialog).toBeHidden();
  await expect(editedCard).toBeVisible();
  await confirmAction(editedCard, 'Delete address');
  await expect(editedCard).toHaveCount(0);
  await shopper.goto('/checkout');
  await shopper.getByRole('button', { name: 'Check delivery' }).click();
  await expect(
    shopper.getByText('Delivery zones and charges have not been configured.'),
  ).toBeVisible();
  // Before approval: unauthorized customer cannot see wholesale pricing tiers or quotation history.
  await shopper.goto('/products/' + code);
  await expect(shopper.getByRole('region', { name: 'Wholesale pricing tiers' })).toHaveCount(0);
  await shopper.goto('/wholesale/quotations');
  await expect(shopper.getByRole('heading', { name: 'Wholesale approval required' })).toBeVisible();
  await shopper.goto('/wholesale');
  await expect(shopper.getByText('Not yet applied')).toBeVisible();
  await shopper.getByLabel('Business name').fill(code);
  await confirmAction(shopper, 'Submit application');
  await expect(shopper.getByText(/Account status.*SUBMITTED/)).toBeVisible();
  await expect(shopper.getByText('Application pending review')).toBeVisible();
  await auditPage(shopper, 'Wholesale pending');
  await shopper.screenshot({ path: info.outputPath('wholesale-pending-390.png'), fullPage: true });
  const buffer = await sharp({
    create: { width: 40, height: 40, channels: 3, background: '#121212' },
  })
    .png()
    .toBuffer();
  await shopper
    .getByLabel(/Synthetic registration proof/)
    .setInputFiles({ name: 'fixture.png', mimeType: 'image/png', buffer });
  await shopper.getByRole('checkbox').check();
  await shopper.getByRole('button', { name: 'Upload proof' }).click();
  await expect(shopper.getByText('Registration proof received for review.')).toBeVisible();
  await page.goto('/admin/wholesale');
  await page.getByText(code + ' · SUBMITTED', { exact: true }).click();
  const application = page.locator('details').filter({ hasText: code });
  const download = page.waitForEvent('download');
  await application.getByRole('button', { name: 'Download registration proof' }).click();
  expect((await download).suggestedFilename()).toBe('registration.png');
  await application.getByLabel('Decision').selectOption('APPROVED');
  await application.getByLabel('Reason').fill('Synthetic only');
  await confirmAction(application, 'Record decision');
  await page.getByRole('link', { name: 'Wholesale accounts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wholesale accounts' })).toBeVisible();
  await page.getByLabel('Business or city').fill(code);
  await page.getByRole('button', { name: 'Filter records' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(code);
  await expect(page.getByRole('link', { name: code + ' · ACTIVE' })).toBeVisible();
  await page.getByRole('link', { name: 'Applications', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wholesale applications' })).toBeVisible();
  await page.getByLabel('Business or city').fill(code);
  await page.getByRole('combobox', { name: 'Status', exact: true }).selectOption('APPROVED');
  await page.getByRole('button', { name: 'Filter records' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(code);
  await page.getByRole('link', { name: code + ' · APPROVED' }).click();
  await expect(page.getByText('Review notes · Synthetic only')).toBeVisible();
  await page.getByRole('link', { name: 'Wholesale accounts', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Wholesale accounts' })).toBeVisible();
  await page.getByLabel('Business or city').fill(code);
  await page.getByRole('button', { name: 'Filter records' }).click();
  await expect.poll(() => new URL(page.url()).searchParams.get('q')).toBe(code);
  await page.getByRole('link', { name: code + ' · ACTIVE' }).click();
  for (const [action, after] of [
    ['SUSPENDED', 'SUSPENDED'],
    ['REINSTATED', 'ACTIVE'],
  ]) {
    await page.getByRole('combobox', { name: 'Decision', exact: true }).selectOption(action);
    await page.getByLabel('Reason', { exact: true }).fill('Synthetic account review');
    await confirmAction(page, 'Record decision');
    await expect(page.getByText('Account ' + after + ' · Approved')).toBeVisible();
  }
  await auditPage(page, 'Account decisions');
  await page.screenshot({ path: info.outputPath('wholesale-directory.png') });
  await shopper.goto('/login');
  await shopper.getByLabel('Email').fill(buyer.email);
  await shopper.getByLabel('Password').fill(buyer.password);
  await shopper.getByRole('button', { name: 'Sign in' }).click();
  await expect(shopper.getByText(buyer.email)).toBeVisible();
  // Approved wholesale buyer sees authorized server-returned pricing tiers on PDP.
  await shopper.setViewportSize({ width: 1440, height: 900 });
  await shopper.goto('/products/' + code);
  await expect(shopper.getByRole('region', { name: 'Wholesale pricing tiers' })).toBeVisible();
  await expect(shopper.getByText('From 500 and above')).toBeVisible();
  await expect(shopper.getByText('₹95.00')).toBeVisible();
  await auditPage(shopper, 'Product wholesale tiers');
  await shopper.screenshot({ path: info.outputPath('pdp-wholesale-1440.png') });
  await shopper.setViewportSize({ width: 390, height: 844 });
  await shopper.goto('/wholesale');
  await expect(shopper.getByText('Wholesale access active')).toBeVisible();
  // Verify Wholesale dashboard across all 9 supported widths.
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'wholesale overflow at ' + width,
    ).toBeTruthy();
    if ([390, 1440].includes(width))
      await shopper.screenshot({
        path: info.outputPath('wholesale-active-' + width + '.png'),
        fullPage: true,
      });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await auditPage(shopper, 'Wholesale active dashboard');
  await shopper.getByRole('link', { name: 'Build custom request' }).click();
  await shopper
    .getByRole('button', { name: /^Remove .*PCS$/ })
    .first()
    .click();
  await expect(shopper.getByRole('button', { name: 'Submit quotation request' })).toBeDisabled();
  await shopper.getByLabel('Product or SKU', { exact: true }).fill(code);
  await shopper.getByRole('button', { name: 'Find selling units' }).click();
  await shopper
    .getByRole('button', { name: /^Add .*PCS$/ })
    .first()
    .click();
  await shopper.getByLabel(/quantity in PCS/).fill('3');
  await expect(shopper.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
  await auditPage(shopper, 'RFQ composer');
  await shopper.screenshot({ path: info.outputPath('rfq-composer.png'), fullPage: true });
  await confirmAction(shopper, 'Submit quotation request');
  await expect(
    shopper.getByRole('region', { name: 'Quotation requests' }).getByText(/RFQ-/),
  ).toBeVisible();
  await shopper.goto('/wholesale/quotations');
  await expect(shopper.getByText(/RFQ-/)).toBeVisible();
  await shopper.getByLabel('Request, product or SKU').fill('no-such-rfq-' + code);
  await shopper.getByRole('button', { name: 'Filter requests' }).click();
  await expect(shopper.getByText('No matching requests')).toBeVisible();
  await shopper.getByRole('link', { name: 'Clear filters' }).click();
  await shopper.waitForURL((url) => url.pathname === '/wholesale/quotations' && !url.search);
  await expect(shopper.getByLabel('Request, product or SKU')).toHaveValue('');
  await expect(shopper.getByText(/RFQ-/)).toBeVisible();
  await shopper.setViewportSize({ width: 1440, height: 900 });
  await auditPage(shopper, 'Wholesale quotations list');
  await shopper.screenshot({ path: info.outputPath('wholesale-quotes-1440.png'), fullPage: true });
  await shopper.setViewportSize({ width: 390, height: 844 });
  const zone = randomUUID();
  const fixture = new pg.Client({ connectionString });
  await fixture.connect();
  try {
    await fixture.query(
      "insert into delivery_zones(id,name,delivery_charge,updated_at) values($1,'Playwright quote test',1.11,now())",
      [zone],
    );
    await fixture.query(
      "insert into delivery_pin_codes(id,delivery_zone_id,pincode) values(gen_random_uuid(),$1,'999999')",
      [zone],
    );
    await page.goto('/admin/quotations');
    await page.getByLabel('Request, product or SKU').fill(code);
    await page.getByLabel('Request status').selectOption('SUBMITTED');
    await page.getByRole('button', { name: 'Filter requests' }).click();
    await page.waitForURL(/status=SUBMITTED/);
    await page.getByLabel('Request status').selectOption('ALL');
    await page.getByRole('button', { name: 'Filter requests' }).click();
    await page.waitForURL(/status=ALL/);
    const offer = page.locator('article.quote').filter({ hasText: code }).first();
    await offer.getByText('Build quotation').click();
    await offer.getByLabel(/before tax/).fill('96.00');
    await offer
      .getByLabel(/Valid until/)
      .fill(new Date(Date.now() + 86400000).toISOString().slice(0, 16));
    await offer.getByLabel('Terms').fill('Original synthetic terms');
    await offer.getByRole('button', { name: 'Review totals' }).click();
    await confirmAction(offer, 'Send quotation');
    await expect(offer.getByText('Version 1 · SENT')).toBeVisible();
    await offer.getByText('Revise quotation').click();
    await offer.getByLabel(/before tax/).fill('97.00');
    await offer
      .getByLabel(/Valid until/)
      .fill(new Date(Date.now() + 172800000).toISOString().slice(0, 16));
    await offer.getByLabel('Terms').fill('Synthetic browser test only');
    await offer.getByRole('button', { name: 'Review totals' }).click();
    await expect(offer.getByText('Total ₹295.03', { exact: true })).toBeVisible();
    await expect(offer.getByRole('button', { name: 'Send quotation' })).toBeEnabled();
    await page.screenshot({ path: info.outputPath('quote-builder.png') });
    await confirmAction(offer, 'Send quotation');
    await expect(offer.getByRole('heading', { name: 'Version 2 · SENT' })).toBeVisible();
    await expect(offer.getByRole('heading', { name: 'Version 1 · WITHDRAWN' })).toBeVisible();
    await shopper.reload();
    await shopper.getByText('Review offer').click();
    await expect(shopper.getByText('Synthetic browser test only', { exact: true })).toBeVisible();
    await shopper.getByText('Compare quotation versions').click();
    await expect(shopper.getByRole('table')).toBeVisible();
    await expect(shopper.getByText('₹96 → ₹97', { exact: true })).toBeVisible();
    await expect(shopper.getByText(/Previous terms · Original synthetic terms/)).toBeVisible();
    // Toggle "Show changed fields only" and confirm unchanged row hides/restores cleanly.
    const changedToggle = shopper.getByRole('checkbox', { name: 'Show changed fields only' });
    await expect(shopper.getByRole('rowheader', { name: 'Delivery' })).toBeVisible();
    await changedToggle.check();
    await expect(shopper.getByRole('rowheader', { name: 'Delivery' })).toHaveCount(0);
    await changedToggle.uncheck();
    await expect(shopper.getByRole('rowheader', { name: 'Delivery' })).toBeVisible();
    // Verify Quote comparison across all 9 supported widths (mobile stacked cards & desktop table).
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [767, 1024],
      [768, 1024],
      [800, 1024],
      [1024, 768],
      [1440, 900],
      [2560, 1440],
    ]) {
      await shopper.setViewportSize({ width, height });
      expect(
        await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'quote compare overflow at ' + width,
      ).toBeTruthy();
      if ([390, 1440].includes(width))
        await shopper.screenshot({
          path: info.outputPath('quote-compare-' + width + '.png'),
          fullPage: true,
        });
    }
    await shopper.setViewportSize({ width: 390, height: 844 });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    await expect(shopper.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
    await auditPage(shopper, 'Offer');
    await shopper.screenshot({ path: info.outputPath('offer.png'), fullPage: true });
    await confirmAction(shopper, 'Accept and create order');
    await expect(shopper.getByRole('heading', { name: 'Order details' })).toBeVisible();
    await expect(shopper.getByText('₹295.03')).toBeVisible();
    await shopper.screenshot({ path: info.outputPath('order.png'), fullPage: true });
    await confirmAction(shopper, 'Cancel unpaid order');
    await expect(shopper.getByRole('heading', { name: 'CANCELLED' })).toBeVisible();
    await shopper.goto('/account/orders');
    await expect(
      shopper.getByRole('heading', { name: 'My orders' }),
    ).toBeVisible();
    // Verify Account orders across all 9 supported widths + empty filter state.
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [767, 1024],
      [768, 1024],
      [800, 1024],
      [1024, 768],
      [1440, 900],
      [2560, 1440],
    ]) {
      await shopper.setViewportSize({ width, height });
      expect(
        await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'account orders overflow at ' + width,
      ).toBeTruthy();
      if ([390, 1440].includes(width))
        await shopper.screenshot({
          path: info.outputPath('account-orders-' + width + '.png'),
          fullPage: true,
        });
    }
    await shopper.setViewportSize({ width: 390, height: 844 });
    await auditPage(shopper, 'Account orders');
    await shopper.getByLabel('Order, product or SKU').fill('no-such-order-' + code);
    await shopper.getByRole('button', { name: 'Filter orders' }).click();
    await expect(shopper.getByText('No matching orders')).toBeVisible();
    await shopper.getByRole('link', { name: 'Clear filters' }).click();
    await shopper.waitForURL((url) => url.pathname === '/account/orders' && !url.search);
    await expect(shopper.getByLabel('Order, product or SKU')).toHaveValue('');
    await shopper.getByLabel('Order status').selectOption('CANCELLED');
    await shopper.getByRole('button', { name: 'Filter orders' }).click();
    await shopper.waitForURL(/status=CANCELLED/);
    await expect(shopper.locator('main a.panel').first()).toContainText('CANCELLED');
    await expect(
      shopper.getByText('The unpaid order was cancelled and its stock released.'),
    ).toBeVisible();
    await shopper.getByRole('button', { name: 'Mark as read' }).first().click();
    await shopper.locator('main a.panel').first().click();
    await expect(shopper.getByRole('heading', { name: 'Order details' })).toBeVisible();
    await expect(shopper.getByLabel('Order statuses')).toBeVisible();
    await expect(shopper.getByText('Not dispatched')).toBeVisible();
    await shopper.setViewportSize({ width: 1440, height: 900 });
    await auditPage(shopper, 'Account order detail');
    await shopper.screenshot({
      path: info.outputPath('account-order-detail-1440.png'),
      fullPage: true,
    });
    await shopper.setViewportSize({ width: 390, height: 844 });
    await shopper.goto('/checkout');
    await expect(shopper.getByText(buyer.email)).toBeVisible();
    await expect(shopper.getByText('PIN 999999')).toBeVisible();
    await shopper.getByRole('button', { name: 'Check delivery' }).click();
    await expect(shopper.getByText('₹303.97')).toBeVisible();
    // Verify Checkout across all 9 supported widths without horizontal overflow.
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [767, 1024],
      [768, 1024],
      [800, 1024],
      [1024, 768],
      [1440, 900],
      [2560, 1440],
    ]) {
      await shopper.setViewportSize({ width, height });
      expect(
        await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'checkout overflow at ' + width,
      ).toBeTruthy();
      if ([390, 768, 1440].includes(width))
        await shopper.screenshot({
          path: info.outputPath('checkout-' + width + '.png'),
          fullPage: true,
        });
    }
    await shopper.setViewportSize({ width: 390, height: 844 });
    await auditPage(shopper, 'Checkout review');
    // Simulate a single 409 stale-preview conflict to verify repricing acknowledgement UX.
    await shopper.route('**/api/v1/checkout/place', (route) =>
      route.fulfill({
        status: 409,
        contentType: 'application/json',
        body: JSON.stringify({
          error: {
            code: 'CONFLICT',
            message: 'Review updated prices, delivery and availability.',
          },
          requestId: 'stale-preview-e2e',
        }),
      }),
    );
    await confirmAction(shopper, 'Place local test order');
    await expect(shopper.getByText('Prices or cart changed — review required')).toBeVisible();
    await expect(shopper.getByRole('button', { name: 'Place local test order' })).toBeDisabled();
    await shopper.unroute('**/api/v1/checkout/place');
    await shopper.getByRole('button', { name: 'Refresh prices & delivery' }).click();
    await expect(shopper.getByText('₹303.97')).toBeVisible();
    await expect(shopper.getByRole('button', { name: 'Place local test order' })).toBeEnabled();
    await confirmAction(shopper, 'Place local test order');
    await expect(shopper.getByRole('heading', { name: 'Awaiting payment' })).toBeVisible();
    await expect(shopper.getByRole('heading', { name: 'Order confirmed' })).toHaveCount(0);
    const orderId = new URL(shopper.url()).pathname.split('/').at(-2);
    await page.goto('/orders/' + orderId + '/confirmation');
    await expect(page.getByText('Page unavailable')).toBeVisible();
    await expect(page.getByText('Awaiting payment')).toHaveCount(0);
    await expect(shopper.getByRole('navigation', { name: 'Mobile navigation' })).toBeHidden();
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    ).toBeTruthy();
    await auditPage(shopper, 'Pending confirmation');
    execFileSync(
      process.execPath,
      [
        '--import',
        './database/test-env.mjs',
        'apps/api/dist/test/captured.js',
        orderId,
        buyer.email,
      ],
      {
        windowsHide: true,
        timeout: 15000,
        env: {
          ...process.env,
          TEST_DATABASE_URL: env.TEST_DATABASE_URL,
          MIGRATION_DATABASE_URL: '',
          DATABASE_URL: '',
          DEMO_URL: '',
        },
      },
    );
    await shopper.reload();
    await expect(shopper.getByRole('heading', { name: 'Order confirmed' })).toBeVisible();
    await expect(shopper.getByText('Not dispatched')).toBeVisible();
    await expect(shopper.getByText('−₹0.00')).toBeVisible();
    await auditPage(shopper, 'Confirmed order');
    await shopper.screenshot({ path: info.outputPath('confirmation.png'), fullPage: true });
    await shopper.setViewportSize({ width: 1440, height: 900 });
    await shopper.screenshot({ path: info.outputPath('confirmation-1440.png'), fullPage: true });
    await shopper.setViewportSize({ width: 390, height: 844 });
    await shopper.getByRole('link', { name: 'Track order' }).click();
    await expect(shopper.getByRole('heading', { name: 'Order details' })).toBeVisible();
    await page.goto('/admin/notifications');
    await expect(page.getByText('Paid order ready for processing.').first()).toBeVisible();
    await page.goto('/admin/orders');
    await expect(
      page.locator('aside#tools').getByRole('link', { name: 'Orders', exact: true }),
    ).toHaveAttribute('aria-current', 'page');
    await page.getByLabel('Order, product or SKU').fill(code);
    await page.getByRole('button', { name: 'Filter orders' }).click();
    await page.waitForURL(/status=ALL/);
    await expect(page.locator('details').filter({ hasText: code }).first()).toBeVisible();
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [430, 932],
      [767, 1024],
      [768, 1024],
      [800, 1024],
      [1024, 768],
      [1440, 900],
      [2560, 1440],
    ]) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        'admin orders overflow at ' + width,
      ).toBeTruthy();
      if ([390, 1440].includes(width))
        await page.screenshot({
          path: info.outputPath('admin-orders-' + width + '.png'),
          fullPage: true,
        });
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await auditPage(page, 'Admin orders');
    const order = page.locator('details').filter({ hasText: code }).first();
    await order.locator('summary').click();
    for (const stage of ['processing', 'packed', 'out for delivery', 'delivered']) {
      if (stage === 'out for delivery')
        await order.getByLabel('Local courier').fill('Synthetic courier');
      await confirmAction(order, 'Mark ' + stage);
    }
    await expect(order.locator('summary')).toContainText('DELIVERED');
    await shopper.reload();
    await shopper.getByText('Request a return').click();
    await shopper.getByLabel(/Quantity in the base unit/).fill('3');
    await shopper.getByLabel('Reason for return').fill('Test return ' + code);
    await confirmAction(shopper, 'Submit return');
    await expect(shopper.getByText(/RT-.*REQUESTED/)).toBeVisible();
    const returnNumber = (await shopper.getByText(/RT-.*REQUESTED/).textContent())
      .split(' · ')[0]
      .trim();
    await page.getByRole('link', { name: 'Review return requests' }).click();
    await page.getByLabel('Order or return number').fill(returnNumber);
    await page.getByRole('button', { name: 'Filter returns' }).click();
    await page.waitForURL(/status=ALL/);
    await auditPage(page, 'Staff returns');
    const request = page.locator('details').filter({ hasText: 'Test return ' + code });
    await request.locator('summary').click();
    for (const stage of ['APPROVED', 'RECEIVED', 'INSPECTED']) {
      await request.getByLabel('Next status').selectOption(stage);
      if (stage === 'INSPECTED')
        await request.getByLabel('Physical condition').selectOption('DEFECTIVE');
      await request.getByLabel('Review notes').fill('Synthetic review');
      await confirmAction(request, 'Record decision');
      await expect(request.locator('summary')).toContainText(stage);
    }
    await confirmAction(request, 'Stage refund');
    await expect(request.locator('summary')).toContainText('REFUND PENDING');
    await shopper.reload();
    await shopper.getByText(/RT-.*REFUND PENDING/).click();
    await expect(shopper.getByText('Refund · ₹302.85 · PENDING')).toBeVisible();
    await auditPage(shopper, 'Returns');
    await shopper.screenshot({ path: info.outputPath('return.png'), fullPage: true });
    await page.goto('/admin/refunds');
    await page.getByLabel('Refund status').selectOption('PENDING');
    await page.getByRole('button', { name: 'Show refunds' }).click();
    await expect(page.locator('article').first()).toContainText('₹302.85');
    await auditPage(page, 'Refund review');
    const lookup = page.getByRole('button', { name: 'Check refund status' });
    await expect(lookup).toHaveCount(0);
    const held = await fixture.query(
      "update refunds set status='PROCESSING' where status='PENDING' and payment_attempt_id in (select id from payment_attempts where order_id=$1) returning id",
      [orderId],
    );
    expect(held.rowCount).toBe(1);
    await page.goto('/admin/refunds?status=PROCESSING');
    await page
      .locator('article')
      .filter({ hasText: held.rows[0].id })
      .getByRole('button', { name: 'Check refund status' })
      .click();
    await expect(page.getByText(held.rows[0].id, { exact: false })).toHaveCount(0);
    await shopper.reload();
    await expect(shopper.getByText(/RT-.*COMPLETED/)).toBeVisible();
  } finally {
    await fixture.query('delete from delivery_zones where id=$1', [zone]);
    await fixture.end();
  }
  // Safe read-only admin invalid-filter error state verification (zero DB writes).
  for (const [badUrl, title] of [
    ['/admin/orders?status=INVALID', 'Invalid order filters'],
    ['/admin/products?state=INVALID', 'Invalid catalogue filters'],
    ['/admin/customers?account=not-a-uuid', 'Invalid customer filters'],
    ['/admin/payments/review?source=BAD', 'Invalid review filters'],
    ['/admin/refunds?status=BAD', 'Invalid refund filters'],
    ['/admin/audit?action=bad!', 'Invalid audit filters'],
  ]) {
    await page.goto(badUrl);
    await expect(page.getByRole('alert').filter({ hasText: title })).toBeVisible();
  }
  await shopper.goto('/account');
  // Do not expose raw internal account UUID on customer dashboard.
  await expect(shopper.getByText(key)).toHaveCount(0);
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'account overflow at ' + width,
    ).toBeTruthy();
    if ([390, 768, 1440].includes(width))
      await shopper.screenshot({
        path: info.outputPath('account-' + width + '.png'),
        fullPage: true,
      });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await auditPage(shopper, 'Account dashboard');
  await shopper.getByRole('link', { name: /Profile and security/ }).click();
  // Verify Profile editing persists across reload, then restore original fixture name.
  await shopper.getByText('Edit profile', { exact: true }).click();
  await shopper.getByLabel('First name').fill('Updated Fixture');
  await shopper.getByRole('button', { name: 'Save profile' }).click();
  await expect(shopper.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
  await shopper.reload();
  await expect(
    shopper.locator('main').getByText('Updated Fixture', { exact: true }),
  ).toBeVisible();
  await shopper.getByText('Edit profile', { exact: true }).click();
  await shopper.getByLabel('First name').fill('Fixture');
  await shopper.getByRole('button', { name: 'Save profile' }).click();
  await expect(shopper.getByRole('status').filter({ hasText: 'Profile saved.' })).toBeVisible();
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await shopper.setViewportSize({ width, height });
    expect(
      await shopper.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'profile overflow at ' + width,
    ).toBeTruthy();
    if ([390, 1440].includes(width))
      await shopper.screenshot({
        path: info.outputPath('profile-' + width + '.png'),
        fullPage: true,
      });
  }
  await shopper.setViewportSize({ width: 390, height: 844 });
  await shopper.getByText('Change password', { exact: true }).click();
  await auditPage(shopper, 'Profile security');
  await shopper.screenshot({ path: info.outputPath('account-security.png'), fullPage: true });
  const newSecret = randomUUID();
  await shopper.getByLabel('Current password', { exact: true }).fill(buyer.password);
  await shopper.getByLabel('New password', { exact: true }).fill(newSecret);
  await shopper.getByLabel('Repeat new password').fill(newSecret);
  await confirmAction(shopper, 'Change password and sign out');
  await shopper.waitForURL('**/login');
  await shopper.getByLabel('Email').fill(buyer.email);
  await shopper.getByLabel('Password').fill(newSecret);
  await shopper.getByRole('button', { name: 'Sign in' }).click();
  await expect(shopper.getByText(buyer.email)).toBeVisible();
  await shopContext.close();
});
test('responsive home, keyboard, empty, errors and reduced motion', async ({ page }, info) => {
  await page.goto('/');
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [390, 844],
    [430, 932],
    [767, 1024],
    [768, 1024],
    [800, 1024],
    [1024, 768],
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ]) {
    await page.setViewportSize({ width, height });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      'home overflow at ' + width,
    ).toBeTruthy();
    if ([320, 390, 768, 800, 1440, 2560].includes(width))
      await page.screenshot({ path: info.outputPath('home-' + width + '.png') });
  }
  // Verify Category drawer opens, shows honest 100-category notice when truncated, and restores focus on Escape.
  await page.setViewportSize({ width: 1440, height: 900 });
  const catBtn = page.getByRole('navigation', { name: 'Store' }).getByRole('button', { name: 'Categories' });
  await catBtn.click();
  const catDrawer = page.getByRole('dialog', { name: 'Shop by category' });
  await expect(catDrawer).toBeVisible();
  await expect(catDrawer.getByText(/first 100 published categories/i)).toBeVisible();
  await auditPage(page, 'Category drawer');
  await page.screenshot({ path: info.outputPath('category-drawer-1440.png') });
  await page.keyboard.press('Escape');
  await expect(catDrawer).toBeHidden();
  await expect(catBtn).toBeFocused();
  // Verify desktop /search active nav, breadcrumbs, and filter layout without overflow.
  await page.goto('/search');
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toBeVisible();
  await expect(
    page.getByRole('navigation', { name: 'Store' }).getByRole('link', { name: 'All products' }),
  ).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: 'Apply filters' })).toBeVisible();
  await auditPage(page, 'Desktop catalogue');
  await page.screenshot({ path: info.outputPath('catalogue-1440.png') });
  await page.setViewportSize({ width: 768, height: 1024 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'catalogue overflow at 768',
  ).toBeTruthy();
  await page.screenshot({ path: info.outputPath('catalogue-768.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    'catalogue overflow at 390',
  ).toBeTruthy();
  await page.screenshot({ path: info.outputPath('catalogue-390.png') });
  await page.goto('/');
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.getByRole('link', { name: 'Shop all products' })).toHaveCSS(
    'transition-duration',
    '0s',
  );
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  await auditPage(page, 'Home');
  await page.keyboard.press('Tab');
  await expect(page.getByText('Skip to content')).toBeFocused();
  await page.goto('/support');
  await auditPage(page, 'Support');
  await page.getByRole('link', { name: 'View store policies' }).click();
  await expect(page.getByText(/Commercial terms are awaiting approval/)).toBeVisible();
  await page.goto('/cart');
  await expect(page.getByText('Your cart is empty')).toBeVisible();
  await auditPage(page, 'Empty cart');
  await page.goto('/login');
  await auditPage(page, 'Sign in');
  let unblock;
  const delayed = new Promise((resolve) => {
    unblock = resolve;
  });
  await page.route('**/api/v1/auth/login', async (r) => {
    await delayed;
    await r.abort();
  });
  await page.getByLabel('Email').fill('test@example.invalid');
  await page.getByLabel('Password').fill(randomUUID());
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('button', { name: 'Working…' })).toBeDisabled();
  unblock();
  await expect(page.getByRole('alert').filter({ hasText: 'Connection interrupted' })).toContainText(
    'Connection interrupted',
  );
});
