// ============================================================
// File:        botAdminTheme.spec.js
// Path:        client/e2e/botAdminTheme.spec.js
// Project:     Seasonal Entertainment
// Description: /bot-admin-theme.css in the production build (client/botAdminThemePlugin.js,
//              docs/BOTS.md "Theme for the embedded bot pages"): served at the fixed address
//              with Cache-Control: no-cache, both token sets and every font at a stable address
//              inside it (and each of those fonts answers), and in a real browser a page that
//              links it and carries html.se-embed gets the site's colours in both themes.
// ============================================================

import { expect, test } from '@playwright/test';

test('the stylesheet answers at its fixed address, checked on every use', async ({ request }) => {
  const res = await request.get('/bot-admin-theme.css');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toContain('text/css');
  expect(res.headers()['cache-control']).toBe('no-cache');
  const css = await res.text();
  expect(css).toContain(':root {');
  expect(css).toContain(":root[data-theme='dark'] {");
  expect(css).toContain('html.se-embed');
  expect(css).not.toContain('/assets/');
});

test('every font it names answers at its stable address', async ({ request }) => {
  const css = await (await request.get('/bot-admin-theme.css')).text();
  const urls = [...css.matchAll(/url\('(\/bot-admin-theme\/fonts\/[^']+\.woff2)'\)/g)].map(
    (m) => m[1]
  );
  expect(urls).toHaveLength(5);
  for (const url of urls) {
    const font = await request.get(url);
    expect(font.status(), url).toBe(200);
    expect(font.headers()['content-type']).toContain('font/woff2');
  }
});

// The text colour a token set names in the served stylesheet, as a browser reports it: the set
// opens with `selector {`, and its --color-text is a six-digit hex.
function textColour(css, selector) {
  const hex = css.match(new RegExp(`${selector} \\{[^}]*?--color-text: #([0-9a-f]{6});`))[1];
  const [r, g, b] = [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgb(${r}, ${g}, ${b})`;
}

test('a page that links it gets the site look in light and in dark', async ({ page, request }) => {
  const css = await (await request.get('/bot-admin-theme.css')).text();
  await page.goto('/bot-admin-theme.css');
  await page.setContent(
    '<!doctype html><html class="se-embed" data-theme="light"><head>' +
      '<link rel="stylesheet" href="/bot-admin-theme.css"></head>' +
      '<body><h1>Bot</h1><button>Go</button></body></html>'
  );
  const look = () =>
    page.evaluate(() => ({
      text: getComputedStyle(document.body).color,
      font: getComputedStyle(document.body).fontFamily,
      button: getComputedStyle(document.querySelector('button')).borderRadius,
    }));
  await expect.poll(async () => (await look()).text).toBe(textColour(css, ':root'));
  expect((await look()).font).toContain('Luxora Grotesk');
  expect((await look()).button).toBe('999px');
  await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
  await expect
    .poll(async () => (await look()).text)
    .toBe(textColour(css, ":root\\[data-theme='dark'\\]"));
});
