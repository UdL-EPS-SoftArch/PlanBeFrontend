import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type APIRequestContext, type Page } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

async function authContext(username: string): Promise<APIRequestContext> {
  return request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(username),
      Accept: 'application/hal+json',
      'Content-Type': 'application/json',
    },
  });
}

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

async function createUser(api: APIRequestContext, prefix: string): Promise<string> {
  const username = unique(prefix);
  const response = await api.post('/users', {
    data: { username, email: `${username}@sample.app`, password: PASSWORD, displayName: username },
  });
  expect(response.status()).toBe(201);
  return username;
}

async function createdId(response: Awaited<ReturnType<APIRequestContext['post']>>): Promise<string> {
  const text = await response.text();
  if (text) {
    try {
      const body = JSON.parse(text) as { id?: number; uri?: string };
      const fromBody = String(body.id ?? body.uri?.split('/').filter(Boolean).pop() ?? '');
      if (fromBody && fromBody !== 'undefined') return fromBody;
    } catch {
      // Fall back to the Location header.
    }
  }
  const location = response.headers()['location'];
  const fromHeader = location?.split('/').filter(Boolean).pop();
  if (!fromHeader) throw new Error('The backend did not return the created meetup id');
  return fromHeader;
}

function card(page: Page, title: string) {
  return page.getByTestId('meetup-card').filter({ has: page.getByRole('heading', { level: 3, name: title }) });
}

Given('a public meetup created by the visitor user', async function () {
  if (!this.visitorUsername) this.visitorUsername = await createUser(this.api, 'visitor');
  const api = await authContext(this.visitorUsername);
  try {
    this.otherMeetupTitle = `Quedada ajena E2E ${unique('ajena')}`;
    const response = await api.post('/meetups', {
      data: {
        title: this.otherMeetupTitle,
        description: 'Quedada que no debe aparecer en la lista del otro usuario.',
        capacity: 2,
        category: 'SPORTS',
        visibility: 'PUBLIC',
        status: 'OPEN',
        startDate: '2027-02-15T10:00:00Z',
        endDate: '2027-02-15T12:00:00Z',
      },
    });
    expect(response.status()).toBe(201);
    this.otherMeetupId = await createdId(response);
  } finally {
    await api.dispose();
  }
});

Given('a fresh test user', async function () {
  this.visitorUsername = await createUser(this.api, 'fresh');
});

When('I open "Mis quedadas" as the owner', async function () {
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/me/meetups`);
});

When('I open "Mis quedadas" as that user', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/me/meetups`);
});

When('the visitor joins the meetup', async function () {
  const api = await authContext(this.visitorUsername!);
  try {
    const response = await api.post('/participations', { data: { meetup: `/meetups/${this.meetupId}` } });
    expect([201, 204]).toContain(response.status());
  } finally {
    await api.dispose();
  }
});

When('the visitor leaves from the meetup detail', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/meetups/${this.meetupId}`);
  await this.page.getByTestId('leave-meetup').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Abandonar quedada' }).click();
  await expect(this.page.getByTestId('join-meetup')).toBeVisible({ timeout: 15_000 });
});

When('the owner cancels the meetup from its detail', async function () {
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/meetups/${this.meetupId}`);
  await this.page.getByTestId('cancel-meetup').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Cancelar quedada' }).click();
  await expect(this.page.getByText('La quedada se ha cancelado. Se ha avisado a las personas apuntadas.')).toBeVisible();
});

When('I open the "Participo" tab as the visitor', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/me/meetups?tab=participating`);
});

When('I open the "Participo" tab as that user', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/me/meetups?tab=participating`);
});

Then('I should see only my organized meetup', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Mis quedadas' })).toBeVisible();
  await expect(this.page.getByTestId('tab-organized')).toHaveAttribute('aria-selected', 'true');
  await expect(card(this.page, this.meetupTitle!)).toBeVisible();
  await expect(this.page.getByRole('heading', { level: 3, name: this.otherMeetupTitle! })).toHaveCount(0);
  const mine = card(this.page, this.meetupTitle!);
  await expect(mine.getByText('Organizas')).toBeVisible();
  await expect(mine.getByRole('link', { name: 'Editar' })).toHaveAttribute('href', `/meetups/${this.meetupId}/edit`);
  await expect(mine.getByRole('link', { name: /Ver detalle/ })).toHaveAttribute('href', `/meetups/${this.meetupId}`);
});

Then('I should see my confirmed participation', async function () {
  await expect(this.page.getByTestId('tab-participating')).toHaveAttribute('aria-selected', 'true');
  const mine = card(this.page, this.meetupTitle!);
  await expect(mine).toBeVisible();
  await expect(mine.getByText('Participas')).toBeVisible();
  await expect(mine.getByTestId('participation-status')).toHaveText('Confirmada');
  await expect(mine.getByRole('link', { name: 'Editar' })).toHaveCount(0);
  await expect(mine.getByRole('link', { name: /Ver detalle/ })).toHaveAttribute('href', `/meetups/${this.meetupId}`);
});

Then('I should see my cancelled participation', async function () {
  const mine = card(this.page, this.meetupTitle!);
  await expect(mine).toBeVisible();
  await expect(mine.getByTestId('participation-status')).toHaveText('Cancelada');
});

Then('I should see the organized empty state', async function () {
  await expect(this.page.getByText('Todavía no organizas quedadas')).toBeVisible();
  await expect(this.page.getByText('Todavía no participas en ninguna quedada')).toHaveCount(0);
  await expect(this.page.getByTestId('tab-organized')).toHaveAttribute('aria-selected', 'true');
});

Then('I should see the participating empty state', async function () {
  await expect(this.page.getByText('Todavía no participas en ninguna quedada')).toBeVisible();
  await expect(this.page.getByText('Todavía no organizas quedadas')).toHaveCount(0);
  await expect(this.page.getByTestId('tab-participating')).toHaveAttribute('aria-selected', 'true');
});
