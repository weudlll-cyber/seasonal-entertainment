# How to check

One entry per check or helper this repository uses: how to run it, what it touches, where its
output goes. Read this before the first check of a task (CLAUDE.md, "Working cheaply"). When a
check had to be searched, guessed or retried, write the working way in here in the same commit.

Every command runs from the repository root in Git Bash (the agents' shell), one command per
line: the command guard (`.claude/hooks/command-guard.mjs`) refuses `&&`, `;`, `|` and a second
line. `VAR=value command` sets a variable for that one command. Long output goes to
`reports/logs/` (git-ignored); read only the failing part (`grep -n -i "fail\|error" <log>` or
`tail -n 60 <log>`). "Verified" means the command was run as written on that date.

## The working routine

The rules are in CLAUDE.md, "Working routine" (decided 2026-12-14). Their order of work:

1. A fault appears: is it from the last change (`git diff`, `git log -1`)? Then rework that
   change.
2. Before repairing: `git log --format="%h %ad %s" --date=short -- <file>`, and for one rule
   `git log -L "/^<selector> {/,+8:<file>"`. Repaired more than once: rework at the cause.
3. Change, then the small test: that workspace's tests of the touched files ("One test file
   alone") and the changed screen at the three windows ("Pictures of one screen").
4. All small tests pass: the larger test, once ("Taking the pictures", limited to the touched
   screens), every picture looked at full size. A fault found there goes back to step 1.
5. An item that needs the owner is left and written down with its picture and a proposal.

Before step 1 of every order (CLAUDE.md, rule 8): the last nightly runs, "The last nightly runs".

## Fast checks before a push

### Lint of the touched files

Command: `npx eslint <file> <file>`
When: before every push, on each touched `.js`, `.jsx`, `.mjs` file.
Touches: nothing.
Takes: a few seconds.
Output: the terminal; no output means clean.
On failure: each line names file, line and rule; unused variables are errors.
Verified: 2026-12-09.

### Format check of the touched files

Command: `npx prettier --check <file> <file>`
When: before every push, on every touched file (Markdown and JSON included).
Touches: nothing.
Takes: a few seconds.
Output: the terminal; "All matched files use Prettier code style!" when clean.
On failure: it names the files; `npx prettier --write <file>` fixes them, then check again.
Verified: 2026-12-09.

### Unit tests of one workspace

Command: `npm test --workspace shared -- --reporter=dot`
When: before a push that touches the workspace; replace `shared` by `server` or `client`.
Touches: nothing outside the test process (the server tests use their own temporary databases).
Takes: shared about 20 s; server and client several minutes on a busy machine.
Output: the terminal; dots, then the failures only. For server or client on a loaded machine,
send it to a file: `npm test --workspace server -- --reporter=dot > reports/logs/server.log 2>&1`.
On failure: the `FAIL` blocks at the end name the file, test and assertion.
Verified: 2026-12-09 (shared, 86 tests). server and client: not yet verified in this form.

### One test file alone

Command: `npm test --workspace server -- test/commandGuard.test.js --reporter=dot`
When: while working on one file; the path is relative to the workspace (`server/`, `client/`,
`shared/`). `-t "<test name>"` narrows to one test.
Touches: nothing.
Takes: a few seconds.
Output: the terminal.
On failure: as above. Many client tests failing with "Invalid Chai property: toBeInTheDocument"
means the shell stands in `c:\...` with a lower-case drive letter (an agent's shell in VS Code
starts so), which loads the matchers twice: `cd C:/Users/...` to the repository (capital `C`),
then run again. The agent's shell can fall back to `c:` later in the same session: `cd` again.
"Failed to start forks worker … Timeout waiting for worker to respond" (client) means a loaded
machine: the test process did not come up within Vitest's fixed 60 s, so **none of that file's
tests ran**. For **one** file add `--pool=threads --maxWorkers=1`: a thread starts much faster.
With several files the threads lose the matchers ("Invalid Chai property" although the shell
stands in `C:/`): run them with `--maxWorkers=1` and the default pool.
Verified: 2026-12-09 (50 tests, 3 s); the drive letter 2026-12-12; the threads 2026-12-13.

### Install the packages on this PC

Command: `npm ci --ignore-scripts`
When: after a change of `package-lock.json` (a dependency update's branch, or back on `master`).
This PC has no Visual Studio C++ tools, so a plain `npm ci` stops at `better-sqlite3`'s native
build; `better-sqlite3` and `bcrypt` load their bundled prebuilt binaries without it
(docs/DEPLOYMENT.md, the restore rehearsal).
Touches: `node_modules/` (removed and installed anew); stop your own dev servers first.
Takes: a few minutes.
Output: the terminal.
On failure: a plain `npm ci` that failed leaves `node_modules/` incomplete; run the command
above again.
Verified: 2026-12-14.

### npm audit

Command: `npm audit --audit-level=high`
When: before a task's first push, and after every red security job (CLAUDE.md).
Touches: nothing (reads the lockfile, asks the npm registry).
Takes: a few seconds.
Output: the terminal; "found 0 vulnerabilities" when clean.
On failure: fix what it lists in the same push (`npm audit fix`, or a pin in `overrides`).
Verified: 2026-12-09.

### Move to a new kit version

Command: `sed -i "s/seasonal-kit#v<old>/seasonal-kit#v<new>/" client/package.json server/package.json`,
then `npm install > reports/logs/npm-install.log 2>&1`.
When: a task asks for another `@seasonal/kit` release; both workspaces pin it.
Touches: the two package files, `package-lock.json`, `node_modules/`.
Takes: a few minutes.
Output: `git diff --stat` should show a few lines only.
On failure: npm may replace the one shared copy (`node_modules/@seasonal/kit`) by two,
`client/node_modules/` and `server/node_modules/`. Then take master's lockfile, change in it only
the two specs, the kit entry's `version` and its `resolved` commit (`git ls-remote
https://github.com/weudlll-cyber/seasonal-kit v<new>^{}`), and run `npm install` again. Then the
figure tests: `npm test --workspace client -- --reporter=dot src/profiles
src/calls/speakerFigure.test.jsx src/chat/chatFigure.test.jsx` and
`npm test --workspace server -- --reporter=dot test/profileFigure.test.js test/profiles.test.js`.
Verified: 2026-12-12 (v0.57.0 to v0.61.0).

### Coverage

Command: `npm run test:coverage > reports/logs/coverage.log 2>&1`
When: to see which lines the unit tests reach; not part of verify or CI.
Touches: writes `coverage/<workspace>/` (HTML, git-ignored).
Takes: the three workspaces' unit tests, several minutes.
Output: the log; its last lines list the lines covered per workspace. Open
`coverage/<workspace>/index.html` for the files.
On failure: `(tests FAILED)` beside a workspace; search the log for `FAIL`.
Verified: not yet verified.

## Browser tests (Playwright)

The browser tests start their own servers (`playwright.config.js`): the built client on 3810, a
Discord-on server on 3811, Vite on 5390, LiveKit on 7890, all with a fresh temporary data folder
(`scripts/e2e.mjs`). They never touch `data/` or `.env`. The site supports Chromium, Firefox and
WebKit (Safari, also on an iPhone), desktop and phone (decided 2026-12-16); four projects are
configured: `chromium`, `firefox`, `webkit` and `webkit-mobile` (an iPhone 15 in WebKit). A
change is checked in Chromium, the default; `SE_E2E_BROWSERS=firefox` (or `webkit`,
`webkit-mobile`, a comma list, `all`) picks others, after `npx playwright install firefox webkit`
once. The whole suite runs in all four every night (`browser.yml`, one job each). WebKit runs with
service workers blocked (Playwright's WebKit freezes pages a worker controls), so `push.spec.js`
skips there; the call specs need fake media (`client/e2e/fakeMedia.js`) and skip in WebKit.

Stop a demo site (Vite on 5381, next entries) before a browser spec: the test server refuses to
start while another Vite dev process of this project runs. Run the fast unit tests and a browser
spec one after the other, not at the same time: under that load dynamic imports fail and the
key tests time out.

### Build before a browser spec

Command: `npm run build > reports/logs/build.log 2>&1`
When: before every browser spec run: the test server serves `client/dist`, and the config stops
at once without it ("client/dist is missing").
Touches: writes `client/dist/` (git-ignored).
Takes: about a minute.
Output: the log.
On failure: search the log for `error`.
Verified: not yet verified.

### One browser spec

Command: `SE_E2E_DEV_PROXY_PORT=5391 npm run test:e2e -- client/e2e/polls.spec.js --reporter=dot > reports/logs/e2e-polls.log 2>&1`
When: only when the change touches what that spec checks (a UI text, test id, route or event
wording: search `client/e2e/` for it); never the whole suite. `-g "<test title>"` narrows to one
test. 5391: something outside this repository sometimes holds 5390 on the owner's PC, and the
run then fails at once with "http://localhost:5390 is already used".
Touches: a temporary folder in the system temp, deleted afterwards; ports 3810, 3811, 5391, 7890.
Takes: one to a few minutes, plus about a minute for the servers to start.
Output: the log; locally no traces or screenshots are kept.
On failure: search the log for `✘` or `Error:`; the lines after it show the expected and received
values and the spec line.
Verified: not yet verified.

### Reproduce a browser failure from CI

Command: `gh run download <run id> -n playwright-test-results -D reports/ci-<run id>`
When: a CI browser test failed: CI keeps a trace and a screenshot of every failed test for 7 days.
Touches: writes `reports/ci-<run id>/` (git-ignored).
Takes: seconds.
Output: one folder per failed test, with `trace.zip` and the screenshot.
On failure: no artefact means the failure was not in the browser tests: read the job log instead
(see "Wait for a CI run"). Then open the trace:
`npx playwright show-trace reports/ci-<run id>/<test folder>/trace.zip`, and run that one test
locally with the spec entry above and `-g "<test title>"`.
Verified: not yet verified.

## The dev site

### Start the dev site

Command: `npm run dev > reports/logs/dev.log 2>&1`
When: to look at the site by hand. Run it in the background and write down its PID.
Touches: the owner's dev data: `data/seasonal.db`, `data/media/`, `.env` (read). Ports 3800 (API,
restarts when `server/src` or `shared/` is written) and 5380 (Vite, http://localhost:5380). Fake
bot data from `data/bot-fixtures/` when it exists and `.env` does not set the bots.
Takes: about 10 s to answer.
Output: the log; `[dev]` lines name the fake bot data used.
On failure: "EADDRINUSE" means an earlier dev site still runs (see "Stop the dev site").
A deliberate break in `server/src` reaches this running server and the owner's database: stop it
first, or use a demo folder (next entry).
Verified: not yet verified.

### Start the dev site on a throwaway data folder

Command: `DATABASE_PATH=$PWD/data/<name>-demo/seasonal.db MEDIA_DIR=$PWD/data/<name>-demo/media PORT=3801 CLIENT_PORT=5381 API_ORIGIN=http://127.0.0.1:3801 npm run dev > reports/logs/dev-<name>.log 2>&1`
When: whenever a check creates accounts, rooms, calls or polls, or breaks code on purpose: the
owner's dev database is not test data. The other ports keep it apart from an owner's dev site
that may be running; open http://localhost:5381.
Touches: `data/<name>-demo/` only (database, media, the deletion journal and the game status
fixture beside the database). Variables set on the command line win over `.env` (checked
2026-12-09), so `.env` still supplies everything else (session secret, keys, bots). Never edit
or read `.env` for this, and never use `data/DEV-ADMIN.txt`: that is the owner's admin.
Takes: about 10 s.
Output: the log.
On failure: the paths must be absolute: the server resolves a relative `DATABASE_PATH` against
`server/` (npm workspaces), so a relative one lands in `server/data/`. Otherwise as for the dev
site. Delete `data/<name>-demo/` when done (after stopping the site).
Verified: not yet verified.

### Stop the dev site

Command: `taskkill //PID <pid> //T //F`
When: after looking; the PID is the one written down at the start (never stop node by name:
other projects run on this PC).
Touches: that process tree only.
Takes: seconds.
Output: one line per process stopped.
On failure: stopping a background task has left Vite and the API running before. Probe the ports
with Node (`netstat` on this PC prints German states, "ABHÖREN", not "LISTENING"):
`node -e "require('net').createServer().once('error',e=>console.log(e.code)).once('listening',function(){console.log('free');this.close()}).listen(3800,'127.0.0.1')"`
(likewise 5380 on `::1`). Find a leftover's PID with `netstat -ano -p tcpv6` (Vite listens on
`::1`) and by searching saved IPv4 `netstat -ano` output (written to a file, never read whole) for
the API port; then `taskkill //PID <pid> //T //F`.
Verified: not yet verified.

### Create the dev admin

Command: `npm run dev:admin`
When: once per data folder, before signing in as admin. For a demo folder, prefix the same
`DATABASE_PATH=$PWD/data/<name>-demo/seasonal.db MEDIA_DIR=$PWD/data/<name>-demo/media`.
Touches: the database it is pointed at; writes `DEV-ADMIN.txt` beside that database (username
`devadmin`, password, TOTP secret, recovery codes); adds a `SESSION_SECRET` to `.env` only if it
has none. Needs no running server (the app runs in-process).
Takes: about 10 to 30 s (key derivation).
Output: the terminal; the last line is "Dev admin ready.".
On failure: it refuses with `NODE_ENV=production`. Run again is safe.
Verified: not yet verified.

### Sign in as admin, organiser and member

Command: `cat data/<name>-demo/DEV-ADMIN.txt`
When: to sign in on a demo folder: the admin is `devadmin` with that password, and admins need
2FA: the file holds the TOTP secret (any authenticator, or `codeForStep` in
`server/src/twofa/totp.js`) and recovery codes. Organiser and member have no script: register
two accounts on the site's sign-up page, then as admin set the role on `/admin` (roles: member,
organiser, admin; `shared/accountRules.js`). Never read the owner's `data/DEV-ADMIN.txt`.
Touches: nothing (reading); the sign-ups write to the demo database.
Takes: seconds; a few minutes by hand for the two accounts.
Output: the terminal.
On failure: no file means `npm run dev:admin` has not run for that folder.
Verified: not yet verified.

### The build commit and the update notice

Command: `SE_DEV_BUILD_COMMIT=test npm run dev > reports/logs/dev.log 2>&1`
When: to see "A new version of this site is available.". The dev client has no build commit, so
the notice never shows without this. There is no visible build badge on the site: the commit is
in `GET /api/health` (`"commit"`), which the update notice compares against.
Touches: as "Start the dev site".
Takes: as the dev site; the notice shows within seconds after a file in `server/src` is saved.
Output: the log.
On failure: docs/DEPLOYMENT.md, "What visitors see".
Verified: not yet verified.

### The calls dev environment

Command: `npm run dev:calls`
When: to try calls on the dev site: the pinned LiveKit server in dev mode on ws://127.0.0.1:7880
(key pair devkey / secret, accepted outside production only; `.env` must point `CALLS_URL`,
`CALLS_API_KEY`, `CALLS_API_SECRET` at it, docs/CALLS.md). `CALLS_DEV_PORT=7885` moves it.
Touches: `.calls-bin/` (downloads the binary once, checksum-checked); ports 7880 to 7882.
Takes: seconds once the binary is there.
Output: the terminal; "[calls] LiveKit dev server pid ...".
On failure: a checksum mismatch deletes the download; macOS has no release binary (docs/CALLS.md,
"Development").
Verified: not yet verified.

### The LiveKit binary alone

Command: `node scripts/calls-binary.mjs`
When: to fetch the binary before a browser run, or to see where it is.
Touches: `.calls-bin/`.
Takes: seconds when present.
Output: the binary's path.
On failure: as above.
Verified: 2026-12-09.

### The bot fixtures

Command: `npm run dev:bot-fixtures`
When: so the dev site shows the price and event bots with fake data; again to move the sample
week to the current one. `BOT_FIXTURE_DIR=<folder>` writes elsewhere.
Touches: `data/bot-fixtures/` (or `BOT_FIXTURE_DIR`).
Takes: seconds.
Output: "Fake bot data (development only) written to ...".
On failure: it refuses with `NODE_ENV=production`.
Verified: 2026-12-09 (into a scratch folder through `BOT_FIXTURE_DIR`).

### The dev game status (a test game registration)

Command: `npm run dev:game-status -- on`
When: to see a game with open sign-ups: adds the game "Open rounds test" with two open rounds of
the fake host `status.games.test`; `-- off` removes exactly that game and its file
(docs/OPEN-ROUNDS.md, "Trying it locally"). For a demo folder, prefix its `DATABASE_PATH`.
Touches: the database it is pointed at, and `game-status-fixture.json` beside it.
Takes: seconds; the running site reads it within a minute.
Output: the terminal.
On failure: it refuses a production configuration.
Verified: not yet verified.

### Test content: rooms, calls, polls

Command: none: there is no script, it is done by hand on the site.
When: the only content script is the game status above. Rooms, calls and polls have no script:
make them on the site, on a demo folder: rooms as admin on the admin page's chat rooms
(`/api/admin/chat/rooms`), calls on `/calls` (`/api/calls`), polls on `/polls` (`/api/polls`;
docs/POLLS.md). A browser spec that needs them makes its own (`client/e2e/`).
A throwaway script does it faster, through the same routes as `client/e2e/globalSetup.js`:
start the demo site with `BOOTSTRAP_TOKEN=<x> CALLS_URL=ws://127.0.0.1:7880 CALLS_API_KEY=devkey CALLS_API_SECRET=secret`
added to its command (calls answer 503 without a configured call service; a scheduled call needs
no running LiveKit), then in a Node script with Playwright's `request` against the Vite origin
(`http://localhost:5381`, with `Origin` set to it, so the session cookie fits the browser):
`POST /api/auth/bootstrap` (header `x-bootstrap-token`; body `newAccountData()` of
`client/e2e/accountKeys.js`), `/api/2fa/setup` and `/api/2fa/enable`, then `POST /api/calls`
(`title`, `scheduledFor` as ISO), `POST /api/polls` (`question`, `kind: 'choice'`, `options`,
`results`, `anonymous`); a member is `POST /api/auth/register` with `newAccountData()`, and the
context's `storageState()` is that member signed in. Run `npm run dev:bot-fixtures` first so the
start page's bot boxes are filled.
Touches: the demo database.
Takes: seconds with the script, minutes by hand.
Output: the site.
On failure: the route's error message shows on the page.
Verified: 2026-12-09 (start page boxes filled: featured game, up next, poll, tiles, next call).

## Screenshots for the owner

### Screenshots of all check sizes

Command: `SE_E2E_DEV_PROXY_PORT=5391 npm run test:e2e -- client/e2e/layout.spec.js --reporter=dot > reports/logs/e2e-layout.log 2>&1`
When: the owner wants to see one screen or window the picture set ("Pictures of the filled
state", below) does not hold. Write a throwaway Playwright script in the session's scratchpad
(never in the repository) against a running demo site, or add `page.screenshot` to a local copy of
the spec. The check sizes are phone 390 x 844 and 360 x 740, desktop 1280 x 720, 1440 x 900 and 1920 x 1080 (`client/e2e/layout.spec.js`), each
in the light and the dark theme.
Touches: the demo folder or the test run's temporary folder.
Takes: minutes.
Output: `reports/<topic>/` (git-ignored, every folder under `reports/`), named
`<view>-<theme>.png` or `<view>-phone.png`; committed only when the owner asks for them on the
branch (`git add -f reports/<topic>`) and deleted after the merge. An embedded page (a game's
chat) is shot inside a host page: the script serves a small host page that holds the iframe, sets
its size through the CSSOM (the CSP blocks a `style` attribute) and sends the host messages with
`postMessage`. Screenshots are for the owner:
checks are assertions.
On failure: as for a browser spec.
Verified: not yet verified.

### Does a page fit a window (overflow and spare px)

Command: a throwaway Playwright script in the scratchpad against the demo site (seeded as in
"Test content"), one browser context per window and state (signed out; signed in through the
member's `storageState`).
When: a rule says a page fits without scrolling (docs/DESIGN.md): the start page and the account
page, light theme. The column that scrolls is `.shell__main`: overflow =
`main.scrollHeight - main.clientHeight` (0 fits); the document itself never scrolls. A window of
`W x H` at Windows 150 % is the CSS viewport `W x H` with `deviceScaleFactor: 1.5`; browser zoom
125 % of `1280 x 720` is the viewport `1024 x 576` with `deviceScaleFactor: 1.25`. Spare px: bisect
`page.setViewportSize` on the height (wait about 250 ms per step: "Up next" measures its whole
entries after a resize) for the lowest height that still has overflow 0. For a window that does
not fit, the element that sets the height is the in-flow (not `position: absolute` or `fixed`)
element with the lowest bottom, the leaf-most of those at the same bottom (the cards of one row
stretch to the tallest, whose own content end differs). `img.home__wash` is decoration clipped by
its card: it reaches below the edge but adds no scroll height. Wait for `networkidle` and
2.5 s, so the bots, call and poll boxes are filled.
Touches: nothing (reads the page).
Takes: about a minute for thirty window and state pairs.
Output: the terminal and a JSON file; the table goes into the pull request's description (the
screenshots are not kept after the merge).
On failure: a sign-in screen means the state file is for another origin (log in through
`http://localhost:5381`, not 127.0.0.1).
Verified: 2026-12-10 (start page, pull request #127).

## Pictures of the filled state

The proof for a change that can alter a screen (CLAUDE.md, "How we check screens").

### Taking the pictures

Command: first `node scripts/pictures/demo.mjs > reports/logs/pictures-demo.log 2>&1` (in the
background; it stays running), then `node scripts/pictures/shoot.mjs > reports/logs/pictures.log 2>&1`
(in the background too: longer than the 10-minute limit of one foreground call).
When: a change can alter a screen. The set covers 1280 x 630 and 1279 x 663 at 150 % and
390 x 844, signed out and signed in, with made-up data (`scripts/pictures/seed.mjs`): the site's
screens, the chat with "New messages", private messages, the chat and call inside a game
(`embedViews.mjs`) and the home with only a planned call. Names after the command limit the run
to screens containing one of them (`node scripts/pictures/shoot.mjs embed home-planned`).
Touches: deletes `data/pictures-demo` and the last run's `reports/pictures`; ports 3801 (API), 5381
(pages) and 7885 (LiveKit). The dev site on 5380 may stay up. These ports and folders are this
project's own on the shared machine (CLAUDE.md): check they are free first; a port another session
holds means no run, and a note in the report.
Takes: about 15 minutes.
Output: `reports/pictures/<window>/<screen>-<state>[-n].png` (git-ignored, never committed) and, at
the end of the log, the comparison below. The pictures are looked at one by one at full size; the
table does not replace that.
Afterwards: stop the demo task (by its task id); all three ports are then free.
On failure: a `NOT TAKEN` line names the screen. The demo site is seeded once: restart it before
a second run.
Verified: 2026-12-13.

### Pictures of one screen

Command: with the demo site running, `node scripts/pictures/shoot.mjs <screen name> > reports/logs/pictures.log 2>&1`
When: the small test of a change that alters a screen; the names are in `shoot.mjs` (`SCREENS`)
and `embedViews.mjs`.
Touches: as "Taking the pictures", so the earlier pictures are deleted: copy `reports/pictures`
to the scratchpad first when they are still needed to compare.
Takes: a few minutes (the seeding, then the named screens). A second run needs a restarted demo
site.
Output: as "Taking the pictures".
On failure: as there.
Verified: 2026-12-14.

A measurement instead of a picture: a throwaway Playwright script in the scratchpad against the
seeded demo site (sign in through `/login` as the demo viewer, `scripts/pictures/settings.mjs`),
`page.evaluate` for the boxes' `getBoundingClientRect`. It can be run again and again without
reseeding.

### Compared with the previous run

Every picture run is compared with the previous run of the same branch (decided 2026-12-13: a
repair must not create a new fault). The run collects findings in the page (`candidates.mjs`): text
or a control lying under another one, cut text, boxes that scroll. Small text is not a finding:
the website has no minimum text size (decided 2026-12-14). It prints a NEW / GONE / STAYED table
per screen, sign-in state and window, the counts by kind (overlap, cut, scroll, other) and each
NEW and GONE finding, and it **exits non-zero on a NEW finding**. FIRST counts screens the branch
never pictured before.

- A finding is the same across runs by screen, sign-in state, window, kind and the element's stable
  selector, never by pixel values (`findings.mjs`, tests in `server/test/pictureFindings.test.js`).
- The data lies in `reports/pictures-data/findings-<branch>.json` (git-ignored). Do not delete it
  with the pictures. A run limited by names compares only the screens it took and keeps the rest.
- A NEW finding counts as caused by a change since that run (the table names its commit; "+"
  marks a tree with uncommitted changes). Name the commit and line and rework that change so that
  both the old and the new fault are fixed: no second patch on top.
- The report of every run that can alter a screen carries the table, the causes of the NEW findings
  and the counts by kind.
- The owner tests only a state whose last run has no NEW finding and no known fault at the owner's
  windows.
- A list of hints, never a verdict: it cannot tell intent (a wanted ellipsis, a wanted scrolling
  list), and it does not see what only a person sees.

### Where the website's parts stop shrinking or growing

Each rule that lets a part shrink or grow, and where it stops. Look at these in the pictures.

| Part                                                | Shrinks or grows | Stops at                                                                                          |
| --------------------------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------- |
| Left menu (`SidebarCompact.css`)                    | labels give way  | 248px from 75rem of width; icons only (6rem) from 760px; under 760px a drawer                     |
| Start page spacing (`LandingPage.css`, --home-*)    | with the window  | full from 1280 x 720; 6px / 6px / 4px, sides 12px, at 1024 x 600 and below; no text or control    |
| Start page banner (`homeBanner.css`)                | with the window  | 96 to 160px high, never below its content                                                         |
| Banner title and subtitle (`homeBanner.css`)        | with the window  | 2rem to 4.75rem, and 0.875rem to 1.875rem                                                         |
| "Up next" and Community lists (kit `useWholeItems`) | with their box   | only whole entries; Community's list at least 3rem, one message of two lines                      |
| Names and titles (`.two-lines`, `base.css`)         | with their place | two lines, then an ellipsis; the whole text stays the name and the tooltip                        |
| Start page price (`priceTiles.css`)                 | with the width   | 1.25 to 1.75rem                                                                                   |
| Chat drawer (`ChatDrawer.css`)                      | with the window  | 400px wide, the full width under 760px; its list with "New messages" 8rem                         |
| Chat page (`ChatPanelVariants.css`, `base.css`)     | with the window  | list with "New messages" 8rem, then the page scrolls. Room list 15 to 18rem                       |
| Speaker grid (`stage.css`)                          | with the stage   | a tile 12rem wide, or half the stage where that is less; rows as high as their tiles, then scroll |
| Embedded strip's composer (`ChatLow.css`)           | with the width   | 164 to 384px                                                                                      |

## Review pictures for the kit

Planner rules of 2026-12-18 for kit releases (they replace every earlier instruction for adopting a kit version).
The website uses only a few kit parts (`Figure` and `useWholeItems`), so most releases need nothing here.

**Rule A, kit adoption.** The kit checks each release in the website itself: it clones the website's working branch
(below) into its own scratch folder, puts the new kit build in and takes the review pictures of the screens that use
a changed kit part at the owner's three windows. It never writes to this repository. So adopting a release has no final
test of its own: take the new version (the Renovate pull request, or bump it on the working branch with every workflow
pin, "Move to a new kit version"), let CI run, go on. Test only where the website changes its own code (deleting an own
solution a kit part now covers, or acting on a kit note): a small test of exactly that spot, then once at the end the
three windows for that spot only. Other sizes and browsers stay the nightly runs' job.

**Rule B, kit findings.** A kit finding names the screen (below), the window, the website's branch and commit, so the
kit can reproduce it with the command below before it fixes anything. The website builds nothing around a kit fault.

**The website's current working branch:** `feat/kit-0.66.6-whole-items`; with no open branch: `master`. Whenever the
working branch changes, this line changes in the same commit.

**The command** (in a fresh clone of that branch, after `npm ci`):

    npm run review-pictures -- --kit <kit folder or npm-pack tarball> --screens <names|all> --windows <a,b,c> --out <folder> --port <port>

- `--kit`: a folder with the kit's `package.json` and `dist` (a link into another checkout's `node_modules` is fine)
  or a `.tgz` from `npm pack`; it replaces the installed `@seasonal/kit` in `node_modules` only
  (`scripts/pictures/kitBuild.mjs`; no package.json, no lockfile). Left out, the installed kit is used.
- `--screens`: names from `shoot.mjs` (`SCREENS`) and `embedViews.mjs`, comma separated and exact (`home`,
  `home-chat-open`, `chat`, `polls`, `events`, `calls`, `embed-chat-strip`, `embed-chat-box` ...), or `all` (the default).
- `--windows`: `a` 1280x630@1.5, `b` 1279x663@1.5, `c` 390x844@1.5 (default: all three).
- `--out`: the folder for the pictures; it must be missing or empty. `--port`: the pages' port (1024 to 65535,
  default 5381 with API 3801 and call server 7885; any other port takes it, port+1 and port+2). Never one of the dev
  site's or the browser tests' ports (3800, 3810, 3811, 5380, 5390, 5391, 7880, 7890).
- Touches: `data/review-demo-<port>/` (made-up bot data, deleted at the end). Never `.env` (the command refuses to run
  where one exists: use a fresh clone) and never the development database. A port another program holds: it does
  not start and never stops that program. No comparison with an earlier run (that is the picture run's job).
  It prints the kit version and the list of pictures; exit 0 means every named picture was written, a name that
  matches no screen is a failure (`no such screen in these windows`).
- Built from the picture run: `demo.mjs` and `shoot.mjs` (their ports, folders and window set come from
  `settings.mjs`, overridable by `SE_PICTURES_PORT`, `SE_PICTURES_DEMO`, `SE_PICTURES_OUT`, `SE_PICTURES_WINDOWS`,
  `SE_PICTURES_REVIEW`), `reviewArgs.mjs` (the command line), `kitBuild.mjs` and `review.mjs`
  (`server/test/reviewPictures.test.js`).
- Takes: the demo site needs about 15 s, then each picture a few seconds.

Verified: 2026-12-19 (a named screen in one window, in a fresh clone).

## The full checks

### The full verify

Command: `SE_E2E_DEV_PROXY_PORT=5391 npm run verify > reports/logs/verify.log 2>&1`
When: never by default: CI runs it on the draft pull request. Locally only when a GitHub run is
red and its log cannot explain why (CLAUDE.md).
Touches: as the unit and browser tests, and `client/dist/`.
Takes: 10 to 30 minutes on this PC.
Output: the log; its end is the "verify summary" table (pass, FAIL or skipped per step).
On failure: `tail -n 15 reports/logs/verify.log` for the summary, then search for the failing
step's `=== <step> ===` heading.
Verified: not yet verified.

### Wait for a CI run

Command: `gh run list --branch <branch> --limit 3`
When: after a push: gives the run id (the CI and CodeQL runs). On `master` after a merge, check
the run of the merge SHA.
Touches: nothing.
Takes: seconds.
Output: one line per run: status, result, workflow, branch, event, id.
On failure: no run yet means the push is seconds old; list again once.
Verified: 2026-12-09.

### Block until the run ends

Command: `gh run watch <run id> --exit-status > reports/logs/ci-<run id>.log 2>&1`
When: right after the list above: one blocking command, no polling.
Touches: nothing.
Takes: as the run: a docs-only change about a minute, a full run 7 to 9 minutes.
Output: the exit code (0 when green) and the log. The log repeats the whole status on every refresh
and is not to be read whole: read the result with `gh run view <run id>` (the short summary: the
jobs and their results).
On failure: `gh run view <run id> --log-failed > reports/logs/ci-<run id>-failed.log 2>&1`, then
search that file for `error`, `FAIL` or `✘`; never read the whole log.
Verified: 2026-12-09.

### The last nightly runs

Command: `gh run list --workflow nightly.yml --event schedule --limit 3`, the same for
`browser.yml`, `sweep.yml`, `knip.yml`, `static.yml` and `codeql.yml` (one command each).
When: at the start of every order (CLAUDE.md, rule 8), before any other work.
Touches: nothing.
Output: the status of the last scheduled runs. Findings: `gh run view <run id>` (the jobs) and the
run's summary (`gh run view <run id> --log > reports/logs/nightly-<run id>.log 2>&1`, then search
it); the sweep's pictures: `gh run download <run id> -D reports/nightly-<run id>`.
Afterwards: every red run and every listed finding is on the order's fault list and fixed under the
routine; a run that could not run (install, timeout, runner) is an obstacle: fix or remove it.
A green colour is not the result (decided 2026-12-16): read what each run says. `nightly.yml`: the
type-check error count per workspace, coverage, trivy HIGH/CRITICAL, ZAP warnings; `static.yml`:
Semgrep, zizmor, actionlint, jscpd, dependency-cruiser; `knip.yml`; the sweep's findings. Every
real finding is fixed; one that is not real is excluded in that tool's config with a one-line
reason (`.github/zap-rules.conf`, `.github/zizmor.yml`, `.semgrepignore` and an inline
`nosemgrep: <rule> -- reason`, `knip.json`, `.dependency-cruiser.cjs`, the jscpd `--ignore` in
`static.yml`, trivy `--ignore-unfixed`). Type check by hand: `tsconfig.nightly.json` with
`typescript` installed outside the lockfile (`npm install --prefix reports/tsc-tools typescript`),
`node reports/tsc-tools/node_modules/typescript/bin/tsc -p tsconfig.nightly.json --pretty false`.
A nightly finding is reproduced locally without a run: knip with
`npx --yes knip@6 --no-progress --no-exit-code --reporter markdown > reports/logs/knip.md 2>&1`
(a clean run prints only the title; about a minute). A real finding is fixed; a tool's mistake is
taught to its config (`knip.json`, `.dependency-cruiser.cjs`).
When the kit version changes: the `Source: seasonal-kit docs/templates/... (v<tag>)` lines and any
`uses: weudlll-cyber/seasonal-kit/...@<tag>` in `.github/workflows/` and `.dependency-cruiser.cjs`
move to it in the same change (Renovate proposes the same bump, group "seasonal-kit").
Verified: 2026-12-15.

### The nightly checks (type check, coverage, trivy, ZAP)

Command: `gh workflow run nightly.yml`
When: nightly by schedule; by hand before the owner updates the server, on `master`
(docs/DEPLOYMENT.md, "Nightly checks"). Report only: no job fails on findings.
Touches: nothing here; the run is on GitHub, on a throwaway data folder inside its container.
Takes: about 15 to 25 minutes.
Output: the run's summary (the findings per job) and the artefacts `typecheck-report`,
`coverage-report` and `image-reports`. Start it, then list it for the id
(`gh run list --workflow nightly.yml --limit 1`), wait for it with
`gh run watch <run id> --exit-status > reports/logs/nightly-<run id>.log 2>&1` and read the
findings with `gh run view <run id>` and
`gh run download <run id> -D reports/nightly-<run id>`.
On failure: a red job means it could not run (an install, a build); `gh run view <run id> --log-failed`.
Verified: not yet verified.

### Build the production image and scan it with trivy

Command: `docker build -f deploy/site/Dockerfile --build-arg COMMIT_SHA=local -t seasonal-site:local . --progress=plain > reports/logs/image-build.log 2>&1`,
then `MSYS_NO_PATHCONV=1 docker run --rm -v /var/run/docker.sock:/var/run/docker.sock <TRIVY_IMAGE> image --severity HIGH,CRITICAL --format json seasonal-site:local > reports/logs/trivy.json`
(`TRIVY_IMAGE` is the digest-pinned image in `.github/workflows/nightly.yml`, the same scan as
the nightly's).
When: a change to `deploy/site/Dockerfile` or the base image.
Touches: Docker: the image `seasonal-site:local` and trivy's cache; nothing in the repository.
Takes: 5 to 15 minutes for the build under load, one minute for the scan.
Output: the JSON; count per severity and list the findings with Node, never read it whole:
`node -e "const r=require('./reports/logs/trivy.json');..."` over `Results[].Vulnerabilities[]`
(`Severity`, `PkgName`, `FixedVersion`).
On failure: the build log's last lines (`tail`); a digest that cannot be pulled is a moved or
removed tag. Mount the socket with `MSYS_NO_PATHCONV=1` in front, or Git Bash turns the path
into `C:\Program Files\Git\var\...`.
Verified: 2026-12-09 (47 findings before, 9 after, all without a fix).

### The type check alone

Command: `npm install --prefix reports/tsc-tools --no-audit --no-fund --ignore-scripts typescript@5.9.3 @types/node@24.19.4`
once (versions as in `nightly.yml`), then
`node reports/tsc-tools/node_modules/typescript/bin/tsc -p tsconfig.nightly.json --pretty false > reports/logs/tsc.txt 2>&1`
When: to see what the nightly type check will report for a change.
Touches: `reports/tsc-tools/` (git-ignored) for the install; the check itself writes nothing (`--noEmit`).
Takes: a few minutes.
Output: the log, one `<file>(line,col): error TS...` line per error plus indented continuation lines (never
read it whole: 318 errors on 2026-12-09, 966 before the configuration was fixed); count per workspace with
`grep -c "^server/.*error TS" reports/logs/tsc.txt` (likewise `client`, `shared`).
On failure: it exits non-zero when there are errors; that is the report, not a failure.
Verified: 2026-12-09 (318 errors: client 260, server 57, shared 1). tsc on Windows writes CRLF line
ends into the log: strip `\r` before matching a line end in a script.

### The installer tests

Command: `bash deploy/test/run.sh caddy > reports/logs/installer-caddy.log 2>&1`
When: a change to the installer (`deploy/install.sh`, `deploy/install/`); scenarios `caddy`,
`nginx`, `jammy`, all three without an argument (docs/DEPLOYMENT.md, "Testing the installer").
The single `deploy/test/*.test.sh` scripts (for example `bash deploy/test/maintain.test.sh`) run
in CI's "deployment files" job.
Touches: Docker: privileged containers, an image and a network, all labelled `seasonal.test` and
removed at the end (`KEEP=1` keeps them).
Takes: long: tens of minutes per scenario.
Output: the log; `[test]` lines.
On failure: search the log for `FAIL` and the `[test]` line before it.
Verified: not yet verified.

### Backup and restore drill

Command: `node scripts/restore.mjs <backup folder> --check`
When: to try a backup without touching the live site: the restore drill on the PC in
docs/DEPLOYMENT.md, "A restore drill on the PC" (a fresh clone without `.env` in a throwaway
folder, every path and `TEMP` inside it, decrypt with `age -d`, unpack the `.tar`, `--check`,
then the restore with `--recordings`, start, delete the folder). A backup is made with
`node scripts/backup.mjs` (`BACKUP_DIR`; `BACKUP_ENCRYPTION=off` for a plain folder).
Touches: only the throwaway folder, when the paths are set as the drill says. Never against
`data/`.
Takes: about 20 s for the restore steps.
Output: the terminal; "[restore] ... is sound", and "0 MISSING" after a restore.
On failure: "is not a backup archive" with a `.tar` in Git Bash: unpack it yourself first.
Verified: not yet verified.

### The calls load test (operator, on the VPS)

Command: `sudo ./deploy/calls/loadtest.sh --dry-run`
When: the dry run prints the plan and checks the keys, running nothing; the real run (without
`--dry-run`) is the owner's, on the server (docs/CALLS.md, "Load test"). Here only its test runs
(`deploy/test/loadtest.test.sh`, in CI).
Touches: on the server: its own `se-loadtest-*` containers and rooms only.
Takes: about 10 minutes (the real run).
Output: a table per step and the full log's path.
On failure: it stops by itself at load 5 or under 1.5 GB free memory.
Verified: not yet verified (never run here).

## Operator steps (the owner, on the server; never run here)

### Monthly maintenance

Command: `sudo /opt/seasonal-entertainment/deploy/install.sh --maintain`
When: the first Saturday of every month (docs/DEPLOYMENT.md, "Monthly maintenance"). After a
needed reboot: `sudo reboot`, then
`sudo /opt/seasonal-entertainment/deploy/install.sh --check-all`.
Touches: the server: a backup first, then all apt updates, Docker included.
Takes: minutes, plus the reboot.
Output: the terminal; `--check-all` ends with "check-all: everything is healthy".
On failure: it stops at the first failing step and says which.
Verified: not yet verified (operator step).

### Update the site

Command: `sudo /opt/seasonal-entertainment/deploy/install.sh --update`
When: to bring the server to the newest `master` (docs/DEPLOYMENT.md, "Updating").
Touches: the server: a backup, the checkout, the containers.
Takes: a few minutes.
Output: the terminal; `sudo ./deploy/install.sh --status` afterwards.
On failure: `sudo ./deploy/install.sh --rollback /var/backups/seasonal-install/<time>`
(docs/DEPLOYMENT.md, "Status, uninstall, rollback").
Verified: not yet verified (operator step).
