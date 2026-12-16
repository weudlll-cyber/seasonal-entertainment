// ============================================================
// File:        frames.js
// Path:        client/e2e/frames.js
// Project:     Seasonal Entertainment
// Description: Browser-test helpers for the embedded chat (docs/EMBED.md): putting an iframe
//              into the page a test is on (the host page of a game site), in view without any
//              scrolling, and telling whether the browser refused to show it (frame-ancestors).
// ============================================================

import { expect } from '@playwright/test';

// Puts an iframe of `src` into the current page, in view in its top-left corner and above the
// page, as a game site shows its chat (box: its CSS size, 40rem high when not given); returns
// its frame once it has loaded. Not appended in the
// flow: the host pages are this site's own, whose body never scrolls (styles/base.css), so the
// frame would sit below the window, and every click in it would first need that body scrolled,
// while the page under it keeps changing with what the other tests do.
export async function frameOf(page, src, box = { height: '40rem' }) {
  await page.evaluate(
    ([url, size]) => {
      const frame = document.createElement('iframe');
      frame.src = url;
      frame.title = 'framed';
      Object.assign(frame.style, { position: 'fixed', top: '0', left: '0', zIndex: '100' }, size);
      document.body.append(frame);
    },
    [src, box]
  );
  const element = page.locator('iframe[title="framed"]').last();
  await expect(element).toBeAttached();
  const frame = await (await element.elementHandle()).contentFrame();
  await frame.waitForLoadState();
  return frame;
}

// A frame the browser refused to show (frame-ancestors). Chromium ends on an error page of its
// own (chrome-error://); Firefox on about:neterror, or its document cannot be asked at all;
// WebKit keeps the address and shows an empty document (no element in the body: every page of
// this site has some).
export async function refused(frame) {
  const url = frame.url();
  if (url.startsWith('chrome-error://') || url.startsWith('about:neterror')) return true;
  const asked = frame.evaluate(() => document.body?.childElementCount ?? 0).catch(() => 0);
  const silent = new Promise((resolve) => setTimeout(() => resolve(0), 3000));
  return (await Promise.race([asked, silent])) === 0;
}
