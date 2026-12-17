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

Given('a second confirmed participant', async function () {
  const api = await request.newContext({
    baseURL: process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080',
    extraHTTPHeaders: {
      Authorization: `Basic ${Buffer.from(`${this.visitorUsername}:Azqw4321`).toString('base64')}`,
      Accept: 'application/hal+json',
    },
  });
  try {
    const username = `participant_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
    const created = await api.post('/users', {
      data: { username, email: `${username}@sample.app`, password: 'Azqw4321', displayName: username },
    });
    expect(created.status()).toBe(201);

    const joined = await api.post('/participations', {
      data: { meetup: `/meetups/${this.meetupId}` },
      headers: {
        Authorization: `Basic ${Buffer.from(`${username}:Azqw4321`).toString('base64')}`,
      },
    });
    expect([201, 204]).toContain(joined.status());
    this.chatParticipantUsername = username;
  } finally {
    await api.dispose();
  }
});

function messageItem(page: import('playwright').Page, text: string) {
  return page.locator(`[data-testid^="message-"]`).filter({ has: page.getByText(text, { exact: true }) });
}

function chatApi(username: string) {
  const password = process.env.E2E_PASSWORD ?? 'Azqw4321';
  return request.newContext({
    baseURL: process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080',
    extraHTTPHeaders: {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
}

When(/^I write the message "([^"]*)"$/, async function (text: string) {
  await this.page.fill('#message-text', text);
  await this.page.getByTestId('send-button').click();
});

When(/^the second participant writes the message "([^"]*)"$/, async function (text: string) {
  const api = await chatApi(this.chatParticipantUsername!);
  try {
    const response = await api.post('/chatMessages', {
      data: { text, meetup: `/meetups/${this.meetupId}` },
    });
    expect(response.status()).toBe(201);
  } finally {
    await api.dispose();
  }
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

Then('I can write in the chat', async function () {
  await expect(this.page.getByTestId('message-input')).toBeEnabled({ timeout: 15_000 });
  await expect(this.page.getByTestId('send-button')).toBeEnabled({ timeout: 15_000 });
});

Then(/^I should see the chat message "([^"]*)" without reloading$/, async function (text: string) {
  const item = messageItem(this.page, text);
  await expect(item).toBeVisible({ timeout: 20_000 });
});
