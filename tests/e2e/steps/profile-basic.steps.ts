import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type Page } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const USERNAME = process.env.E2E_USERNAME ?? 'demo';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

Given('I am logged in as "demo"', async function () {
  await signInAs(this.page, USERNAME);
});

Given('I am on the profile page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/users/${USERNAME}`);
  await this.page.waitForURL(`**/users/${USERNAME}`, { timeout: 15_000 });
});

Then('I should see my current display name', async function () {
  const displayName = await this.page.locator('[data-testid="profile-display-name"]').textContent();
  expect(displayName).toBeTruthy();
  this.currentDisplayName = displayName?.trim();
});

Then('I should see my current bio', async function () {
  const bio = await this.page.locator('[data-testid="profile-bio"]').textContent();
  this.currentBio = bio?.trim() || '';
});

Then('I should see my current city', async function () {
  const city = await this.page.locator('[data-testid="profile-city"]').textContent();
  this.currentCity = city?.trim() || '';
});

Then('I should see my profile avatar', async function () {
  await expect(this.page.locator('[data-testid="profile-avatar"]')).toBeVisible();
});

When('I click on the edit profile button', async function () {
  await this.page.click('[data-testid="edit-profile-button"]');
  await expect(this.page.locator('[data-testid="profile-form"]')).toBeVisible();
});

When(/^I enter "([^"]*)" as display name$/, async function (displayName: string) {
  await this.page.fill('#displayName', displayName);
  this.newDisplayName = displayName;
});

When(/^I enter "([^"]*)" as city$/, async function (city: string) {
  await this.page.fill('#city', city);
  this.newCity = city;
});

When(/^I enter "([^"]*)" as avatar URL$/, async function (avatarUrl: string) {
  await this.page.fill('#avatarUrl', avatarUrl);
  this.newAvatarUrl = avatarUrl;
});

When('I clear the bio field', async function () {
  await this.page.fill('#bio', '');
  this.newBio = '';
});

When('I submit the profile form', async function () {
  await this.page.click('[data-testid="submit-profile"]');
  await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible({ timeout: 10_000 });
  await this.page.waitForURL(`**/users/${USERNAME}`, { timeout: 15_000 });
});

Then(/^I should see "([^"]*)" as display name$/, async function (displayName: string) {
  await expect(this.page.locator('[data-testid="profile-display-name"]')).toContainText(displayName, { timeout: 10_000 });
});

Then(/^I should see "([^"]*)" as city$/, async function (city: string) {
  await expect(this.page.locator('[data-testid="profile-city"]')).toContainText(city, { timeout: 10_000 });
});

Then('I should see an empty bio field', async function () {
  const bio = await this.page.locator('[data-testid="profile-bio"]').textContent();
  expect(bio?.trim()).toBe('');
});

Then('I should see the new avatar in my profile', async function () {
  const avatarImg = this.page.locator('[data-testid="profile-avatar"] img');
  await expect(avatarImg).toHaveAttribute('src', this.newAvatarUrl);
});

Then('I should see a success message', async function () {
  await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible({ timeout: 10_000 });
});
