// ============================================================
// File:        candidates.mjs
// Path:        scripts/pictures/candidates.mjs
// Project:     Seasonal Entertainment
// Description: Runs inside the page (shoot.mjs, page.evaluate): names text that is cut and boxes
//              that scroll or reach past the window, as hints for the person looking at the
//              picture. It cannot tell intent: an ellipsis or a scrolling list may be wanted.
// ============================================================

/* global document, getComputedStyle, innerWidth */

// Self-contained: the function is sent to the browser as source.
export function findCandidates() {
  const found = [];
  const name = (el) =>
    `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`.replace(/\.$/, '');
  for (const el of document.querySelectorAll('body *')) {
    const box = el.getBoundingClientRect();
    if (box.width < 2 || box.height < 2) continue;
    const style = getComputedStyle(el);
    if (style.visibility === 'hidden') continue;
    const wide = el.scrollWidth - el.clientWidth;
    const high = el.scrollHeight - el.clientHeight;
    const ownText = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    const text = el.textContent.trim().slice(0, 60);
    const add = (kind, by) => found.push({ kind, element: name(el), by: Math.round(by), text });
    if (ownText && style.overflowX !== 'visible' && wide > 1) add('text cut at the side', wide);
    if (ownText && style.overflowY === 'hidden' && high > 2) add('text cut below', high);
    if (['auto', 'scroll'].includes(style.overflowX) && wide > 1) add('scrolls sideways', wide);
    if (['auto', 'scroll'].includes(style.overflowY) && high > 1 && el.clientHeight < 90) {
      add('scrolls in a sliver', el.clientHeight);
    }
    if (ownText && box.right > innerWidth + 1) add('past the window', box.right - innerWidth);
  }
  return found;
}
