# Start page fit: before and after the spacing change (measured 2026-12-09)

Light theme, default 16 px font, every box filled (featured game, Up next, poll, season tiles,
Community, Next call, Fair price), a member for "signed in". Method as `reports/fit-check` on
`measure/fit-check`: overflow of `.shell__main` (`scrollHeight - clientHeight`, 0 means it fits).
**Spare px** = how many px lower the window could be, at the same width, before the page starts
to scroll (bisection on the height). Browser zoom 125 % of a 1280x720 window is a CSS viewport of
1024x576 at devicePixelRatio 1.25. The 8 random windows are seeded (same windows on every run),
between 1024x600 and 2560x1440.

## Result

Only one window does not fit: the 125 % zoom window (1024x576, below the 1024x600 floor of the
goal). Every other window fits, signed in and signed out.

| Window (CSS px @ dpr) | Start page | Before: overflow px | After: overflow px | After: spare px | Fits |
| --- | --- | ---: | ---: | ---: | --- |
| 1024x600@1.5 | signed out | 181 | 0 | 2 | yes |
| 1024x600@1.5 | signed in | 177 | 0 | 6 | yes |
| 1280x630@1.5 | signed out | 19 | 0 | 83 | yes |
| 1280x630@1.5 | signed in | 28 | 0 | 66 | yes |
| 1279x663@1.5 | signed out | 0 (spare 12) | 0 | 116 | yes |
| 1279x663@1.5 | signed in | 0 (spare 2) | 0 | 99 | yes |
| 1280x720 | signed out | 0 (spare 69) | 0 | 173 | yes |
| 1280x720 | signed in | 0 (spare 59) | 0 | 156 | yes |
| 1366x768 | signed out | 0 (spare 131) | 0 | 233 | yes |
| 1366x768 | signed in | 0 (spare 123) | 0 | 218 | yes |
| 1920x1080 | signed out | 0 (spare 470) | 0 | 584 | yes |
| 1920x1080 | signed in | 0 (spare 468) | 0 | 574 | yes |
| 1280x720 zoom 125% (1024x576@1.25) | signed out | 205 | 22 | - | **no** |
| 1280x720 zoom 125% (1024x576@1.25) | signed in | 201 | 18 | - | **no** |
| random 1053x1017 | signed out | 0 (spare 232) | 0 | 417 | yes |
| random 1053x1017 | signed in | 0 (spare 237) | 0 | 421 | yes |
| random 1740x905 | signed out | 0 (spare 295) | 0 | 409 | yes |
| random 1740x905 | signed in | 0 (spare 293) | 0 | 399 | yes |
| random 2224x977 | signed out | 0 (spare 367) | 0 | 481 | yes |
| random 2224x977 | signed in | 0 (spare 365) | 0 | 471 | yes |
| random 1231x1004 | signed out | 0 (spare 358) | 0 | 460 | yes |
| random 1231x1004 | signed in | 0 (spare 347) | 0 | 443 | yes |
| random 1547x1299 | signed out | 0 (spare 691) | 0 | 805 | yes |
| random 1547x1299 | signed in | 0 (spare 687) | 0 | 793 | yes |
| random 1089x1022 | signed out | 0 (spare 295) | 0 | 416 | yes |
| random 1089x1022 | signed in | 0 (spare 299) | 0 | 424 | yes |
| random 1274x793 | signed out | 0 (spare 143) | 0 | 246 | yes |
| random 1274x793 | signed in | 0 (spare 132) | 0 | 229 | yes |
| random 1387x690 | signed out | 0 (spare 65) | 0 | 177 | yes |
| random 1387x690 | signed in | 0 (spare 58) | 0 | 163 | yes |

## The window that does not fit

**1280x720 at 125 % zoom (1024x576): 22 px over signed out, 18 px signed in, at the clamp
minimums.** The element that sets the height is the bottom row of cards, and in it the **Fair
price & charts** card: its text wraps to about 11 lines in a column about 168 px wide (the sidebar
takes 248 px of the 1024; the card also keeps clear of the chat button on its right). Its content
(title, text, the "Information only" notice with the Disclaimer link) is 217 px tall at this width.
Spacing alone cannot make it fit; nothing was shortened or hidden. What could change is for the
owner to decide (for example the notice's wording, the Fair card's width, or the sidebar's width at
this size).

## Spacing, as functions of the window (`LandingPage.css`, `.home`)

No media query, no scaling. Two lengths: `--home-room-h = clamp(0px, 100vh - 600px, 120px)` and
`--home-room-w = clamp(0px, 100vw - 1024px, 256px)`, used in straight lines:

| Spacing | At 1024x600 and below | From 1280x720 up (as before) | Formula |
| --- | --- | --- | --- |
| page padding, top and bottom; box padding, top and bottom | 6px | 16px | `0.375rem + room-h * 0.0833333` |
| page and box padding, sides | 12px | 24px | `0.75rem + room-w * 0.046875` |
| gap between rows; gap inside a box | 4px | 8px | `0.25rem + room-h * 0.0333333` |
| gap inside the Fair price box | 6px | 12px | `1.5 * the gap above` |
| price tiles' padding, top and bottom | 6px | 18px | `0.375rem + room-h * 0.1` |

The stacked layout below 1000px wide keeps the reference values (`--home-room-*` fixed at their
maximum there). The banner already follows the window (`height: clamp(96px, 15vh, 160px)`, its
lettering `min(..., 7vh)`); its minimum is the height of its content, so it was not lowered.

## Noticed, left alone

- At 1024x600 the banner's content is taller than its 96 px box (the greeting and "New here? Start
  here" wrap to two lines), so the top of the lettering and the second greeting line are cut
  (`1024x600` screenshots). It was so before this change; spacing cannot fix it (it needs a
  taller banner or smaller text).
- "Up next" and its "All events" link overlap at 1024x600 (a narrow column): also as before.

Files: `start-<signed-in|signed-out>-<window>.png` for the seven named windows (the zoom window is
`1280x720_zoom_125_`).
