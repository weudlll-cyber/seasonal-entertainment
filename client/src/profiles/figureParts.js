// ============================================================
// File:        figureParts.js
// Path:        client/src/profiles/figureParts.js
// Project:     Seasonal Entertainment
// Description: The player figure editor's pickers (FigureEditor.jsx; decided 2026-12-07), in the
//              groups of the kit's figure families: each picker is one field of the kit's
//              figure spec (@seasonal/kit) with the kit's list of parts or colours. Parts are
//              shown as small drawn samples, colours as named swatches. No gender is asked.
// ============================================================

import {
  FIGURE_BEARDS,
  FIGURE_BODIES,
  FIGURE_BOTTOMS,
  FIGURE_CLOTHING,
  FIGURE_EXPRESSIONS,
  FIGURE_GLASSES,
  FIGURE_HAIR_COLOURS,
  FIGURE_HAIRS,
  FIGURE_HEADS,
  FIGURE_HEADWEAR,
  FIGURE_ITEMS,
  FIGURE_PATTERNS,
  FIGURE_SKINS,
  FIGURE_WHEELCHAIRS,
} from '@seasonal/kit';

// view: the sample's view (bust for the head's parts, full for the rest); size: the sample's
// height in pixels; colours: a swatch row.
const part = (field, label, options, view = 'full', size = view === 'bust' ? 40 : 56) => ({
  field,
  label,
  options,
  view,
  size,
});
// Body (slim or broader), Expression and Head (the face's shape) differ too little at the small
// size, a phone included: drawn larger, so each option tells itself apart at a glance (decided
// 2026-12-08; Head by the same rule).
export const LARGE_SAMPLES = { body: 120, expression: 80, head: 80 };
const colour = (field, label, options) => ({ field, label, options, colours: true });

export const FIGURE_GROUPS = [
  {
    title: 'Body',
    pickers: [
      part('body', 'Body', FIGURE_BODIES, 'full', LARGE_SAMPLES.body),
      colour('skin', 'Skin', FIGURE_SKINS),
      part('head', 'Head', FIGURE_HEADS, 'bust', LARGE_SAMPLES.head),
      part('expression', 'Expression', FIGURE_EXPRESSIONS, 'bust', LARGE_SAMPLES.expression),
      part('wheelchair', 'Wheelchair', FIGURE_WHEELCHAIRS),
    ],
  },
  {
    title: 'Clothes',
    pickers: [
      part('pattern', 'Top pattern', FIGURE_PATTERNS),
      colour('topColour', 'Top colour', FIGURE_CLOTHING),
      colour('topSecondColour', 'Top second colour', FIGURE_CLOTHING),
      part('bottom', 'Bottom', FIGURE_BOTTOMS),
      colour('bottomColour', 'Bottom colour', FIGURE_CLOTHING),
    ],
  },
  {
    title: 'Hair',
    pickers: [
      part('hair', 'Hair', FIGURE_HAIRS, 'bust'),
      colour('hairColour', 'Hair colour', FIGURE_HAIR_COLOURS),
      part('beard', 'Beard', FIGURE_BEARDS, 'bust'),
    ],
  },
  {
    title: 'Extras',
    pickers: [
      part('glasses', 'Glasses', FIGURE_GLASSES, 'bust'),
      part('headwear', 'Headwear', FIGURE_HEADWEAR, 'bust'),
      colour('headwearColour', 'Headwear colour', FIGURE_CLOTHING),
      part('item', 'Held item', FIGURE_ITEMS),
    ],
  },
];
