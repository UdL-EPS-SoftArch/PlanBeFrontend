import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request } from 'playwright';

// Meetup and user fixtures ("a public meetup created by a test user", "I open the meetup detail page as the …",
// "the visitor joins the meetup", "I reload the page") live in meetup-detail.steps.ts,
// my-meetups.steps.ts and meetups.steps.ts.

Given('a registered visitor', async function () {
  const api = await request.newContext({ baseURL: process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080' });
  try {
    const username = `visitor_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const response = await api.post('/users', {
      data: { username, email: `${username}@sample.app`, password: 'Azqw4321', displayName: username },
    });
    expect(response.status()).toBe(201);
    this.visitorUsername = username;
  } finally {
    await api.dispose();
  }
});

function messageItem(page: import('playwright').Page, text: string) {
  return page.locator(`[data-testid^="message-"]`).filter({ has: page.getByText(text, { exact: true }) });
}

When(/^I write the message "([^"]*)"$/, async function (text: string) {
  await this.page.fill('#message-text', text);
  await this.page.getByTestId('send-button').click();
});

Then('I should see the chat panel', async function () {
  await expect(this.page.getByTestId('chat-panel')).toBeVisible({ timeout: 15000 });
});

Then('I should not see the chat panel', async function () {
  await expect(this.page.getByTestId('chat-panel')).toHaveCount(0);
});

Then(/^I should see "([^"]*)"$/, async function (text: string) {
  await expect(this.page.getByText(text, { exact: true })).toBeVisible({ timeout: 15000 });
});

Then(/^I should not see "([^"]*)"$/, async function (text: string) {
  await expect(this.page.getByText(text, { exact: true })).toHaveCount(0);
});

Then(/^I should see the chat message "([^"]*)"$/, async function (text: string) {
  const item = messageItem(this.page, text);
  await expect(item).toBeVisible({ timeout: 15000 });
});

Then(/^I should see only one chat message "([^"]*)"$/, async function (text: string) {
  await expect(this.page.locator(`[data-testid^="message-"]`).filter({ has: this.page.getByText(text, { exact: true }) })).toHaveCount(1);
});
