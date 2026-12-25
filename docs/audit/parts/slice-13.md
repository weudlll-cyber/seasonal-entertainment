Slice 13: 36 files, 4429 lines read, 9 findings. No security findings in this slice (coin addresses are whitelisted in coinSelection.js:19-22, the CoinGecko link has rel="noopener noreferrer", poll text is rendered as React text, rights come from the server's canManage/canDelete).

Known items: useWholeItems does not occur in this slice (it is in chat/LowMessageList.jsx:15, pages/homeCards.jsx:17, pages/CommunityCard.jsx:15, outside it). polls/aboveKeyboard.js confirmed, see 13-2.

### 13-1 Five test files re-define renderApp [small]
- Where: pages/infoPages.test.jsx:20-26, pages/twoFactorPages.test.jsx:20-26, pages/loginNext.test.jsx:28-34, prices/prices.test.jsx:50-55, prices/referencePrices.test.jsx:113-117 (grep: the same `renderAt` also in 13 other test files).
- Today: each file builds its own `render(<MemoryRouter initialEntries={[path]}><App/></MemoryRouter>)`, although test/renderApp.jsx does exactly this and is used by the other files of this slice.
- Simpler: use renderApp (loginNext keeps its `<Where/>` by a second argument or its own wrapper).
- Owner sees a difference? No.
- Size: small.

### 13-2 aboveKeyboard.js is a second visual-viewport follower [small] [FOR THE KIT]
- Where: polls/aboveKeyboard.js:17-31, polls/PollVote.jsx:26-28,90-94.
- Today: the website listens to window.visualViewport 'resize' itself and calls window.scrollBy to keep one textarea and its button above a phone keyboard. It is the only visualViewport code in client/src; the kit already listens to visualViewport resize (kit dist/fit.js:90, DockedScreen) for its screens.
- Simpler: the kit keeps a focused field and its action above the keyboard (or scrolls the focused field into view on viewport resize), for any form; PollVote then drops the ref, the effect and onFocus/onBlur wiring (about 35 lines). Not a workaround on the website.
- Owner sees a difference? No (same behaviour on a phone), if the kit does it equally.
- Size: small here, the kit part medium.

### 13-3 Season and coin lists exist several times in prices [small]
- Where: prices/fairPrice.js:11 (`SEASONS = ['spring',...]`) against priceFormat.js:15-20 TOKENS; nameOf built twice: FairPriceTable.jsx:18 and PricesPage.jsx:38; Converter.jsx:33 a third lookup; `isReference` PricesPage.jsx:37.
- Today: the four season ids live in TOKENS and again in SEASONS; id-to-name maps are rebuilt per file.
- Simpler: export `SEASON_IDS` and `NAME_OF` from priceFormat.js (fairPrice.js imports it). fairPrice.js is also a JS port of the bot's Python arithmetic (header: "unchanged"): two copies of one formula, kept equal only by hand-copied test numbers (fairPrice.test.js:16-17).
- Owner sees a difference? No.
- Size: small.

### 13-4 PriceChart repeats lookups and does avoidable work per pointer move [small]
- Where: prices/PriceChart.jsx:58 (`timeline.map((t) => [t])` allocates a new array on every pointermove only to call nearestIndex), 154 and 163-164 (`series[hit.line].points[hit.index]` written out three times), 121-134 and 159-167 (the `hit &&` map twice); chartGeometry.js:53-59 (nearestIndex is a linear scan although its comment says "sorted by x").
- Simpler: build `hits = found.filter(Boolean).map(hit => ({ ...series[hit.line], point: points[hit.index], change }))` once and render the dots and the read-out from it; a binary search or a timeline of plain numbers.
- Owner sees a difference? No.
- Size: small.

### 13-5 prices.css: a magic offset and a copy of the form field style [small]
- Where: prices/prices.css:165 (`.price-chart__times { margin-left: 5.5rem }`) and 318-328 (`.converter input, .converter select` repeat font, min-height, padding, border, radius, background, colour).
- Today: the time labels are shifted by a guessed 5.5rem to sit under the plot, but the y-axis column is `auto` wide (line 147) so the two only match for some number widths; the converter styles its fields by hand although forms.css:55-74 has the one field look (`.search-input`, `.form-field select`).
- Simpler: put the times inside the same two-column grid (`.price-chart__frame`) so they align by construction; give the amount input the `search-input` class and drop the converter block (select is already covered by `.form-field select`).
- Owner sees a difference? Possibly slightly (time labels aligned exactly under the plot for wide axis labels such as "+1,000.00 %").
- Size: small.

### 13-6 PollCard: the results rule built by string patching, and three "you voted" lines [small]
- Where: polls/PollCard.jsx:39-46 (`rule === 'after you vote' ? 'after their vote' : rule` replaces the text just chosen above), 88-93, 103, 107 (three separate `<p>` for voted states, each with its own condition on poll.canVote/voted/open/results).
- Today: the rule text is picked, then re-worded for organisers; the voted messages are spread over conditions that overlap (line 103 and 88 differ only by canVote; 107 depends on results being null).
- Simpler: a table `{ after_vote: { viewer: 'after you vote', team: 'after their vote' }, after_end: 'after the poll ends' }`; one `votedLine(poll)` function returning the single sentence to show. Texts unchanged, so polls.test.jsx keeps passing.
- Owner sees a difference? No.
- Size: small.

### 13-7 priceTiles.css: layout fixed up with negative margins and guessed constants [small]
- Where: pages/priceTiles.css:56-57,88-91 (`0.65` per character, `--mark: 62px`, `--pad-x: calc(... - 0.125rem)`), 114 (`margin: 0 min(0px, calc(1rem - var(--pad-x))) -0.25rem 0`, comment "keep it where it sat before"), 149 (second negative margin in the narrow media query), 120-121 and 153-154 (48px/30px image sizes).
- Today: the mark was moved into its own grid column, then margins were added to put it back where it used to be; the price size is a calc over six variables with a 0.65em width estimate (comment line 87 says 0.64em).
- Simpler: give the mark column its real padding (the grid area at the tile corner, no negative margins) and size the price with one `clamp` plus the container query unit; state the glyph width in one variable `--digit` used by both rules (lines 90 and 144).
- Owner sees a difference? Yes, slightly: the mark moves by a few pixels where the old position is not kept.
- Size: small to medium (needs the three screen sizes of CLAUDE.md rule 6).

### 13-8 The two "Manage ..." page tests are one test written twice [small]
- Where: pages/manageEventsPage.test.jsx:34-156, pages/managePriceBotPage.test.jsx:34-118 (health ok in frame, 502 with Retry, no 2FA leads to setup, feature off asks nothing, wrong role sees "Not allowed"); the pages themselves are 24 lines each (ManageEventsPage.jsx, ManagePriceBotPage.jsx).
- Today: both files repeat the same five scenarios with other names and URLs; the sidebar-item rules (staffNavFor) are split over both files, and the "both bots" case sits in the price bot file (managePriceBotPage.test.jsx:46-57).
- Simpler: one `describe.each([eventBot, priceBot])` file with a table of name/path/health/role; the nav matrix in one place.
- Owner sees a difference? No.
- Size: small.

### 13-9 Header comments out of date or hard to read [small]
- Where: polls/Countdown.jsx:5-8 (a 130-character line in the middle of the wrapped text), polls/PollForm.jsx:9-11 (same: "...5 minutes or by hand, callId; in a chat room: room). With free text on, a warning says those" overflows), polls/PollCard.jsx:8-11 (broken wrapping, orphan line "them (PollResults),"), polls/polls.test.jsx:11 (long line "...who may vote ...; the home box's dropdown"), polls/polls.css:4-10 (header says "The Polls page" but the file also styles the call polls, the chat card and the chat poll form, lines 137-171), prices/PricesPage.jsx:15-18 ("SE style: ..." sentence mixes layout and tokens).
- Today: descriptions grew by appending clauses; they still match the code but no longer read as the one-paragraph summary the rule asks for.
- Simpler: rewrite each header to a 3-4 line summary; polls.css header names its four areas.
- Owner sees a difference? No.
- Size: small.
