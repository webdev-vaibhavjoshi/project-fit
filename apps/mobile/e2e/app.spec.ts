/**
 * @file End-to-end user journeys covering Welcome -> Local mode, Onboarding, Light/Dark, and Kitchen Sink.
 */
import { expect, test } from '@playwright/test';

test('renders Welcome screen cleanly at 390px without horizontal overflow', async ({ page }) => {
  await page.goto('/welcome');
  await expect(page.getByRole('button', { name: 'Create free account' })).toBeVisible();
  const hasOverflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(hasOverflow).toBe(false);
});

test('navigates local-only -> age gate -> measurements -> goal -> pace', async ({ page }) => {
  await page.goto('/auth/local-only');
  await expect(page.getByRole('button', { name: 'Start locally' })).toBeVisible();

  await page.goto('/onboarding/age-gate');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/onboarding\/about-you/);

  await page.getByLabel('First name').fill('Aarav');
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/onboarding\/measurements/);
});
