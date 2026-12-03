import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request } from 'playwright';

// Meetup and user fixtures ("a public meetup created by a test user", "a second test user",
// "I open the meetup detail page as the …", "I cancel the meetup") live in meetup-detail.steps.ts;
// "I reload the page" lives in meetups.steps.ts.

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

function commentItem(page: import('playwright').Page, text: string) {
  return page.getByTestId('comment-item').filter({ has: page.getByTestId('comment-text').getByText(text, { exact: true }) });
}

Given(/^the owner commented "([^"]*)"$/, async function (text: string) {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(this.meetupOwner!),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
  try {
    const response = await api.post('/comments', { data: { text, meetup: `/meetups/${this.meetupId}` } });
    expect(response.status()).toBe(201);
  } finally {
    await api.dispose();
  }
});

When(/^I write the comment "([^"]*)"$/, async function (text: string) {
  await this.page.fill('#comment-text', text);
  await this.page.getByTestId('submit-comment').click();
});

When(/^I delete the comment "([^"]*)"$/, async function (text: string) {
  await commentItem(this.page, text).getByTestId('delete-comment').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Borrar comentario' }).click();
});

Then('I should see that there are no comments yet', async function () {
  await expect(this.page.getByText('Aún no hay comentarios')).toBeVisible({ timeout: 15000 });
  await expect(this.page.getByTestId('comment-count')).toHaveText('0');
});

Then(/^I should see the comment "([^"]*)" by the (owner|visitor)$/, async function (text: string, who: string) {
  const username = who === 'owner' ? this.meetupOwner! : this.visitorUsername!;
  const item = commentItem(this.page, text);
  await expect(item).toBeVisible({ timeout: 15000 });
  await expect(item.getByTestId('comment-author')).toHaveText(username);
});

Then(/^I should not see the comment "([^"]*)"$/, async function (text: string) {
  // Wait for the section to finish loading (when it exists) before asserting the absence.
  if (await this.page.locator('#comentarios').count()) {
    await expect(this.page.getByTestId('comment-count')).toBeVisible({ timeout: 15000 });
  }
  await expect(this.page.getByText(text, { exact: true })).toHaveCount(0);
});

Then(/^I should not be able to delete the comment "([^"]*)"$/, async function (text: string) {
  await expect(commentItem(this.page, text).getByTestId('delete-comment')).toHaveCount(0);
});

Then(/^I should see the comment error "([^"]*)"$/, async function (message: string) {
  await expect(this.page.getByTestId('comment-form-error')).toHaveText(message);
});

Then('I should see that the meetup no longer accepts comments', async function () {
  await expect(this.page.getByTestId('comments-closed')).toBeVisible({ timeout: 15000 });
  await expect(this.page.locator('#comment-text')).toHaveCount(0);
});
