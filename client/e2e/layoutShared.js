// ============================================================
// File:        layoutShared.js
// Path:        client/e2e/layoutShared.js
// Project:     Seasonal Entertainment
// Description: What the layout specs share (layout.spec.js, layoutMenus.spec.js): the pages the
//              shell is checked on, the desktop window every spec that walks the shell uses, the
//              window sizes that are shorter than the usual desktop ones, the two regular phone
//              windows (PHONES, also read by the account, composer and profile phone specs), and
//              the two measures: the window does not scroll, the sidebar's panel does
//              not scroll. Split out of layout.spec.js (decided 2026-12-09, the 400-line rule).
// ============================================================

// The two regular phone windows (width, height) the phone specs walk through.
export const PHONES = [
  [360, 740],
  [390, 844],
];
// The window of the specs that walk the desktop shell (sidebar, no header menu): in the iPhone
// project they get a desktop-wide window, the touch and WebKit engine stay.
export const DESKTOP_VIEWPORT = { width: 1280, height: 720 };

// [name, path, has the chat button]: everywhere except /chat and the admin area.
export const PAGES = [
  ['Home', '/', true],
  ['Games', '/games', true],
  ['Events', '/events', true],
  ['Info index', '/info', true],
  ['Chat', '/chat', false],
  ['Calls', '/calls', true],
  ['Account', '/account', true],
  ['Admin users', '/admin/users', false],
];

// The window does not scroll, and nothing is cut off at the window's edge either: html, body
// and #root clip overflow, so their content must fit too (only the main column scrolls).
export const windowFits = (page) =>
  page.evaluate(() =>
    [document.scrollingElement, document.body, document.getElementById('root')].every(
      (element) => element.scrollHeight <= window.innerHeight
    )
  );
// The home page as it is: whether its column scrolls, any box whose own content (not its faint
// logo part, which overflows on purpose) reaches past its edge, and anything a visitor sees in a
// box that lies under the floating chat button.

// The sidebar's panel scrolls when its links do not fit its height.
export const sidebarScrolls = (page) =>
  page.evaluate(() => {
    const panel = document.querySelector('.sidebar__panel');
    return panel.scrollHeight > panel.clientHeight;
  });

// Shorter and narrower windows seen on 2026-11-01 (a 1500 x 940 window at 125 % display
// scaling leaves about 1200 x 650 for the page): Home has every box whole (no label cut at the
// top, only whole "Up next" entries), no price under its mark, and the admin's sidebar fits
// without scrolling. Below 1280 x 720 the fullest home may scroll its column instead (then
// something can pass under the chat button while scrolling).
export const SHORT = [
  [1200, 650],
  [1366, 768],
  [1500, 940],
];
