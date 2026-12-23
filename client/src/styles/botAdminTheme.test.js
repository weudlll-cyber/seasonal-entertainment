// ============================================================
// File:        botAdminTheme.test.js
// Path:        client/src/styles/botAdminTheme.test.js
// Project:     Seasonal Entertainment
// Description: Guards /bot-admin-theme.css (botAdminThemePlugin.js, docs/BOTS.md "Theme for the
//              embedded bot pages"): the generated text holds both token sets and every font
//              face at a stable address, no hashed name, and every component rule sits under
//              html.se-embed; lists have the admin look (no markers) except inside .se-text; and
//              the text pairs of the component layer keep the contrast
//              docs/DESIGN.md asks for (WCAG AA, 4.5:1) in the light and the dark theme. The site
//              has no contrast helper of its own, so the small one below measures from the token
//              values in tokens.css, translucent layers composited over the page colour.
// ============================================================

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { botAdminThemeCss } from '../../botAdminThemePlugin.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const css = botAdminThemeCss();

describe('the generated stylesheet', () => {
  it('holds the light tokens, the dark tokens and the component layer', () => {
    expect(css).toContain(':root {');
    expect(css).toContain(":root[data-theme='dark'] {");
    expect(css).toContain('--color-background: #fbfaf6;');
    expect(css).toContain('--color-background: #0a1233;');
    expect(css).toContain('html.se-embed body');
  });

  it('has every font face of the site at a stable address and no hashed name', () => {
    const faces = readdirSync(path.join(here, '..', 'assets', 'fonts')).filter((f) =>
      f.endsWith('.woff2')
    );
    expect(faces.length).toBeGreaterThan(0);
    for (const face of faces) expect(css).toContain(`url('/bot-admin-theme/fonts/${face}')`);
    expect(css.match(/@font-face \{/g)).toHaveLength(faces.length);
    expect(css).not.toContain('/assets/');
    expect(css).not.toMatch(/-[A-Za-z0-9_]{8}\.(woff2|css|js)/);
  });

  it('puts every component rule under html.se-embed', () => {
    const layer = readFileSync(path.join(here, 'botAdminTheme.css'), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split('}')
      .map((rule) => rule.split('{')[0].trim())
      .filter(Boolean);
    expect(layer.length).toBeGreaterThan(20);
    for (const selectors of layer) {
      // The commas inside :is(...) separate its arguments, not selectors.
      for (const selector of selectors.replace(/\([^)]*\)/g, '()').split(',')) {
        expect(selector.trim()).toMatch(/^html\.se-embed\b/);
      }
    }
  });

  // The browser's default markers must not show on the bot pages' lists, except in running text.
  it('gives lists the admin look and keeps markers only inside .se-text', () => {
    const rule = (selector) =>
      css.match(new RegExp(`${selector.replace(/[\\$()|.]/g, '\\$&')} \\{([^}]*)\\}`))?.[1];
    expect(rule('html.se-embed :is(ul, ol)')).toMatch(/list-style: none;/);
    expect(rule('html.se-embed :is(ul, ol)')).toMatch(/padding: 0;/);
    expect(rule('html.se-embed li')).toMatch(/border-bottom: 1px solid var\(--color-border\);/);
    expect(rule('html.se-embed .se-text ul')).toMatch(/list-style: disc;/);
    expect(rule('html.se-embed .se-text ol')).toMatch(/list-style: decimal;/);
    expect(rule('html.se-embed .se-text li')).toMatch(/border-bottom: 0;/);
  });
});

// --- contrast ---------------------------------------------------------------------------------

const tokens = readFileSync(path.join(here, 'tokens.css'), 'utf8');
const block = (selector) => {
  const start = tokens.indexOf(`${selector} {`);
  return tokens.slice(start, tokens.indexOf('\n}', start));
};
const parse = (text) =>
  Object.fromEntries([...text.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]));
const light = parse(block(':root'));
const THEMES = { light, dark: { ...light, ...parse(block(":root[data-theme='dark']")) } };

// [r, g, b, alpha] of a #rrggbb or rgb(r g b / a%) value; a var(--x) follows the token.
function colour(value, theme) {
  const ref = value.match(/^var\((--[\w-]+)\)$/);
  if (ref) return colour(theme[ref[1]], theme);
  if (value.startsWith('#')) {
    const n = parseInt(value.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const m = value.match(/^rgb\((\d+) (\d+) (\d+)(?: \/ (\d+)%)?\)$/);
  return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4]) / 100];
}
const over = (top, under) => {
  const a = top[3];
  return [0, 1, 2].map((i) => top[i] * a + under[i] * (1 - a)).concat(1);
};
const luminance = ([r, g, b]) => {
  const lin = (c) => ((c /= 255) <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
};
const ratio = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

// text token -> the backgrounds the component layer puts it on (page, card, field, pill, hover,
// glass button); a translucent one is composited over the page colour, as the glow is faint.
const PAIRS = [
  ['--color-text', ['--color-background', '--color-card', '--color-surface', '--color-surface-2']],
  ['--color-text-muted', ['--color-background', '--color-card', '--color-surface-2']],
  ['--color-danger', ['--color-background', '--color-card', '--color-glass', '--color-surface-2']],
  ['--color-success', ['--color-background', '--color-card', '--color-surface-2']],
  ['--color-on-solid', ['--color-solid']],
  ['--color-on-season', ['--color-autumn']],
];

describe.each(Object.entries(THEMES))('contrast in the %s theme', (_name, theme) => {
  const page = colour(theme['--color-background'], theme);
  const flat = (token) => over(colour(`var(${token})`, theme), page);

  it.each(PAIRS.flatMap(([text, grounds]) => grounds.map((ground) => [text, ground])))(
    '%s on %s is 4.5:1 or more',
    (text, ground) => {
      expect(ratio(flat(text), flat(ground))).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('the measure itself can fail: text on its own colour is 1:1', () => {
    expect(ratio(flat('--color-text'), flat('--color-text'))).toBe(1);
  });
});
