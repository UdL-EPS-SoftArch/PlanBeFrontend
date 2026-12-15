import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { APIRequestContext, Page } from 'playwright';

const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(`Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

async function createUser(api: APIRequestContext, extra: Record<string, unknown> = {}): Promise<string> {
  const username = unique('reco');
  const response = await api.post('/users', {
    data: { username, email: `${username}@sample.app`, password: PASSWORD, displayName: username, ...extra },
  });
  expect(response.status()).toBe(201);
  return username;
}

/**
 * Visible copy of a recommendations element. While React streams the Suspense boundary, a hidden
 * copy of its content (`<div hidden id="S:…">`) can stay in the DOM next to the client-rendered
 * one; on slow runners (CI) strict mode then sees two elements.
 */
function visibleTestId(page: Page, testId: string) {
  return page.getByTestId(testId).filter({ visible: true });
}

Given('a signed-in user without city', async function () {
  this.visitorUsername = await createUser(this.api);
  await signInAs(this.page, this.visitorUsername!);
});

Given('a signed-in user living in a test city', async function () {
  // A unique city keeps other scenarios' meetups out of this user's recommendations.
  this.visitorUsername = await createUser(this.api, { city: unique('Ciudad') });
  await signInAs(this.page, this.visitorUsername!);
});

Then('I should not see the recommendations section', async function () {
  await expect(this.page.getByRole('heading', { level: 2, name: 'Próximas quedadas' })).toBeVisible();
  await expect(this.page.getByTestId('recommended-section')).toHaveCount(0);
  await expect(this.page.getByRole('heading', { name: 'Recomendadas para ti' })).toHaveCount(0);
});

Then('I should be asked to add my city and an interest', async function () {
  const block = visibleTestId(this.page, 'recommended-incomplete-profile');
  await expect(block).toBeVisible({ timeout: 15_000 });
  await expect(block).toContainText('Añade tu ciudad y al menos un interés a tu perfil');
});

Then('I should be asked to add an interest', async function () {
  const block = visibleTestId(this.page, 'recommended-incomplete-profile');
  await expect(block).toBeVisible({ timeout: 15_000 });
  await expect(block).toContainText('Añade al menos un interés a tu perfil');
});

Then('the recommendations should link to my profile', async function () {
  await expect(visibleTestId(this.page, 'complete-profile-link')).toHaveAttribute('href', `/users/${this.visitorUsername}`);
  await expect(this.page.getByTestId('recommended-view-all')).toHaveCount(0);
});
