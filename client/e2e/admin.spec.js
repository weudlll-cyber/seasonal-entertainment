// ============================================================
// File:        admin.spec.js
// Path:        client/e2e/admin.spec.js
// Project:     Seasonal Entertainment
// Description: Browser flow through the real server, as the run's admin (globalSetup.js): in
//              /admin it changes a member's role, and the audit log shows the change.
// ============================================================

import { expect, test } from '@playwright/test';
import { ADMIN, ADMIN_STATE } from './adminState.js';
import { addMember } from './members.js';

test.use({ storageState: ADMIN_STATE });

test('an admin changes a role and finds it in the audit log', async ({ page }) => {
  // A member to work on, written into the run's database (members.js).
  const member = `mem${Date.now().toString(36)}`;
  await addMember(member);

  await page.goto('/admin');
  await page.getByRole('searchbox').fill(member);
  // A role change asks first (the kit's in-page confirmation): confirm it.
  await page.getByLabel(`Role for ${member}`).selectOption('organiser');
  await page.getByRole('button', { name: 'Yes, change it' }).click();
  await expect(page.getByText('Saved.')).toBeVisible();

  await page
    .getByRole('navigation', { name: 'Admin' })
    .getByRole('link', { name: 'Audit log' })
    .click();
  // Other specs write audit entries in parallel, so find this change rather than the top row.
  const entry = page.getByRole('row').filter({ hasText: 'user.role' }).first();
  await expect(entry).toContainText(ADMIN.username);
  await expect(entry).toContainText('{"role":"organiser"}');
});
