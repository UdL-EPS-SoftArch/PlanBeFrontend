import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type Page } from 'playwright';

// Meetup, user and invitation fixtures ("a public meetup created by a test user", "a second test user",
// "an invitation for the visitor to the meetup") live in meetup-detail.steps.ts; "I open the main page"
// lives in login.steps.ts and "I reload the page" in meetups.steps.ts.

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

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

type UsersWorld = { meetupOwner?: string; visitorUsername?: string; notificationUser?: string };

function usernameOf(world: UsersWorld, who: string): string {
  if (who === 'owner') return world.meetupOwner!;
  if (who === 'visitor') return world.visitorUsername!;
  return world.notificationUser!;
}

function bell(page: Page) {
  return page.getByTestId('notification-bell');
}

function bellItem(page: Page, meetupTitle: string) {
  return page.getByTestId('notification-bell-item').filter({ hasText: meetupTitle });
}

Given('a test user without notifications', async function () {
  const username = unique('notif');
  const response = await this.api.post(`${API_BASE_URL}/users`, {
    data: { username, email: `${username}@sample.app`, password: PASSWORD, displayName: username },
  });
  expect(response.status()).toBe(201);
  this.notificationUser = username;
});

When(/^I open the main page as (the owner|the visitor|that user)$/, async function (who: string) {
  await signInAs(this.page, usernameOf(this as unknown as UsersWorld, who.replace(/^the /, '')));
  await this.page.goto(`${WEB_BASE_URL}/`);
});

When('I open the notification bell', async function () {
  await bell(this.page).click();
  await expect(this.page.getByTestId('notification-popover')).toBeVisible();
});

When('I open the notification bell with the keyboard', async function () {
  await bell(this.page).focus();
  await this.page.keyboard.press('Enter');
  await expect(this.page.getByTestId('notification-popover')).toBeVisible();
});

When('I mark the first notification of the bell as read', async function () {
  await this.page.getByTestId('notification-bell-item').first().getByTestId('notification-mark-read').click();
});

When('I click the invitation to the meetup in the bell', async function () {
  await bellItem(this.page, this.meetupTitle!).getByRole('link').click();
});

Then('I should not see the notification bell', async function () {
  await expect(this.page.getByRole('link', { name: 'Entrar' })).toBeVisible({ timeout: 15000 });
  await expect(bell(this.page)).toHaveCount(0);
});

Then('I should see the notification bell without a counter', async function () {
  await expect(bell(this.page)).toBeVisible({ timeout: 15000 });
  await expect(bell(this.page)).toHaveAttribute('aria-label', 'Notificaciones');
  await expect(this.page.getByTestId('notification-count')).toHaveCount(0);
});

Then(/^the notification bell should show (\d+) unread$/, async function (count: number) {
  await expect(this.page.getByTestId('notification-count')).toHaveText(String(count), { timeout: 15000 });
  await expect(bell(this.page)).toHaveAttribute('aria-label', `Notificaciones: ${count} sin leer`);
});

When('the meetup owner invites the visitor to the meetup', async function () {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(this.meetupOwner!),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
  try {
    const response = await api.post('/invitations', {
      data: { invitee: `/users/${this.visitorUsername}`, meetup: `/meetups/${this.meetupId}` },
    });
    expect(response.status()).toBe(201);
  } finally {
    await api.dispose();
  }
});

Then(/^the notification bell should show (\d+) unread within 30 seconds without reloading$/, { timeout: 35_000 }, async function (count: number) {
  await expect(this.page.getByTestId('notification-count')).toHaveText(String(count), { timeout: 30000 });
  await expect(bell(this.page)).toHaveAttribute('aria-label', `Notificaciones: ${count} sin leer`);
});

Then('I should see that there are no unread notifications in the bell', async function () {
  await expect(this.page.getByTestId('notification-bell-empty')).toBeVisible();
});

Then('I should see the invitation to the meetup in the bell', async function () {
  const item = bellItem(this.page, this.meetupTitle!);
  await expect(item).toBeVisible();
  await expect(item).toContainText('Invitación');
  await expect(item.getByTestId('notification-message')).toContainText(this.meetupOwner!);
});

Then('I should be on the meetup detail page', async function () {
  await this.page.waitForURL(`**/meetups/${this.meetupId}`);
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(this.meetupTitle!);
});

