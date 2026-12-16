import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { WEB_BASE_URL, createUser, signInAs } from '../support/fixtures.ts';
import { userByAlias } from './fixtures.steps.ts';

Given('I am signed in as the user {string}', async function (alias: string) {
  await signInAs(this.page, userByAlias(this.users, alias));
});

When('I open my profile and start editing it', async function () {
  const username = userByAlias(this.users, 'perfil');
  await this.page.goto(`${WEB_BASE_URL}/users/${username}`);
  await this.page.getByTestId('edit-profile-button').click();
  await expect(this.page.getByTestId('profile-form')).toBeVisible();
});

When('I select the interest {string}', async function (name: string) {
  await this.page.getByTestId('profile-form').getByLabel(name, { exact: true }).check();
});

When('I set my birth date to {string} and my gender to {string}', async function (date: string, gender: string) {
  await this.page.locator('#birthDate').fill(date);
  await this.page.locator('#gender').selectOption({ label: gender });
});

When('I hide my personal data', async function () {
  const toggle = this.page.getByTestId('privacy-switch');
  if ((await toggle.getAttribute('aria-checked')) === 'true') await toggle.click();
  await expect(toggle).toHaveAttribute('aria-checked', 'false');
});

When('I save my profile', async function () {
  await this.page.getByTestId('submit-profile').click();
  await expect(this.page.getByTestId('profile-form')).toBeHidden({ timeout: 15_000 });
});

Then('my profile should show the interest {string}', async function (name: string) {
  await this.page.reload();
  await expect(this.page.getByTestId('interest-badge').filter({ hasText: name })).toBeVisible({ timeout: 15_000 });
});

Then('I should still see my age on my profile', async function () {
  await this.page.reload();
  await expect(this.page.getByTestId('profile-age')).toBeVisible({ timeout: 15_000 });
});

When('another user opens the profile of {string}', async function (alias: string) {
  const other = await createUser(this.api, 'curioso');
  await this.page.context().clearCookies();
  await signInAs(this.page, other);
  await this.page.goto(`${WEB_BASE_URL}/users/${userByAlias(this.users, alias)}`);
  await expect(this.page.getByTestId('profile-display-name')).toBeVisible({ timeout: 15_000 });
});

Then('they should not see the age nor the gender', async function () {
  await expect(this.page.getByTestId('profile-age')).toHaveCount(0);
  await expect(this.page.getByTestId('profile-gender')).toHaveCount(0);
});
