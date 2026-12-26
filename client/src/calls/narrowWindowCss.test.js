// ============================================================
// File:        narrowWindowCss.test.js
// Path:        client/src/calls/narrowWindowCss.test.js
// Project:     Seasonal Entertainment
// Description: The call page's narrow-window limit is typed in the hook (useNarrowWindow.js) and
//              in two stylesheets (CSS cannot read a constant): this test fails when one of the
//              three is changed without the others.
// ============================================================

import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { NARROW_WINDOW_QUERY } from './useNarrowWindow.js';

it.each(['callPage.css', 'callOpenGames.css'])("%s switches at the hook's limit", (file) => {
  const css = readFileSync(new URL(file, import.meta.url), 'utf8');
  expect(css).toContain(`@media ${NARROW_WINDOW_QUERY} {`);
});
