import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type Page } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

/** `datetime-local` value; our form interprets it as UTC. */
function localDateTime(offsetDays: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 16);
}

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

Given('I am signed in as a new meetup creator', async function () {
  const username = unique('creator');
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Accept: 'application/hal+json' },
  });
  try {
    const response = await api.post('/users', {
      data: { username, email: `${username}@sample.app`, password: PASSWORD, displayName: username },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
  } finally {
    await api.dispose();
  }
  this.meetupOwner = username;
  await signInAs(this.page, username);
});

Then('I should see the meetup creation form', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Crear quedada' })).toBeVisible();
  await expect(this.page.getByTestId('meetup-form')).toBeVisible();
  for (const id of ['title', 'description', 'category', 'startDate', 'endDate', 'capacity',
    'visibility', 'status', 'price', 'locationCity', 'recurrence']) {
    await expect(this.page.locator(`#${id}`)).toBeVisible();
  }
});

async function fillValidMeetup(page: Page): Promise<string> {
  const title = `Quedada creada E2E ${unique('creada')}`;
  await page.fill('#title', title);
  await page.fill('#startDate', localDateTime(7));
  await page.fill('#endDate', localDateTime(8));
  await page.fill('#capacity', '4');
  await page.selectOption('#category', 'SPORTS');
  return title;
}

When('I fill the meetup form with the minimum data', async function () {
  this.meetupTitle = await fillValidMeetup(this.page);
});

When('I fill the meetup form with a past start date', async function () {
  this.meetupTitle = `Quedada pasada E2E ${unique('pasada')}`;
  await this.page.fill('#title', this.meetupTitle);
  await this.page.fill('#startDate', localDateTime(-7));
  await this.page.fill('#endDate', localDateTime(-6));
  await this.page.fill('#capacity', '3');
});

When('I fill the meetup form with a blank title', async function () {
  await fillValidMeetup(this.page);
  // Whitespace passes react-hook-form's `required`, but becomes empty after the form trims it,
  // so the backend's @NotBlank rejects it and the form must keep what the user typed.
  this.meetupTitle = '   ';
  await this.page.fill('#title', this.meetupTitle);
});

When('I submit the meetup form', async function () {
  await this.page.getByTestId('submit-meetup').click();
});

Then('I should be on the created meetup detail page', async function () {
  await this.page.waitForURL(/\/meetups\/\d+$/);
  this.meetupId = this.page.url().split('/').filter(Boolean).pop();
});

Then('I should see the created meetup title', async function () {
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(this.meetupTitle!);
});

Then('I should see the start date validation error', async function () {
  await expect(this.page.getByText('La fecha de inicio debe ser futura.')).toBeVisible();
  await expect(this.page).toHaveURL(/\/meetups\/new$/);
});

Then('I should see the backend validation error', async function () {
  await expect(this.page.getByText('No hemos podido crear la quedada')).toBeVisible();
  await expect(this.page.locator('#title')).toHaveAttribute('aria-invalid', 'true');
  await expect(this.page.locator('#title').locator('xpath=..').getByRole('alert')).toBeVisible();
});

Then('the meetup form should keep the entered data', async function () {
  await expect(this.page.locator('#title')).toHaveValue(this.meetupTitle!);
  await expect(this.page.locator('#capacity')).toHaveValue(/^\d+$/);
  await expect(this.page.locator('#startDate')).not.toHaveValue('');
});

Then('I should see the created meetup in my meetups', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Mis quedadas' })).toBeVisible();
  await expect(this.page.getByRole('heading', { level: 3, name: this.meetupTitle! })).toBeVisible({ timeout: 15_000 });
});
