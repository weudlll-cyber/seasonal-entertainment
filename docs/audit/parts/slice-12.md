Slice 12: 30 files, 4441 lines read, 8 findings (0 security).

### 12-1 useWholeItems: confirmed; one real use in this slice plus stale mentions [small] [FOR THE KIT]
- Where: client/src/pages/homeCards.jsx:17 (import), :164 and :179 (the one use, UpNextCard `ref={wholeItems}`); mentions in homeCards.jsx:11, homeBottomRow.css:119-120, LandingPage.test.jsx:14 and :236-237; the test block LandingPage.test.jsx:235-273 mocks ResizeObserver, clientHeight and getBoundingClientRect only for it. (Other uses outside the slice: chat/LowMessageList.jsx:98, pages/CommunityCard.jsx:51.)
- Today: node_modules/@seasonal/kit still ships it (dist/react/useWholeItems.js), so the known "3 places" are right: UpNextCard, CommunityCard, LowMessageList. Here it is one call, three comments and a mocked-layout test.
- Simpler: when the kit rebuild removes it, change homeCards.jsx:164/179 and rewrite or delete the jsdom-layout test block and the comments in the same change.
- Owner sees a difference? Only if the replacement fits "Up next" differently; otherwise no.
- Size: small here.

### 12-2 The 60 s /games poll exists twice (and a third plain fetch) [small]
- Where: client/src/pages/LandingPage.jsx:69 (GAMES_REFRESH_MS = 60_000) and :80-94 (interval loop); client/src/calls/useOpenGames.js:17,26-33 (REFRESH_MS = 60_000, the same loop); client/src/pages/GamesPage.jsx:34-38 (single fetch).
- Today: two near-identical "ask GET /games now and every minute, drop late answers" effects with two constants of the same value.
- Simpler: one `useGames({ refreshMs })` hook in games/ for all three (useOpenGames filters its result).
- Owner sees a difference? No.
- Size: small.

### 12-3 NextCallCard re-derives what nextCallOf already answers [small]
- Where: client/src/pages/NextCallCard.jsx:25-28 (`calls.calls.live[0]`, `calls.calls.upcoming[0]`); client/src/calls/useCalls.js:19-22 (nextCallOf: live first, else upcoming, used by StartPage.jsx:63).
- Today: the home box and StartPage pick "the call to show" in two places with the same rule.
- Simpler: `const call = nextCallOf(calls); if (!call) return null;` and branch on `call.status === 'live'`; one place owns the rule.
- Owner sees a difference? No.
- Size: small.

### 12-4 Login and Register repeat the embed-popup test and form scaffolding [small]
- Where: client/src/pages/LoginPage.jsx:86 and :92 (`inEmbedLoginFlow(params)` computed twice; `discord` holds it for the Discord part only); RegisterPage.jsx:107-108 (twice again); RegisterPage.jsx:66 and :69 (`setError(null)` twice in a row); client/src/session/nextPage.js:46 (parameter named `search` but both pages pass a URLSearchParams, which works only because `new URLSearchParams(x)` copies one).
- Today: each page computes the flag several times and repeats the "logo + Discord block unless in popup" block (LoginPage 92-101, RegisterPage 107-113).
- Simpler: one `const embedded = inEmbedLoginFlow(params)` per page; delete the second setError(null); name/document the argument of inEmbedLoginFlow truthfully. Optionally one small shared head component for logo and Discord block.
- Owner sees a difference? No.
- Size: small.

### 12-5 Phone card padding and the "All ..." link position are written twice [small]
- Where: client/src/pages/LandingPage.css:143-146 (`.home__card-more top: calc(var(--home-pad-y) - (var(--hit-target) - 1lh) / 2)`) and :292-295 (same formula with `1.125rem`); :272-274 (`.home__card padding: 1.125rem 1.25rem`) and :214-216 (`.home` padding); homeBottomRow.css:24 (`opacity: 0.24` literal, while the other washes use the `--wash-home` token, LandingPage.css:98).
- Today: the phone breakpoint restates padding numbers and repeats the link formula, so they must be changed together.
- Simpler: in the phone media query set `--home-pad-y: 1.125rem; --home-pad-x: 1.25rem` on `.home__card` (both the card and the link already read these variables) and delete the repeated rules; give the community wash opacity a token.
- Owner sees a difference? No if exact; pictures at 390 x 844 prove it (CLAUDE.md rule 6).
- Size: small.

### 12-6 Header comments no longer match the code [small]
- Where: client/src/pages/LandingPage.css:5-15 (says "four-column grid: featured game and Up next (two columns each)" and never mentions the poll box that narrows Up next, homePoll.css:12-13; lines 11-12 are mis-indented); client/src/pages/homeCards.jsx:12-14 (the Community/Next call sentence is cut into the middle of the Wash sentence, and "Each box but the tiles carries a faint part of the logo" repeats it).
- Today: headers grew by appending clauses.
- Simpler: rewrite both as short lists; name homePoll.css in LandingPage.css.
- Owner sees a difference? No.
- Size: small.

### 12-7 ManageEventsPage and ManagePriceBotPage are two 24-line config wrappers [small]
- Where: client/src/pages/ManageEventsPage.jsx:13-24, ManagePriceBotPage.jsx:13-24; routes client/src/app/App.jsx:66-67, 195, 203; each has its own test file.
- Today: each file holds only a config object and a one-line component around BotAdminFrame.
- Simpler: export the two config objects from BotAdminFrame.jsx (or one botAdminConfigs.js) and render `<BotAdminFrame bot={EVENT_BOT} />` in App.jsx. Low value; keep if separate lazy chunks are wanted.
- Owner sees a difference? No.
- Size: small.

### 12-8 "Load on mount, reload after a change" is hand-written again in many pages [medium] [FOR THE KIT?]
- Where: client/src/pages/RecordingsPage.jsx:25-34 and RecordingPage.jsx:31-40 (same `useCallback load` + `useEffect(() => { load(); }, [load])`); ten non-test files in client/src use that shape (admin/AdminDirectReports.jsx, admin/OutageTestMail.jsx, calls/CallRecordings.jsx, chat/useDirect.js, profiles/MemberProfilePage.jsx, ...); LandingPage.jsx:96-106 and calls/useCalls.js:28-32 are the same fetch-and-set without reload.
- Today: every page owns its `answer / error / load` triple and its own error mapping.
- Simpler: one `useApiLoad(path)` returning `{ answer, error, reload }` (a kit hook if other Seasonal projects share it).
- Owner sees a difference? No.
- Size: medium (many files; do it page by page).
