import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { WEB_BASE_URL, unique } from '../support/fixtures.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cucumber {
    interface World {
      /** Account created through the registration form. */
      registered?: { username: string; password: string };
    }
  }
}

Given('I open the registration page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/users/register`);
  await expect(this.page.getByRole('heading', { level: 1, name: 'Crear una cuenta' })).toBeVisible();
});

async function fillForm(page: import('playwright').Page, username: string, password: string) {
  await page.getByLabel('Nombre de usuario').fill(username);
  await page.getByLabel('Correo electrónico').fill(`${username}@sample.app`);
  await page.getByLabel('Contraseña').fill(password);
  await page.getByRole('button', { name: 'Crear cuenta' }).click();
}

When('I register through the form with a new username and the password {string}', async function (password: string) {
  this.registered = { username: unique('nuevo'), password };
  await fillForm(this.page, this.registered.username, password);
});

When('I register through the form with the existing username {string}', async function (username: string) {
  await fillForm(this.page, username, 'Azqw4321');
});

When('I fill the registration form using only the keyboard', async function () {
  this.registered = { username: unique('teclado'), password: 'Azqw4321' };
  const { username, password } = this.registered;
  await this.page.getByLabel('Nombre de usuario').focus();
  await this.page.keyboard.type(username);
  await this.page.keyboard.press('Tab'); // Nombre visible (optional)
  await this.page.keyboard.press('Tab');
  await this.page.keyboard.type(`${username}@sample.app`);
  await this.page.keyboard.press('Tab');
  await this.page.keyboard.type(password);
  await this.page.keyboard.press('Enter');
});

Then('I should be on the login page', async function () {
  await this.page.waitForURL('**/login', { timeout: 15_000 });
  await expect(this.page.getByRole('heading', { level: 1, name: 'Entrar en PlanBe' })).toBeVisible();
});

Then('I should still be on the registration page', async function () {
  expect(new URL(this.page.url()).pathname).toBe('/users/register');
});

Then('I should see the toast {string}', async function (text: string) {
  await expect(this.page.locator('[data-sonner-toast]').filter({ hasText: text })).toHaveCount(1);
});

When('I log in with the new account', async function () {
  await this.page.getByLabel('Nombre de usuario').fill(this.registered!.username);
  await this.page.getByLabel('Contraseña').fill(this.registered!.password);
  await this.page.getByRole('button', { name: 'Entrar', exact: true }).click();
});

Then('I should see the profile page of the new account', async function () {
  await this.page.waitForURL(`**/users/${this.registered!.username}`, { timeout: 15_000 });
  await expect(this.page.getByTestId('profile-display-name')).toHaveText(this.registered!.username);
});

Then('the field {string} should show the error {string}', async function (label: string, message: string) {
  const field = this.page.getByLabel(label, { exact: true });
  await expect(field).toHaveAttribute('aria-invalid', 'true');
  await expect(field).toHaveAccessibleDescription(message);
});
