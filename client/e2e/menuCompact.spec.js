// ============================================================
// File:        menuCompact.spec.js
// Path:        client/e2e/menuCompact.spec.js
// Project:     Seasonal Entertainment
// Description: The left menu with icons only in a narrow desktop window (decided 2026-12-10;
//              docs/DESIGN.md "Shell", client/src/app/SidebarCompact.css): from 760px up to,
//              not including, 75rem (1200px) of window width the sidebar is a 96px column of
//              icons, each link keeping its label as the tooltip (title) and as its accessible
//              name, the current page marked, the avatar and the theme switch for a member, and
//              the three legal links as readable text inside the window ("Not financial advice"
//              included). At 1200px the menu is the full 248px one with its labels.
// ============================================================

import { expect, test } from '@playwright/test';
import { memberPage } from './members.js';

const ITEMS = ['Home', 'Games', 'Events', 'Chat', 'Polls', 'Seasonal Tokens'];
const LEGAL = ['Imprint', 'Privacy', 'Not financial advice'];

const widthOf = async (locator) => (await locator.boundingBox()).width;

// Every legal link readable and whole: inside the window and inside the sidebar's column.
async function expectLegalInside(page) {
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

test.describe('icons-only menu below 75rem', () => {
  test.use({ viewport: { width: 1024, height: 600 } });

  test('a guest: icons with tooltips and names, the current page marked, the legal links as text', async ({
    page,
  }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    expect(await widthOf(page.locator('.sidebar'))).toBeCloseTo(96, 0);
    for (const label of ITEMS) {
      const link = nav.getByRole('link', { name: label, exact: true });
      await expect(link, label).toBeVisible();
      // The tooltip is the label; the label text itself is out of sight (a 1px box).
      await expect(link, label).toHaveAttribute('title', label);
      expect(await widthOf(link.locator('.nav-item__label')), label).toBeLessThanOrEqual(1);
    }
    await expect(nav.getByRole('link', { name: 'Home', exact: true })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(nav.getByRole('link', { name: 'Games', exact: true })).not.toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(page.getByRole('link', { name: 'Log in' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Register' })).toBeVisible();
    await expectLegalInside(page);
  });

  test('following an icon opens its page and marks it', async ({ page }) => {
    await page.goto('/');
    const nav = page.getByRole('navigation', { name: 'Main' });
    await nav.getByRole('link', { name: 'Games', exact: true }).click();
    await expect(page).toHaveURL(/\/games$/);
    await expect(nav.getByRole('link', { name: 'Games', exact: true })).toHaveAttribute(
      'aria-current',
      'page'
    );
    await expect(nav.getByRole('link', { name: 'Home', exact: true })).not.toHaveAttribute(
      'aria-current',
      'page'
    );
  });

  test('a member: the avatar names the account, the theme switch beside it, the legal links whole', async ({
    browser,
  }) => {
    const { page } = await memberPage(browser, 'menumember');
    await page.setViewportSize({ width: 1024, height: 600 });
    await page.goto('/');
    const account = page.getByRole('link', { name: 'menumember (Member), your account' });
    await expect(account).toBeVisible();
    await expect(account).toHaveAttribute('title', 'menumember (Member)');
    await expect(page.locator('.account-card .icon-button')).toBeVisible();
    // The name and role texts are not shown beside the avatar.
    await expect(page.locator('.account-card__text')).toBeHidden();
    await expectLegalInside(page);
    // Short windows scroll the icons, never the legal links: the sidebar's panel stays still.
    expect(
      await page
        .locator('.sidebar__panel')
        .evaluate((panel) => panel.scrollHeight - panel.clientHeight)
    ).toBe(0);
  });

  test('the widest compact window is 1199px; at 1200px the full menu with its labels', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1199, height: 700 });
    await page.goto('/');
    expect(await widthOf(page.locator('.sidebar'))).toBeCloseTo(96, 0);
    await page.setViewportSize({ width: 1200, height: 700 });
    expect(await widthOf(page.locator('.sidebar'))).toBeCloseTo(248, 0);
    const label = page
      .getByRole('navigation', { name: 'Main' })
      .locator('.nav-item__label')
      .first();
    await expect(label).toBeVisible();
    expect(await widthOf(label)).toBeGreaterThan(20);
  });
});
