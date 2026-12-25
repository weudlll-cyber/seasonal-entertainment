Slice 14: 49 files, about 4500 lines read, 11 findings.

Known items: useWholeItems and polls/aboveKeyboard.js are not in this slice (no file of it uses them); not confirmed here.

### 14-1 The website's local-path rule is weaker than the kit's [small] [security] [FOR THE KIT]
- Where: shared/localPath.js:12 (`/^\/(?![/\\])[^\\]*$/`); used by client/src/session/nextPage.js:16,20, server/src/discord/routes.js:35,60,110 (then `res.redirect(flow.next)` at 169, 233, 263), client/src/app/sw.js:32. Kit: node_modules/@seasonal/kit/dist/localPath.js:17 (`isLocalPath`, printable ASCII only), with the note "audit 2026-11-22, B1 finding 1".
- Today: the website's copy lets a tab, a newline or other control characters through. "/\t/evil.example" passes; a URL parser drops the tab and reads "//evil.example". Reachable: Discord `?next=` (server redirect; Express encodes the tab in the Location header, so it is probably neutralised there), the service worker's `new URL(localPathOr(...), origin)` (sw.js:32, no encoding step, but the value comes from the server's own push payload). The client's router navigation is not exploitable. So today it is defence in depth, not a proven hole, but the kit already found and fixed this exact case.
- Simpler: one rule. The kit's `isLocalPath` exists but is not exported from any kit entry point (index.js, server/index.js have no `localPath`); export it (FOR THE KIT) and delete shared/localPath.js (+ its test), or at least add `[\x21-\x7e]` to the website's regex now.
- Owner sees a difference? no.
- Size: small.

### 14-2 `.chat-page` is declared three times in base.css, and page rules sit in the "document-wide" file [small]
- Where: client/src/styles/base.css:176, 184, 227 (and 195, 200, 212 for its children); header line 5 says "Document-wide base styles".
- Today: `.chat-page` gets its flex layout (176), then `position: relative` in its own block (184, "the chat menu sits..."), then `flex-shrink/height/min-height` added later (227, "2026-11-11"). Patch on patch. The same file also holds page- or component-specific rules (chat page, .unread-dots 263, .not-advice 156, .scroll-hint 249, .markdown) that belong beside their components.
- Simpler: one `.chat-page` block (all declarations merged), moved with `.chat-page__*` and `.se-chat` rules into a ChatPage.css next to the page; likewise UnreadDots.css / NotAdvice.css. Fix the header.
- Owner sees a difference? no.
- Size: small.

### 14-3 The "visually hidden" recipe is copied into 12 rules; the kit has one class [small]
- Where: client/src/profiles/FigureEditor.css:73-81; also app/AccountCard.css:48, ChatDrawer.css:47, Sidebar.css:117, SidebarCompact.css:61,107, SidebarRail.css:58, chat/ChatComposer.css:152,189,213, ChatLow.css:131, embed/EmbedCall.css:139,253. Kit: css/shell.css:126 `.sk-visually-hidden`.
- Today: every component re-writes position/1px/overflow/clip-path/nowrap. The website imports none of the kit's CSS (main.jsx:14-17 imports only its own styles).
- Simpler: one `.visually-hidden` utility in base.css (or the kit's class) used by the markup; the 12 copies go.
- Owner sees a difference? no.
- Size: small (mechanical, 12 places).

### 14-4 botAdminTheme.test.js builds its own contrast measure; the kit ships one [small] [FOR THE KIT?]
- Where: client/src/styles/botAdminTheme.test.js:72-133 and header line 11-12 ("The site has no contrast helper of its own"). Kit: dist/testing/contrast.js `findLowContrast({ css, pairs })`, exported from testing/index.js:18; `rg findLowContrast` finds no use in this repo.
- Today: 60 lines of parsing, compositing and WCAG maths duplicated from the kit (the kit's file even says it was generalised from game tests), plus a "the measure can fail" test. The header sentence is no longer true.
- Simpler: call `findLowContrast` with the PAIRS (token names are free; layered backgrounds are its `on` list) over tokens.css; keep only the three stylesheet-shape tests. If the kit's resolver cannot read the website's `rgb(r g b / a%)` tokens, that is what the kit should learn (FOR THE KIT).
- Owner sees a difference? no.
- Size: small.

### 14-5 Buttons, fields and cards are built three times: forms.css/base.css, botAdminTheme.css, and the kit's components [large] [KIT-BLOCK]
- Where: client/src/styles/forms.css:9-18 (.form), 55-74 (field types), 129-161 (.button, .button--secondary), base.css:63-68 (.card); client/src/styles/botAdminTheme.css:125-229 (the same buttons, the same field list "with the same list of types", the same card) ; kit css/components.css:31-160 (.sk-btn, .sk-btn--primary, .sk-btn--danger, .sk-panel, .sk-field, .sk-input, .sk-select, .sk-chip).
- Today: botAdminTheme.css restates forms.css selector by selector (its header: "Every value is ... the value the site uses for the same element"), kept equal only by hand; the kit has its own button/field/panel set, which the website does not import. forms.css:181 also styles the kit's `.sk-theme-toggle` itself, while kit css/shell.css:105 already does (the website imports no kit CSS).
- Simpler: the form/button/field/panel look belongs in one kit-provided component layer fed by the site's tokens; the bot theme then is that layer plus tokens, not a handwritten second copy. Not done in one step: tokens are `--color-*` here and `--sk-*` in the kit.
- Owner sees a difference? yes if migrated (any small drift between the two copies would become visible; none intended).
- Size: large.

### 14-6 `const crypto = () => import('@seasonal-entertainment/shared/crypto.js')` exists in 8 files [small]
- Where: client/src/session/credentials.js:17, passwordHashing.js:13; also chat/directFile.js:16, chat/useDirectConversation.js:20, chat/useSafetyNumber.js:15, keys/DeviceRequestPrompt.jsx:21, keys/DeviceUnlock.jsx:20, keys/keyActions.js:21.
- Today: the lazy-load line is copied; each copy also shadows the browser's global `crypto` (FigureEditor.jsx:81 uses the global, so the name is a trap).
- Simpler: one `loadCrypto()` module (client/src/session/loadCrypto.js), imported by all eight.
- Owner sees a difference? no.
- Size: small.

### 14-7 Every page test makes its own router-plus-App render, and `Where` is copied; test/renderApp.jsx exists [small]
- Where: client/src/profiles/figureEditor.test.jsx:40-46, gameResults.test.jsx:50-56, profiles.test.jsx:52-58, session/sessionEnded.test.jsx:39-52, returnPath.test.jsx:20-24,35-40 (the same `renderAt` is in 13 more test files, rg `function renderAt`); client/src/test/renderApp.jsx:13 (`renderApp(path)`, header: "as the chat test files do").
- Today: two mechanisms for one job; `Where` (a `<output>` of the location) is written twice, once with the hash (returnPath.test.jsx:20) and once without (sessionEnded.test.jsx:39). Also the `FakeSocket.reset(); vi.stubGlobal('WebSocket', ...)` beforeEach pair repeats in all three profiles tests.
- Simpler: `renderApp(path, { where: true })` and a shared `Where` in test/; one `useFakeSocket()` helper in test/.
- Owner sees a difference? no.
- Size: small.

### 14-8 figurePng.js depends on the kit's exact SVG text; figureParts.js repeats the kit's field list [small] [FOR THE KIT]
- Where: client/src/profiles/figurePng.js:15-21 (`.replace('width="100%" height="100%"', ...)`) against kit dist/figureSvg.js:96; client/src/profiles/figureParts.js:49-89 against kit dist/figureCatalogue.js:158 `FIGURE_FIELDS`, which the kit's index.js (line 26-29) does not export.
- Today: if the kit changes the attribute order or the 100% sizing, the replace silently does nothing and Firefox draws no image (the exact failure the comment names). The picker groups are assembled by the website from 14 exported lists, positional-argument helper `part(field, label, options, view, size, sample)`, instead of from the kit's own field list.
- Simpler: the kit's `figureSvg(spec, { view, width, height })` (or a kit `figurePng`), and an exported `FIGURE_FIELDS` with family, label and colour/part kind, so the editor groups come from the kit. The figure is the kit's shared catalogue used by every game, so an editor for it is a kit block candidate too.
- Owner sees a difference? no.
- Size: small (kit side), medium if the editor itself moves.

### 14-9 Two busy/message mechanisms inside one account section [small]
- Where: client/src/profiles/ProfileSettings.jsx:40-71 (`message`, `busy`, `run(work, notice)`) and FigureEditor.jsx:70-102 (its own `busy`, `message`, `save`, `pick`/`shuffle`/`cancel` each doing `setMessage({})`); same pattern as admin/AdminGamesPage.jsx:30, admin/useRunAndReload.js:25, calls/RecordingChapters.jsx:67, notify/NotificationSettings.jsx:33.
- Today: FigureEditor is rendered inside ProfileSettings, so the section has two separate FormMessage areas and two disabled-state stores; six `run`-style helpers across the client.
- Simpler: one `useAction()` hook returning `{ busy, message, run(work, notice) }`.
- Owner sees a difference? maybe: the figure's "Figure saved." and the section's "Saved." would share one message place (today two).
- Size: small.

### 14-10 Header and comment text that has grown by patching [small]
- Where: client/src/profiles/MemberProfilePage.jsx:8-9 (one line breaks the wrap: "...in its place (decided 2026-12-08), the name, Admin or Organiser, the Discord steps with their names (StepList),"), profile.css:7-8, ProfileSettings.jsx:8-12 ("the player figure (FigureEditor.jsx)," alone on a line), profiles.test.jsx:8-9, session/SessionContext.jsx:7-9 (the `features` sentence is spliced into the wrapped text), session/SessionEndedNotice.jsx:8 and 9, styles/botAdminTheme.css:11-13, test/fakeSocket.js:5-8, base.css:5 ("Document-wide base styles" while it holds page rules, see 14-2), botAdminTheme.test.js:11 (see 14-4).
- Today: headers were extended by inserting phrases, so the wrap points are wrong and a few statements are stale.
- Simpler: re-flow the headers once, and drop the statements that the code no longer makes.
- Owner sees a difference? no.
- Size: small.

### 14-11 Call recording compose: egress runs on the host network with SYS_ADMIN, Redis without a password [small] [security]
- Where: deploy/calls/docker-compose.recording.yml:26-31 (redis, host network, `--bind 127.0.0.1`, no `requirepass`), 62-67 (egress `network_mode: host`, `cap_add: [SYS_ADMIN]`), 81-90 (API secret in `EGRESS_CONFIG_BODY` env).
- Today: documented and bound to loopback, images pinned by digest (good). Any local process on the VPS can use Redis and so enqueue egress jobs; a Chrome sandbox escape in egress lands with SYS_ADMIN on the host network. This is the accepted LiveKit design, not an error, but it is a standing privilege the owner should know.
- Simpler/safer: `requirepass` from the `.env` (LiveKit and egress both support a Redis password); Chrome inside egress already needs the sandbox, so keep SYS_ADMIN; nothing else to remove.
- Owner sees a difference? no.
- Size: small.

No other security findings in the slice. Checked and fine: the profile/game results texts are written as React text (GameResults.jsx:38-52; the server validates the game's answer in server/src/games/memberSummary.js:43-62 and sets `path` itself at 103); ProfileName builds its link from `encodeURIComponent` (profilePath.js:12) with `noopener noreferrer`; the password worker runs only whitelisted operations (passwordHashing.worker.js:21, `Object.hasOwn`); the browser sends only the auth key, never the password or wrap key (credentials.js:34-38, pinned by credentials.test.js); `SIGNED_IN_KEY` stores only "1"; `goToNext` uses `window.location.replace` only for `/games/<x>` paths that passed the local-path rule (see 14-1 for the rule's gap).
