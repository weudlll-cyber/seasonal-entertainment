<!--
File:        repair-audit-2026-12-13.md
Path:        docs/notes/repair-audit-2026-12-13.md
Project:     Seasonal Entertainment
Description: Investigation of repairs of repairs between 2026-12-06 and 2026-12-13 (rule of
             2026-12-13: a repair must not create a new fault). Findings only, nothing fixed.
-->

# Repairs of repairs, 2026-12-06 to 2026-12-13

## Summary

- Read: `master` at `fd4b84f`, compared with `a498112` (the last state before 2026-12-06), 58
  commits without merges.
- Almost every chain is in the stylesheets, and most start in the screen work of 2026-12-13
  (PR #130 and #131). Those were made by the agent that wrote this audit.
- Three faults visible today (places 1 to 3) are open work on `fix/call-picture-home`. Two of them
  were created by an earlier repair.
- One cause is behind many chains: a screen must fit a fixed window while the text in it varies
  with fonts and content, and each overflow was answered with a smaller size or gap at that spot.

## Places per kind

A place can have more than one kind.

| Kind                                                   | Places |
| ------------------------------------------------------ | ------ |
| Repaired again, or an earlier change undone            | 18     |
| Size, gap or limit chosen for one window or one case   | 6      |
| Rule or selector that only overrides an earlier one    | 5      |
| Two mechanisms for the same job                        | 3      |
| Code left that no longer does anything                 | 1      |
| `!important`                                           | 0      |
| Comments such as workaround, temporary, hack, for this | 0      |

20 places in all.

## Files and ranges changed three or more times

Code, style, test and workflow files; documents and lock files left out. Line numbers are those
of `fd4b84f`.

| File                                                                                 | Commits | Range changed three or more times                                       |
| ------------------------------------------------------------------------------------ | ------- | ----------------------------------------------------------------------- |
| [homeBottomRow.css](../../client/src/pages/homeBottomRow.css)                        | 6       | 35–80, the Fair price box (`c35a09c`, `cc8f274`, `9b785f5`, `49dd254`)  |
| [LandingPage.css](../../client/src/pages/LandingPage.css)                            | 6       | phone block at the end (`9b785f5`, `16666c5`, `e14bcd5`)                |
| [layout.spec.js](../../client/e2e/layout.spec.js)                                    | 6       | about 300–370, the home from 600 px (`9b785f5`, `71436f9`, `fba6f9a`)   |
| [ci.yml](../../.github/workflows/ci.yml)                                             | 5       | the changed-paths job (`8ef0781`, `616ab10`, `6b0f789`)                 |
| [ChatPanel.css](../../client/src/chat/ChatPanel.css)                                 | 4       | none; three different rules                                             |
| [ChatPanelVariants.css](../../client/src/chat/ChatPanelVariants.css)                 | 3       | about 40–75, list height and room row (`db17dbc`, `9b785f5`, `241fb04`) |
| [ChatDirect.css](../../client/src/chat/ChatDirect.css)                               | 3       | none                                                                    |
| [ChatMessage.css](../../client/src/chat/ChatMessage.css)                             | 3       | none                                                                    |
| [ChatPins.css](../../client/src/chat/ChatPins.css)                                   | 3       | none                                                                    |
| [Layout.css](../../client/src/app/Layout.css)                                        | 3       | none                                                                    |
| [homeBanner.css](../../client/src/pages/homeBanner.css)                              | 3       | none                                                                    |
| [homeEvents.css](../../client/src/pages/homeEvents.css)                              | 3       | none                                                                    |
| [speakerTile.css](../../client/src/calls/speakerTile.css)                            | 3       | about 50–75 (new wishes for the figure, then `ea35af1`)                 |
| [CommunityCard.jsx](../../client/src/pages/CommunityCard.jsx)                        | 3       | none                                                                    |
| [embedLow.spec.js](../../client/e2e/embedLow.spec.js)                                | 3       | the long-name case (`aaf026a`, `e69ecfc`, `216a68d`)                    |
| [members.js](../../client/e2e/members.js)                                            | 3       | none                                                                    |
| [shoot.mjs](../../scripts/pictures/shoot.mjs)                                        | 4       | the screen list (new screens, not repairs)                              |
| `figureParts.js`, `FigureEditor.jsx`, `figureEditor.test.jsx`, `chatFigure.test.jsx` | 3–4     | the player figure's first two days (new wishes, not repairs)            |
| [AccountCard.jsx](../../client/src/app/AccountCard.jsx)                              | 3       | none                                                                    |

## The places

Ordered by what can be seen on screen first, then by size. Places 17 to 20 are not on screen.

### 1. Home, Community box: empty space above a single message

- **Chain:** long messages did not fit → `9b785f5` fills the list from the bottom and hides what
  does not fit whole → `16666c5` shrinks the gap so two messages fit at 1279 x 663.
- **Now:** [homeBottomRow.css](../../client/src/pages/homeBottomRow.css) 122–146
  (`justify-content: flex-end`, `contain: size`, `min-height: 3rem`).
- **Cause:** proven. The list takes the room the neighbouring boxes leave and pushes its content
  down, so room that holds no whole second message shows as a gap on top. The first repair
  created it.
- **One solution:** what to hide is decided by measuring, and the list starts at the top (or the
  box shrinks to what it shows).
- **Risk:** `useWholeItems` (also used by "Up next" and the game strip) assumes overflow at the
  start for `fromEnd`.

### 2. In-game call picture: controls over the tiles, the grid scrolls

- **Chain:** phone tiles lay over each other → `ea35af1` makes a row as high as its tiles → in the
  338 x 190 frame the grid now needs more than the frame. No second repair yet.
- **Now:** [EmbedCall.css](../../client/src/embed/EmbedCall.css) 75–104 (controls absolute over the
  stage; 82–85 hide the stage's chips) and [stage.css](../../client/src/calls/stage.css) 49 and 64.
- **Cause:** partly proven. The 3rem top padding reserved for the chips stays although the embed
  hides the chips, and the controls were designed for a video, not for tiles with names. Whether
  the grid scrolled here before `ea35af1` is not proven.
- **One solution:** the embed's picture gets its own rows (controls, then tiles), and the padding
  belongs to the presence of the chips.
- **Risk:** the call page uses the same `Stage`.

### 3. Chat button showing behind the open drawer

- **Chain:** the button lay over content → `cc8f274` refits the Fair price box's padding →
  `9b785f5` removes that padding and gives the button a strip of its own, moving it from 24 px to
  8 px off the window's edge.
- **Now:** [ChatDrawer.css](../../client/src/app/ChatDrawer.css) 14 (button, 8 px) and 55 (drawer,
  16 px).
- **Cause:** proven. The drawer no longer covers the whole button: 8 px stick out. The second
  repair created it.
- **One solution:** the button is not shown while the drawer is open.
- **Risk:** focus returns to the button when the drawer closes; tests find it by name.

### 4. Home fit at 150 % zoom

- **Chain:** `c35a09c` spacing follows the window → `cc8f274` banner never below its content →
  `9b785f5` smaller date text, filled list → `6890580` scrollbar width removed → `16666c5` smaller
  gap → `71436f9` slim scrollbar → `fba6f9a` smaller gap in the Next call box → `49dd254` smaller
  text in the Fair price box.
- **Now:** [homeBottomRow.css](../../client/src/pages/homeBottomRow.css) 66–80 and 192–194,
  [LandingPage.css](../../client/src/pages/LandingPage.css) 20–40,
  [homeBanner.css](../../client/src/pages/homeBanner.css).
- **Cause:** proven. The grid's rows take their height from their content, and the content varies
  with font (Linux is wider than Windows), name length, sign-in and calls. Nothing states what
  gives way, so whichever box was tallest was shaved.
- **One solution:** a stated height budget: rows do not grow with their content, and each box has
  one rule for what it drops or shortens when its room is small.
- **Risk:** large. Every home box, both halves of the layout test, the pictures.

### 5. Long names and titles

- **Chain:** `ea35af1` adds `.two-lines` and `Breakable` → `db17dbc` wraps in the chat →
  `a80ef1f` line height so rows stay 44 px → `aaf026a` wraps the remaining views → `e69ecfc`
  `break-all` in the game strip because a long name moved under the figure.
- **Now:** the same two-line cut is written again in
  [LandingPage.css](../../client/src/pages/LandingPage.css) 166–172,
  [homeBottomRow.css](../../client/src/pages/homeBottomRow.css) 205–211,
  [openRounds.css](../../client/src/games/openRounds.css) 14–20 and
  [EmbedCall.css](../../client/src/embed/EmbedCall.css) 208–215, beside `.two-lines` in
  [base.css](../../client/src/styles/base.css) 236–244. Breaking is done three ways
  (`Breakable`, `overflow-wrap: anywhere`, `word-break: break-all`).
- **Cause:** proven. The shared class came after the local rules, and each place sets its own line
  height to fit its row.
- **One solution:** one class with the line count and line height as variables; one break rule.
- **Risk:** many screens; tooltips and accessible names depend on the same elements.

### 6. Showing that something scrolls

- **Chain:** `9b785f5` shade on the phone's room row; `6890580` hides the home's scrollbar →
  `71436f9` brings a slim one back with reserved room.
- **Now:** `.scroll-hint` ([base.css](../../client/src/styles/base.css), rooms and price table),
  the home's own scrollbar rules ([Layout.css](../../client/src/app/Layout.css) 33–58), and
  nothing on the call grid.
- **Cause:** proven for the home: the hidden bar removed the only sign. Two mechanisms because the
  shade covers sideways scrolling only.
- **One solution:** one shared cue for both directions.
- **Risk:** the home needs a width that never changes (measured in `6890580`).

### 7. Phone: the room row

- **Chain:** `db17dbc` wraps the rooms onto more rows → `9b785f5` the same day returns to one row
  scrolling sideways, because the rows pushed the message field down.
- **Now:** [ChatPanelVariants.css](../../client/src/chat/ChatPanelVariants.css) 45–56.
- **Cause:** proven. Two goals (no cut name, the field stays in the window) without a priority.
- **One solution:** a stated priority; a room menu as in the drawer would meet both.
- **Risk:** star and bell per row are in the row today.

### 8. Phone: home boxes set from two files

- **Chain:** `9b785f5` makes two boxes full width → a later rule in the other file overrides it →
  `16666c5` adds a longer selector and switches the two-line cut off → `e14bcd5` switches it off
  differently because spaces were lost.
- **Now:** [LandingPage.css](../../client/src/pages/LandingPage.css), the last 599 px block.
- **Cause:** proven. The phone rules for the bottom row live in the page's file, the rules they
  must beat in the row's file.
- **One solution:** each box's phone rule next to its own rules.
- **Risk:** small; import order.

### 9. Member search rows

- **Chain:** `aaf026a` lets names wrap → the stars no longer line up → `fba6f9a` joins three lists
  into one grid with `display: contents` and column selectors.
- **Now:** [ChatDirect.css](../../client/src/chat/ChatDirect.css) 129–203.
- **Cause:** proven. Results, stars and profile buttons are three separate lists kept in step by
  CSS (a list box's options cannot hold buttons).
- **One solution:** one row per member in the markup, with the option and its buttons side by
  side.
- **Risk:** keyboard and screen reader behaviour of the list box.

### 10. The home's end padding, set three times

- **Chain:** `c35a09c` the padding → `9b785f5` overrides it for the button's strip → `71436f9`
  overrides it again for the scrollbar's room.
- **Now:** [LandingPage.css](../../client/src/pages/LandingPage.css) 43–48 and
  [Layout.css](../../client/src/app/Layout.css) 38–40.
- **Cause:** proven. From 1000 px the rule in `Layout.css` wins (more specific), so the rule in
  `LandingPage.css` only acts from 760 to 999 px, and its comment no longer says so.
- **One solution:** the shell passes the end room as one variable; the page uses it once.
- **Risk:** small; the fit at 1000 px and above.

### 11. Message list's least height

- **Chain:** `db17dbc` moves the 8rem out of the phone rule → `9b785f5` adds it for the drawer →
  `241fb04` moves both to the list's frame.
- **Now:** [ChatPanelVariants.css](../../client/src/chat/ChatPanelVariants.css) 68–70 and
  [ChatDrawer.css](../../client/src/app/ChatDrawer.css) 87–89, the same value twice.
- **Cause:** proven. The least height belongs to the panel, but each host sets its own.
- **One solution:** one rule in the panel.
- **Risk:** the call page's chat and the embed boxes.

### 12. Discord steps button beside a long name

- **Chain:** `db17dbc` lets every part of the name line shrink → the button fell under 44 px →
  `a80ef1f` excepts it.
- **Now:** [ChatMessage.css](../../client/src/chat/ChatMessage.css) 37–42 (`:not(.step-badge)`).
- **Cause:** proven. The wrap rule targets all children instead of the name.
- **One solution:** target the name only.
- **Risk:** the badges on the same line.

### 13. Pinned bar

- **Chain:** `db17dbc` two lines of message → the pin icon shrank → `fba6f9a` fixes its size.
- **Now:** [ChatPins.css](../../client/src/chat/ChatPins.css) 42–45.
- **Cause:** proven (a flexible row with an unprotected icon).
- **One solution:** icons in flexible rows do not shrink, once for all.
- **Risk:** low.

### 14. Poll card, the "Vote" button

- **Chain:** side padding 1.25rem → `cc8f274` 1rem → `9b785f5` 0.75rem and a smaller gap.
- **Now:** [homePoll.css](../../client/src/pages/homePoll.css) 44–54.
- **Cause:** proven. Fitted to the column of a 1280 px window.
- **One solution:** the button goes below the select by rule when the card is narrow; no fitted
  padding.
- **Risk:** the card's height, and with it place 4.

### 15. Price tiles' side padding

- **Chain:** `c35a09c` and `9b785f5` tie it to the page padding, then a `min(0px, …)` guards the
  mark's margin.
- **Now:** [priceTiles.css](../../client/src/pages/priceTiles.css) 54–56 and 114.
- **Cause:** proven (the margin assumed the old fixed padding).
- **One solution:** the mark's place comes from the tile's grid, not from a negative margin.
- **Risk:** long prices at large text sizes.

### 16. Layout test fitted to the case

- **Chain:** `cc8f274` shortens the test's longest game description from 300 to 80 characters and
  lets the fullest home scroll.
- **Now:** [layout.spec.js](../../client/e2e/layout.spec.js), `FULL_GAMES` and `HOME_TALLEST`.
- **Cause:** proven. The description may be 300 characters; the test no longer covers that.
- **One solution:** decide what the home does with a 300-character description, then test it.
- **Risk:** place 4.

### 17. Browser tests at the login limit

- **Chain:** `cc8f274` adds a member who logs in → `9625855` removes the login again → `e69ecfc`
  adds another → red CI → `216a68d` signs in by the API.
- **Now:** [members.js](../../client/e2e/members.js) 14–18, limit in
  [config.js](../../server/src/config.js) 221.
- **Cause:** proven. The whole run shares one address and sits at 60 logins per 15 minutes.
- **One solution:** specs reuse saved sign-ins, or the test run has its own limit.
- **Risk:** the test that checks the limit itself.

### 18. Client tests that time out under load

- **Chain:** `6dfa922` fixes four → `c1827fb` narrows one of them again → `9c8ede8` records three
  more.
- **Now:** open in [BACKLOG.md](../BACKLOG.md).
- **Cause:** proven in part: whole-app renders under a loaded machine. Why some take three times
  longer in one run is not proven.
- **One solution:** tests render the part under test.
- **Risk:** less end-to-end coverage in the client tests.

### 19. CI: what counts as docs only

- **Chain:** `8ef0781` the rule → `616ab10` narrows it because Markdown that the server reads
  counted as docs → `a5bb3fe` updates the written rule.
- **Now:** [ci.yml](../../.github/workflows/ci.yml), job `changed paths`.
- **Cause:** proven. The first rule went by file ending.
- **One solution:** done; it now goes by path.
- **Risk:** none seen.

### 20. Screenshot reports added and removed

- **Chain:** `a4c8071`, `c35a09c`, `232f41e`, `cc8f274` add pictures to the repository →
  `95ca45f` and `2cd031f` remove them.
- **Cause:** proven. No rule for pictures until 2026-12-10.
- **One solution:** done; pictures are never committed.
- **Risk:** none. The pictures stay in the history.

## Changed by a new decision, not counted as repairs

- The player figure's sizes, changed twice within a day of its build (`bc53d44`, `e0dfbca`,
  `ddcdd2b`).
- The game description and poll question are no longer cut (`cc8f274`).
- The pinned bar in a game's chat: left out by `f38f205`, added by `ef1d64a`.
- Game strip messages: one line, now two (`aaf026a`).

## What was not checked

- Nothing was run: no browser, test, lint or build. What a rule does on screen is read from the
  CSS and from the commit messages.
- `git log -L` was not run line by line; ranges come from reading the diffs.
- Patch marks were searched in the client styles and by comment words in source, scripts, deploy
  files and workflows. Server code, installer scripts and documents were not read for them.
- Unused CSS classes were checked for a few suspects only.
- The history before 2026-12-06 and the unmerged work on `fix/call-picture-home` are not covered.
