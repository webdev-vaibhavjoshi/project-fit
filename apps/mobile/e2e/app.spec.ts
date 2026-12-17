import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';

async function completeGuestOnboarding(page: Page, geminiApiKey?: string): Promise<void> {
  await page.goto('/welcome');
  await expect(page.getByRole('button', { name: /continue without account/i })).toBeVisible();
  await page.getByRole('button', { name: /continue without account/i }).click();
  await page.getByRole('button', { name: /start locally/i }).click();

  // Step 1: Age Gate (required)
  await expect(page.getByRole('heading', { name: /confirm your age/i })).toBeVisible();
  await page.getByRole('button', { name: /i am 18 or older/i }).click();
  await page.getByRole('button', { name: /^continue$/i }).click();

  // Step 2: About you (required: First name, sex, birth date)
  await expect(page.getByRole('heading', { name: /about you/i })).toBeVisible();
  await page.getByLabel('First name').fill('Aarav');
  await page.getByRole('button', { name: /^continue$/i }).click();

  // Step 3: Measurements (required)
  await expect(page.getByRole('heading', { name: /body measurements/i })).toBeVisible();
  await page.getByRole('button', { name: /^continue$/i }).click();

  // Step 4: Goal (required)
  await page.getByRole('button', { name: /^continue$/i }).click();
  // Step 5: Pace (required)
  await page.getByRole('button', { name: /^continue$/i }).click();
  // Step 6: Activity (required)
  await page.getByRole('button', { name: /^continue$/i }).click();

  // Steps 7-9: Optional -> skip
  await page.getByRole('button', { name: /^skip$/i }).click();
  await page.getByRole('button', { name: /^skip$/i }).click();
  await page.getByRole('button', { name: /^skip$/i }).click();

  // Step 10: Smart Log setup (optional API key)
  await expect(page.getByRole('heading', { name: /smart log with gemini/i })).toBeVisible();
  if (geminiApiKey) {
    await page.getByLabel(/google ai studio api key/i).fill(geminiApiKey);
  }
  await page.getByRole('button', { name: /calculate my plan/i }).click();

  // Step 11: Save calculated plan to SQLite
  await expect(page.getByRole('heading', { name: /your custom plan/i })).toBeVisible();
  await page.getByRole('button', { name: /save & start tracking/i }).click();

  // Step 12: All set -> Today dashboard + skip coach mark tour
  await expect(page.getByRole('heading', { name: /you're all set, aarav/i })).toBeVisible();
  await page.getByRole('button', { name: /open today dashboard/i }).click();

  const skipTourBtn = page.getByRole('button', { name: /skip tour/i });
  await expect(skipTourBtn).toBeVisible({ timeout: 10_000 });
  await skipTourBtn.click();
  await expect(page).toHaveURL(/\/today/);
}

test.describe('NutriTrack AI End-to-End Verification Flows', () => {
  test('1. Welcome viewport renders at 390px without horizontal overflow', async ({ page }) => {
    await page.goto('/welcome');
    await expect(
      page.getByRole('heading', { name: /track food, body & trends effortlessly/i }),
    ).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
    );
    expect(overflow).toBe(false);
  });

  test('2. Onboarding (required fields) -> Meal logging (Food-DB priority: 0 AI calls on 2nd entry) -> Backup & Restore -> Delete account', async ({
    page,
  }) => {
    let geminiCalls = 0;
    await page.route('https://generativelanguage.googleapis.com/**', async (route) => {
      geminiCalls += 1;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify([
                      {
                        name: 'Masala Khichdi',
                        qty: 1,
                        unit: 'bowl',
                        gramsPerUnit: 300,
                        kcalPerUnit: 376,
                        proteinPerUnit: 14,
                        carbsPerUnit: 62,
                        fatPerUnit: 8,
                        confidence: 0.94,
                      },
                    ]),
                  },
                ],
              },
            },
          ],
        }),
      });
    });

    await completeGuestOnboarding(page, 'AIzaSyTestFakeKey1234567890');

    // First entry of unknown food "Masala Khichdi": calls Gemini once (geminiCalls = 1)
    await page.getByRole('button', { name: /^log$/i }).click();
    await page.getByLabel('What did you eat?').fill('Masala Khichdi');
    await page.getByRole('button', { name: /^estimate$/i }).click();
    await expect(page.getByText(/estimated by gemini/i)).toBeVisible();
    expect(geminiCalls).toBe(1);
    await page.getByRole('button', { name: /^add$/i }).click();
    await expect(page.getByText('Added to Meal log')).toBeVisible();

    // Second entry of the same food: must resolve 100% from SQLite food DB -> zero new AI calls!
    await page.getByRole('button', { name: /^log$/i }).click();
    await page.getByLabel('What did you eat?').fill('Masala Khichdi');
    await page.getByRole('button', { name: /^estimate$/i }).click();
    await expect(page.getByRole('spinbutton', { name: 'Calories' })).toHaveValue('376');
    await expect(page.getByText(/estimated by gemini/i)).toHaveCount(0);
    expect(geminiCalls).toBe(1);
    await page.getByRole('button', { name: /^add$/i }).click();

    // Check Meals tab displays both logged meals
    await page.getByRole('button', { name: /^meals$/i }).click();
    await expect(page.getByText('Masala Khichdi').first()).toBeVisible();

    // Backup & Restore flow
    await page.getByRole('button', { name: /^settings$/i }).click();
    await page.getByText('Data & backups').click();
    await expect(page).toHaveURL(/\/settings\/data/);

    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: /export json backup/i }).click();
    const download = await downloadPromise;
    const downloadPath = await download.path();
    expect(downloadPath).toBeTruthy();
    const backupJson = JSON.parse(fs.readFileSync(downloadPath!, 'utf8')) as {
      meals: Array<{ title: string }>;
    };
    expect(backupJson.meals.length).toBeGreaterThanOrEqual(2);

    await page.locator('input[type="file"]').setInputFiles(downloadPath!);
    await expect(page.getByRole('heading', { name: /restore backup\?/i })).toBeVisible();
    await page.getByRole('button', { name: /^restore$/i }).click();
    await expect(page.getByText(/restore complete/i)).toBeVisible();

    // Delete account / purge all device data
    await page.goto('/settings/account');
    await page.getByRole('button', { name: /delete account & purge data/i }).click();
    await expect(page).toHaveURL(/\/settings\/delete-account/);
    await page.getByLabel('Confirmation').fill('DELETE');
    await page.getByRole('button', { name: /permanently erase everything/i }).click();
    await expect(page).toHaveURL(/\/welcome/);
  });

  test('3. Signed-in offline log then automatic sync on reconnect + logout confirm flow', async ({
    page,
    context,
  }) => {
    const syncPushes: unknown[] = [];

    await page.route('**/v1/auth/login', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          userId: '01950000-0000-7000-8000-000000000099',
          email: 'syncuser@example.com',
          emailVerified: true,
          accessToken: 'eyJ.fake.access',
          refreshToken: 'fake-refresh-token-value-1234',
        }),
      });
    });

    await page.route('**/v1/sync/push', async (route) => {
      const body = route.request().postDataJSON() as {
        mutations: Array<{ clientMutationId: string; entity: string }>;
      };
      syncPushes.push(body);
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          results: body.mutations.map((m) => ({
            clientMutationId: m.clientMutationId,
            status: 'applied',
          })),
        }),
      });
    });

    await page.route('**/v1/sync/pull*', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ changes: [], nextCursor: 0, hasMore: false }),
      });
    });

    await page.route('**/v1/auth/logout', async (route) => {
      await route.fulfill({ status: 204, body: '' });
    });

    // Sign in via /auth/login (fresh browser navigates to /onboarding/age-gate; go to /today for sync check)
    await page.goto('/auth/login');
    await page.getByLabel('Email').fill('syncuser@example.com');
    await page.getByRole('textbox', { name: 'Password' }).fill('StrongPassword!2026');
    await page.getByRole('button', { name: /^log in$/i }).click();
    await expect(page).toHaveURL(/\/onboarding\/age-gate|\/today/);
    if (page.url().includes('/onboarding')) {
      const syncEngineReady = page.waitForResponse('**/v1/sync/pull*');
      await page.goto('/today');
      await syncEngineReady;
    }

    // Simulate going offline and logging water while offline
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await expect(page.getByText(/you['’]re offline/i)).toBeVisible();

    await page.getByRole('button', { name: /^log$/i }).click();
    await page.getByRole('tab', { name: /^water$/i }).click();
    await page.getByRole('button', { name: /^add$/i }).click();
    await expect(page.getByText('Water logged')).toBeVisible();
    expect(syncPushes).toHaveLength(0);

    // Come back online and verify outbox flushes automatically to /v1/sync/push
    await context.setOffline(false);
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await expect.poll(() => syncPushes.length, { timeout: 6000 }).toBeGreaterThanOrEqual(1);

    // Log out confirm flow -> /signed-out
    await page.goto('/settings');
    await page.getByRole('button', { name: /^log out$/i }).click();
    await expect(page.getByRole('heading', { name: /log out\?/i })).toBeVisible();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /^log out$/i })
      .click();
    await expect(page).toHaveURL(/\/signed-out/);
  });
});
