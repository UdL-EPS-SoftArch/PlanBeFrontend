import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type APIRequestContext, type Page } from 'playwright';
import {
  API_BASE_URL,
  WEB_BASE_URL,
  asUser,
  createUser,
  createdId,
  signInAs,
  unique,
} from '../support/fixtures.ts';

// Reused steps: "a public meetup created by a test user", "a second test user",
// "I open the meetup detail page as the …", "I should see the meetup details" (meetup-detail.steps.ts),
// "a finished public meetup …", "the visitor has …" (reviews.steps.ts), "I reload the page" (meetups.steps.ts).

/** Development ADMIN seeded by the backend with the `dev`/`test` profiles (DBInitialization). */
const ADMIN_USERNAME = process.env.E2E_ADMIN_USERNAME ?? 'admin';
const ADMIN_PASSWORD = process.env.E2E_ADMIN_PASSWORD ?? 'password';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cucumber {
    interface World {
      /** The signed-in user of the moderation scenarios (blocks, reports). */
      moderationUser?: string;
      /** The user that gets blocked or reported. */
      moderationTarget?: string;
      reportReason?: string;
      reportId?: string;
    }
  }
}

type ReportJson = { uri?: string; targetUri: string; reason: string; status: string };

function adminHeader(): string {
  return `Basic ${Buffer.from(`${ADMIN_USERNAME}:${ADMIN_PASSWORD}`).toString('base64')}`;
}

async function signInAsAdmin(page: Page): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(adminHeader()),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

async function asAdmin<T>(fn: (api: APIRequestContext) => Promise<T>): Promise<T> {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Authorization: adminHeader(), Accept: 'application/hal+json', 'Content-Type': 'application/json' },
  });
  try {
    return await fn(api);
  } finally {
    await api.dispose();
  }
}

/** Reports created by `username` (the backend only returns the caller's own reports). */
async function reportsOf(username: string): Promise<ReportJson[]> {
  return asUser(username, async api => {
    const response = await api.get('/reports?size=100');
    expect(response.status()).toBe(200);
    const body = await response.json() as { _embedded?: { reports?: ReportJson[] } };
    return body._embedded?.reports ?? [];
  });
}

async function expectOpenReport(username: string, targetUri: string, reason?: string): Promise<void> {
  await expect.poll(async () => (await reportsOf(username))
    .some(r => r.targetUri === targetUri && r.status === 'OPEN' && (reason === undefined || r.reason === reason)),
  { timeout: 10000 }).toBe(true);
}

async function reviewIdOf(meetupId: string, reviewer: string): Promise<string> {
  return asUser(reviewer, async api => {
    const response = await api.get(`/reviews/search/findByReviewerIdAndMeetupId?reviewerId=${reviewer}&meetupId=${meetupId}`);
    expect(response.status()).toBe(200);
    const body = await response.json() as { uri?: string; _embedded?: { reviews?: { uri?: string }[] } };
    const uri = body._embedded?.reviews?.[0]?.uri ?? body.uri;
    const id = uri?.split('/').filter(Boolean).pop();
    if (!id) throw new Error('The visitor has no review for the meetup');
    return id;
  });
}

function reviewItem(page: Page, username: string) {
  return page.getByTestId('review-item').filter({ has: page.getByTestId('review-author').getByText(username, { exact: true }) });
}

function reportRow(page: Page, reason: string) {
  return page.getByTestId('report-row').filter({ has: page.getByTestId('report-reason').getByText(reason, { exact: true }) });
}

async function submitReport(page: Page, reason: string): Promise<void> {
  const dialog = page.getByRole('dialog');
  await dialog.locator('#report-reason').fill(reason);
  await dialog.getByTestId('submit-report').click();
}

// ---------------------------------------------------------------- fixtures

Given('two moderation test users', async function () {
  this.moderationUser = await createUser(this.api, 'mod');
  this.moderationTarget = await createUser(this.api, 'target');
});

Given('I have blocked the other user', async function () {
  await asUser(this.moderationUser!, async api => {
    const response = await api.post('/blocks', { data: { blocked: `/users/${this.moderationTarget}` } });
    expect(response.status()).toBe(201);
  });
});

Given('the other user has been reported with a unique reason', async function () {
  this.reportReason = `Motivo E2E ${unique('reporte')}`;
  this.reportId = await asUser(this.moderationUser!, async api => {
    const response = await api.post('/reports', {
      data: { targetUri: `/users/${this.moderationTarget}`, reason: this.reportReason },
    });
    expect(response.status()).toBe(201);
    return createdId(response);
  });
});

