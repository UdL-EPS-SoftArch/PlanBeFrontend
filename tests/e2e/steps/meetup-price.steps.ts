import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Page } from 'playwright';

function card(page: Page, title: string) {
  return page.getByTestId('meetup-card').filter({ has: page.getByRole('heading', { level: 3, name: title }) });
}

When(/^I fill the meetup price with "([^"]*)"$/, async function (price: string) {
  await this.page.fill('#price', price);
});

When('I fill the meetup form with a negative price', async function () {
  await this.page.fill('#title', `Quedada precio E2E ${Date.now().toString(36)}`);
  await this.page.fill('#startDate', localDateTime(7));
  await this.page.fill('#endDate', localDateTime(8));
  await this.page.fill('#capacity', '4');
  await this.page.selectOption('#category', 'SPORTS');
  await this.page.fill('#price', '-1');
});

/** `datetime-local` values are interpreted as UTC by the form. */
function localDateTime(offsetDays: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + offsetDays);
  return date.toISOString().slice(0, 16);
}

Then(/^I should see "([^"]*)" as the meetup price$/, async function (expected: string) {
  await expect(this.page.getByTestId('meetup-price')).toHaveText(expected);
});

Then(/^I should see "([^"]*)" as the price in my meetup card$/, async function (expected: string) {
  const price = card(this.page, this.meetupTitle!).getByTestId('meetup-price');
  await expect(price).toHaveText(expected);
});

Then('I should see the negative price validation error', async function () {
  await expect(this.page.getByText('El precio no puede ser negativo.')).toBeVisible();
  await expect(this.page.locator('#price')).toHaveAttribute('aria-invalid', 'true');
  await expect(this.page).toHaveURL(/\/meetups\/new$/);
});
