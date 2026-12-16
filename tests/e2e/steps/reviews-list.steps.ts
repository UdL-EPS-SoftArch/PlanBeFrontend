import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { signInAs, WEB_BASE_URL } from '../support/fixtures.ts';

When('I open the organizer profile page', async function () {
  // sign in as owner to be able to view the profile page (RequireAuth)
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/users/${this.meetupOwner}`);
});

Then('I should see the review list', async function () {
  await expect(this.page.getByTestId('review-list')).toBeVisible({ timeout: 15_000 });
});

Then('I should see a review linking to the author and the meetup', async function () {
  const item = this.page.getByTestId('review-item').first();
  await expect(item).toBeVisible();
  const author = item.getByTestId('review-author');
  await expect(author).toBeVisible();
  await expect(author).toHaveAttribute('href', new RegExp(`/users/${this.visitorUsername}`));

  const meetupLink = item.getByTestId('review-meetup-link');
  await expect(meetupLink).toBeVisible();
  await expect(meetupLink).toHaveAttribute('href', new RegExp(`/meetups/${this.meetupId}`));
});

Then('I should see the organizer rating summary', async function () {
  await expect(this.page.getByTestId('rating-summary')).toBeVisible({ timeout: 15_000 });
});

Then(/^I should see the organizer average rating "([^"]*)"$/, async function (value: string) {
  await expect(this.page.getByTestId('rating-average')).toHaveText(value);
});
