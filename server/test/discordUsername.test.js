// ============================================================
// File:        discordUsername.test.js
// Path:        server/test/discordUsername.test.js
// Project:     Seasonal Entertainment
// Description: fitUsername (discord/username.js) makes a Discord name fit the site's username
//              rules: a letter or digit first, at least three and at most 24 characters,
//              never "Guest-...".
// ============================================================

import { expect, it } from 'vitest';
import { fitUsername } from '../src/discord/username.js';

it('makes a Discord name fit the site rules', () => {
  expect(fitUsername('_.x')).toBe('memberx');
  expect(fitUsername('Guest-abc')).toBe('member-abc');
  expect(fitUsername('a'.repeat(40))).toHaveLength(24);
});
