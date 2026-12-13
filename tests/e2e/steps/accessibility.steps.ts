import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { PASSWORD, WEB_BASE_URL } from '../support/fixtures.ts';

Given(/^I use a (\d+)px wide screen$/, async function (width: string) {
  await this.page.setViewportSize({ width: Number(width), height: 800 });
});

When(/^I press "([^"]*)"$/, async function (key: string) {
  await this.page.keyboard.press(key);
});

When(/^I press "([^"]*)" (\d+) times$/, async function (key: string, times: string) {
  for (let i = 0; i < Number(times); i++) await this.page.keyboard.press(key);
});

Then('the focused element should be the link {string}', async function (name: string) {
  await expect(this.page.getByRole('link', { name })).toBeFocused();
});

Then('the focus should be on the main content', async function () {
  await expect(this.page.locator('main#contenido')).toBeFocused();
});

When('I log in as {string} using only the keyboard', async function (username: string) {
  await this.page.getByLabel('Nombre de usuario').focus();
  await this.page.keyboard.type(username);
  await this.page.keyboard.press('Tab');
  await this.page.keyboard.type(PASSWORD);
  await this.page.keyboard.press('Enter');
});

When('I open the mobile menu', async function () {
  await this.page.getByRole('button', { name: 'Abrir menú' }).click();
  await expect(this.page.getByRole('dialog', { name: 'Menú' })).toBeVisible();
});

Then('the focus should still be inside the mobile menu', async function () {
  const inside = await this.page.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  expect(inside).toBe(true);
});

Then('the mobile menu should be closed', async function () {
  await expect(this.page.getByRole('dialog', { name: 'Menú' })).toBeHidden();
});

Then('the focus should be back on the button {string}', async function (name: string) {
  await expect(this.page.getByRole('button', { name })).toBeFocused();
});

Then('the pages {string} should not scroll horizontally', async function (list: string) {
  const overflowing: string[] = [];
  for (const path of list.split(',').map(p => p.trim())) {
    await this.page.goto(`${WEB_BASE_URL}${path}`);
    await this.page.waitForLoadState('networkidle');
    const { scroll, client } = await this.page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    if (scroll > client) overflowing.push(`${path} (${scroll}px > ${client}px)`);
  }
  this.checkedPages = list;
  expect(overflowing, 'pages with horizontal scroll').toEqual([]);
});

Then('every image on those pages should have an alt text', async function () {
  const missing: string[] = [];
  for (const path of String(this.checkedPages).split(',').map(p => p.trim())) {
    await this.page.goto(`${WEB_BASE_URL}${path}`);
    await this.page.waitForLoadState('networkidle');
    const srcs = await this.page.locator('img:not([alt])').evaluateAll(
      (imgs: Element[]) => imgs.map(img => (img as HTMLImageElement).src),
    );
    missing.push(...srcs.map((src: string) => `${path}: ${src}`));
  }
  expect(missing, 'images without alt').toEqual([]);
});
