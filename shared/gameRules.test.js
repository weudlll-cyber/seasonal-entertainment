// ============================================================
// File:        gameRules.test.js
// Path:        shared/gameRules.test.js
// Project:     Seasonal Entertainment
// Description: Guards the game card's path (gameRules.js): the slug of a card's path and the
//              path of a slug are each other's inverse, and a path with a trailing slash, a
//              deeper path or another prefix is no card.
// ============================================================

import { expect, it } from 'vitest';
import { gameCardPath, gameSlugOfPath } from './gameRules.js';

it('turns a slug into its card path and back', () => {
  expect(gameCardPath('race')).toBe('/games/race');
  expect(gameSlugOfPath('/games/race')).toBe('race');
  expect(gameSlugOfPath(gameCardPath('open-rounds-test'))).toBe('open-rounds-test');
});

it.each([
  '/games/race/',
  '/games/race/x',
  '/game/race',
  '/games/',
  '/games/-race',
  null,
  undefined,
])('knows no slug in %s', (path) => {
  expect(gameSlugOfPath(path)).toBeNull();
});