// ---------------------------------------------------------------- navigation

When('I open the profile of the other user', async function () {
  await signInAs(this.page, this.moderationUser!);
  await this.page.goto(`${WEB_BASE_URL}/users/${this.moderationTarget}`);
  await expect(this.page.getByTestId('profile-display-name')).toHaveText(this.moderationTarget!, { timeout: 15000 });
});

When('I open my own profile', async function () {
  await signInAs(this.page, this.moderationUser!);
  await this.page.goto(`${WEB_BASE_URL}/users/${this.moderationUser}`);
  await expect(this.page.getByTestId('profile-display-name')).toHaveText(this.moderationUser!, { timeout: 15000 });
});

When('I open my blocked users page', async function () {
  await signInAs(this.page, this.moderationUser!);
  await this.page.goto(`${WEB_BASE_URL}/me/blocks`);
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText('Usuarios bloqueados');
});

When('I open the moderation panel as ADMIN', async function () {
  await signInAsAdmin(this.page);
  await this.page.goto(`${WEB_BASE_URL}/admin/reports`);
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText('Moderación');
});

When('I open the moderation panel as a regular user', async function () {
  await signInAs(this.page, this.moderationUser!);
  await this.page.goto(`${WEB_BASE_URL}/admin/reports`);
});

When(/^I open the "([^"]*)" tab of the moderation panel$/, async function (label: string) {
  await this.page.getByRole('tab', { name: label }).click();
  await expect(this.page.getByRole('tab', { name: label })).toHaveAttribute('aria-selected', 'true');
});

// ---------------------------------------------------------------- blocks

When('I click the block button', async function () {
  await this.page.getByTestId('block-user').click();
});

When('I confirm the block', async function () {
  await this.page.getByRole('dialog').getByRole('button', { name: 'Bloquear usuario' }).click();
});

When('I unblock the other user', async function () {
  const item = this.page.getByTestId('block-item').filter({ hasText: this.moderationTarget! });
  await item.getByTestId('unblock-user').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Desbloquear' }).click();
});

Then('I should see the consequences of blocking', async function () {
  const dialog = this.page.getByRole('dialog');
  await expect(dialog.getByRole('heading', { name: `¿Bloquear a @${this.moderationTarget}?` })).toBeVisible();
  await expect(dialog.getByTestId('block-consequences')).toContainText('No podrá apuntarse a tus quedadas.');
  await expect(dialog.getByTestId('block-consequences')).toContainText('No podrá invitarte a sus quedadas.');
});

Then('I should see that the user is blocked', async function () {
  await expect(this.page.getByTestId('blocked-notice')).toBeVisible({ timeout: 15000 });
  await expect(this.page.getByTestId('blocked-notice')).toContainText('Has bloqueado a este usuario.');
});

Then('I should see the block button', async function () {
  await expect(this.page.getByTestId('block-user')).toBeVisible({ timeout: 15000 });
});

Then('I should not see the block button', async function () {
  await expect(this.page.getByTestId('profile-display-name')).toBeVisible();
  await expect(this.page.getByTestId('block-user')).toHaveCount(0);
});

Then('I should see the other user in my blocked users', async function () {
  await expect(this.page.getByTestId('block-item').filter({ hasText: this.moderationTarget! })).toBeVisible();
  // The block is stored in the backend, not only in the UI.
  await asUser(this.moderationUser!, async api => {
    const response = await api.get('/blocks');
    expect(response.status()).toBe(200);
    expect((await response.json() as { _embedded?: { blocks?: unknown[] } })._embedded?.blocks ?? []).toHaveLength(1);
  });
});

Then('I should see that I have not blocked anyone', async function () {
  await expect(this.page.getByText('No has bloqueado a nadie')).toBeVisible({ timeout: 15000 });
  await expect(this.page.getByTestId('block-item')).toHaveCount(0);
});

// ---------------------------------------------------------------- reports

When(/^I report it with the reason "([^"]*)"$/, async function (reason: string) {
  await this.page.getByTestId('report-button').first().click();
  await submitReport(this.page, reason);
});

When(/^I report it with a reason of (\d+) characters$/, async function (length: string) {
  await this.page.getByTestId('report-button').first().click();
  await submitReport(this.page, 'x'.repeat(Number(length)));
});

