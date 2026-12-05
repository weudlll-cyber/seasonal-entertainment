// ============================================================
// File:        GameLink.test.jsx
// Path:        client/src/games/GameLink.test.jsx
// Project:     Seasonal Entertainment
// Description: Guards GameLink: a plain anchor (no router, so it renders outside one) to the
//              game's path with exactly one trailing slash, keeping the caller's class, label and
//              title. The pages' own tests (gamesPages, featuredGames) cover each place it is used.
// ============================================================

import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import GameLink, { gameAddress } from './GameLink.jsx';

it('adds the trailing slash once', () => {
  expect(gameAddress('/games/bingo')).toBe('/games/bingo/');
  expect(gameAddress('/games/bingo/')).toBe('/games/bingo/');
});

it("is a plain anchor with the caller's own attributes", () => {
  render(
    <GameLink game={{ path: '/games/bingo' }} className="button" aria-label="Play Bingo" title="Go">
      Play
    </GameLink>
  );
  const link = screen.getByRole('link', { name: 'Play Bingo' });
  expect(link).toHaveAttribute('href', '/games/bingo/');
  expect(link).toHaveClass('button');
  expect(link).toHaveAttribute('title', 'Go');
});
