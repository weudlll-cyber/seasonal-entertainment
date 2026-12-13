// ============================================================
// File:        requests.mjs
// Path:        scripts/pictures/requests.mjs
// Project:     Seasonal Entertainment
// Description: Which of a page's /api requests are still open, for the picture run (shoot.mjs):
//              a card is only worth a picture once its data is there. Playwright's
//              "networkidle" fires once per page load and does not see what is asked later, so
//              on a loaded machine whole cards were photographed empty.
// ============================================================

// Far above what a healthy demo needs; a request still open then fails the screen ("not taken").
const LIMIT = 90_000;

// Watch from before the page is opened. Returns a function that waits until every /api request
// seen so far (the page's own and its frames') has been answered or has failed.
export function watchRequests(page) {
  const open = new Set();
  page.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/api/')) open.add(request);
  });
  for (const done of ['requestfinished', 'requestfailed']) {
    page.on(done, (request) => open.delete(request));
  }
  return async () => {
    const end = Date.now() + LIMIT;
    while (open.size > 0) {
      if (Date.now() > end) throw new Error(`no answer from ${[...open][0].url()}`);
      await page.waitForTimeout(250);
    }
  };
}
