# How to check

Commands only: what to run, what it touches, what to do when it fails. The rules are in the kit's
HANDBOOK (CLAUDE.md names it). Run from the repository root in Git Bash. Long output goes to
`reports/logs/` (git-ignored); read only the failing part. One state-changing command per call;
read-only commands may be chained (the command guard, `.claude/hooks/`, copied unchanged from the kit;
its tests: `npm test --workspace server -- --reporter=dot command-guard`).

## Before a push

| Check         | Command                                                             | Notes                                                   |
| ------------- | ------------------------------------------------------------------- | ------------------------------------------------------- |
| Lint          | `npx eslint <files>`                                                | no output means clean; unused variables are errors      |
| Format        | `npx prettier --check <files>`                                      | `npx prettier --write <files>` fixes                    |
| Unit tests    | `npm test --workspace <shared\|server\|client> -- --reporter=dot`   | shared ~20 s; server, client minutes: write to a file   |
| One test file | `npm test --workspace server -- test/<file>.test.js --reporter=dot` | path relative to the workspace; `-t "<name>"` narrows   |
| Audit         | `npm audit --audit-level=high`                                      | before a task's first push and after a red security job |
| Install       | `npm ci --ignore-scripts`                                           | this PC has no C++ build tools; stop dev servers first  |

Client tests failing with "Invalid Chai property: toBeInTheDocument": the shell stands in `c:\`
with a lower-case drive letter; `cd C:/Users/...` and run again. "Failed to start forks worker ...
Timeout": a loaded machine; for one file add `--pool=threads --maxWorkers=1`, for several
`--maxWorkers=1`.

## New kit version

Both workspaces pin it: change `seasonal-kit#v<old>` to `v<new>` in `client/package.json` and
`server/package.json`, then `npm install --ignore-scripts > reports/logs/npm-install.log 2>&1`.
Move every `Source: seasonal-kit ... (v<tag>)` line and `uses: weudlll-cyber/seasonal-kit/...@<tag>`
in `.github/workflows/` and `.dependency-cruiser.cjs` in the same change. If npm splits the one
`node_modules/@seasonal/kit` into two copies, take master's lockfile and change only the two
specs, the kit entry's `version` and its `resolved` commit (`git ls-remote
https://github.com/weudlll-cyber/seasonal-kit v<new>^{}`), then `npm install` again.

A kit round or tag after an adoption (the kit changes bytes between the commit pinned and the tag)
needs only the re-pin, CI and the checks of what the round touches (the kit's CHANGELOG and
`docs/ADOPT-v<new>.md` name it; `git diff --stat <old> <new>` in a read-only kit clone shows the
files); no big picture or browser run again. The re-pin names the commit the tag names
(`git ls-remote --tags https://github.com/weudlll-cyber/seasonal-kit v<new>^{}`) in both
`package.json` files and the lockfile's two `@seasonal/kit` specs and `resolved`. npm writes no
`integrity` for a git pin; take it from `npm pack github:weudlll-cyber/seasonal-kit#<commit>
--ignore-scripts --pack-destination <empty folder> --json` (the packed tarball's `integrity`, the
same method that gave the old value) and put it under `resolved`.

## Browser tests (Playwright)

They start their own servers and a temporary data folder (3810, 3811, 5391, 7890); never `data/` or
`.env`. Browsers: `SE_E2E_BROWSERS=firefox` (or `webkit`, `webkit-mobile`, a list, `all`) after
`npx playwright install firefox webkit`; the default is Chromium. Stop a demo site on 5381 first.
Run unit tests and a browser spec one after the other.

- Build first (the tests serve `client/dist`): `npm run build > reports/logs/build.log 2>&1`
- One spec: `SE_E2E_DEV_PROXY_PORT=5391 npm run test:e2e -- client/e2e/<spec>.js --reporter=dot > reports/logs/e2e.log 2>&1`
  (`-g "<title>"` narrows). Failure: search the log for `✘` or `Error:`.
- A CI failure: `gh run download <run id> -n playwright-test-results -D reports/ci-<run id>`, then
  `npx playwright show-trace reports/ci-<run id>/<test>/trace.zip`.

## The dev site

- Start: `npm run dev > reports/logs/dev.log 2>&1` in the background, note its PID. Ports 3800 (API)
  and 5380 (Vite). It uses the owner's dev data: a deliberate break in `server/src` reaches it.
