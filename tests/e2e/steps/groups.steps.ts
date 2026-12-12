import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type Page } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function createGroupViaApi(page: any, prefix: string): Promise<void> {
  if (!page.groupOwner) {
    page.groupOwner = await createAndSignInUser(page.page, prefix);
  }

  const groupName = `Grupo E2E ${unique('grupo')}`;
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/hal+json',
      Authorization: basicHeader(page.groupOwner),
    },
  });
  try {
    const response = await api.post('/groups', {
      data: {
        name: groupName,
        description: 'Descripción del grupo de prueba',
        visibility: 'PUBLIC',
        ownedBy: `/users/${page.groupOwner}`,
      },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
    const body = await response.json();
    // Spring Data REST HAL responses expose `uri` rather than a top-level `id`;
    // fall back to the last segment of the HAL self URI.
    page.groupId = body.id ?? body.uri?.split('/').pop() ?? body._links?.self?.href?.split('/').pop();
    page.groupName = groupName;
    page.groupUri = body._links?.self?.href ?? `/groups/${page.groupId}`;
  } finally {
    await api.dispose();
  }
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

Given('I am signed in as a group owner', async function () {
  this.groupOwner = await createAndSignInUser(this.page, 'owner');
});

Given('I am not signed in', async function () {
  await this.page.context().clearCookies();
});

Given('I have created a group', async function () {
  await createGroupViaApi(this, 'owner');
});

Given('I have created a group with a unique name', async function () {
  await createGroupViaApi(this, 'owner');
  this.uniqueGroupName = this.groupName;
});

When('I open the group detail page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
});

When('I click the edit group button', async function () {
  await this.page.getByTestId('edit-group').click();
});

When('I fill the group form with valid data', async function () {
  this.groupName = `Grupo E2E ${unique('creado')}`;
  await this.page.fill('#name', this.groupName);
  await this.page.fill('#description', 'Descripción del grupo creado en E2E');
  await this.page.click('[data-slot="select-trigger"]');
  await this.page.click('[data-slot="select-item"]', { filter: { hasText: 'Pública' } });
});

When('I fill the group form with valid data and an avatar URL', async function () {
  this.groupName = `Grupo E2E ${unique('avatar')}`;
  await this.page.fill('#name', this.groupName);
  await this.page.fill('#description', 'Grupo con avatar en E2E');
  await this.page.fill('#avatarUrl', 'https://ejemplo.com/avatar.png');
  await this.page.click('[data-slot="select-trigger"]');
  await this.page.click('[data-slot="select-item"]', { filter: { hasText: 'Pública' } });
});

When('I submit the group form without a name', async function () {
  await this.page.fill('#name', '');
  await this.page.fill('#description', 'Grupo sin nombre en E2E');
  await this.page.click('[data-slot="select-trigger"]');
  await this.page.click('[data-slot="select-item"]', { filter: { hasText: 'Pública' } });
  await this.page.getByTestId('submit-group').click();
});

Then('I should see the validation error {string}', async function (message: string) {
  await expect(this.page.getByText(message)).toBeVisible({ timeout: 10_000 });
});

Then('I should see the created group avatar', async function () {
  await expect(this.page.getByRole('img').first()).toBeVisible();
});

When('I submit the group form', async function () {
  await this.page.getByTestId('submit-group').click();
});

When('I update the group name and description', async function () {
  this.groupName = `Grupo E2E Actualizado ${unique('actualizado')}`;
  await this.page.fill('#name', this.groupName);
  await this.page.fill('#description', 'Descripción actualizada en E2E');
});

When('I delete the group', async function () {
  await this.page.getByTestId('delete-group').click();
  await this.page.getByRole('button', { name: /confirmar|sí|delete|eliminar/i }).click();
});

When('I search groups by my username', async function () {
  await this.page.goto(`${WEB_BASE_URL}/me/groups`);
});

When('I search groups by that name', async function () {
  await this.page.goto(`${WEB_BASE_URL}/groups?search=${encodeURIComponent(this.uniqueGroupName)}`);
});

When('I open the groups list page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/groups`);
});

When('I search for the created group name', async function () {
  await this.page.fill('input[name="search"]', this.uniqueGroupName!);
  await this.page.getByRole('button', { name: /buscar/i }).click();
});

Then('I should see the group creation form', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Crear grupo' })).toBeVisible();
  await expect(this.page.getByTestId('group-form')).toBeVisible();
  for (const id of ['name', 'description', 'visibility']) {
    await expect(this.page.locator(`#${id}`)).toBeVisible();
  }
});

Then('I should be on the created group detail page', async function () {
  await this.page.waitForURL(/\/groups\/\d+$/);
  this.groupId = this.page.url().split('/').filter(Boolean).pop();
});

Then('I should see the created group name', async function () {
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(this.groupName!);
});

Then('I should see my groups list', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Mis grupos' })).toBeVisible();
});

Then('I should see the created group in my groups', async function () {
  await expect(this.page.getByRole('heading', { level: 3, name: this.groupName! })).toBeVisible({ timeout: 15_000 });
});

