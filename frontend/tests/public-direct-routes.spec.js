import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

for (const route of ['/contact', '/projects']) {
  test(`public route ${route} can be opened directly`, async ({ page }) => {
    const response = await page.goto(route);

    expect(response?.status()).toBe(200);
    await expect(page.locator('#contenido main h1')).toBeVisible();
  });
}

test('retired portal routes are not present in the public application', async ({ page }) => {
  await page.goto('/administracion/clients');
  await expect(
    page.getByRole('heading', { name: /Error 404 - Página no encontrada/i }),
  ).toBeVisible();
});
