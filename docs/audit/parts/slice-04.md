Slice 04: 54 files, 4430 lines read, 10 findings.

Security: nothing found in this slice. Checked: api/http.js (same-origin cookies, no secret in URLs, embed token only in header/subprotocol, session-ended listeners skipped in the foreign embed), app/sw.js (a notification click opens only `localPathOr(...)`, tested in serviceWorkerClick.test.js), SiteBanner's `Link to={link}` (the server validates `banner.link` as a site path, server/src/settings/groups/banner.js:39-42). Known items (useWholeItems, useScrollPin, useOlderOnTop, aboveKeyboard, command-guard) do not occur in this slice.

### 04-1 The "visually hidden" CSS is copied six times in this slice [small] [FOR THE KIT?]
- Where: AccountCard.css:43-50, ChatDrawer.css:42-49, Sidebar.css:112-119, SidebarCompact.css:56-63 and 102-109, SidebarRail.css:54-60 (outside the slice: chat/ChatComposer.css x3, ChatLow.css, embed/EmbedCall.css x2, profiles/FigureEditor.css; 13 hits in 9 files).
- Today: each file writes position:absolute, 1px box, overflow hidden, clip-path inset(50%), nowrap by hand. The kit has `.sk-visually-hidden` (node_modules/@seasonal/kit/css/shell.css:126) but the website imports no kit CSS, so it cannot use it.
- Simpler: one `.visually-hidden` rule in styles/base.css (or the kit's class), used by the note spans; for the icon-only sidebar the selector `.nav-item > span:not(...)` / `.account-card__text` joins the same rule's selector list.
- Owner sees a difference? No.
- Size: small.

### 04-2 One banner, written out five times, with a doubled-selector patch [medium]
- Where: Layout.jsx:75 (`banner`, 2FA), LazyBoundary.jsx:29, SiteBanner.jsx:28, UpdateNotice.jsx:59 (all `banner site-banner site-banner--x` + role), session/SessionEndedNotice.jsx:25 (same); Layout.css:86-91 (base `.banner`, warning look), SiteBanner.css:22-31 (".banner.site-banner--info": both classes "because the shell's .banner loaded later and won"); LazyBoundary.jsx and UpdateNotice.jsx import SiteBanner.css only for this look.
- Today: the base class holds the warning look in Layout.css, the variants in another file override it with doubled selectors (patch on patch), and every user repeats the class string and the role by hand. calls/CallNotices.jsx:70, pages/CallPage.jsx:232, pages/RegisterPage.jsx:94 are further `.banner` users.
- Simpler: one `Banner` component (`tone` info or warning, `role` chosen from the tone, optional children) with its CSS in one file (base neutral, two single-class variants); the five places become `<Banner tone=...>`.
- Owner sees a difference? No (same look); the 2FA banner would get the same flex row as the others (it has none today).
- Size: medium.

### 04-3 Icon rail and compact sidebar repeat the same CSS block under two selector prefixes [medium]
- Where: SidebarRail.css:46-78 vs SidebarCompact.css:49-81 (centred nav-item, hidden text, LIVE badge as dot, unread dots as dot: identical declarations), `.sidebar:not([data-rail])` written 14 times in SidebarCompact.css; SidebarRail.css:16 and SidebarCompact.css:16 each need a "two classes / :not(.shell--rail)" trick to beat Layout.css's grid rule.
- Today: two states (call-page rail collapsed, narrow-window icons-only) that look the same in the nav are styled twice and each excludes the other.
- Simpler: one "icons only" state (a class or data attribute Sidebar.jsx sets when `rail && !expanded` or when the window is narrow, e.g. `data-icons`), one block for it, the two media/state rules only decide when it applies. The shell's grid width also comes from one place (a `--shell-side` variable per state) instead of three files overriding `grid-template-columns`.
- Owner sees a difference? No if done right (proven by the three screen sizes).
- Size: medium.

### 04-4 Two dead icons, and stale words about the theme [small]
- Where: icons.jsx:30-31 (`sun`, `moon`), IconButton.jsx:5-6 ("... the menu's rail, the theme"), forms.css:179 (comment, outside slice).
- Today: nothing uses `Icon name="sun"` or `"moon"` (a grep over client/src finds only the emoji names in chat/emojis.js); the theme toggle is the kit's `ThemeToggle` (AccountCard.jsx:12, Sidebar.jsx:23).
- Simpler: delete the two paths; fix the IconButton header.
- Owner sees a difference? No.
- Size: small.

### 04-5 Header and comment text that no longer matches the code [small]
- Where: storage.js:5-12 (says it serves "the theme" (the kit does that now) and "components/useOpenSections.js", which does not exist (it is components/Disclosure.jsx); the list also misses embedAuth, CallNotices, CallChat, safetyStore, systemNotify, SiteBanner; 12 files use it); App.jsx:36-41 (lists the lazy pages but not Polls, Start, Recordings, Recording, Profile, Manage price bot; line 40 is one 160-character run); Layout.jsx:9-12 (one long line, a chat-button rule that is also coded in the function below); ChatDrawer.css:5-9 (garbled first sentence "from 760px 56px at the bottom..."); RoomPicker.css:7-8 (history: "Moved out of ChatDrawer.css (2026-10-18)"); IconButton.jsx:5-6 (see 04-4).
- Today: lists of users/pages in headers that go stale on every rename.
- Simpler: drop the enumerations ("used by the features that remember a choice in this browser"), keep one sentence of purpose; remove the history note.
- Owner sees a difference? No.
- Size: small.

### 04-6 App.jsx: the lazy boundary and dev-route boilerplate [small]
- Where: App.jsx:93-147 and 227-256 (nine `<Route element={<LazyBoundary><X /></LazyBoundary>}>` blocks of 7-10 lines each), 72-86 (five `import.meta.env.DEV ? lazyPage(...) : null` constants plus five `{X && <Route ...>}` guards).
- Today: each outside-the-shell and dev route spells out the boundary and its DEV guard; 12 lazy-page lines are in no order.
- Simpler: a small `lazyRoute(path, load)` helper returning a ready `<Route>` (boundary included) and one `devRoutes` array that is `[]` unless DEV; the route table shrinks by about 90 lines and App.jsx would no longer need the long comment.
- Owner sees a difference? No.
- Size: small.

### 04-7 Season to colour mapping written four times; season marks drawn by the website, not the kit [small] [KIT-BLOCK?]
- Where: RoomPicker.css:62-76 (`--room-colour`), Sidebar.css:141-155 (`--dot`), also prices/prices.css:15 and pages/priceTiles.css:37 (outside slice); RoomPicker.jsx:19-21 (`SEASONS` list, `seasonOf`), prices/fairPrice.js:11 (second `SEASONS` list); brand.js:11-14,28 (four SVG imports as `SEASON_ICONS`) used by pages/SeasonClock.jsx:33, homeCards.jsx:261,287, prices/PricesPage.jsx:116 as `<img>`; DrawerRooms.jsx:33 colours a room by its index.
- Today: every place that needs "spring colour" defines four rules `.x--spring { --v: var(--color-spring) }`; the kit already ships `SeasonIcon` and `.sk-season-icon[data-sk-season]` (kit/dist/react/SeasonIcon.js, css/seasons.css) which "shows the website's drawing".
- Simpler: one rule `[data-season='spring'] { --season: var(--color-spring) }` (four lines) in the tokens, and the dots/marks use `var(--season)`; use the kit's `SeasonIcon` for the four marks if its drawing is the same as assets/seasons/*.svg (to be confirmed against the kit's CSS), which would remove brand.js's SEASON_ICONS and the img tags with sizes.
- Owner sees a difference? No.
- Size: small.

