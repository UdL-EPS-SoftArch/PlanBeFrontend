import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Route } from 'playwright';
import { WEB_BASE_URL } from '../support/fixtures.ts';

/** Error responses as PlanBeBackend sends them (message text shortened). */
const SERVER_ERRORS: Record<string, { status: number; body: unknown }> = {
  'duplicado': {
    status: 409,
    body: { message: 'could not execute statement [Unique index or primary key violation: "PUBLIC.CONSTRAINT_D7"; SQL statement: insert into …]' },
  },
  'genérico': { status: 409, body: { cause: null, message: 'Could not commit changes!' } },
  'texto largo': { status: 400, body: { message: 'A text is longer than allowed' } },
  // ResponseStatusException: Spring Boot leaves the reason out of the body by default.
  'regla de negocio': { status: 409, body: { status: 409, error: 'Conflict', path: '/groups' } },
};

Given('the server will answer the new group with the error {string}', async function (name: string) {
  const error = SERVER_ERRORS[name];
  await this.page.route(/:8080\/groups$/, async (route: Route) => {
    if (route.request().method() !== 'POST') return route.fallback();
    await route.fulfill({
      status: error.status,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': WEB_BASE_URL, 'Access-Control-Allow-Credentials': 'true' },
      body: JSON.stringify(error.body),
    });
  });
});

/** Inserts the text like a paste, so the browser applies the field's `maxlength`. */
When('I type {int} characters in the field {string}', async function (count: number, id: string) {
  this.typedText = 'x'.repeat(count);
  const field = this.page.locator(`#${id}`);
  await field.fill('');
  await field.focus();
  await this.page.keyboard.insertText(this.typedText);
});

Then('the field {string} should have {int} characters', async function (id: string, count: number) {
  await expect(this.page.locator(`#${id}`)).toHaveValue('x'.repeat(count));
});

Then('the counter {string} should show {string}', async function (id: string, text: string) {
  await expect(this.page.getByTestId(id)).toHaveText(text);
});

Then('I should see the group form error {string}', async function (message: string) {
  await expect(this.page.getByText(message, { exact: true })).toBeVisible({ timeout: 10_000 });
});

Then('I should see the {int} characters I typed', async function (count: number) {
  expect(this.typedText).toHaveLength(count);
  await expect(this.page.getByText(this.typedText!, { exact: true })).toBeVisible();
});

When('I create an interest with the name of the first one in the catalogue', async function () {
  const name = await this.page.getByTestId('interest-row').first().locator('span').first().innerText();
  await this.page.fill('#new-interest', name);
  await this.page.getByRole('button', { name: 'Crear interés' }).click();
});
