Slice 18: 12 files, 4459 lines read, 7 findings.

### 18-1 HANDOVER state section is already behind master [small]
- Where: docs/HANDOVER.md:13-22 (section 2), 3, 9.2
- Today: says `master` is `985e8d3` (PR #167) and "Open pull requests: none"; the branch under audit sits at `dd9af61` (merge of PR #172, after #168-#171). The page says itself it is "checked that day", and 9.2 tells the next session to correct it, so it goes stale with every merge.
- Simpler: drop the commit id, run ids and PR number from section 2 (keep only the kit pin and the standing rules); `git log` and `gh run list` already answer the rest. Then the page cannot contradict the repo.
- Owner sees a difference? No.
- Size: small.

### 18-2 GAME-INTEGRATION section 7 says "not merged yet" but the feature is on master [small]
- Where: docs/GAME-INTEGRATION.md:356 ("Built on `night/2026-11-14`, not merged yet"); also docs/DEPLOYMENT.md:474 and docs/AUTH.md:675 (branch name as the only status)
- Today: `server/src/games/memberSummary.js` exists and `server/src/profiles/routes.js:92` serves `GET /:username/games`, so it is merged. The "Labels" list (line 22-27) defines "Built" as "merged into master", which section 7 contradicts. Three docs name a night branch that no longer exists (HANDOVER: only `master` on origin).
- Simpler: write "Built (decided 2026-11-14)" and drop the branch name in all three places; keep the "not wired by the installer yet" sentence, which is the real open point (BACKLOG.md:45, :102).
- Owner sees a difference? No.
- Size: small.

### 18-3 DEPLOYMENT lists the watchdog's game health addresses incompletely [small]
- Where: docs/DEPLOYMENT.md:560-565 versus docs/GAME-INTEGRATION.md:318-319 and deploy/install/lib/games.sh:70-77
- Today: DEPLOYMENT names Bingo and Mini Games, then "a game without a documented address, at its start page". The code (`game_health_path`) and GAME-INTEGRATION also have Seasonal Race at `/games/race/api/health`. So the same fact is written in two docs and one copy lags (the race is read as "start page" in DEPLOYMENT).
- Simpler: DEPLOYMENT keeps one sentence and points to GAME-INTEGRATION "A game's health address" (which already says "the website changes `game_health_path` and this section"); the per-game list lives only there.
- Owner sees a difference? No.
- Size: small.

### 18-4 Nightly workflow list is written twice and differs [small]
- Where: docs/DEPLOYMENT.md:1270-1286 (table of five workflows) versus docs/HOW-TO-CHECK.md:114-118 (six, with `codeql.yml`); .github/workflows/codeql.yml:20 (`41 4 * * 1`, weekly)
- Today: DEPLOYMENT's table has no codeql and says all of them are "never on a push or pull request"; the real set has a sixth, weekly, scheduled run. Times in the table (02:23, 03:11, 03:37, 04:41, 05:13) do match the crons of the other five.
- Simpler: keep the table only in HOW-TO-CHECK (the operator page, where CLAUDE.md rule 7 sends every order) and let DEPLOYMENT link to it; or add the codeql row. One list, one place.
- Owner sees a difference? No.
- Size: small.

### 18-5 DEPLOYMENT.md is a 1521-line file with several jobs and repeated lists [medium]
- Where: docs/DEPLOYMENT.md whole file; examples: CI test list at 1515-1521 versus the longer list at 1266-1268 (the first names two scripts, the second six); the games' installer paths, watchdog and HSTS text partly repeated in GAME-INTEGRATION.md, ARCHITECTURE.md and the installer's own `--help`
- Today: one file holds the installer reference, two bot-embed pages (about 130 lines), the watchdog, auto-updates, monthly maintenance, update flow, Renovate policy, backups (server, Windows, Linux/macOS), restore and a restore drill, troubleshooting, installer tests, nightly checks, a by-hand reference and a file map. The CI paragraph at 1515-1521 is an older, shorter copy of what 1266-1268 says (it omits push, price bot, update copy, backup listing, recovery key tests).
- Simpler: split along the owner's own tasks (Install and update / Backups and restore / Bot admin pages / Server care: watchdog, updates, maintenance / By-hand reference), delete the old CI paragraph and the by-hand "Files" table rows that only repeat the headings. Pure move plus deletion of stale copies; no content decisions.
- Owner sees a difference? No (docs only), but fewer places to keep in step.
- Size: medium.

### 18-6 DESIGN.md pins implementation details that live in code and have drifted [small]
- Where: docs/DESIGN.md:533-534 (`se.accountSections` "client/src/components/Disclosure.jsx"; the key is declared at client/src/pages/AccountPage.jsx:35); 166 (`se.theme`, which is the kit's key in node_modules/@seasonal/kit/dist/theme.js, not in this repo); 283-297 and 345-390 (one-off measurements, pixel values and dates of past fixes: "9px to spare", "31px too tall", "8 random windows")
- Today: the file mixes the rules (tokens, shell, theme logic) with a change diary of home-layout fixes. A reader cannot tell which pixel numbers are rules and which are history; HANDOVER section 4 says the layout rules are being rebuilt in the kit (useWholeItems, scroll hints are to be removed), so large parts of "Shorter and narrower windows" and "Nothing is cut" describe a mechanism that is planned to go.
- Simpler: keep rules, move dated measurements to DECISIONS/BACKLOG archive (CLAUDE.md rule 10 already says settled decisions move to docs/archive/), and say "the kit owns the scroll and fit behaviour" once. The Disclosure key sentence should name AccountPage.jsx.
- Owner sees a difference? No.
- Size: medium.

### 18-7 Games' status snapshot mixes three verification dates [small]
- Where: docs/GAME-INTEGRATION.md:12-18 (commits "verified 2026-11-07"), 279-283 ("checked 2026-11-22"), 305-307 and 435-436 (2026-11-22), 481 (2026-11-22); docs/concepts/shared-call.md:43-45 ("Status ... not built") against its own line 289 and the decided 2026-11-25 notes
- Today: the top table pins game commits from 2026-11-07, while later sections quote newer commits (e.g. `a43209a`, `66743d9` in OPEN-ROUNDS.md and section 8) and "checked 2026-11-22". Nothing says which game-side fact is current; the table's commits are over seven weeks old. shared-call.md is a measurement note whose first paragraph still says "not built" and whose "Proposed design" contradicts the decisions list above it (viewer identity, creator-only sharing, public read polled every 5 s with `Cache-Control max-age=5`); the file says "where these differ ... these hold" but a reader has to apply that rule section by section.
- Simpler: GAME-INTEGRATION: remove the commit table and keep a single "last checked" date per game next to each "Current:" sentence (already how sections 5, 6, 8 do it). shared-call.md: mark the proposal sections 2, 4 and the design as superseded with one line each, or archive the note (docs/archive/) now that the contract is in GAME-INTEGRATION section 9.
- Owner sees a difference? No.
- Size: small.

No security findings in these docs. Claims spot-checked against code and found correct: HSTS and helmet use, `immutable` 365-day assets cache (server/src/app.js:281), kit pin v0.67.6 in both package.json files, `engines.node` range, session idle default 7 days (accounts.js:15-23), recap zone Vienna, e2e ports 3810/3811/7890, LiveKit limits 2 CPU / 2 GB, token colours and radii in tokens.css, the referenced client/server files exist.
