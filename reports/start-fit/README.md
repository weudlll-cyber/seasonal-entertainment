# Start page fit, 2026-12-10

Screenshots of the start page, signed in and signed out, light theme, every box filled, taken
after the icons-only menu (decided 2026-12-10). Overflow is the scroll height of the page column
minus its height; spare is how many px the window could lose before it overflows.

Left menu: icons only from 760 px up to (not including) 75rem (1200 px at a 16 px root font,
`@media (min-width: 760px) and (width < 75rem)`, a 6rem column); the full 248 px menu from 75rem.
Below 760 px the site's narrow layout is unchanged.

| Window (CSS px @ dpr) | Start page | Menu | Overflow px | Spare px | Fits | Before this step: overflow / spare |
| --- | --- | --- | ---: | ---: | --- | --- |
| 1024x600@1.5 | signed out | icons | 0 | 50 | yes | 0 / 2 |
| 1024x600@1.5 | signed in | icons | 0 | 28 | yes | 0 / 6 |
| 1280x630@1.5 | signed out | full | 0 | 70 | yes | 0 / 83 |
| 1280x630@1.5 | signed in | full | 0 | 66 | yes | 0 / 66 |
| 1279x663@1.5 | signed out | full | 0 | 104 | yes | 0 / 116 |
| 1279x663@1.5 | signed in | full | 0 | 99 | yes | 0 / 99 |
| 1280x720 | signed out | full | 0 | 160 | yes | 0 / 173 |
| 1280x720 | signed in | full | 0 | 156 | yes | 0 / 156 |
| 1366x768 | signed out | full | 0 | 233 | yes | 0 / 233 |
| 1366x768 | signed in | full | 0 | 218 | yes | 0 / 218 |
| 1920x1080 | signed out | full | 0 | 584 | yes | 0 / 584 |
| 1920x1080 | signed in | full | 0 | 574 | yes | 0 / 574 |
| 1280x720 at 125 % (1024x576@1.25) | signed out | icons | 0 | 26 | yes | 22 / - |
| 1280x720 at 125 % (1024x576@1.25) | signed in | icons | 0 | 4 | yes | 18 / - |
| random 1053x1017 | signed out | icons | 0 | 465 | yes | 0 / 417 |
| random 1053x1017 | signed in | icons | 0 | 456 | yes | 0 / 421 |
| random 1740x905 | signed out | full | 0 | 409 | yes | 0 / 409 |
| random 1740x905 | signed in | full | 0 | 399 | yes | 0 / 399 |
| random 2224x977 | signed out | full | 0 | 481 | yes | 0 / 481 |
| random 2224x977 | signed in | full | 0 | 471 | yes | 0 / 471 |
| random 1231x1004 | signed out | full | 0 | 449 | yes | 0 / 460 |
| random 1231x1004 | signed in | full | 0 | 306 | yes | 0 / 443 |
| random 1547x1299 | signed out | full | 0 | 805 | yes | 0 / 805 |
| random 1547x1299 | signed in | full | 0 | 793 | yes | 0 / 793 |
| random 1089x1022 | signed out | icons | 0 | 468 | yes | 0 / 416 |
| random 1089x1022 | signed in | icons | 0 | 459 | yes | 0 / 424 |
| random 1274x793 | signed out | full | 0 | 234 | yes | 0 / 246 |
| random 1274x793 | signed in | full | 0 | 229 | yes | 0 / 229 |
| random 1387x690 | signed out | full | 0 | 177 | yes | 0 / 177 |
| random 1387x690 | signed in | full | 0 | 163 | yes | 0 / 163 |

By eye, no box is cut, overlapped or shortened (no ellipsis, nothing under the round chat
button, the notice and the Disclaimer link whole). 1280x720 at 125 % is below the agreed
1024x600; it fits with 4 px spare signed in and was left as it is.

## Still limited

- A guest's icon list in the left menu scrolls by 75 px at 1024x600 (99 px at 1024x576); a
  member's does not at 1024x600. The footer links and the account card stay fixed and visible.
- Text is no longer clamped: a very long game description (the form allows 300 characters), poll
  question or call title makes the page column scroll a little instead of cutting the text.
  The tallest-box browser test (everything at its limit) scrolls by about 7 px at 1280x720.