- Throwaway data (anything that creates accounts, rooms, calls or polls, or breaks code):
  `DATABASE_PATH=$PWD/data/<name>-demo/seasonal.db MEDIA_DIR=$PWD/data/<name>-demo/media PORT=3801 CLIENT_PORT=5381 API_ORIGIN=http://127.0.0.1:3801 npm run dev > reports/logs/dev-<name>.log 2>&1`
  The paths must be absolute. Delete `data/<name>-demo/` afterwards. Never read `.env` or the
  owner's `data/DEV-ADMIN.txt`.
- Stop: `taskkill //PID <pid> //T //F`, only a process you started. Probe a port with Node
  (`netstat` prints German states, "ABHÖREN"):
  `node -e "require('net').createServer().once('error',e=>console.log(e.code)).once('listening',function(){console.log('free');this.close()}).listen(3800,'127.0.0.1')"`
- Dev admin: `npm run dev:admin` (prefix the same `DATABASE_PATH`/`MEDIA_DIR` for a demo folder)
  writes `DEV-ADMIN.txt` beside that database: `devadmin`, password, TOTP secret, recovery codes.
  Organiser and member: register two accounts, set the role on `/admin`.
- Update notice: `SE_DEV_BUILD_COMMIT=test npm run dev`.
- Calls: `npm run dev:calls` (LiveKit dev server on 7880; `CALLS_DEV_PORT=7885` moves it);
  `node scripts/calls-binary.mjs` fetches the binary alone.
- Fake bot data: `npm run dev:bot-fixtures` (`BOT_FIXTURE_DIR=<folder>`). Open rounds test game:
  `npm run dev:game-status -- on` (`-- off` removes it).
- Rooms, calls and polls have no script: make them on the site (`/api/admin/chat/rooms`,
  `/api/calls`, `/api/polls`) or through the routes as `client/e2e/globalSetup.js` does.

## Pictures

Made-up data only; ports 5381 (pages), 3801 (API), 7885 (calls), demo data in `data/pictures-demo/`.
**Pictures are taken on GitHub, never on this PC** (decided 2027-01-01). The demo site for the owner
(`demo.mjs`, `docs/HANDOVER.md` section 7) is the one local start; check the ports are free, never
stop another program.

- The run: `.github/workflows/pictures.yml`. Put the label `pictures` on the pull request (its base
  against its head), or by hand `gh workflow run pictures.yml -f base=<ref> -f head=<ref>` once the
  workflow is on `master` (an empty head is the ref the run starts on). The label `pictures-control` is the
  control run, the pull request's head on both sides: what differs there is the run's own noise (a
  picture that differs in both runs in the same place is noise). Guest names and message minutes are
  painted over on GitHub; left as noise: who is speaking in a live call (`call-live`,
  `embed-call-*`), the scroll offset of a live-posted message (`chat-new`, `home-chat-new`). To run again,
  take the label off and put it on. One job per side (base, head), window and text size
  (16 in parallel), each taking both colour schemes: windows a 1280x630@1.5,
  b 1279x663@1.5, c 390x844@1.5, d 412x915@2.625 (a phone), text 100 % and 130 %
  (`SE_PICTURES_FONT`: an injected `html { font-size }`; the media queries do not follow it, as they
  would a real browser setting). A screen not taken turns its job red. Both sides take the picture scripts
  and the kit of the run's own commit (`scripts/pictures/node_modules/@seasonal/kit`), so both are
  photographed by the same tool. Besides the pages, the run takes
  the three dialogs (`dialog-recording`: the join answered "recording_consent"; `dialog-device`: a key
  request from another device through the server's own route; `dialog-recovery`: the first login of a
  member made for it, `offer<window><theme>`) and two admin pages (`admin-embedding`, `admin-chat` with
  a reported conversation and its shared copies opened), the admin in its stored session
  (`scripts/pictures/panelViews.mjs`).
