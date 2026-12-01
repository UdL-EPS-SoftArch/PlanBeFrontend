import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { request, type Page } from 'playwright';

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? 'http://127.0.0.1:8080';
const WEB_BASE_URL = process.env.E2E_BASE_URL ?? 'http://localhost:3000';
const PASSWORD = process.env.E2E_PASSWORD ?? 'Azqw4321';

function basicHeader(username: string): string {
  return `Basic ${Buffer.from(`${username}:${PASSWORD}`).toString('base64')}`;
}

function unique(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

async function signInAs(page: Page, username: string): Promise<void> {
  await page.context().addCookies([{
    name: 'MYAPP_AUTH',
    value: encodeURIComponent(basicHeader(username)),
    url: WEB_BASE_URL,
    sameSite: 'Strict',
  }]);
}

When('I open the meetup edit page as the owner', async function () {
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/meetups/${this.meetupId}/edit`);
});

When('I open the meetup edit page as the visitor', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/meetups/${this.meetupId}/edit`);
});

Then('I should see the meetup edit form', async function () {
  await expect(this.page.getByRole('heading', { level: 1, name: 'Editar quedada' })).toBeVisible();
  await expect(this.page.getByTestId('meetup-form')).toBeVisible();
  await expect(this.page.locator('#title')).toHaveValue(this.meetupTitle!);
  await expect(this.page.locator('#capacity')).toHaveValue(/^\d+$/);
  await expect(this.page.getByTestId('submit-meetup')).toHaveText('Guardar cambios');
});

When('I change the meetup title', async function () {
  this.meetupTitle = `Quedada editada E2E ${unique('editada')}`;
  await this.page.fill('#title', this.meetupTitle);
});

Then('I should see the meetup updated successfully', async function () {
  await expect.poll(() => this.page.url()).toContain('updated=1');
  await expect(this.page.getByText('Cambios guardados correctamente.')).toBeVisible();
  await expect(this.page.getByRole('heading', { level: 1 })).toHaveText(this.meetupTitle!);
});

Then('I should see the friendly edit denied page', async function () {
  await expect(this.page.getByText('No puedes editar esta quedada')).toBeVisible();
  await expect(this.page.getByText('Solo la persona organizadora, un administrador del grupo o un ADMIN pueden editarla.')).toBeVisible();
});

Then('I should not see the meetup form', async function () {
  await expect(this.page.getByTestId('meetup-form')).toHaveCount(0);
});

Then('the visitor participation should be kept as cancelled', async function () {
  const api = await request.newContext({
    baseURL: API_BASE_URL,
    extraHTTPHeaders: {
      Authorization: basicHeader(this.visitorUsername!),
      Accept: 'application/hal+json',
    },
  });
  try {
    const response = await api.get('/participations/search/findByParticipantIdAndMeetupId', {
      params: { participantId: this.visitorUsername!, meetupId: this.meetupId! },
    });
    expect(response.status()).toBe(200);
    expect(await response.text()).toContain('CANCELLED');
  } finally {
    await api.dispose();
  }
});

When('I open the delete confirmation', async function () {
  await this.page.getByTestId('delete-meetup').click();
});

Then('I should see the delete confirmation dialog', async function () {
  await expect(this.page.getByRole('dialog')).toBeVisible();
  await expect(this.page.getByText('¿Eliminar la quedada?')).toBeVisible();
});

When('I confirm the deletion', async function () {
  await this.page.getByRole('dialog').getByRole('button', { name: 'Eliminar quedada' }).click();
});

Then('the meetup should be deleted', async function () {
  await this.page.waitForURL(/\/me\/meetups\?deleted=1$/);
  await expect(this.page.getByRole('heading', { level: 1, name: 'Mis quedadas' })).toBeVisible();
  await expect(this.page.getByText('Quedada eliminada correctamente.')).toBeVisible();
  await expect(this.page.getByRole('heading', { level: 3, name: this.meetupTitle! })).toHaveCount(0);
});
