import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Page } from 'playwright';
import { PASSWORD, SEEDED_USERNAME, WEB_BASE_URL } from '../support/fixtures.ts';

// The backend seeds "demo" / "Azqw4321" (DBInitialization); override with E2E_USERNAME / E2E_PASSWORD.

async function submitLogin(page: Page, username: string, password: string) {
  await page.fill('#username', username);
  await page.fill('#password', password);
  await page.click('button[type="submit"]');
}

When('I enter the seeded user credentials', async function () {
  await submitLogin(this.page, SEEDED_USERNAME, PASSWORD);
});

Given('I open the main page', async function () {
  await this.page.goto(WEB_BASE_URL);
});

When(/^I click the button "([^"]*)"$/, async function (buttonText: string) {
  await this.page.click(`text="${buttonText}"`);
});

Given('I open the login page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/login`);
});

When(/^I enter "([^"]*)" and "([^"]*)"$/, async function (username: string, password: string) {
  await submitLogin(this.page, username, password);
});

/** Logs in through the login form (not the cookie shortcut) and waits for the profile page. */
Given('I login as {string} with password {string}', async function (username: string, password: string) {
  await this.page.goto(`${WEB_BASE_URL}/login`);
  await submitLogin(this.page, username, password);
  await this.page.waitForURL(`**/users/${username}`, { timeout: 15_000 });
});

Then(/^I should see the user page for "([^"]*)"$/, async function (username: string) {
  await this.page.waitForURL(`**/users/${username}`, { timeout: 15_000 });
  await expect(this.page.getByTestId('profile-display-name')).toBeVisible({ timeout: 15_000 });
});
