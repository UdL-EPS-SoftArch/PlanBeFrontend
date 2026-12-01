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

/** UTC calendar day, matching the backend's `LocalDate` expectation for recurrenceEnd. */
function dateInDays(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

type MeetupRef = {
  id?: number;
  uri?: string;
  title?: string;
  _links?: { self?: { href?: string } };
};

function idOf(meetup: MeetupRef): string | undefined {
  const value = meetup._links?.self?.href ?? meetup.uri ?? meetup.id;
  if (value === undefined) return undefined;
  return String(value).split('/').filter(Boolean).pop();
}

When('I configure a weekly recurrence ending in 30 days', async function () {
  await this.page.selectOption('#recurrence', 'WEEKLY');
  await this.page.fill('#recurrenceEnd', dateInDays(30));
});

When('I configure a recurrence ending before the start', async function () {
  await this.page.selectOption('#recurrence', 'WEEKLY');
  await this.page.fill('#recurrenceEnd', '2020-01-01');
});

Given('a finished recurring meetup with its next occurrence', async function () {
  const api = await authContext(this.meetupOwner!);
  try {
    this.meetupTitle = `Serie recurrente E2E ${unique('serie')}`;
    const start = new Date(Date.now() + 7 * 86_400_000);
    const created = await api.post('/meetups', {
      data: {
        title: this.meetupTitle,
        capacity: 3,
        category: 'SPORTS',
        visibility: 'PUBLIC',
        status: 'OPEN',
        startDate: start.toISOString(),
        endDate: new Date(start.getTime() + 3_600_000).toISOString(),
        recurrence: 'WEEKLY',
        recurrenceEnd: dateInDays(30),
      },
    });
    expect(created.status()).toBe(201);
    const firstId = idOf((await created.json()) as MeetupRef);
    expect(firstId).toMatch(/^\d+$/);
    this.meetupId = firstId!;

    // The backend generates the next occurrence when the current one is FINISHED.
    const finished = await api.patch(`/meetups/${this.meetupId}`, { data: { status: 'FINISHED' } });
    expect(finished.status()).toBe(200);

    const listed = await api.get('/meetups/search/findByOrganizerAndVisibility', {
      params: { organizerId: this.meetupOwner!, size: '100' },
    });
    expect(listed.status()).toBe(200);
    const body = (await listed.json()) as { _embedded?: { meetups?: MeetupRef[] } };
    const next = (body._embedded?.meetups ?? []).find(meetup =>
      idOf(meetup) !== this.meetupId && meetup.title === this.meetupTitle,
    );
    expect(next).toBeDefined();
    this.otherMeetupId = idOf(next!)!;
  } finally {
    await api.dispose();
  }
});

When('I open the next occurrence detail page', async function () {
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/meetups/${this.otherMeetupId}`);
});

Then('I should see the weekly recurrence badge', async function () {
  await expect(this.page.getByTestId('recurrence-badge')).toHaveText('Cada semana');
});

Then('I should see the automatic recurrence explanation', async function () {
  await expect(this.page.getByTestId('recurrence-summary'))
    .toContainText('Las siguientes ocurrencias se generan automáticamente');
});

Then('I should see the recurrence end validation error', async function () {
  await expect(this.page.getByText('La última fecha de repetición no puede ser anterior al inicio.')).toBeVisible();
  await expect(this.page.locator('#recurrenceEnd')).toHaveAttribute('aria-invalid', 'true');
  await expect(this.page).toHaveURL(/\/meetups\/new$/);
});

Then('I should see the link to the previous occurrence', async function () {
  const link = this.page.getByTestId('previous-occurrence');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', `/meetups/${this.meetupId}`);
  await expect(link).toContainText(this.meetupTitle!);
});

When('I click the previous occurrence link', async function () {
  await this.page.getByTestId('previous-occurrence').click();
});

Then('I should be on the previous occurrence detail page', async function () {
  await this.page.waitForURL(new RegExp(`/meetups/${this.meetupId}$`));
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(this.meetupTitle!);
});
