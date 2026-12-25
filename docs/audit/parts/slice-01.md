Slice 01: 51 files, about 4900 lines read (LICENSE's 662 included), 13 findings.

(useWholeItems, useScrollPin, useOlderOnTop and aboveKeyboard are not in this slice. The command guard is covered by 01-1: it is the website's own, the kit has none.)

### 01-1 Command guard: a website-only hook that overlaps the deny list, and has gaps [medium] [security] [FOR THE KIT]
- Where: .claude/hooks/command-guard.mjs:1-205; .claude/settings.json:28-66 (deny), 88-100 (hook); server/test/commandGuard.test.js; CLAUDE.md rule 8.
- Today: a 205-line quote-aware shell scanner. Nothing like it is in node_modules/@seasonal/kit (grep for command-guard, PreToolUse, hooks/ finds nothing), so it is this repo's own copy of a rule that CLAUDE.md says is shared ("one command per call", "no force push", "no worktree" are HANDBOOK rules). The same three rules (force push, worktree, history rewrite: filter-branch/filter-repo) are ALSO written as deny patterns in settings.json:29-49, so one job has two mechanisms. The deny patterns are bypassable (`git -C . push -f`, extra spaces, quoting), which is exactly why the guard exists; the guard in turn does not cover what only the deny list covers (rebase, reset --hard, commit --amend, branch deletion on origin `git push origin :x` and `-d`, `--mirror`, `git branch -D`, which CLAUDE.md rule 5 forbids). So neither list is complete and the reader cannot tell which one is "the" rule. It also cannot see inside `bash -c "..."`, `sh -c`, `node -e` or `$(...)`; `rg --pre <cmd>` and `git diff --ext-diff` run programs although `rg`/`git diff` count as "read-only" (isReadOnly, lines 127-147).
- Simpler: the kit ships one hook (one list of blocked git forms, one place for the tests), every Seasonal repo uses it, and settings.json keeps only what the hook cannot say (file Read/Write rules). If it stays here: move every git rule into the guard (rebase, reset --hard, --amend, `push` with `:ref`/`-d`/`--mirror`, `branch -D`) and delete the git lines from settings.json deny, and put the test beside the hook, not in server/test.
- Owner sees a difference? No (only the agent's blocked/allowed commands).
- Size: medium.

### 01-2 Secret-file protection is only on the Read tool; Bash can read .env and DEV-ADMIN.txt [small] [security]
- Where: .claude/settings.json:20-23 and 8-21 (allow `cat`, `head`, `tail`, `grep`, `node *`, `npm *`), 69-84 (deny Read of .env*); CLAUDE.md rule 8 ("Never touch .env or data/DEV-ADMIN.txt").
- Today: `Read(**/.env*)` is denied, but `Bash(cat *)`, `head`, `tail`, `grep`, `find`, `node *` are allowed, and the guard (command-guard.mjs) does not look at paths, so `cat .env` is allowed. `data/DEV-ADMIN.txt` is not denied anywhere in .claude (grep finds no DEV-ADMIN in .claude). The 16 deny lines (69-84) exist only because the deny glob has no "except .env.example" form.
- Simpler: add the path check to the guard (one regexp over the words of every Bash/PowerShell call: `\.env(\.|$)` not followed by `example`, and `DEV-ADMIN`), and in settings.json deny `Read(**/DEV-ADMIN.txt)`. Or rename the example file to `env.example` (or `example.env`) so one line `Read(**/.env*)` is enough and the 14 odd character-class patterns go (also .gitignore:19-21, .dockerignore:12-13 lose their exception). The 16 deny patterns are also easy to get wrong (e.g. `.env.example.bak` is a deliberate hole closed by `.env.example?*`).
- Owner sees a difference? No.
- Size: small.

### 01-3 CI lists every deploy test three times, one step each [medium]
- Where: .github/workflows/ci.yml:12-31 (header), 251-301 (one step per test script, 16 steps), 339-352 (shellcheck file list); deploy/test/*.sh.
- Today: each `deploy/test/*.test.sh` is named in the header comment, again as its own step with its own prose title, and a third time in the shellcheck argument list. Adding a test means three edits that must agree (and the header already lacks `executable.test.sh` and `renovate.test.sh` in its list of tests, though both run: stale).
- Simpler: one step `for t in deploy/test/*.test.sh; do bash "$t"; done` (server-hardening.test.sh needs sudo: run it as its own step, or run the loop under sudo), one shellcheck call over `deploy/test/*.sh deploy/install/lib/*.sh ...`, and the header says "every deploy/test/*.test.sh" instead of listing them. A new test is picked up by dropping the file in. (The one-line per-test titles are lost; the loop can `echo "== $t"`.)
- Owner sees a difference? No (a shorter CI log with one step instead of 16).
- Size: medium.

### 01-4 ci.yml header is a 45-line copy of the workflow, and disagrees with CLAUDE.md on what is "docs only" [small]
- Where: .github/workflows/ci.yml:1-45, 117-123; CLAUDE.md rule 4.
- Today: the header re-tells every job and every test; the code is the truth and the header goes stale (see 01-3). The docs-only rule is `^([^/]+\.md|docs/.*|reports/.*|\.github/.*\.md)$` (line 122): it includes `reports/**` (any file type), CLAUDE.md rule 4 says "Markdown at the root, docs/**, .github/**/*.md" without reports. `docs/.*` and `reports/.*` also accept non-Markdown files (a script under reports/ would skip all code checks).
- Simpler: header of 8 lines (what each job is for, pointer to docs/DEPLOYMENT.md); make CLAUDE.md and the regexp say the same thing (decide whether reports/** belongs; restrict `docs/**` and `reports/**` to `.md` plus the design folder if wanted).
- Owner sees a difference? No.
- Size: small.

### 01-5 Pinning is not uniform: floating tool versions and one digest pinned three times [small] [security]
- Where: .github/workflows/knip.yml:38-39 (`npx --yes knip@6`), nightly.yml:40 (`trivy:latest@sha256`), ci.yml:75-76, static.yml:110 and 128 (same gitleaks/osv-scanner digests copied), nightly.yml:69 (`npm install ... typescript@5.9.3 @types/node@24.19.4`, direct deps pinned but their transitives resolved at run time).
- Today: static.yml's header says each tool is "pinned to an exact version" but knip is `@6` (a floating major; the template line says exact), run by `npx --yes` on a runner with the checkout. The `latest@sha256` tag in the trivy name contradicts itself (the digest wins, the tag text misleads a reader). The gitleaks and osv-scanner image pins exist in ci.yml (env) and again in static.yml (job env, twice): three places to bump, and test deploy/test/renovate.test.sh must know all of them.
- Simpler: `knip@6.x.y` exact; name the trivy tag as the version it is; the nightly static jobs read the digests from one place (a small `.github/pins.env` read via `$GITHUB_ENV`, or just reuse the same three env lines through a reusable workflow). The kit's templates should pin exactly (FOR THE KIT if the kit template says `@6`).
- Owner sees a difference? No.
- Size: small.

### 01-6 zizmor ignore is a line number [small]
- Where: .github/zizmor.yml:15 (`nightly.yml:66`), nightly.yml:66.
- Today: the exception for "adhoc-packages" is addressed by line 66 of nightly.yml; any edit above it silently re-enables the finding on the wrong line (and it already points at `run: |`, the line of the step's first line, not its `npm install` line 69).
- Simpler: either add typescript and @types/node as devDependencies of the repo (the reason given: "package files stay as they are" is a self-made rule; the nightly typecheck then needs no ad-hoc install and no `reports/tsc-tools` folder and no ignore), or move the install into its own step so the line of the finding is stable.
- Owner sees a difference? No.
- Size: small.

### 01-7 SECURITY.md carries a dated list of CVE numbers [small]
- Where: SECURITY.md:29-43.
- Today: "Known and accepted" lists fourteen CVE ids and packages "State of 2026-12-23" from one trivy scan. The nightly run (nightly.yml image job) produces this list every night; the policy copy is out of date the day after, and a reader of the policy (a reporter) learns nothing from it. The npm audit/osv line is also a dated claim.
- Simpler: say once what is accepted by rule ("Debian packages without an upstream fix; the nightly trivy report, docs/DEPLOYMENT.md 'Nightly checks', lists them") and keep the COEP item (the only real design decision). No CVE ids, no date.
- Owner sees a difference? No.
- Size: small.

### 01-8 botAdminThemePlugin reads the font folder on every dev request [small]
- Where: client/botAdminThemePlugin.js:49-60 (fontFiles() at line 57), 31.
- Today: the dev middleware runs for every request the dev server gets; for every URL that is not the theme CSS it calls `readdirSync(fontDir)` (line 57) before deciding to `next()`. Works, but a directory read per asset request, and the check order is backwards (it filters by folder content first, by URL prefix only inside `font`).
- Simpler: `if (!url.startsWith(FONT_URL)) return next();` first, then the file name check (still against the list: that also keeps path traversal out; keep it).
- Owner sees a difference? No (dev only).
- Size: small.

### 01-9 The same call set-up is typed eight times in the browser specs [medium]
- Where: client/e2e/calls.spec.js:35-43, callEmbed.spec.js:37-44, callFit.spec.js:76-82, callLayout.spec.js:57-63, callPolls.spec.js:22-29, callShare.spec.js:27-34, callShared.spec.js:37-49, and embedLow.spec.js:255 (outside this slice).
- Today: each spec builds `newRequest.newContext({ baseURL, storageState: ADMIN_STATE, extraHTTPHeaders: { Origin: baseURL } })`, posts `/api/calls`, reads `.call`, posts `/start` and expects 200; four also join the host (`openCall` + "Join call" click). callPage.js (the helper for "open a call page") is the natural place and has only `openCall`.
- Simpler: `startCall(baseURL, title)` in callPage.js returning `{ api, call }` (and optionally `joinAsHost(browser, call)`); the specs lose about 7 lines each and a later change of the API (the Origin header, a body field) is one edit. Same helper could `end` the call in a `finally`, which the specs now skip when an assertion fails (the call then stays live in the run's database for later specs).
- Owner sees a difference? No.
- Size: medium.

### 01-10 `SERVER` origin and the "admin API context" are repeated in five or more specs [small]
- Where: client/e2e/accounts.spec.js:23, chatDrawer.spec.js:18, chatPanels.spec.js:15 (+ embed.spec.js:16, embedForeign.spec.js:22 outside the slice); chatPanels.spec.js:39-43, chat.spec.js:16-20, admin.spec.js:19-23.
- Today: `const SERVER = \`http://127.0.0.1:${SERVER_PORT}\`` is defined by hand in each spec; ports.js already exports SERVER_PORT and DEV_PROXY_URL.
- Simpler: export `SERVER_URL` from ports.js (and an `adminApi(baseURL)` helper next to ADMIN_STATE in adminState.js).
- Owner sees a difference? No.
- Size: small.

### 01-11 Two ways to make a test member: API registration and addMember [small]
- Where: client/e2e/admin.spec.js:16-28, chat.spec.js:15-26 (register through /api/auth/register, result not checked), vs accountDelete.spec.js:22, adminUserRow.spec.js:26 (addMember from members.js).
- Today: members.js's header says the specs write members straight into the database because the per-IP registration limit would otherwise be used up; admin.spec.js and chat.spec.js still register through the API, and ignore the response status (a refused registration, e.g. the limit, shows as a confusing later failure: "searchbox finds nothing"). Each of them also needs its own empty cookie-jar workaround (admin.spec.js:16-23 comment, chat.spec.js:16-20).
- Simpler: `addMember(name)` + `memberPage(browser, name)` in both; delete the registration copy and the cookie-jar comments. The `/api/auth/register` path stays covered by accounts.spec.js.
- Owner sees a difference? No.
- Size: small.

### 01-12 Magic numbers in specs that duplicate the source [small]
- Where: client/e2e/botAdminTheme.spec.js:31 (`toHaveLength(5)` fonts), 52/56 (rgb literals of two tokens), accountNarrow.spec.js:22-29 and 67 (`count: 6` next to the list of six titles), accountDesktop.spec.js:19-24 and accountNarrow.spec.js:17-20 (size lists).
- Today: the font count and the token colours are written again in the test, so a new weight or a changed token breaks a test that is not about it (a new font file: red; a colour change in tokens.css: red). `count: 6` repeats `SECTIONS.length`.
- Simpler: count the `@font-face` blocks in the stylesheet itself (`css.match(/@font-face/g).length`) and compare each url to `client/src/assets/fonts`; read the expected colours from the token with getComputedStyle on a `:root` probe; `count: SECTIONS.length`. The two size lists are the owner's windows (CLAUDE.md rule 6) and could come from one shared constant.
- Owner sees a difference? No.
- Size: small.

### 01-13 GAMES_BINGO_EMBEDDED, a legacy switch next to GAMES_EMBEDDED [small]
- Where: .env.example:99-101; server/src/config.js:196-203; server/src/games/embedded.js:10,30; deploy/install/lib/games.sh:104-109 (the installer already unsets it); server/test/embeddedGames.test.js (7 uses); deploy/test/games.test.sh; docs/ARCHITECTURE.md, AUTH.md, DEPLOYMENT.md.
- Today: two mechanisms for "bingo is embedded": the comma list GAMES_EMBEDDED and the older 0/1 GAMES_BINGO_EMBEDDED, "the switch of installs from before the list". The installer's write_site_env removes the old key (games.sh:109), so after the owner's next update it is no longer set anywhere.
- Simpler: delete the variable from config.js, embedded.js, .env.example, tests and the three docs; keep the `kv_unset` line one more release so old files are cleaned, then drop that too.
- Owner sees a difference? No (the server changes only on the owner's update; only an unmigrated server that still has the key would lose bingo until the list names it).
- Size: small.
