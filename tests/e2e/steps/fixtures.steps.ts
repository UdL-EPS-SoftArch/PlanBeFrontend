import { When, Then } from '@cucumber/cucumber';
import { expect } from '@playwright/test';
import { canLogin, createUser } from '../support/fixtures.ts';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Cucumber {
    interface World {
      /** Users created by the scenario, by the alias used in the feature ("organizer" → "organizer_lx3k…"). */
      users?: Record<string, string>;
    }
  }
}

/** Real username behind an alias created with "I register the user …". */
export function userByAlias(users: Record<string, string> | undefined, alias: string): string {
  const username = users?.[alias];
  if (!username) throw new Error(`No user registered with the alias "${alias}" in this scenario`);
  return username;
}

When('I register the user {string} with password {string}', async function (alias: string, password: string) {
  this.users = { ...this.users, [alias]: await createUser(this.api, alias, password) };
});

Then('the user {string} can login with password {string}', async function (alias: string, password: string) {
  expect(await canLogin(userByAlias(this.users, alias), password)).toBe(true);
});
