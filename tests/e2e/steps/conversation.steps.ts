import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { type Page } from 'playwright';

function conversation(page: Page) {
  return page.getByTestId('conversation-section');
}

Then('I should see the conversation section', async function () {
  await expect(conversation(this.page)).toBeVisible();
});

Then(/^I should see the conversation action "([^"]*)"$/, async function (label: string) {
  await expect(conversation(this.page).getByTestId('conversation-action')).toHaveText(label);
});

Then('the chat tab should be disabled', async function () {
  await expect(conversation(this.page).getByTestId('chat-tab')).toBeDisabled();
});

When('I open the comments tab', async function () {
  await conversation(this.page).getByTestId('comments-tab').click();
});

When('I open the chat tab', async function () {
  await conversation(this.page).getByTestId('chat-tab').click();
});

Then('I should see the comments section', async function () {
  await expect(this.page.getByTestId('comment-count')).toBeVisible({ timeout: 15_000 });
});

Then('I should not see the comments section', async function () {
  await expect(this.page.getByTestId('comment-count')).toHaveCount(0);
});
