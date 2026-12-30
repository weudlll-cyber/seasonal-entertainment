// ============================================================
// File:        accountDeleteAdmin.spec.js
// Path:        client/e2e/accountDeleteAdmin.spec.js
// Project:     Seasonal Entertainment
// Description: Browser flow through the real server for an admin deleting an account from
//              Admin -> Users (docs/AUTH.md, "Deleting an account"): the Delete button asks
//              first (in the page), naming the account and wanting it typed; kept, nothing is
//              deleted; confirmed, the account
//              leaves the list and the database with its room messages, and the audit log
//              (page and row) names the admin and the deleted account. The admin's own Delete
//              is refused, and the row shows why. Uses a member of its own (members.js
//              addMember), as this spec uses it up, and the run's admin (adminState.js).
// ============================================================

import { expect, test } from '@playwright/test';
import { ADMIN, ADMIN_STATE } from './adminState.js';
import { addMember, memberPage, postInChat, stored, withDatabase } from './members.js';

// The admin's own browser, on the users list filtered to `username`.
async function usersPage(browser, username) {
  const page = await (await browser.newContext({ storageState: ADMIN_STATE })).newPage();
  await page.goto('/admin/users');
  await page.getByRole('searchbox').fill(username);
  return page;
}

// Clicks the row's Delete and answers the in-page confirmation (the kit's useConfirm): "Keep", or
// the account's name typed and "Delete the account". Returns the confirmation's text, and the
// question's group so the caller can read a refusal under it.
async function clickDelete(page, username, accept) {
  await page.getByRole('button', { name: `Delete account for ${username}` }).click();
  const question = page.getByRole('group', {
    name: new RegExp(`Delete the account ${username}\\?`),
  });
  const text = await question.innerText();
  if (accept) {
    await question.getByLabel(/to confirm/).fill(username);
    await question.getByRole('button', { name: 'Delete the account' }).click();
  } else {
    await question.getByRole('button', { name: 'Keep' }).click();
  }
  return { text, question };
}

// The audit rows of deletions of `username` (its name is in "before").
function deletionEntries(username) {
  return withDatabase(
    (db) =>
      db
        .prepare(
          "SELECT actor_name AS actor, before FROM audit_log WHERE action = 'user.delete' AND before LIKE ?"
        )
        .all(`%"username":"${username}"%`),
    { readonly: true }
  );
}

test('an admin deletes another account after confirming it', async ({ browser }) => {
  const name = `adel${Date.now().toString(36)}`;
  await addMember(name);
  const { page: member } = await memberPage(browser, name);
  await postInChat(member);
  expect(stored(name)).toEqual({ accounts: 1, messages: 1 });

  const page = await usersPage(browser, name);
  const deleteButton = page.getByRole('button', { name: `Delete account for ${name}` });

  // Dismissed: nothing happens.
  expect((await clickDelete(page, name, false)).text).toContain(`Delete the account ${name}?`);
  await expect(deleteButton).toBeVisible();
  expect(stored(name)).toEqual({ accounts: 1, messages: 1 });

  // Accepted: the account leaves the list and the database, with its room messages.
  expect((await clickDelete(page, name, true)).text).toContain(`Delete the account ${name}?`);
  await expect(deleteButton).toHaveCount(0);
  expect(stored(name)).toEqual({ accounts: 0, messages: 0 });

  // The audit log: who deleted which account name.
  expect(deletionEntries(name)).toEqual([
    { actor: ADMIN.username, before: JSON.stringify({ username: name, role: 'member' }) },
  ]);
  await page
    .getByRole('navigation', { name: 'Admin' })
    .getByRole('link', { name: 'Audit log' })
    .click();
  const entry = page.getByRole('row').filter({ hasText: 'user.delete' }).filter({ hasText: name });
  await expect(entry).toContainText(ADMIN.username);

  // The deleted member's own page is a guest's from its next request on.
  await member.goto('/account');
  await expect(member).toHaveURL(/\/login/);
});

test("the admin's own Delete is refused, and the row says why", async ({ browser }) => {
  const page = await usersPage(browser, ADMIN.username);
  const { text, question } = await clickDelete(page, ADMIN.username, true);
  expect(text).toContain(`Delete the account ${ADMIN.username}?`);
  await expect(question.getByRole('alert')).toHaveText(
    'Delete your own account on your account page, with your password.'
  );
  expect(stored(ADMIN.username).accounts).toBe(1);
});
