import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { WEB_BASE_URL, asUser, createUser, signInAs } from '../support/fixtures.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cucumber {
    interface World {
      /** Owner of the profile edited by profile-basic.feature. */
      profileUser?: string;
      newAvatarUrl?: string;
    }
  }
}

const SEEDED_PROFILE = { displayName: 'Perfil E2E', bio: 'Me gusta caminar por la montaña.', city: 'Lleida' };

/** A fresh user with a filled-in profile, so the scenarios never change the shared "demo" account. */
Given('I am logged in as a user with a filled-in profile', async function () {
  this.profileUser = await createUser(this.api, 'perfil');
  await asUser(this.profileUser, async api => {
    const response = await api.patch(`/users/${this.profileUser}`, { data: SEEDED_PROFILE });
    expect(response.ok()).toBe(true);
  });
  await signInAs(this.page, this.profileUser);
});

Given('I am on the profile page', async function () {
  await this.page.goto(`${WEB_BASE_URL}/users/${this.profileUser}`);
  await expect(this.page.getByTestId('profile-display-name')).toBeVisible({ timeout: 15_000 });
});

Then('I should see my current display name', async function () {
  await expect(this.page.getByTestId('profile-display-name')).toHaveText(SEEDED_PROFILE.displayName);
});

Then('I should see my current bio', async function () {
  await expect(this.page.getByTestId('profile-bio')).toHaveText(SEEDED_PROFILE.bio);
});

Then('I should see my current city', async function () {
  await expect(this.page.getByTestId('profile-city')).toHaveText(SEEDED_PROFILE.city);
});

Then('I should see my profile avatar', async function () {
  await expect(this.page.locator('[data-testid="profile-avatar"]')).toBeVisible();
});

When('I click on the edit profile button', async function () {
  await this.page.click('[data-testid="edit-profile-button"]');
  await expect(this.page.locator('[data-testid="profile-form"]')).toBeVisible();
});

When(/^I enter "([^"]*)" as display name$/, async function (displayName: string) {
  await this.page.fill('#displayName', displayName);
  this.newDisplayName = displayName;
});

When(/^I enter "([^"]*)" as city$/, async function (city: string) {
  await this.page.fill('#city', city);
  this.newCity = city;
});

When(/^I enter "([^"]*)" as avatar URL$/, async function (avatarUrl: string) {
  await this.page.fill('#avatarUrl', avatarUrl);
  this.newAvatarUrl = avatarUrl;
});

When('I clear the bio field', async function () {
  await this.page.fill('#bio', '');
  this.newBio = '';
});

When('I submit the profile form', async function () {
  await this.page.click('[data-testid="submit-profile"]');
  // After saving, the page leaves edit mode and adds `?updated=1` to the URL.
  await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible({ timeout: 10_000 });
  await expect(this.page.getByTestId('profile-form')).toBeHidden({ timeout: 4_000 });
  await expect(this.page).toHaveURL(new RegExp(`/users/${this.profileUser}(\\?updated=1)?$`));
});

Then(/^I should see "([^"]*)" as display name$/, async function (displayName: string) {
  await expect(this.page.locator('[data-testid="profile-display-name"]')).toContainText(displayName, { timeout: 10_000 });
});

Then(/^I should see "([^"]*)" as city$/, async function (city: string) {
  await expect(this.page.locator('[data-testid="profile-city"]')).toContainText(city, { timeout: 10_000 });
});

Then('I should see an empty bio field', async function () {
  // An empty bio is not rendered at all.
  await expect(this.page.getByTestId('profile-bio')).toHaveCount(0);
});

Then('I should see the new avatar in my profile', async function () {
  const avatarImg = this.page.locator('[data-testid="profile-avatar"] img');
  await expect(avatarImg).toHaveAttribute('src', this.newAvatarUrl);
});

Then('I should see a success message', async function () {
  await expect(this.page.locator('[data-testid="success-message"]')).toBeVisible({ timeout: 10_000 });
});
