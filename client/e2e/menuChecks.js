// ============================================================
// File:        menuChecks.js
// Path:        client/e2e/menuChecks.js
// Project:     Seasonal Entertainment
// Description: Checks of the icons-only left menu (docs/DESIGN.md "Shell") that menuCompact.spec.js
//              and accountDesktop.spec.js share: the three legal links readable and whole inside
//              the window and the sidebar's column, and a signed-in member's card as an avatar and
//              the theme switch. The member check rides on a login another spec makes anyway: the
//              browser run holds about 60 logins, the most one address may start in 15 minutes
//              (the "prelogin" limit), so a spec of its own for the member would push it over.
// ============================================================

import { expect } from '@playwright/test';

const LEGAL = ['Imprint', 'Privacy', 'Not financial advice'];

// Every legal link readable and whole: inside the window and inside the sidebar's column.
export async function expectLegalInside(page) {
  const viewport = page.viewportSize();
  const column = await page.locator('.sidebar').boundingBox();
  for (const name of LEGAL) {
    const link = page.getByRole('navigation', { name: 'Legal' }).getByRole('link', { name });
    await expect(link).toBeVisible();
    const box = await link.boundingBox();
    expect(box.y, name).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height, name).toBeLessThanOrEqual(viewport.height);
    expect(box.x, name).toBeGreaterThanOrEqual(column.x);
    expect(box.x + box.width, name).toBeLessThanOrEqual(column.x + column.width);
  }
}

// A member in a 1024 x 600 window: the avatar names the account, the theme switch beside it,
// the name and role texts out of sight, the legal links whole, the sidebar's panel not scrolling.
export async function expectMemberCompactMenu(page, username) {
  await page.setViewportSize({ width: 1024, height: 600 });
  await page.goto('/');
  const account = page.getByRole('link', {
    name: new RegExp(`^${username}\\s?Member\\s?, your account$`),
  });
  await expect(account).toBeVisible();
  await expect(account).toHaveAttribute('title', `${username} (Member)`);
  await expect(page.locator('.account-card .sk-theme-toggle')).toBeVisible();
  // Out of sight but still the link's name: a 1 px clipped box, not display: none.
  const text = await page.locator('.account-card__text').boundingBox();
  expect(text?.width ?? 0).toBeLessThanOrEqual(1);
  await expectLegalInside(page);
  expect(
    await page
      .locator('.sidebar__panel')
      .evaluate((panel) => panel.scrollHeight - panel.clientHeight)
  ).toBe(0);
}
