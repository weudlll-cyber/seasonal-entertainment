// ============================================================
// File:        candidates.mjs
// Path:        scripts/pictures/candidates.mjs
// Project:     Seasonal Entertainment
// Description: Runs inside the page (shoot.mjs, page.evaluate): names text or controls lying
//              under other ones, cut text and boxes that scroll, as findings for
//              the person looking at the picture and for the comparison between runs
//              (findings.mjs). Text that ends in its own ellipsis or line clamp, text inside a
//              box that scrolls sideways and the two listed scrolling lists are not findings:
//              each says where it stops. Anything else it cannot tell from a fault, so what
//              counts is a finding the last run did not have.
// ============================================================

/* global document, getComputedStyle, innerWidth, innerHeight */

// Self-contained: the function is sent to the browser as source.
export function findCandidates() {
  const CONTROL = 'button, a[href], input, select, textarea';
  // Layers meant to lie over the page: dialogs, the chat drawer, the phone's menu.
  const LAYER = '[role="dialog"], [aria-modal="true"], .sidebar__panel';
  const found = [];
  // Stable across runs: the first class of up to four boxes (modifiers come after it), no
  // position among siblings, so like rows share one name.
  const nameOf = (el) => {
    const parts = [];
    for (let at = el; at && at !== document.body && parts.length < 4; at = at.parentElement) {
      if (at.dataset.testid) parts.unshift(`[data-testid=${at.dataset.testid}]`);
      else if (at === el) parts.unshift(`${at.tagName.toLowerCase()}.${at.classList[0] ?? ''}`);
      else if (at.classList[0]) parts.unshift(`${at.tagName.toLowerCase()}.${at.classList[0]}`);
    }
    return parts.join(' > ').replace(/\.(?=$| )/g, '');
  };
  // Lists meant to scroll sideways, each with its reason (decided 2026-12-16): the chat's room
  // tabs are a strip that scrolls on a narrow screen, and the fair-price table scrolls inside its
  // own box rather than push the page wider.
  const WANTED_SCROLL = '.chat-rooms, .fair-table__scroll';
  // Lists meant to scroll in a low box (DESIGN.md "Community", ChatLow.css): Community and a
  // game's docked chat strip show the newest messages and scroll for the rest, however low the box
  // is (the strip's is two or three lines). A list with no such rule in a sliver stays a finding.
  const WANTED_LOW_LIST = '.home__messages, .chat-low-messages';
  const inSideScroller = (el) => {
    for (let at = el.parentElement; at && at !== document.body; at = at.parentElement) {
      if (['auto', 'scroll'].includes(getComputedStyle(at).overflowX)) return true;
    }
    return false;
  };
  const hasText = (el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
  const isContent = (el) => hasText(el) || el.matches(`${CONTROL}, img, svg[role="img"]`);
  // What a box paints as a whole: a picture, a field, a background or a border.
  const paintsBox = (el) => {
    const { backgroundColor, backgroundImage, borderTopWidth } = getComputedStyle(el);
    return (
      el.matches('img, svg, input, textarea') ||
      backgroundImage !== 'none' ||
      !/^(transparent|rgba\(.*, 0\))$/.test(backgroundColor) ||
      parseFloat(borderTopWidth) > 0
    );
  };
  // The part of a rectangle the window and every clipping box from the element up show.
  const shown = (el, rect) => {
    let { left, top, right, bottom } = rect;
    for (let at = el; at; at = at.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(at);
      if (overflowX === 'visible' && overflowY === 'visible') continue;
      const box = at.getBoundingClientRect();
      left = Math.max(left, box.left);
      top = Math.max(top, box.top);
      right = Math.min(right, box.right);
      bottom = Math.min(bottom, box.bottom);
    }
    return {
      left: Math.max(left, 0),
      top: Math.max(top, 0),
      right: Math.min(right, innerWidth),
      bottom: Math.min(bottom, innerHeight),
    };
  };
  // Where an element is seen: its box if it paints one, else its lines of text and pictures (a
  // link's invisible tap area around its words is not seen).
  const seen = (el) => {
    if (paintsBox(el)) return [...el.getClientRects()].map((rect) => shown(el, rect));
    const rects = [];
    for (const child of el.childNodes) {
      if (child.nodeType === 1) rects.push(...seen(child));
      else if (child.nodeType === 3 && child.textContent.trim()) {
        const range = document.createRange();
        range.selectNodeContents(child);
        rects.push(...[...range.getClientRects()].map((rect) => shown(el, rect)));
      }
    }
    return rects;
  };
  const holds = ({ left, top, right, bottom }, x, y) =>
    x >= left && x <= right && y >= top && y <= bottom;
  // What is seen lying over this element, asked at the middle and just inside the four edges of
  // each of its seen parts. A layer over the page is meant to cover it, except what floats there
  // itself (position fixed).
  const covering = (el) => {
    for (const { left, top, right, bottom } of seen(el)) {
      if (right - left < 6 || bottom - top < 6) continue;
      const x = (left + right) / 2;
      const y = (top + bottom) / 2;
      const points = [
        [x, y],
        [left + 2, y],
        [right - 2, y],
        [x, top + 2],
        [x, bottom - 2],
      ];
      for (const [px, py] of points) {
        const hit = document.elementFromPoint(px, py);
        if (!hit || el.contains(hit) || hit.contains(el)) continue;
        // The menu's backdrop covers everything on purpose.
        if (hit.matches('.sidebar__backdrop')) continue;
        const over = hit.closest(CONTROL) ?? hit;
        const layer = hit.closest(LAYER);
        if (layer && !layer.contains(el) && getComputedStyle(el).position !== 'fixed') continue;
        if (getComputedStyle(hit).opacity === '0') continue;
        if (seen(over).some((rect) => holds(rect, px, py))) return over;
      }
    }
    return null;
  };
  for (const el of document.querySelectorAll('body *')) {
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden') continue;
    const wide = el.scrollWidth - el.clientWidth;
    const high = el.scrollHeight - el.clientHeight;
    const ownText = hasText(el);
    const text = el.textContent.trim().slice(0, 60);
    const add = (kind, what, by) => found.push({ kind, what, element: nameOf(el), by, text });
    const px = (value) => `${Math.round(value)}px`;
    // Text its own rule ends with an ellipsis or a line clamp is not cut by accident: the rule
    // says where it stops (decided 2026-12-16; before, every such line was a finding each night).
    const ends = style.textOverflow === 'ellipsis' || (style.webkitLineClamp ?? 'none') !== 'none';
    if (ownText && !ends && style.overflowX !== 'visible' && wide > 1) {
      add('cut', 'at the side', px(wide));
    }
    if (ownText && !ends && style.overflowY === 'hidden' && high > 2) {
      add('cut', 'below', px(high));
    }
    // Past the window inside a box that scrolls sideways is reached by scrolling, not cut.
    if (ownText && box.right > innerWidth + 1 && !inSideScroller(el)) {
      add('cut', 'past the window', px(box.right - innerWidth));
    }
    if (['auto', 'scroll'].includes(style.overflowX) && wide > 1 && !el.matches(WANTED_SCROLL)) {
      add('scroll', 'sideways', px(wide));
    }
    const scrolls = ['auto', 'scroll'].includes(style.overflowY);
    if (scrolls && high > 1 && el.clientHeight < 90 && !el.matches(WANTED_LOW_LIST)) {
      add('scroll', 'in a sliver', px(el.clientHeight));
    }
    // A control's own parts are the control.
    if (isContent(el) && !el.parentElement.closest(CONTROL) && style.pointerEvents !== 'none') {
      const over = covering(el);
      if (over) add('overlap', 'covered', `under ${nameOf(over)}`);
    }
  }
  return found;
}
