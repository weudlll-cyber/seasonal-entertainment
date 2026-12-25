Slice 06: 38 files, 4499 lines read, 11 findings.

No security finding in this slice (no auth, session, CSRF, crypto or injection code here; shareWithGames.js only puts a server-given title into window.confirm text, which is plain text; the server enforces the share rule).

### 06-1 The room metadata is parsed three times per render by three near-identical functions [small]
- Where: client/src/calls/stageModel.js:83-113 (spotlightOf, recordingOf, recordingStateOf); client/src/calls/useCallRoom.js:192, 261-264, 290.
- Today: each function does its own `JSON.parse(metadata || '{}')` in try/catch. useCallRoom calls recordingOf twice (192 on every mic/camera toggle, 261 every render), recordingStateOf and spotlightOf every render. `recordingOf(m)` is exactly `recordingStateOf(m).state !== null`.
- Simpler: one `roomStateOf(metadata)` returning `{ spotlight, recording, recordingState, recordingFailedAt }` from one parse; drop recordingOf. useCallRoom uses its result.
- Owner sees a difference? No.
- Size: small.

### 06-2 Dead fallbacks in `var(--token, fallback)`, and a header that says there are none [small]
- Where: client/src/chat/ChatPanel.css:21-25 (`--radius, 6px`, `--space-1, 0.5rem`, `--space-2, 1rem`, `--space-3, 1.5rem`, `--font-weight-strong, 700`), :37 (`--hit-target, 44px`); ChatMenu.css:24,44 (`--radius, 6px`), :59,64 (`--font-weight-strong, 700`); ChatMessage.css:15,124,125,222,223 (`--hit-target, 44px`); AuthorFigure.css:18 (`var(--chat-border, var(--color-border))`). 17 such fallbacks in client/src in all.
- Today: tokens.css defines all of them (`--radius: 14px` at :106, `--hit-target` :109, `--space-1..3` :122-124, `--font-weight-strong` :99), so no fallback can ever apply; the `6px` fallback is even a different value than the token (14px). ChatPanel.css:6-7 says "no built-in fallbacks", ChatMenu.css:7 "Tokens only". AuthorFigure.css:18 is a colour fallback, which CLAUDE.md rule 6 forbids (and --chat-border exists only under .se-chat, so the inner `--color-border` is the real value).
- Simpler: write the token alone (`var(--radius)`), `var(--color-border)` in AuthorFigure.css, or define `--chat-border` where the figure is used.
- Owner sees a difference? No.
- Size: small.

### 06-3 Two different `passing` helpers for "a failure that says nothing about the call" [small]
- Where: client/src/calls/useCallRoom.js:70-72 and client/src/pages/CallPage.jsx:59-62.
- Today: same name and job, different tests: useCallRoom `err instanceof ApiError && (status === 0 || 429 || >=500)`; CallPage `!(err instanceof ApiError) || code === 'no_answer' || 429 || >=500`. One of them is wrong about what "no answer" looks like (status 0 vs code 'no_answer').
- Simpler: one exported `isPassingFailure(err)` next to ApiError (api/http.js) used by both.
- Owner sees a difference? No (possibly one edge case fixed: a non-ApiError error is "passing" in one, a hard error in the other).
- Size: small.

### 06-4 The narrow-window limit is copied into JS and CSS; identical media blocks are repeated [small]
- Where: client/src/calls/useNarrowWindow.js:14 (`999.98px`), client/src/calls/callPage.css:156, client/src/calls/callOpenGames.css:79; client/src/chat/ChatComposer.css:160 and :173 (two separate `@media (max-width: 599.98px)` blocks one after the other; the same query is in ChatPanelVariants.css:48, polls.css:177, EventsPage.css:135, LandingPage.css:213, priceTiles.css:126, homeGame.css:94).
- Today: the breakpoint exists as a literal in many files; the JS hook comment says "the same limit as callOpenGames.css" and must be kept in step by hand. ChatComposer.css has two adjacent blocks with the same condition.
- Simpler: merge the two ChatComposer.css blocks into one; give the 999.98 JS/CSS pair one named source (kit or a shared note) so the copies are checked. CSS cannot use a variable in a media query, so a lint rule or a test that compares the hook's constant with the CSS files is the cheap way.
- Owner sees a difference? No.
- Size: small.

