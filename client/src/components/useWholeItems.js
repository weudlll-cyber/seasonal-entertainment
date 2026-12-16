// ============================================================
// File:        useWholeItems.js
// Path:        client/src/components/useWholeItems.js
// Project:     Seasonal Entertainment
// Description: How many items of a list fit wholly into the list's own height, kept up to date
//              as the list is resized (a ResizeObserver). For a box of fixed height that must
//              never show an item cut in half: home's "Up next" (homeCards.jsx) hides the items
//              from this count on, its Community box (CommunityCard.jsx, fromEnd) the oldest
//              messages beyond the count from the newest (docs/DESIGN.md, "Home"); so does the
//              low chat of a game's strip (chat/LowMessageList.jsx).
// ============================================================

import { useLayoutEffect, useState } from 'react';

// The number of leading items whose bottom is inside the list's bottom; all when none overflow.
export function wholeItemCount(listBottom, itemBottoms) {
  const first = itemBottoms.findIndex((bottom) => bottom > listBottom + 0.5);
  return first === -1 ? itemBottoms.length : first;
}

// The number of trailing items whose heights, with the gaps between them, fit the height. From
// their sizes, not their places: a hidden item may then stand anywhere.
export function wholeCountFromEnd(height, itemHeights, gap) {
  let used = -gap;
  let count = 0;
  for (let index = itemHeights.length - 1; index >= 0; index -= 1) {
    used += itemHeights[index] + gap;
    if (used > height + 0.5) break;
    count += 1;
  }
  return count;
}

// listRef: the list element; itemCount: how many items it renders. fromEnd: the newest are the
// last, so the count is of the trailing items that fit the list's height. version: any
// value that changes when other items are rendered in the same number. Measured again when the
// list or an item changes size. Without layout (no ResizeObserver: tests) every item counts.
/**
 * @param {any} listRef
 * @param {number} itemCount
 * @param {{ fromEnd?: boolean, version?: any }} [options]
 */
export function useWholeItems(listRef, itemCount, { fromEnd = false, version } = {}) {
  const [whole, setWhole] = useState(itemCount);
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === 'undefined') {
      setWhole(itemCount);
      return undefined;
    }
    const measure = () => {
      const box = list.getBoundingClientRect();
      const items = [...list.children].map((item) => item.getBoundingClientRect());
      setWhole(
        fromEnd
          ? wholeCountFromEnd(
              box.height,
              items.map((item) => item.height),
              parseFloat(getComputedStyle(list).rowGap) || 0
            )
          : wholeItemCount(
              box.bottom,
              items.map((item) => item.bottom)
            )
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    for (const element of [list, ...list.children]) observer.observe(element);
    return () => observer.disconnect();
  }, [listRef, itemCount, fromEnd, version]);
  return whole;
}