### 04-8 Tests build the app by hand although `renderApp` exists; the same fixtures six times [small]
- Where: App.test.jsx:23-30, chatDrawer.test.jsx:60-65, drawerDirect.test.jsx:111-115, drawerFavourites.test.jsx:45-49, brand/PageHeader.test.jsx:32-36 (45 test files in all inline `<MemoryRouter><App/></MemoryRouter>`, 33 use `renderApp`: test/renderApp.jsx); the room fixture `ROOMS = [general, announcements, help]` is repeated in chatDrawer.test.jsx:22-26, drawerFavourites.test.jsx:18-22, chat/chatFavourites.test.jsx, pages/chatRoomChoice.test.jsx, chat/chatPanel.test.jsx, chat/chatScroll.test.jsx; the `'GET /games': { body: { ok: true, games: [] } }` stub is in every test of the slice.
- Today: three ways to render the app in tests, copied fixtures; renderApp.jsx is `async` for no reason and its header says "as the chat test files do".
- Simpler: use `renderApp` everywhere; put `ROOMS`, the message factory and the empty-games stub in test/ (mockApi.js or one fixtures file), and let `mockApi` include harmless defaults (`GET /games`).
- Owner sees a difference? No.
- Size: small (mechanical, about 45 files; do it one file at a time with the tests).

### 04-9 Where the chat button hides is spread over Layout, navigation and App; test-only CSS in the shared sheet [small]
- Where: Layout.jsx:45-46 (`BOT_PAGES`), 57-66 (five conditions in the component), navigation.js:29 (`isCallPage`), navigation.js:39,47 (the same bot paths), App.jsx:199-206; Layout.css:93-98 (`.dev-panels`, "Test-only page").
- Today: a page's chat-button rule is a five-line expression in the component beside a hard-coded copy of two route paths; the test page's CSS ships in the production stylesheet.
- Simpler: `hasChatButton(pathname, search)` in navigation.js next to `isCallPage`, built from the same path constants as the nav items; `.dev-panels` moves into devPages/ (own CSS file, loaded only in dev).
- Owner sees a difference? No.
- Size: small.

### 04-10 ChatDrawer: three functions repeat "set open and remember" [small]
- Where: ChatDrawer.jsx:49-53 (`openDrawer`), 56-63 (the `onDirectRequest` handler does the same by hand plus `setTab`), 66-70 (`closeDrawer`).
- Today: `setOpen(x); rememberDrawerOpen(x)` written three times; the focus ref set in two of them.
- Simpler: one `setDrawer(open, { focus })` (state, memory and focus move together); the direct request calls `setTab('direct'); setDrawer(true)`. Folding the memory into chatDrawerState (open state read and written in one hook) would drop the two exported functions.
- Owner sees a difference? No (the direct request would also move focus into the drawer, as opening by the button does; today it does not).
- Size: small.
