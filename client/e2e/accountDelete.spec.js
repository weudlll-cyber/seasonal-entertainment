// ============================================================
// File:        accountDelete.spec.js
// Path:        client/e2e/accountDelete.spec.js
// Project:     Seasonal Entertainment
// Description: Browser flow through the real server for "Delete my account" (docs/AUTH.md,
//              "Deleting an account"): a member writes in the chat, then deletes the account on
//              the account page with the password; the page is a guest's at home, the account
//              and its message are gone from the database, the name cannot log in again, and the
//              password never appears in any request. Uses a member of its own (addMember), as
//              this spec uses it up.
// ============================================================

import { expect, test } from '@playwright/test';
import { MEMBER_PASSWORD, addMember, memberPage, postInChat, stored } from './members.js';

// These walk the desktop shell (header links, the menu always open): in the iPhone project they
// get a desktop-wide window, the touch and WebKit engine stay.
test.use({ viewport: { width: 1280, height: 720 } });

test('a member deletes their own account with the password', async ({ browser }) => {
  const name = `del${Date.now().toString(36)}`;
  await addMember(name);
  const { page, requests } = await memberPage(browser, name);

  // Something to delete: a message in the chat.
  await postInChat(page);
  expect(stored(name)).toEqual({ accounts: 1, messages: 1 });

  await page.goto('/account#delete-account');
  // The form inside the section, and its button (the section's heading has the same name).
  const section = page.getByRole('region', { name: 'Delete my account' }).locator('form');
  const button = section.getByRole('button', { name: 'Delete my account' });
  await expect(page.getByText(/cannot be undone/)).toBeVisible();
  await section.getByLabel('Password').fill(MEMBER_PASSWORD);
  await section.getByRole('checkbox').check();
  await button.click();

  // Home, as a guest; nothing of the account is left.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('banner').getByRole('link', { name: 'Log in' })).toBeVisible();
  expect(stored(name)).toEqual({ accounts: 0, messages: 0 });
  expect(requests.text()).not.toContain(MEMBER_PASSWORD);

  // The name logs in no more.
  await page.goto('/login');
  const main = page.getByRole('main');
  await main.getByLabel('Username').fill(name);
  await main.getByLabel('Password').fill(MEMBER_PASSWORD);
  await main.getByRole('button', { name: 'Log in' }).click();
  await expect(main.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});
