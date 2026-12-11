import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.route('**/api/**', (route) => route.abort());
});

test('home page renders the main branding and CTA', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('link', { name: /M MandaleStart/i })).toBeVisible();
  await expect(
    page.getByRole('heading', { name: /Tu web, tu dominio y tu correo/i }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Pedir presupuesto' }).nth(1)).toBeVisible();
  await expect(page.getByRole('link', { name: /Ingresar|Acceso/ })).toHaveCount(0);
});

test('services page loads the catalog with its public heading', async ({ page }) => {
  await page.goto('/services');

  await expect(page).toHaveURL(/\/services$/);
  await expect(page.getByRole('heading', { name: 'Servicios y planes' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Desarrollo web' })).toBeVisible();
});
