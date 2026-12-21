import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import type { Page } from 'playwright';
import { signInAs, WEB_BASE_URL } from '../support/fixtures.ts';

/**
 * Every scenario uses fresh users with a single invitation. The card is not found by the meetup
 * title on purpose: after declining a private meetup, the invitee can no longer read its title.
 */
function invitationCard(page: Page) {
  return page.getByTestId('invitation-card').first();
}

When('I invite the visitor to the meetup', async function () {
  await this.page.getByTestId('invite-meetup').click();
  const input = this.page.getByTestId('invitee-input');

  // Fill enough to trigger suggestions.
  await input.fill(this.visitorUsername!.slice(0, 4));

  // If the user is already invited, they won't appear in suggestions (InviteForm filters them).
  // In that case, or if suggestions are slow, fall back to the full username and click Enviar.
  // Do not press Enter here: the picker only selects on Enter when a suggestion is active; otherwise
  // Enter submits the form and races with the explicit click below.
  const option = this.page.getByTestId(`invitee-suggestion-${this.visitorUsername}`);
  const suggestionVisible = await option.isVisible().catch(() => false);
  if (!suggestionVisible) {
    try {
      await expect(option).toBeVisible({ timeout: 5000 });
      await option.click();
    } catch {
      await input.fill(this.visitorUsername!);
    }
  } else {
    await option.click();
  }
  await expect(input).toHaveValue(this.visitorUsername!);
  await this.page.getByTestId('send-invite').click();
});

Then('I should see that the invitation was sent', async function () {
  await expect(this.page.getByText(`Invitación enviada a ${this.visitorUsername}`)).toBeVisible({ timeout: 15_000 });
});

Then('I should see that the visitor is already invited', async function () {
  await expect(this.page.getByTestId('invite-error'))
    .toContainText(`${this.visitorUsername} ya tiene una invitación para esta quedada`, { timeout: 15_000 });
});

Then('I should see how to join through my invitation', async function () {
  const hint = this.page.getByTestId('private-invitation-hint');
  await expect(hint).toBeVisible({ timeout: 15_000 });
  await expect(hint.getByRole('link', { name: 'Invitaciones' })).toHaveAttribute('href', '/me/invitations');
  await expect(this.page.getByTestId('join-meetup')).toHaveCount(0);
});

When('I open my sent invitations as the owner', async function () {
  await signInAs(this.page, this.meetupOwner!);
  await this.page.goto(`${WEB_BASE_URL}/me/invitations?tab=sent`);
});

When('I open my received invitations as the visitor', async function () {
  await signInAs(this.page, this.visitorUsername!);
  await this.page.goto(`${WEB_BASE_URL}/me/invitations`);
});

Then('I should see a pending invitation to the visitor', async function () {
  await expect(this.page.getByTestId('tab-sent')).toHaveAttribute('aria-selected', 'true');
  const card = invitationCard(this.page);
  await expect(card).toContainText(this.meetupTitle!);
  await expect(card).toContainText(`Invitaste a ${this.visitorUsername}`);
  await expect(card.getByTestId('invitation-status')).toHaveText('Pendiente');
  await expect(card.getByTestId('accept-invitation')).toHaveCount(0);
});

Then('I should see a pending invitation from the owner', async function () {
  await expect(this.page.getByTestId('tab-received')).toHaveAttribute('aria-selected', 'true');
  const card = invitationCard(this.page);
  await expect(card).toContainText(this.meetupTitle!);
  await expect(card).toContainText(`Te invita ${this.meetupOwner}`);
  await expect(card.getByTestId('invitation-status')).toHaveText('Pendiente');
});

When('I accept the invitation', async function () {
  await invitationCard(this.page).getByTestId('accept-invitation').click();
});

When('I decline the invitation', async function () {
  await invitationCard(this.page).getByTestId('decline-invitation').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Rechazar invitación' }).click();
});

Then('I should see the invitation as {string}', async function (status: string) {
  await expect(invitationCard(this.page).getByTestId('invitation-status')).toHaveText(status, { timeout: 15_000 });
});

Then('I should not be able to answer the invitation', async function () {
  const card = invitationCard(this.page);
  await expect(card.getByTestId('accept-invitation')).toHaveCount(0);
  await expect(card.getByTestId('decline-invitation')).toHaveCount(0);
});

Then('I should see that I no longer have access to the meetup', async function () {
  await expect(invitationCard(this.page).getByTestId('invitation-no-access')).toBeVisible();
});

Then('I should see accept or decline buttons for my pending invitation', async function () {
  await expect(this.page.getByTestId('accept-invitation')).toBeVisible({ timeout: 15_000 });
  await expect(this.page.getByTestId('decline-invitation')).toBeVisible({ timeout: 15_000 });
});

When('I accept the invitation from the meetup detail', async function () {
  await this.page.getByTestId('accept-invitation').click();
  await expect(this.page.getByTestId('accept-invitation')).toHaveCount(0, { timeout: 15_000 });
});

When('I decline the invitation from the meetup detail', async function () {
  await this.page.getByTestId('decline-invitation').click();
  await this.page.getByRole('dialog').getByRole('button', { name: 'Rechazar invitación' }).click();
  await expect(this.page.getByTestId('decline-invitation')).toHaveCount(0, { timeout: 15_000 });
});

Then('I should not see accept or decline buttons anymore', async function () {
  await expect(this.page.getByTestId('accept-invitation')).toHaveCount(0);
  await expect(this.page.getByTestId('decline-invitation')).toHaveCount(0);
});
