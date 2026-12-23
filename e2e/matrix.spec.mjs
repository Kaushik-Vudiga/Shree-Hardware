import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const VIEWPORTS_12 = [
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
];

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

test('12-width responsive matrix, guest wholesale, policies and 404 states', async ({ page }) => {
  test.setTimeout(120000);

  for (const route of ['/search', '/cart', '/wholesale', '/login', '/register', '/support', '/policies']) {
    await page.goto(route);
    for (const [width, height] of VIEWPORTS_12) {
      await page.setViewportSize({ width, height });
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        route + ' overflow at ' + width,
      ).toBeTruthy();
    }
    if (['/wholesale', '/register', '/policies'].includes(route)) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await auditPage(page, 'Guest ' + route);
    }
  }

  await page.goto('/products/no-such-sku-slice8');
  await expect(page.getByText('Page unavailable')).toBeVisible();
  await auditPage(page, 'Unavailable /products/no-such-sku-slice8');

  // Public products API returns an empty listing for unknown category slugs (no category/:slug endpoint).
  await page.goto('/categories/no-such-cat-slice8');
  await expect(page.getByRole('heading', { name: 'No matching products' })).toBeVisible();
  await auditPage(page, 'Empty unknown /categories/no-such-cat-slice8');
});