When(/^I report the visitor's review with the reason "([^"]*)"$/, async function (reason: string) {
  const item = reviewItem(this.page, this.visitorUsername!);
  await expect(item).toBeVisible({ timeout: 15000 });
  await item.getByTestId('report-button').click();
  await submitReport(this.page, reason);
});

Then('I should see that the report was sent', async function () {
  await expect(this.page.getByText('Reporte enviado. El equipo de moderación lo revisará.')).toBeVisible({ timeout: 15000 });
  await expect(this.page.getByRole('dialog')).toHaveCount(0);
});

Then(/^I should see the report error "([^"]*)"$/, async function (message: string) {
  await expect(this.page.getByTestId('report-reason-error')).toHaveText(message);
  await expect(this.page.getByRole('dialog')).toBeVisible();
});

Then('I should not see the report button', async function () {
  await expect(this.page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(this.page.getByTestId('report-button')).toHaveCount(0);
});

Then('I should not have created any report', async function () {
  expect(await reportsOf(this.moderationUser!)).toHaveLength(0);
});

Then(/^an OPEN report of the other user with reason "([^"]*)" should exist$/, async function (reason: string) {
  await expectOpenReport(this.moderationUser!, `/users/${this.moderationTarget}`, reason);
});

Then('an OPEN report of the meetup by the visitor should exist', async function () {
  await expectOpenReport(this.visitorUsername!, `/meetups/${this.meetupId}`);
});

Then("an OPEN report of the visitor's review by the owner should exist", async function () {
  const reviewId = await reviewIdOf(this.meetupId!, this.visitorUsername!);
  await expectOpenReport(this.meetupOwner!, `/reviews/${reviewId}`);
});

Then("I should not be able to report the visitor's review", async function () {
  const item = reviewItem(this.page, this.visitorUsername!);
  await expect(item).toBeVisible({ timeout: 15000 });
  await expect(item.getByTestId('report-button')).toHaveCount(0);
});

// ---------------------------------------------------------------- admin panel

When('I resolve the report', async function () {
  await reportRow(this.page, this.reportReason!).getByTestId('resolve-report').click();
});

When('I dismiss the report', async function () {
  await reportRow(this.page, this.reportReason!).getByTestId('dismiss-report').click();
});

When('I open the reported content', async function () {
  await reportRow(this.page, this.reportReason!).getByTestId('report-target-link').click();
});

Then(/^I should see the report in the list with its reporter, target and status "([^"]*)"$/, async function (status: string) {
  const row = reportRow(this.page, this.reportReason!);
  await expect(row).toBeVisible({ timeout: 15000 });
  await expect(row.getByTestId('report-reporter')).toHaveText(`@${this.moderationUser}`);
  await expect(row.getByTestId('report-target')).toContainText(`Usuario @${this.moderationTarget}`);
  await expect(row.getByTestId('report-status')).toHaveText(status);
});

Then('I should not see the report in the list', async function () {
  await expect(reportRow(this.page, this.reportReason!)).toHaveCount(0, { timeout: 15000 });
});

Then('I should not be able to change the report', async function () {
  const row = reportRow(this.page, this.reportReason!);
  await expect(row.getByTestId('resolve-report')).toHaveCount(0);
  await expect(row.getByTestId('dismiss-report')).toHaveCount(0);
});

Then(/^the report should have status "([^"]*)"$/, async function (status: string) {
  await asAdmin(async api => {
    const response = await api.get(`/reports/${this.reportId}`);
    expect(response.status()).toBe(200);
    expect((await response.json() as ReportJson).status).toBe(status);
  });
});

Then('I should be on the profile of the other user', async function () {
  await this.page.waitForURL(`**/users/${this.moderationTarget}`);
  await expect(this.page.getByTestId('profile-display-name')).toHaveText(this.moderationTarget!, { timeout: 15000 });
});

Then('I should see the access denied page', async function () {
  await this.page.waitForURL('**/acceso-denegado');
  await expect(this.page.getByText('No tienes acceso a esta página')).toBeVisible();
  await expect(this.page.getByTestId('report-table')).toHaveCount(0);
});

Then('a regular user should get 403 when changing a report', async function () {
  const reportId = await asUser(this.moderationUser!, async api => {
    const response = await api.post('/reports', { data: { targetUri: `/users/${this.moderationTarget}`, reason: 'Para el 403' } });
    expect(response.status()).toBe(201);
    return createdId(response);
  });
  await asUser(this.moderationUser!, async api => {
    const response = await api.patch(`/reports/${reportId}`, { data: { status: 'RESOLVED' } });
    expect(response.status()).toBe(403);
  });
});