- The instant: the run names one (`SE_PICTURES_NOW`, the plan job's time to the minute); the seed, the
  price fixture and the sample week use it, message times are laid one minute apart (`stamps.mjs`), the
  browser runs in UTC, `en-GB`, its own clock fixed five minutes after. The site's own clock stays the
  real one (the call server rejects the tokens of a shifted clock, found in the first run). A job that
  starts more than 30 minutes after the instant stops: run again.
- Nightly (05:13 UTC, master; the former layout sweep): the head is master, the base the head of the last
  successful night (the same commit the first night). The head's shards also run the findings hint list
  (`findings.mjs`: NEW / GONE / STAYED per screen, window and kind) against the last successful night's,
  restored from its `findings-<window>-f<text>` artifacts, and turn red on a NEW finding; a red night does
  not become the baseline, so a NEW finding stays red until it is fixed.
- The takes: `shoot.mjs` takes each screen with the kit's `capture` (`takeScreens.mjs`: the page's clock at
  the run's instant, the root font at 16 px times the text size, the page come to rest, each picture taken
  twice), one take folder per window (`<window>/take.json` and `<screen>__<size>__<scheme>.png`). A screen
  is named `<screen>-<state>[-p<n>]-t<text size>`: the browser's state (`guest`, `member`, `admin`,
  `fresh`), the page of the scrolling main column (`.shell__main`, at most five), the text size. A
  picture that did not come to rest is listed as not comparable with its reason, never as changed; a
  screen that did not open turns its job red. Each side's shards are one artifact for one day
  (`gh run download <run id> -n pictures-<side>-<window>-f<text>`).
- The compare job puts each side's shards into one take (`mergeTakes.mjs`) and runs the kit's
  `sk-compare takes master=<base> branch=<head> --out compare-out`; the artifact `pictures-compare`
  (seven days) holds `verdict.md`, `review.md`, `review.json`, `sheets/<group>.png` and `changed/`.
  The differing pictures are grouped by screen, part and kind (the part is a `data-testid`,
  `data-sk-part` or `data-sk-block` element, else the band of the picture); the review job runs
  `sk-review check` and says "Pictures not reviewed yet" in the summary until every group has a verdict.
- The pictures of a compare run are reviewed by groups (`review.md`, `sheets/`). Fresh helpers do the review,
  not the author: each takes a share of the groups, opens every sheet (the base's and the head's piece of each
  window and scheme side by side; the phone windows are in every group) and the full-size pictures it names,
  and returns for each group one verdict, "the kit's look", "wanted change" or "fault", and one line why. The
  author records them on a downloaded copy of `pictures-compare` with `npx sk-review set <folder> <id> <verdict> "<why>"`, fixes every fault at its cause, runs the pictures again, carries the verdicts of the groups that did
  not change over with `npx sk-review carry <earlier folder> <folder>`, and has only the groups that changed
  looked at again. `npx sk-review check <folder>` must pass before a report says "pictures reviewed"; until
  then the report says how many groups are open.
- For the kit, in a fresh clone (no `.env`) after `npm ci --ignore-scripts`:
  `npm run review-pictures -- --kit <kit folder or tarball> --screens <names|all> --windows <a,b,c> --out <folder> --port <port>`
  Windows: a 1280x630@1.5, b 1279x663@1.5, c 390x844@1.5, d 412x915@2.625. Screen names are in `shoot.mjs`
  (`SCREENS`) and `embedViews.mjs`. It never touches `.env` or the dev database, deletes its
  `data/review-demo-<port>/`, and does no comparison. Never use 3800, 3810, 3811, 5380, 5390,
  5391, 7880, 7890.
- A measurement instead of a picture: a throwaway Playwright script in the scratchpad against the
  seeded demo site (`scripts/pictures/settings.mjs`); the scrolling column is `.shell__main`
  (overflow = `scrollHeight - clientHeight`).

Where the website's parts stop shrinking or growing: the rules are in the CSS named here.

| Part                                        | Stops at                                                         |
| ------------------------------------------- | ---------------------------------------------------------------- |
| Left menu (`SidebarCompact.css`)            | 248px from 75rem; icons only (6rem) from 760px; a drawer below   |
| Start page spacing (`LandingPage.css`)      | full from 1280 x 720; 6px / 6px / 4px, sides 12px at 1024 x 600  |
| Start page banner (`homeBanner.css`)        | 96 to 160px high; title 2 to 4.75rem, subtitle 0.875 to 1.875rem |
| Up next, Community (scrolling lists)        | every entry kept, scrolls in its box; Community at least 3rem    |
| Names and titles (`.two-lines`, `base.css`) | two lines, then an ellipsis                                      |
| Start page price (`priceTiles.css`)         | 1.25 to 1.75rem                                                  |
| Chat drawer (`ChatDrawer.css`)              | 400px, full width under 760px; list with "New messages" 8rem     |
| Chat page (`ChatPanelVariants.css`)         | list 8rem, then the page scrolls; room list 15 to 18rem          |
| Speaker grid (`stage.css`)                  | a tile 12rem wide or half the stage, then scroll                 |
| Embedded strip's composer (`ChatLow.css`)   | 164 to 384px                                                     |

## CI and the nightly runs