### 06-5 The "visually hidden" recipe is copied again and again; the kit has one [small] [FOR THE KIT?]
- Where: client/src/chat/ChatComposer.css:148-153, :185-191, :207-215; ChatLow.css:126-133; the same five lines also in app/AccountCard.css:48, Sidebar.css:117, ChatDrawer.css:47, SidebarRail.css:58, SidebarCompact.css:61,107, embed/EmbedCall.css:139,253, profiles/FigureEditor.css:79.
- Today: `position:absolute; width:1px; height:1px; overflow:hidden; clip-path:inset(50%); white-space:nowrap` written out about 13 times. The kit has `.sk-visually-hidden` (node_modules/@seasonal/kit/css/shell.css:126).
- Simpler: one shared class (the kit's, or one site class in styles/base.css) applied in the JSX, or one grouped selector list per file.
- Owner sees a difference? No.
- Size: small (mechanical).

### 06-6 The games list is fetched and polled three ways, each with its own 60 s timer [small]
- Where: client/src/calls/useOpenGames.js:26-37 (`/games`, filter openRounds, REFRESH_MS 60_000); client/src/pages/LandingPage.jsx:84-93 (`/games`, GAMES_REFRESH_MS); client/src/pages/GamesPage.jsx:35; client/src/calls/useCallsSummary.js:24-29 (own POLL_MS 60_000 plus a window event).
- Today: every page re-implements "load, setInterval, cancel flag, ignore errors" with its own constant. The cancel-flag-plus-interval pattern appears in useOpenGames, useCallsSummary, LandingPage, usePolls.js:55 and leftCall.js:43.
- Simpler: one `usePolled(load, { every, when })` hook (or a kit hook) and one `useGames()` returning the list, with the open-rounds filter a selector. The three 60 s constants become one.
- Owner sees a difference? No.
- Size: medium (touches 4-5 files; tests keep their meaning).

### 06-7 Stale header and comment text [small]
- Where: client/src/calls/useCallRoom.js:14-17 says recordingState is "starting until the egress records, then active"; stageModel.js:101-104 and recordingLabel.js:5-9 show a third state, 'waiting'. client/src/calls/speakerTile.css:8 "Moved out of stage.css (2026-10-18)" is history, not description. client/src/chat/ChatPanel.css:6-7 "no built-in fallbacks" is wrong (see 06-2). client/src/calls/speakerFigure.test.jsx:6-7 has a header line far over the others' width.
- Today: the header of the largest hook in the slice is out of date and has a 12-line run-on paragraph.
- Simpler: correct to the three states; delete the "moved out" sentence; split the useCallRoom header into a short description plus comments at the code they describe.
- Owner sees a difference? No.
- Size: small.

### 06-8 ChatLow.css carries the layout workaround for the kit's useWholeItems [small] [FOR THE KIT]
- Where: client/src/chat/ChatLow.css:37-51 and :63-65 (list flows from the top; `.chat-low-message:first-child { margin-top: auto }`); the matching `data-sk-own` mark in chat/LowMessageList.jsx (outside this slice, docs/BACKLOG.md:28).
- Today: confirmed known item. The low chat's list is not filled from its bottom because the kit's useWholeItems sees only what runs past the bottom edge; the `margin-top:auto` on the first child and the comment block replace "justify-content: flex-end". The BACKLOG marks it temporary. The kit rebuild removes useWholeItems (DECISIONS.md:28, HANDOVER.md:46), so this block and its comment (and the other kit-name mentions in CommunityCard.jsx, homeBottomRow.css) go with it.
- Simpler: after the kit rebuild, use the kit's replacement and delete lines 37-51/63-65 and the `:first-child` rule; no workaround on the website.
- Owner sees a difference? Possibly the leftover room moves back above the messages (the BACKLOG says it is below them now when the kit hides some).
- Size: small (but depends on the kit release).

### 06-9 ChatPanel and ChatComposer: a five-deep conditional and two near-copies of "send, then clear" [small]
- Where: client/src/chat/ChatPanel.jsx:125-169 (`current?.canWrite ? (!user && guestPrompt ? ... : <> ...) : current && instead(...)`); :112, :137, :149 use `info?.me...` in two places and `info.me.guestName` in one; client/src/chat/ChatComposer.jsx:79-97 (submit and deliverVoice both call onSend and clear the draft).
- Today: the composer-or-note decision is a nested ternary with an inline poll-form block and an inline `actions` expression; `info.me` is assumed present at 137 yet optional at 112/149.
- Simpler: a small `Footer` branch in ChatPanel (guest prompt / composer with poll form / read-only note) and one `send(payload)` in ChatComposer that clears the draft and the attachment; use the same `info?.me` form everywhere or none.
- Owner sees a difference? No.
- Size: small.

### 06-10 useCallRoom.js does five jobs in 299 lines at the file limit [medium]
- Where: client/src/calls/useCallRoom.js:84-299 (join with a recursive consent retry at :160-163, share options and audio notice :204-209, recording consent :189-202 and :233-239, recording notice effect :265-275, organiser controls :247-257).
- Today: `join` calls itself through `setConsent({ run: () => join(true) })`; the consent state, the `consented` ref and `sending()` are spread over three places; the file is within one comment line of the 300-line limit, so the next addition has to split it under pressure.
- Simpler: split out `useRecordingConsent` (consent state, ref, `sending`, confirm/decline) and `useRecordingNotice` (the effect at 265-275); keep join/controls in the hook.
- Owner sees a difference? No.
- Size: medium.

### 06-11 Sharing a call confirms with window.confirm while the stage uses its own confirm step [small]
- Where: client/src/calls/shareWithGames.js:22 (`window.confirm`), also TeamOnly.jsx:35, deleteCall.js:20 and six places in admin/profiles; against the menu's own confirm (ChatMenu.css:57-60 `.chat-menu__confirm`, used by the stage's "Remove from the stage", stage.test.jsx:160-169).
- Today: two confirm mechanisms on the call pages: a browser dialog and the in-page confirm step. The tests stub `window.confirm`.
- Simpler: one in-page confirm (a kit block if the kit has or gets one) for destructive or replacing actions; keep window.confirm only if the owner wants it.
- Owner sees a difference? Yes: the question appears in the page style instead of the browser's dialog.
- Size: medium (about ten call sites and their tests).
