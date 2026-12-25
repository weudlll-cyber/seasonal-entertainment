Slice 19: 56 files, about 4500 lines read, 14 findings.

### 19-1 Dark design mockups are copies of the light ones, and neither opens on its own [small]
- Where: docs/design/se-style/StyleBlocks2Dark.dc.html:117 and StyleSubpagesDark.dc.html:125 against StyleBlocks2.dc.html:117 and StyleSubpages.dc.html:125; README.md:12-15 lists all four.
- Today: `diff` shows one difference per pair, `"default":true` instead of `false` in the props line. Each file already has its own light/dark toggle (`toggle`, `t` tokens). Two files of 161 and 188 lines are pure copies. All four load `./support.js` (line 6) and `/_blob/...` fonts and images that are not in the repo, so they cannot be shown outside the design tool; they serve as markup reference only (DESIGN.md:263 and :455 name only the light files; the dark ones are named only in the design README).
- Simpler: keep the two light files (they contain both themes) and state in README that the dark view is the toggle or `dark=true`. The kit/owner rule "kept exactly as approved" is kept for the content.
- Owner sees a difference? No (docs only).
- Size: small.

### 19-2 One day length defined sixteen times [small]
- Where: server/src/accounts/accountChanges.js:26 (`24 * 60 * 60_000` inline), server/src/accounts/deletionJournal.js:17 (`DAY_MS`); the same constant is declared in server/src/backup/backup.js:31, backup/recordings.js:41, bots/events.js:34, bots/images.js:20, bots/prices.js:14, bots/fixtures.js:37, calls/eventLink.js:20, chat/retention.js:29, directFiles/routes.js:48, discord/store.js:12, http/session.js:22, recap/sources.js:19, reference/sync.js:17, uploads/routes.js:47, plus `DAY` in season/routes.js:24, shared/seasonClock.js:25; HOUR_MS in four more files. The spellings differ (`60_000` or `60 * 1000`).
- Today: every file builds its own millisecond constants.
- Simpler: one small `server/src/time.js` (or `shared/time.js`, which the client and `seasonClock.js` could also use) exporting `HOUR_MS`, `DAY_MS`.
- Owner sees a difference? No.
- Size: small (mechanical, many files).

### 19-3 Four ways to ask "was this script started directly", two ways to get the script's folder [small]
- Where: scripts/calls-binary.mjs:75 (`process.argv[1] === fileURLToPath(import.meta.url)`), scripts/build-bot-fixtures.mjs:34, scripts/dev-watch.mjs:90 and scripts/export-steps.mjs:62 (`process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)`). Folder: scripts/coverage.mjs:16 uses `import.meta.dirname`; build-app-icons.mjs:19, build-brand-images.mjs:23, build-bot-fixtures.mjs:26, pictures/settings.mjs:14, pictures/review.mjs:25, calls-binary.mjs:35 use `path.dirname(fileURLToPath(import.meta.url))`.
- Today: the plain comparison in calls-binary.mjs is the weaker form (a relative `argv[1]` never equals the URL path); two mechanisms for one job.
- Simpler: `if (import.meta.main)` (Node 22.18+ and 24.2+; package.json:9 requires >=22.22) and `import.meta.dirname` everywhere.
- Owner sees a difference? No.
- Size: small.

### 19-4 Picture run: port special case written twice, hand-copied "not free" list, dead finding kind, stale remark [small]
- Where: pictures/settings.mjs:20-21 (`PAGES === 5381 ? [3801, 7885] : [PAGES + 1, PAGES + 2]`) and pictures/reviewArgs.mjs:38-39 (the same test again, `5381`/`[5381, 3801, 7885]`); reviewArgs.mjs:17 `NOT_FREE = [3800, 3810, 3811, 5380, 5390, 5391, 7880, 7890]`; pictures/findings.mjs:16 `KINDS = [..., 'other']`; pictures/demo.mjs:26 "(the sheet)".
- Today: the default triple lives in two files, and a change of one leaves the other wrong. NOT_FREE is a copy of ports from client/e2e/ports.js and ARCHITECTURE.md and is already incomplete: the pretend Discord's 3812 (ports.js:25) and LiveKit's ICE ports (the two after 7880 and 7890, calls-dev.mjs:17) are missing. `'other'` is produced nowhere under scripts/ (candidates.mjs only makes overlap, cut, scroll), so the report prints an always-empty row. "(the sheet)" points at nothing in the repo.
- Simpler: settings.mjs exports one `portsFor(pages)` that reviewArgs.mjs imports; NOT_FREE built from `client/e2e/ports.js` plus 3800/5380/7880 and their following ports; drop `'other'`; reword the comment.
- Owner sees a difference? No (the report loses one empty row).
- Size: small.

