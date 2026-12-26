// ============================================================
// File:        reorder.js
// Path:        client/src/admin/reorder.js
// Project:     Seasonal Entertainment
// Description: The new order of a list after one entry moves a step, as the admin pages send it
//              to the server's reorder routes (info pages, sticker packs, Discord steps).
// ============================================================

// ids with the entries at `index` and `index + delta` swapped (a copy; ids is left alone).
export function swapped(ids, index, delta) {
  const next = [...ids];
  [next[index], next[index + delta]] = [next[index + delta], next[index]];
  return next;
}
