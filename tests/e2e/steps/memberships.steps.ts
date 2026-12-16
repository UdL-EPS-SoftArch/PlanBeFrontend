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

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

/** Creates a user via API and signs them in. */
async function createAndSignInUser(page: Page, prefix: string): Promise<string> {
  const username = unique(prefix);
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
  await signInAs(page, username);
  return username;
}

/** Different wording from "a second test user" (meetup-detail.steps.ts), which only creates the user. */
async function createSecondUser(world: { page: Page; groupOwner: string; secondUser?: string; visitorUsername?: string }): Promise<void> {
  world.secondUser = await createAndSignInUser(world.page, 'visitor');
  world.visitorUsername = world.secondUser;
  // Re-sign in as owner after signing in the second user
  await signInAs(world.page, world.groupOwner);
}

Given('a second test user for the group', async function () {
  await createSecondUser(this as unknown as Parameters<typeof createSecondUser>[0]);
});

Given('the second user has requested to join the group', async function () {
  if (!this.secondUser) await createSecondUser(this as unknown as Parameters<typeof createSecondUser>[0]);

  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/hal+json',
      Authorization: basicHeader(this.secondUser),
    },
  });
  try {
    const response = await api.post('/memberships', {
      data: {
        group: `/groups/${this.groupId}`,
        member: `/users/${this.secondUser}`,
        status: 'PENDING',
        role: 'MEMBER',
      },
      headers: { 'Content-Type': 'application/json' },
    });
    expect([200, 201]).toContain(response.status());
  } finally {
    await api.dispose();
  }
  // Re-sign in as owner
  await signInAs(this.page, this.groupOwner);
});

Given('the second user is an active member of the group', async function () {
  if (!this.secondUser) await createSecondUser(this as unknown as Parameters<typeof createSecondUser>[0]);

  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/hal+json',
      Authorization: basicHeader(this.groupOwner),
    },
  });
  try {
    const response = await api.post('/memberships', {
      data: {
        group: `/groups/${this.groupId}`,
        member: `/users/${this.secondUser}`,
        status: 'ACTIVE',
        role: 'MEMBER',
      },
      headers: { 'Content-Type': 'application/json' },
    });
    expect([200, 201]).toContain(response.status());
  } finally {
    await api.dispose();
  }
  await signInAs(this.page, this.groupOwner);
});

When('the second user opens the group detail page', async function () {
  await signInAs(this.page, this.secondUser);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
});

When('the second user requests to join the group', async function () {
  await this.page.getByTestId('join-group').click();
});

When('the group owner opens the group detail page', async function () {
  await signInAs(this.page, this.groupOwner);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
});

When('the group owner approves the membership request', async function () {
  await this.page.getByTestId(`approve-membership-${this.secondUser}`).click();
});

When('the group owner rejects the membership request', async function () {
  await this.page.getByTestId(`reject-membership-${this.secondUser}`).click();
});

When('the group owner removes the member', async function () {
  await this.page.getByTestId(`remove-member-${this.secondUser}`).click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
});

When('the second user leaves the group', async function () {
  await this.page.getByTestId('leave-group').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Abandonar' }).click();
});

Then('the membership should be pending', async function () {
  await expect(this.page.getByTestId('membership-pending')).toHaveText('Solicitud pendiente', { timeout: 15_000 });
  await expect(this.page.getByTestId('join-group')).toHaveCount(0);
});

Then('the group owner should see the pending request', async function () {
  await signInAs(this.page, this.groupOwner);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
  await expect(this.page.getByText(this.secondUser)).toBeVisible();
});

Then('the membership should be active', async function () {
  await expect(this.page.getByTestId(`member-status-${this.secondUser}`)).toHaveText(/ACTIVE/i);
});

// "Mis grupos" only lists the groups a user owns, so the new member checks the group detail instead.
Then('the member should see the group in their groups', async function () {
  await signInAs(this.page, this.secondUser);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
  await expect(this.page.getByTestId(`member-role-${this.secondUser}`)).toBeVisible({ timeout: 15_000 });
  await expect(this.page.getByTestId('join-group')).toHaveCount(0);
  await signInAs(this.page, this.groupOwner);
});

/** No membership row for the second user is left in the group detail (pending nor active). */
async function expectNoMembershipRow(page: Page, username: string): Promise<void> {
  await page.reload();
  await expect(page.getByTestId(`member-role-${username}`)).toHaveCount(0);
  await expect(page.getByTestId(`approve-membership-${username}`)).toHaveCount(0);
}

Then('the membership should not exist', async function () {
  await signInAs(this.page, this.groupOwner);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
  await expect(this.page.getByText(this.secondUser)).not.toBeVisible();
});

Then('the group owner should not see the member', async function () {
  await signInAs(this.page, this.groupOwner);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
  await expect(this.page.getByText(this.secondUser)).not.toBeVisible();
});