### 19-5 Picture scripts set the e2e database folder by a module-loading race [medium]
- Where: pictures/seed.mjs:17-22 (`Object.assign(process.env, demoEnv())`, then `await import(...)`); pictures/chatViews.mjs:14-15, pictures/stage.mjs:15, pictures/shoot.mjs:34 (each `await import('../../client/e2e/members.js' ...)`). client/e2e/members.js:31 and adminState.js:17 call `path.join(process.env.SE_E2E_DIR, ...)` when first loaded.
- Today: only seed.mjs sets `SE_E2E_DIR` first; chatViews.mjs, stage.mjs and shoot.mjs import the same modules without setting it and work only because these top-level imports resolve a moment after seed.mjs's first lines have run (module order in shoot.mjs:23-30 puts chatViews and stage before seed). It rests on top-level-await scheduling, not on a written order; a reordered import or a cached module breaks it with "path argument must be of type string".
- Simpler: set the environment in one place that is imported first (settings.mjs already holds `demoEnv()`; apply it there, or a tiny `env.mjs` first in shoot.mjs), then use plain static imports in all four files.
- Owner sees a difference? No.
- Size: small to medium.

### 19-6 "Request must succeed" and "log a member in over the API" written three times [small]
- Where: pictures/seed.mjs:30-34 (`send`), pictures/stage.mjs:42-43 and :50-54 (`succeed`, a second inline check), pictures/chatViews.mjs:38-39 (third copy); member API login: seed.mjs:155-160 and chatViews.mjs:29-33 (create context, `authKeyFor`, post `/api/auth/login`).
- Today: each file has its own throw-on-not-ok wrapper with its own message format, and the login sequence is repeated.
- Simpler: one `pictures/api.mjs` with `send(api, method, url, data)` and `signedInApi(name)`; seed, stage and chatViews use them.
- Owner sees a difference? No.
- Size: small.

### 19-7 "npm through a shell" spawn written six times, two without the semgrep note [small]
- Where: scripts/coverage.mjs:22-30, scripts/dev.mjs:31-34, scripts/e2e.mjs:18-25, scripts/verify.mjs:32-35 (each with the `nosemgrep` comment and its own explanation); pictures/demo.mjs:19 and :21, pictures/seed.mjs:168-172 (same `shell: true`, no note).
- Today: six copies of "shell: true so npm/npx resolves on Windows", three comment texts for the same reason.
- Simpler: one `scripts/run.mjs` exporting `runNpm(args, options)` (single place for the shell flag and the justification); or, for the fixed commands, call `process.execPath` with `npm_execpath`.
- Owner sees a difference? No.
- Size: small.

### 19-8 knip.json carries a stale ignore entry and hides undeclared dependencies [small]
- Where: knip.json:8-14 (`ignoreDependencies`: dependency-cruiser, better-sqlite3, sharp, livekit-server-sdk, @vitest/coverage-v8); package.json:37-48 (root devDependencies); client/package.json declares none of the three.
- Today: dependency-cruiser is declared in no package.json (run with `npx --yes dependency-cruiser@18.9.1`, .github/workflows/static.yml:100), so its entry ignores nothing. `sharp` and `better-sqlite3` are imported by root scripts (build-app-icons.mjs:17, export-steps.mjs:19, pictures/seed.mjs:13) and `better-sqlite3`/`livekit-server-sdk` by client/e2e (members.js:24, calls.spec.js:14, embeddedCall.js:11) without being declared in the workspace that imports them; they work only because the server workspace hoists them. The ignore list is what hides it from knip.
- Simpler: delete the dependency-cruiser entry; declare the used packages in the workspace that imports them (root or client devDependencies) and drop the three ignores, or write one comment in knip.json saying why they stay ignored.
- Owner sees a difference? No.
- Size: small.

### 19-9 create-dev-admin writes to .env before its production check [small] [security]
- Where: scripts/create-dev-admin.mjs:41-48 (header line 18 says it refuses `NODE_ENV=production`).
- Today: the script appends `SESSION_SECRET=` to `.env` and loads the file (lines 41-45), and only afterwards reads the config and throws if it is production (line 48). Run with production settings, it has already changed `.env` and then still refuses; only the refusal is in the right place for the database and bootstrap.
- Simpler: check `process.env.NODE_ENV` (or call `readConfig()` before the `.env` write and test `isProduction`) first, then touch `.env`.
- Owner sees a difference? No (a wrong run refuses without leaving a changed `.env`).
- Size: small.

