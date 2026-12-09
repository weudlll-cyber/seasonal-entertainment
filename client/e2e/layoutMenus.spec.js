// ============================================================
// File:        layoutMenus.spec.js
// Path:        client/e2e/layoutMenus.spec.js
// Project:     Seasonal Entertainment
// Description: The app shell's menus in a real browser (docs/DESIGN.md): the full staff menu with
//              "Manage events" set up, for an admin and for an organiser (Site banner), light and
//              dark, fits without a scrollbar at the short sizes, at 1915 x 913, 1920 x 1080,
//              1680 x 900, 2560 x 1080 and at 1277 x 609 (a 1915 x 913 window at 150 % zoom;
//              2026-11-02); at 390 x 844 (phone) the window does not scroll, a top bar shows, and
//              the navigation drawer opens and closes (close button, Escape, following a link),
//              with focus going in and back; the chat drawer opens full width and closes. Split out
//              of layout.spec.js (decided 2026-12-09, the 400-line rule).
// ============================================================

import { expect, test } from '@playwright/test';
import { ADMIN_STATE } from './adminState.js';
import { PAGES, SHORT, sidebarScrolls, windowFits } from './layoutShared.js';

// Signed in as the run's admin, so Account and Admin are reachable too.
test.use({ storageState: ADMIN_STATE });

// The fullest staff menu: the event bot's admin page set up (features.botAdmin) and the role
// given, both only in this page's session answer (the pages check again; here only the menu
// counts).
async function staffMenu(page, role) {
  await page.route('**/api/auth/session', async (route) => {
    const answer = await (await route.fetch()).json();
    answer.user.role = role;
    answer.features = { ...answer.features, botAdmin: true };
    await route.fulfill({ json: answer });
  });
}
// Every window the menu was seen in (2026-11-02): the short ones above, wide ones, and the
// owner's 1915 x 913 window at 150 % browser zoom, which leaves 1277 x 609 CSS pixels.
const MENU_SIZES = [...SHORT, [1915, 913], [1920, 1080], [1680, 900], [2560, 1080], [1277, 609]];
for (const [width, height] of MENU_SIZES) {
  for (const role of ['admin', 'organiser']) {
    for (const colorScheme of ['light', 'dark']) {
      test(`${width} x ${height}: the ${role}'s full menu fits without a scrollbar (${colorScheme})`, async ({
        page,
      }) => {
        await page.setViewportSize({ width, height });
        await page.emulateMedia({ colorScheme });
        await staffMenu(page, role);
        await page.goto('/');
        const nav = page.getByRole('navigation', { name: 'Main' });
        await expect(nav.getByRole('link', { name: 'Manage events' })).toBeVisible();
        await expect(
          nav.getByRole('link', { name: role === 'admin' ? 'Admin' : 'Site banner' })
        ).toBeVisible();
        await page.waitForLoadState('networkidle');
        expect(await sidebarScrolls(page)).toBe(false);
      });
    }
  }
}

test.describe('390 x 844 (phone)', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('no window scroll; the navigation drawer opens and closes', async ({ page }) => {
    for (const [, path] of PAGES) {
      await page.goto(path);
      await page.waitForLoadState('networkidle');
      expect(await windowFits(page), path).toBe(true);
    }
    await page.goto('/games');
    const menu = page.getByRole('button', { name: 'Open menu' });
    const nav = page.getByRole('navigation', { name: 'Main' });
    await expect(nav).toBeHidden();

    await menu.click();
    await expect(nav).toBeVisible();
    await expect(page.getByRole('button', { name: 'Close menu' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(nav).toBeHidden();
    await expect(menu).toBeFocused();

    await menu.click();
    await page.getByRole('button', { name: 'Close menu' }).click();
    await expect(nav).toBeHidden();

    await menu.click();
    await nav.getByRole('link', { name: 'Events' }).click();
    await expect(page.getByRole('heading', { name: 'Events', level: 1 })).toBeVisible();
    await expect(nav).toBeHidden();
  });

  test('the chat drawer opens full width and closes', async ({ page }) => {
    await page.goto('/games');
    const button = page.getByRole('button', { name: /^Chat(:|$)/ });
    await button.click();
    const drawer = page.getByRole('dialog', { name: 'Chat' });
    await expect(drawer).toBeVisible();
    expect((await drawer.boundingBox()).width).toBe(390);
    expect(await windowFits(page)).toBe(true);
    await drawer.getByRole('button', { name: 'Close chat' }).click();
    await expect(drawer).toBeHidden();
    await expect(button).toBeFocused();
  });
});
