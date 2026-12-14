import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { WEB_BASE_URL, signInAsAdmin, unique } from '../support/fixtures.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cucumber {
    interface World {
      interestName?: string;
    }
  }
}

Given('I open the interests catalogue as ADMIN', async function () {
  await signInAsAdmin(this.page);
  await this.page.goto(`${WEB_BASE_URL}/admin/interests`);
  await expect(this.page.getByRole('heading', { level: 1, name: 'Gestión de intereses' })).toBeVisible({ timeout: 15_000 });
});

When('I create the interest {string}', async function (name: string) {
  this.interestName = `${name} ${unique('i')}`;
  await this.page.getByLabel('Nuevo interés').fill(this.interestName);
  await this.page.getByRole('button', { name: 'Crear interés' }).click();
});

Then('I should see the interest in the catalogue', async function () {
  await expect(this.page.getByTestId('interest-row').filter({ hasText: this.interestName! })).toBeVisible();
});

When('I delete the interest and confirm', async function () {
  await this.page.getByRole('button', { name: `Eliminar ${this.interestName}` }).click();
  const dialog = this.page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Eliminar', exact: true }).click();
  await expect(dialog).toBeHidden();
});

Then('I should not see the interest in the catalogue', async function () {
  await expect(this.page.getByTestId('interest-row').filter({ hasText: this.interestName! })).toHaveCount(0);
});

When('I search the interests for {string}', async function (text: string) {
  await this.page.getByLabel('Buscar intereses').fill(text);
});

Then('I should not see the interests catalogue', async function () {
  await expect(this.page.getByRole('heading', { name: 'Gestión de intereses' })).toHaveCount(0);
  await expect(this.page.getByLabel('Nuevo interés')).toHaveCount(0);
});