### 19-10 Bootstrap hashes the password key before it looks for an existing admin [small] [security]
- Where: server/src/accounts/bootstrap.js:50 (`hashPassword`), 53-56 (admin count inside the transaction). The dev script already avoids the same cost (scripts/create-dev-admin.mjs:117-119, comment "would be work for a bootstrap that can only answer an admin exists").
- Today: every request with the right token pays a bcrypt hash (cost 12, about 250 ms) and only then learns 409 `bootstrap_done`. The route is token-gated and rate-limited, and the token is removed after the first admin, so the risk is small; the check inside the transaction must stay for the race.
- Simpler: a cheap `countAdmins(db) > 0` check with the 409 before `hashPassword`; keep the transactional check as the race guard.
- Owner sees a difference? No.
- Size: small.

### 19-11 "Password, then second factor" proof duplicated; shadowed `removed` [small]
- Where: server/src/accounts/deleteRoutes.js:47-52 and server/src/twofa/routes.js:114-118 (its own comment at deleteRoutes.js:45 says "the same proofs as turning 2FA off"); server/src/accounts/deletion.js:44-46 (`const removed = db.transaction(() => { ... const removed = ...`).
- Today: both routes compute `provesPassword`, check `isTwoFactorEnabled`, call `acceptSecondFactor(... secondFactor(req.body))` and answer 401 with nearly the same message ("Password or code is wrong." both). Two copies of a security rule can drift (for instance the order "password first, so a wrong password never uses a code" is documented only in one). In deletion.js the inner `removed` hides the outer one.
- Simpler: one `provesPasswordAndFactor(db, config, userId, authKey, body)` next to `provesPassword` in passwordProof.js (or in twofa/store.js), used by both; rename the inner constant (`chatRemoved`).
- Owner sees a difference? No.
- Size: small.

### 19-12 Backup script repeats the retention days as text [small]
- Where: scripts/backup.mjs:5-6 (header "older than 14 days") and :55 (`more than 14 days ago`); the real value is `KEEP_DAYS = 14` in server/src/backup/backup.js:30 (exported and used by recordings.js:37). Similar: server/src/accounts/deletionJournal.js:9 and :19 say "30 days" beside `JOURNAL_DAYS = 30` (line 16).
- Today: a changed constant leaves the printed text wrong.
- Simpler: import `KEEP_DAYS` in backup.mjs and print it (`${KEEP_DAYS} days`); reword the headers to "KEEP_DAYS" / "JOURNAL_DAYS".
- Owner sees a difference? No (same text while the value is 14).
- Size: small.

### 19-13 Logo crop boxes written in two places [small]
- Where: scripts/build-brand-images.mjs:38-42 (the boxes in code) and docs/design/se-style/README.md:35-36 (same five boxes in prose); README.md:19-31 also repeats the blob-to-image table that the script's `IMAGES` list and DESIGN.md:66 describe.
- Today: the script header (lines 8-10) says the boxes come "from the design reference"; the reference and the code each hold a copy.
- Simpler: keep the numbers only in the script (it is the source that produces the files) and let README say "see scripts/build-brand-images.mjs".
- Owner sees a difference? No.
- Size: small.

### 19-14 e2e.mjs passes typed arguments through a shell string [small] [security]
- Where: scripts/e2e.mjs:17-25 (`args = process.argv.slice(2).join(' ')`, `spawnSync(\`npx playwright test ${args}\`, { shell: true })`); the same joined-string pattern in scripts/coverage.mjs:25-29 is fixed text and fine.
- Today: arguments are joined without quoting. An argument with a space, `&` or `;` (a test title filter such as `-g "two words"`) is split or run by the shell. Only the person at the keyboard supplies them, so it is a robustness fault, not a remote one; the nosemgrep comment records the reasoning.
- Simpler: `spawnSync('npx', ['playwright', 'test', ...process.argv.slice(2)], { shell: process.platform === 'win32' })`, or run playwright's CLI through `process.execPath` with its `cli.js`, with no shell string.
- Owner sees a difference? Yes, in the good sense: `npm run test:e2e -- -g "two words"` works.
- Size: small.