Then('I should see the groups list heading', async function () {
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText('Grupos');
});

Then('I should not see the "Crear grupo" button in the header actions', async function () {
  await expect(this.page.getByRole('link', { name: /crear grupo/i })).not.toBeVisible();
});

Then('I should see the group edit form', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Editar grupo' })).toBeVisible();
  await expect(this.page.getByTestId('group-form')).toBeVisible();
});

Then('I should see the updated group name and description', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: this.groupName! })).toBeVisible();
  await expect(this.page.getByText('Descripción actualizada en E2E')).toBeVisible();
});

Then('I should be redirected to my groups page', async function () {
  await this.page.waitForURL(/\/me\/groups$/);
  await expect(this.page.getByRole('heading', { level: 1, name: 'Mis grupos' })).toBeVisible();
});

Then('I should not see the deleted group', async function () {
  await expect(this.page.getByRole('heading', { level: 3, name: this.groupName! })).not.toBeVisible();
});

Then('I should find the created group', async function () {
  await expect(this.page.getByRole('heading', { level: 3, name: this.groupName! })).toBeVisible({ timeout: 15_000 });
});

Then('I should see the group visibility badge', async function () {
  await expect(this.page.getByTestId('group-visibility')).toBeVisible();
});

Then('I should see the group avatar or initials', async function () {
  await expect(this.page.getByTestId('group-avatar')).toBeVisible();
});

Then('I should find the created group in the search results', async function () {
  await expect(this.page.getByRole('heading', { level: 3, name: this.uniqueGroupName! })).toBeVisible({ timeout: 15_000 });
});

// Membership management steps
async function addMemberViaApi(page: any, groupId: string, memberUsername: string, role: string = 'MEMBER', status: 'ACTIVE' | 'PENDING' = 'PENDING'): Promise<void> {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/hal+json',
      Authorization: basicHeader(page.groupOwner),
    },
  });
  try {
    const response = await api.post('/memberships', {
      data: {
        group: `/groups/${groupId}`,
        member: `${API_BASE_URL}/users/${memberUsername}`,
        status,
        role,
      },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
  } finally {
    await api.dispose();
  }
}

async function approveMemberViaApi(page: any, membershipUri: string): Promise<void> {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Accept: 'application/hal+json',
      Authorization: basicHeader(page.groupOwner),
    },
  });
  try {
    const response = await api.patch(membershipUri, {
      data: { status: 'ACTIVE' },
      headers: { 'Content-Type': 'application/json' },
    });
    expect([200, 204]).toContain(response.status());
  } finally {
    await api.dispose();
  }
}

async function createAndSignInMember(page: any, prefix: string): Promise<string> {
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
  await signInAs(page.page, username);
  return username;
}

Given('I have added active members to the group', async function () {
  // Create another user, add them as a pending member, then approve
  const memberUsername = unique('member');
  const memberApi = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Accept: 'application/hal+json' },
  });
  try {
    const response = await memberApi.post('/users', {
      data: { username: memberUsername, email: `${memberUsername}@sample.app`, password: PASSWORD, displayName: memberUsername },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
    const api = await request.newContext({
      baseURL: API_BASE_URL,
      extraHTTPHeaders: {
        Accept: 'application/hal+json',
        Authorization: basicHeader(this.groupOwner),
      },
    });
    try {
      const memResponse = await api.post('/memberships', {
        data: {
          group: `/groups/${this.groupId}`,
          member: `${API_BASE_URL}/users/${memberUsername}`,
          status: 'PENDING',
          role: 'MEMBER',
        },
        headers: { 'Content-Type': 'application/json' },
      });
      expect(memResponse.status()).toBe(201);
      const body = await memResponse.json();
      await approveMemberViaApi(this, body._links?.self?.href ?? `/memberships/${body.id}`);
      this.testMemberUsername = memberUsername;
    } finally {
      await api.dispose();
    }
  } finally {
    await memberApi.dispose();
  }
});

Given('I have added an active member to the group', async function () {
  // Create another user, add them as a pending member, then approve
  const memberUsername = unique('member');
  const memberApi = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Accept: 'application/hal+json' },
  });
  try {
    const response = await memberApi.post('/users', {
      data: { username: memberUsername, email: `${memberUsername}@sample.app`, password: PASSWORD, displayName: memberUsername },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
    const api = await request.newContext({
      baseURL: API_BASE_URL,
      extraHTTPHeaders: {
        Accept: 'application/hal+json',
        Authorization: basicHeader(this.groupOwner),
      },
    });
    try {
      const memResponse = await api.post('/memberships', {
        data: {
          group: `/groups/${this.groupId}`,
          member: `${API_BASE_URL}/users/${memberUsername}`,
          status: 'PENDING',
          role: 'MEMBER',
        },
        headers: { 'Content-Type': 'application/json' },
      });
      expect(memResponse.status()).toBe(201);
      const body = await memResponse.json();
      await approveMemberViaApi(this, body._links?.self?.href ?? `/memberships/${body.id}`);
      this.testMemberUsername = memberUsername;
    } finally {
      await api.dispose();
    }
  } finally {
    await memberApi.dispose();
  }
});