- After a push: `gh run list --branch <branch> --limit 3`; wait with
  `gh run watch <run id> --exit-status > reports/logs/ci-<run id>.log 2>&1`; read the result with
  `gh run view <run id>`; a failure: `gh run view <run id> --log-failed > reports/logs/ci-<run id>-failed.log 2>&1`
  and search that file for `error`, `FAIL`, `✘`. On `master` after a merge, check the run of the merge SHA.
- Last nightly runs, at the start of every order: `gh run list --workflow <file> --event schedule --limit 3`
  for `nightly.yml`, `browser.yml`, `pictures.yml`, `quality-stock.yml`, `static.yml`, `codeql.yml`. A finding
  is fixed, or excluded in that tool's config with a one-line reason (`.github/zap-rules.conf`,
  `.github/zizmor.yml`, `.semgrepignore`, `knip.json`, `.dependency-cruiser.cjs`, `.jscpd.json`,
  `sk-gate.json`). The night's pictures and its list of differing ones: `gh run download <run id> -D reports/nightly-<run id>`.
- The five code-quality gates (knip, jscpd, dependency-cruiser, sonarjs, stylelint) are the kit's `sk-gate`
  (K300): on a pull request the `gate` job of `ci.yml` fails on a NEW finding against the base; nightly
  `quality-stock.yml` lists the whole stock. Locally one gate: `npx sk-gate knip --base <checkout of master>`;
  the stock: `npx sk-gate stock --out gate-stock`.
- Type check by hand: `npm install --prefix reports/tsc-tools --no-audit --no-fund --ignore-scripts typescript@5.9.3 @types/node@24.19.4`
  once, then `node reports/tsc-tools/node_modules/typescript/bin/tsc -p tsconfig.nightly.json --pretty false > reports/logs/tsc.txt 2>&1`;
  count per workspace with `grep -c "^server/.*error TS" reports/logs/tsc.txt`. Strip `\r` in scripts.
- Nightly workflow by hand: `gh workflow run nightly.yml` (report only).
- Full verify, only when a CI run is red and its log cannot explain why:
  `SE_E2E_DEV_PROXY_PORT=5391 npm run verify > reports/logs/verify.log 2>&1` (10 to 30 minutes);
  the end of the log is the summary table.
- Coverage: `npm run test:coverage > reports/logs/coverage.log 2>&1`.

## Image, installer, backup (rarely)

- Production image and trivy: `docker build -f deploy/site/Dockerfile --build-arg COMMIT_SHA=local -t seasonal-site:local . --progress=plain > reports/logs/image-build.log 2>&1`,
  then `MSYS_NO_PATHCONV=1 docker run --rm -v /var/run/docker.sock:/var/run/docker.sock <TRIVY_IMAGE> image --severity HIGH,CRITICAL --format json seasonal-site:local > reports/logs/trivy.json`
  (`TRIVY_IMAGE` is the digest-pinned image in `.github/workflows/nightly.yml`). Count findings
  with Node, never read the JSON whole.
- Dockerfiles and trivy: from the repo root, `MSYS_NO_PATHCONV=1 docker run --rm -m 4g -v "$PWD/deploy:/w/deploy:ro" -v "$PWD/.trivyignore.yaml:/w/.trivyignore.yaml:ro" -w /w <TRIVY_IMAGE> config --ignorefile .trivyignore.yaml --severity HIGH,CRITICAL --exit-code 1 .` (only `deploy` is mounted: the whole repo makes the scan time out);
  `.trivyignore.yaml` leaves out DS-0002 on the installer test's image only (root by design).
- Installer tests: `bash deploy/test/run.sh caddy > reports/logs/installer-caddy.log 2>&1`
  (scenarios `caddy`, `nginx`, `jammy`; tens of minutes each). Search the log for `FAIL`.
- Backup and restore drill: `node scripts/restore.mjs <backup folder> --check`; the drill is in
  docs/BACKUPS.md, "A restore drill on the PC". Never against `data/`. Make a backup with
  `node scripts/backup.mjs`.

## Operator steps (the owner, on the server; never run here)

- Monthly maintenance: `sudo /opt/seasonal-entertainment/deploy/install.sh --maintain`, then after a
  reboot `--check-all` (docs/DEPLOYMENT.md, "Monthly maintenance").
- Update: `sudo /opt/seasonal-entertainment/deploy/install.sh --update`; rollback:
  `--rollback /var/backups/seasonal-install/<time>` (docs/DEPLOYMENT.md, "Updating").
- Calls load test: `sudo ./deploy/calls/loadtest.sh --dry-run` (docs/CALLS.md, "Load test").