Then('I should be on my invitations page', async function () {
  await expect(this.page).toHaveURL(`${WEB_BASE_URL}/me/invitations`, { timeout: 15_000 });
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText('Invitaciones', { timeout: 15_000 });
});

// ---- Inbox (/me/notifications) ----

function inboxItem(page: Page, meetupTitle: string) {
  return page.getByTestId('notification-item').filter({ hasText: meetupTitle });
}

Given('an invitation for the visitor to another meetup of the owner', async function () {
  const owner = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Authorization: basicHeader(this.meetupOwner!), Accept: 'application/hal+json', 'Content-Type': 'application/json' },
  });
  try {
    this.otherMeetupTitle = `Quedada E2E ${unique('otra')}`;
    const meetup = await owner.post('/meetups', {
      data: {
        title: this.otherMeetupTitle,
        description: 'Otra quedada para las pruebas de notificaciones.',
        capacity: 3,
        category: 'SPORTS',
        visibility: 'PUBLIC',
        status: 'OPEN',
        startDate: '2027-02-15T10:00:00Z',
        endDate: '2027-02-15T12:00:00Z',
        location: { name: 'Sala B', address: 'Carrer Major 2', city: 'Lleida', latitude: 41.6, longitude: 0.62 },
      },
    });
    expect(meetup.status()).toBe(201);
    this.otherMeetupId = meetup.headers()['location']?.split('/').filter(Boolean).pop();
    expect(this.otherMeetupId).toBeTruthy();
    const invitation = await owner.post('/invitations', {
      data: { invitee: `/users/${this.visitorUsername}`, meetup: `/meetups/${this.otherMeetupId}` },
    });
    expect(invitation.status()).toBe(201);
  } finally {
    await owner.dispose();
  }
});

When(/^I open my notifications as (the owner|the visitor|that user)$/, async function (who: string) {
  await signInAs(this.page, usernameOf(this as unknown as UsersWorld, who.replace(/^the /, '')));
  await this.page.goto(`${WEB_BASE_URL}/me/notifications`);
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText('Notificaciones', { timeout: 15000 });
});

When('I mark the invitation to the meetup as read', async function () {
  await inboxItem(this.page, this.meetupTitle!).getByTestId('mark-read').click();
});

When('I mark all notifications as read', async function () {
  await this.page.getByTestId('mark-all-read').click();
});

When('I open the invitation to the meetup', async function () {
  await inboxItem(this.page, this.meetupTitle!).getByTestId('notification-link').click();
});

Then('I should see that I have no notifications', async function () {
  await expect(this.page.getByText('No tienes notificaciones', { exact: true })).toBeVisible();
  await expect(this.page.getByTestId('notification-item')).toHaveCount(0);
});

Then(/^I should see the invitation to the meetup as (unread|read)$/, async function (state: string) {
  const item = inboxItem(this.page, this.meetupTitle!);
  await expect(item).toBeVisible({ timeout: 15000 });
  await expect(item).toContainText('Invitación');
  await expect(item).toHaveAttribute('data-read', state === 'read' ? 'true' : 'false');
  await expect(item.getByTestId('notification-status')).toHaveText(state === 'read' ? 'Leída' : 'Nueva');
  await expect(item.getByTestId('mark-read')).toHaveCount(state === 'read' ? 0 : 1);
});

Then(/^I should see the invitation to the meetup in the inbox within 30 seconds without reloading$/, { timeout: 35_000 }, async function () {
  const item = inboxItem(this.page, this.meetupTitle!);
  await expect(item).toBeVisible({ timeout: 30000 });
  await expect(item).toContainText('Invitación');
  await expect(item).toHaveAttribute('data-read', 'false');
});

Then(/^I should see (\d+) unread notifications$/, async function (count: number) {
  await expect(this.page.getByTestId('unread-summary')).toHaveText(`${count} sin leer`);
  await expect(this.page.locator('[data-testid="notification-item"][data-read="false"]')).toHaveCount(count);
});

Then('I should see that all notifications are read', async function () {
  await expect(this.page.getByTestId('unread-summary')).toHaveText('Lo tienes todo al día', { timeout: 15000 });
  await expect(this.page.locator('[data-testid="notification-item"][data-read="false"]')).toHaveCount(0);
  await expect(this.page.getByTestId('mark-all-read')).toBeDisabled();
});
