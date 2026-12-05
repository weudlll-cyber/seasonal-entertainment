// ============================================================
// File:        gameLinks.spec.js
// Path:        client/e2e/gameLinks.spec.js
// Project:     Seasonal Entertainment
// Description: The links to a game in a real browser (fix/game-links, 2026-12-05): "Play" on the
//              games page and on the home page's featured card, and "Open" on a "Coming soon"
//              card (as admin), each load the game's own address, with its trailing slash, as a
//              full page load (a document request), not a route inside the single-page app, which
//              showed "Page not found". The games are two fake ones made through the admin API and
//              removed afterwards; the run has no game server behind /games/, so the document
//              request is answered with a stub page.
// ============================================================

import { expect, request as newRequest, test } from '@playwright/test';
import { ADMIN_STATE } from './adminState.js';

const PLAY = { name: 'Links e2e play', path: '/games/links-e2e-play', status: 'available' };
const SOON = { name: 'Links e2e soon', path: '/games/links-e2e-soon', status: 'coming_soon' };

test.use({ storageState: ADMIN_STATE });

test('Play and Open load the game with a full page load', async ({ page, baseURL }) => {
  test.setTimeout(90_000);
  const admin = await newRequest.newContext({
    baseURL,
    storageState: ADMIN_STATE,
    extraHTTPHeaders: { Origin: baseURL },
  });
  const ids = [];
  for (const game of [PLAY, SOON]) {
    const created = await admin.post('/api/admin/games', {
      data: {
        name: game.name,
        description: 'A fake game for the link check.',
        image: 'summer',
        status: game.status,
        path: game.path,
        visibility: 'everyone',
      },
    });
    expect(created.status()).toBe(201);
    ids.push((await created.json()).game.id);
  }
  try {
    // Document requests to the games' addresses, as nginx would send them to a game.
    const documents = [];
    await page.route(/\/games\/links-e2e-[a-z]+\/?$/, (route) => {
      const request = route.request();
      if (request.resourceType() !== 'document') return route.continue();
      documents.push(new URL(request.url()).pathname);
      return route.fulfill({
        contentType: 'text/html',
        body: '<title>Stub game</title><p>Stub game</p>',
      });
    });
    const arrives = async (address, click) => {
      await click();
      await expect(page.getByText('Stub game')).toBeVisible();
      expect(new URL(page.url()).pathname).toBe(address);
      expect(documents.at(-1)).toBe(address);
    };

    await page.goto('/games');
    const card = (name) => page.getByRole('listitem').filter({ hasText: name });
    await arrives(`${PLAY.path}/`, () =>
      card(PLAY.name)
        .getByRole('link', { name: `Play ${PLAY.name}` })
        .click()
    );
    await page.goto('/games');
    await arrives(`${SOON.path}/`, () =>
      card(SOON.name)
        .getByRole('link', { name: `Open ${SOON.name}` })
        .click()
    );

    // The home page's featured card: pick the game by its dot, then its "Play" or "Open".
    for (const [game, link] of [
      [PLAY, `Play ${PLAY.name}`],
      [SOON, `Open ${SOON.name}`],
    ]) {
      await page.goto('/');
      const box = page.getByRole('region', { name: 'Featured game' });
      await box.getByRole('button', { name: `Show ${game.name}` }).click();
      await arrives(`${game.path}/`, () => box.getByRole('link', { name: link }).click());
    }
  } finally {
    for (const id of ids) await admin.delete(`/api/admin/games/${id}`);
    await admin.dispose();
  }
});
