import { Given, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { API_BASE_URL } from '../support/fixtures.ts';

Then(/^I should see the link "([^"]*)" in the page$/, async function (name: string) {
  await expect(this.page.locator('main').getByRole('link', { name, exact: true })).toBeVisible();
});

Then('I should see the message {string}', async function (text: string) {
  await expect(this.page.getByText(text)).toBeVisible({ timeout: 15_000 });
});

/** Aborts every request from the browser to the backend; server-side rendering is unaffected. */
Given('the backend is unreachable from the browser', async function () {
  const origin = new URL(API_BASE_URL).origin;
  const hosts = [origin, origin.replace('127.0.0.1', 'localhost')];
  await this.page.route((url: URL) => hosts.includes(url.origin), (route: import('playwright').Route) => route.abort());
});

Then('I should see the error {string} with a retry button', async function (title: string) {
  const alert = this.page.getByRole('alert').filter({ hasText: title });
  await expect(alert).toBeVisible({ timeout: 15_000 });
  await expect(alert).toContainText('No se puede conectar con el servidor.');
  await expect(alert.getByRole('button', { name: 'Reintentar' })).toBeVisible();
});