Given('I am an active member of the group', async function () {
  // Ensure the group owner is an active member with OWNER role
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
        member: `${API_BASE_URL}/users/${this.groupOwner}`,
        status: 'ACTIVE',
        role: 'OWNER',
      },
      headers: { 'Content-Type': 'application/json' },
    });
    expect([201, 409]).toContain(response.status());
  } finally {
    await api.dispose();
  }
});

Given('another user is a regular member of the group', async function () {
  // Create another user and add them as a regular member
  const memberUsername = unique('regular');
  const memberApi = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: { Accept: 'application/hal+json' },
  });
  try {
    const response = await memberApi.post('/users', {
      data: { username: memberUsername, email: `${memberUsername}@sample.app`, password: PASSWORD, displayName: memberUsername },
      headers: { 'Content-Type': 'application/json' },
    });
    expect(response.status()).toBe(201);
    const api = await request.newContext({
      baseURL: API_BASE_URL,
      extraHTTPHeaders: {
        Accept: 'application/hal+json',
        Authorization: basicHeader(this.groupOwner),
      },
    });
    try {
      const memResponse = await api.post('/memberships', {
        data: {
          group: `/groups/${this.groupId}`,
          member: `${API_BASE_URL}/users/${memberUsername}`,
          status: 'PENDING',
          role: 'MEMBER',
        },
        headers: { 'Content-Type': 'application/json' },
      });
      expect(memResponse.status()).toBe(201);
      const body = await memResponse.json();
      await approveMemberViaApi(this, body._links?.self?.href ?? `/memberships/${body.id}`);
      this.regularMemberUsername = memberUsername;
    } finally {
      await api.dispose();
    }
  } finally {
    await memberApi.dispose();
  }
});

When('I change the member role to {string}', async function (newRole: string) {
  // Click the "Cambiar rol" button for this member
  await this.page.getByTestId(`change-role-${this.testMemberUsername}`).click();

  // Select the new role from dropdown
  await this.page.getByRole('menuitem', { name: new RegExp(`^${newRole}$`, 'i') }).click();

  // Wait for the role badge to update
  await expect(this.page.getByTestId(`member-role-${this.testMemberUsername}`)).toHaveText(newRole);
});

When('I expel the member', async function () {
  // Find and click the expulsar button for the test member
  await this.page.getByTestId(`remove-member-${this.testMemberUsername}`).click();

  // Confirm in the dialog
  await this.page.getByRole('button', { name: /confirmar|sí|expulsar|delete|eliminar/i }).click();

  // Wait for member to disappear from active members list
  await expect(this.page.getByTestId(`member-role-${this.testMemberUsername}`)).not.toBeVisible({ timeout: 10_000 });
});

When('I try to change my own role from {string} to {string}', async function (fromRole: string, toRole: string) {
  // Find the owner's own member card and try to change role
  const ownerMemberCard = this.page.getByTestId(`member-role-${this.groupOwner}`);
  await expect(ownerMemberCard).toBeVisible();

  // Click the "Cambiar rol" button for owner
  await this.page.getByTestId(`change-role-${this.groupOwner}`).click();

  // Try to select the new role
  await this.page.getByRole('menuitem', { name: toRole }).click();
});

Then('I should see the active members list', async function () {
  await expect(this.page.getByRole('heading', { level: 2, name: /miembros activos/i })).toBeVisible();
});

Then('each member should show their role badge', async function () {
  // Check that at least one member has a role badge
  await expect(this.page.locator('[data-testid^="member-role-"]')).toBeVisible();
});

Then('each member should show their status badge', async function () {
  // Check that at least one member has a status badge
  await expect(this.page.locator('[data-testid^="member-status-"]')).toBeVisible();
});

Then('the member should show the {string} role badge', async function (role: string) {
  await expect(this.page.getByTestId(`member-role-${this.testMemberUsername}`)).toHaveText(role);
});

Then('the member should no longer be in the active members list', async function () {
  await expect(this.page.getByTestId(`member-role-${this.testMemberUsername}`)).not.toBeVisible({ timeout: 10_000 });
});

Then('I should see an error message', async function () {
  // Check for error toast or inline error (exclude the route announcer)
  await expect(this.page.getByText(/error|no puede|no se puede|obligatorio/i)).toBeVisible({ timeout: 5_000 });
});

Then('they should not see member action controls', async function () {
  // Regular member should not see "Cambiar rol" or "Expulsar" buttons
  await expect(this.page.getByRole('button', { name: /cambiar rol/i })).not.toBeVisible();
  await expect(this.page.getByRole('button', { name: /expulsar/i })).not.toBeVisible();
});

When('the regular member opens the group detail page', async function () {
  await signInAs(this.page, this.regularMemberUsername!);
  await this.page.goto(`${WEB_BASE_URL}/groups/${this.groupId}`);
});
