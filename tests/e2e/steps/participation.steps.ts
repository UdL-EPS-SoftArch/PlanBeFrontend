import { Given, When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import {
  createMeetupAs,
  createUser,
  joinAs,
  meetupCard,
  participationStatusOf,
} from '../support/fixtures.ts';

Given('a public meetup with 1 spot', async function () {
  this.meetupOwner = await createUser(this.api, 'owner');
  const meetup = await createMeetupAs(this.meetupOwner, { capacity: 1 });
  this.meetupId = meetup.id;
  this.meetupTitle = meetup.title;
});

Given('another user takes the only spot', async function () {
  this.otherUsername = await createUser(this.api, 'holder');
  expect(await joinAs(this.otherUsername, this.meetupId!)).toBe('CONFIRMED');
});

Given('another user is on the waiting list', async function () {
  this.otherUsername = await createUser(this.api, 'waiting');
  expect(await joinAs(this.otherUsername, this.meetupId!)).toBe('WAITING');
});

Then('I should see that my spot is confirmed', async function () {
  await expect(this.page.getByTestId('participation-confirmed')).toBeVisible({ timeout: 15_000 });
  await expect(this.page.getByText('Te has apuntado: tienes plaza confirmada')).toBeVisible();
  await expect(this.page.getByTestId('waiting-list-notice')).toHaveCount(0);
});

Then('the join action should offer the waiting list', async function () {
  await expect(this.page.getByTestId('join-meetup')).toHaveText('Apuntarme a la lista de espera');
});

Then('I should see that I am on the waiting list', async function () {
  await expect(this.page.getByTestId('waiting-list-notice')).toBeVisible({ timeout: 15_000 });
  await expect(this.page.getByText('La quedada está completa: te has apuntado a la lista de espera')).toBeVisible();
  await expect(this.page.getByTestId('participation-confirmed')).toHaveCount(0);
  await expect(this.page.getByTestId('leave-meetup')).toHaveText('Salir de la lista de espera');
});

Then('I should see my participation on the waiting list', async function () {
  const card = meetupCard(this.page, this.meetupTitle!);
  await expect(card.getByTestId('participation-status')).toHaveText('En lista de espera');
  await expect(card.getByTestId('waiting-list-hint')).toBeVisible();
});

When('I dismiss the confirmation', async function () {
  await this.page.getByRole('dialog').getByRole('button', { name: 'Volver' }).click();
  await expect(this.page.getByRole('dialog')).toHaveCount(0);
});

When('I confirm leaving the meetup', async function () {
  await this.page.getByRole('dialog').getByRole('button', { name: /Abandonar quedada|Salir de la lista/ }).click();
});

When('I leave the meetup from its card', async function () {
  await meetupCard(this.page, this.meetupTitle!).getByTestId('leave-meetup').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Abandonar quedada' }).click();
  await expect(meetupCard(this.page, this.meetupTitle!).getByTestId('leave-meetup')).toHaveCount(0, { timeout: 15_000 });
});

Then('the user on the waiting list should have a confirmed spot', async function () {
  await expect.poll(() => participationStatusOf(this.otherUsername!, this.meetupId!), { timeout: 10_000 })
    .toBe('CONFIRMED');
});
