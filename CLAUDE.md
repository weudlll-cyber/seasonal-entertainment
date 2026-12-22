# CLAUDE.md — build rules for Seasonal Entertainment

These rules apply to every change in this repository, by people and by agents.

## Language

- English everywhere: code, comments, docs, commit messages, UI text.

## Working principles

The five principles of seasonal-kit DECISIONS K169, for every topic (decided 2026-12-10,
principle 3 amended 2026-12-12 by K171; the wording is the kit's HANDBOOK, "Working principles"):

1. **One solution for everyone.** A need that more than one project has is solved once, in the
   kit (or in the website, for the website's own things). No project builds its own workaround;
   a missing piece is reported as a "Kit finding", not built.
2. **The goal in numbers first.** A recurring topic first gets a measurable target the owner
   sets (for example: text at least 14 px; the docked strip 100 to 190 px; fits from 1024 x 600
   up). Then it is built, and everyone measures against the same target.
3. **Compute and look.** A solution holds by construction: numbers say whether a rule holds.
   The kit proves it once, with seeded samples and the hard cases; a project checks that it uses
   the solution. A person looking at the full-size picture says whether it makes sense, and a
   green measurement never replaces that look. Ever longer scans of cases are not a fix.
4. **Cause before fix.** A finding is traced to its cause before anything changes; the same
   symptom is not patched in several places.
5. **Done means frozen.** When the target is met and the owner has seen it, the topic is frozen:
   new wishes are collected, and only a defect the owner sees is fixed. A fault is not a wish
   (see "Working routine", rule 1).

## Working routine

Decided 2026-12-14, for every order; how each step is run: [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md),
"The working routine".

1. A fault found during the work is fixed right away, not reported. A report comes only when no
   known fault is left. A cosmetic fault is a fault and is fixed too.
2. When a fault appears, first check whether the last change caused it. If so, that change is
   reworked so that the old fault stays fixed and the new one is gone; never a patch on top.
3. Before a spot is repaired, the git history is searched for earlier repairs of it. If it was
   repaired more than once, it is reworked at its cause.
4. After each change, a small test of exactly what changed: the unit tests of the touched files
   and the changed screen at the three windows. Only when all small tests pass, one larger test
   at the end of the order: the picture run of every screen touched. No long runs.
5. Whatever needs the owner (whether something is meant, or a change to how a screen looks or
   feels by design) does not stop the work: that item is left, everything else is finished, and
   it is listed at the end as a question with a picture and a proposal.
6. The owner's windows: 1280 x 630 at 150 %, 1279 x 663 at 150 % and 390 x 844.

Decided 2026-12-15 (standing), about the nightly runs:

7. **Nightly runs always check the current state.** Every nightly workflow (the browser suite
   `browser.yml`, the layout sweep `sweep.yml`, `nightly.yml` for security and quality, `knip.yml`
   and `static.yml`) runs on `master` with the kit version `master` uses. The website supports
   Chromium, Firefox and WebKit (Safari, also on an iPhone), desktop and phone (decided
   2026-12-16): `browser.yml` runs the whole suite in all four projects; a change is checked in
   Chromium. It has no played match; its sweep is the picture run (Chromium). When the kit version
   changes, the nightly workflows that name a kit version (a `uses: weudlll-cyber/seasonal-kit/...@<tag>`
   or a "Source: seasonal-kit docs/templates/... (v<tag>)" line) move to it in the same change;
   Renovate keeps those pins current too (`renovate.json`, group "seasonal-kit").
8. **Every order starts with the last nightly runs.** Before any other work, look at the last
   night's scheduled runs (`gh run list --workflow <file> --event schedule --limit 3` per
   workflow; [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md), "The last nightly runs"). Anything red,
   or a finding a nightly run lists, goes on the order's fault list and is fixed under this
   routine, not reported separately. A run that could not run at all (install, timeout, runner) is
   an obstacle and is removed.

## Source files

- Every source file starts with a header comment: what it does and where it belongs
  (`File`, `Path`, `Project`, `Description`). JSON files cannot hold comments; their purpose
  goes in a `description` field where the format has one.
- Inline comments at the important places: the _why_, not a retelling of the code.
- No dead code and no dead variables. ESLint treats unused variables as errors.
- Before writing a new helper, check whether one already exists and reuse it.
- Keep source files short. When a file grows, extract a part into its own file. ESLint
  `max-lines` enforces it (decided 2026-12-09, seasonal-kit HANDBOOK): at most 300 lines, 400 for
  a test or a browser spec, blank lines and comments not counted. Stylesheets and shell scripts
  are held to the same numbers by hand.

## Every change

- Updates docs, comments and file headers in the same commit.
- Adapts and extends the tests. A test that guards security must be able to fail: break the
  behaviour once on purpose, see the test go red, restore. That covers sign-in and sessions, 2FA
  and recovery codes, roles and rights (the team-only and admin-only routes and the bot-admin
  authorize routes included), encryption and private messages, CSRF, Origin and proxy trust,
  account deletion and personal data. Everywhere else a new test needs no sabotage run
  (decided 2026-12-06).
- Nightly mutation testing is to cover the tests without a sabotage run (planned, not built;
  [docs/BACKLOG.md](docs/BACKLOG.md)).
- Locally, before each push: lint and format check of the touched files
  (`npx eslint <files>`, `npx prettier --check <files>`) and the fast tests of the touched
  workspace(s) (`shared`, `server`, `client`) with the dot reporter. A browser spec only when the
  change touches what that spec checks (a UI text, test id, route or event wording: search
  `client/e2e/`), that one spec (`npm run test:e2e -- <spec> --reporter=dot`), never the whole
  suite.
- The full `npm run verify` runs on GitHub through a draft pull request, opened with the
  branch's first push. A change is done when the pull request's CI run on its last push is
  green. Never run the full verify locally, unless a GitHub run is red and its log cannot
  explain why (decided 2026-11-23 and 2026-12-06).
- Docs-only changes (decided 2026-12-06): when a push or pull request changes only Markdown files
  at the repository root, `docs/**`, `reports/**` and `.github/**/*.md`, CI runs only its `docs`
  job (Prettier on the changed files, gitleaks); the
  `npm run verify`, `deployment files` and `security` jobs report as skipped. Any other path runs
  every job, a `.md` under `server/`, `client/`, `shared/` or `deploy/` included: the server
  reads `server/src/info/seed/*.md` at runtime as the site's info pages. Its first job,
  `changed paths`, decides this with `git diff` against the base, and runs every job when it
  cannot tell. CodeQL (`codeql.yml`) is unchanged.
- Before a task's first push, and after every red security job, run `npm audit --audit-level=high`
  locally and fix what it reports in the same push (K132 of seasonal-kit v0.44.1, decided
  2026-12-01).

## How we check screens

The rule of seasonal-kit DECISIONS K172 for the website (decided 2026-12-12). How to run it:
[docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md), "Pictures of the filled state".

- A change that can alter a screen is proven by pictures of the **filled** state, never of an
  empty page: signed in and signed out; the chat with many messages, the longest allowed names
  and a pinned message; polls with long questions and answers; a full events list; a running call
  with speakers; the start page with live data. Made-up data only.
- Windows: 1280 x 630 at 150 %, 1279 x 663 at 150 % and 390 x 844, captured as the page really
  renders there.
- Every picture is looked at at full size by the author, then by the planner, before the owner
  tests. A green measurement never replaces that look.
- Every rule that lets a part shrink or grow states where it stops (the website's own are listed
  in the check sheet). A rule without a stop point is a defect of the rule.
- Only the last run's pictures are kept: a new run deletes the earlier ones, on the owner's disk
  and on GitHub. Pictures are never committed.
- A repair must not create a new fault (decided 2026-12-13). Every picture run is compared with the
  previous run of the same branch; a NEW finding counts as caused by a change since that run: name
  the commit and line and rework that change so that both the old and the new fault are fixed, with
  no second patch on top. The report of every run that can alter a screen carries the NEW / GONE /
  STAYED table, the causes of the NEW findings and the counts by kind. The owner tests only a state
  whose last run has no NEW finding and no known fault at the owner's windows. How:
  [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md), "Compared with the previous run".
- The picture run's own ports and folders (decided 2026-12-14: other projects run their own
  night orders on the same machine): pages **5381**, API 3801, call server 7885; pictures in
  `reports/pictures/`, their findings in `reports/pictures-data/`, demo data in
  `data/pictures-demo/`. Check that the ports are free before starting. A port another session
  holds: do not start, never stop that program, and say so in the report.
- Review pictures for the kit (rules of 2026-12-18, decided 2026-12-19 for the website): one
  command takes named screens at named windows with a local kit build, on its own port and with
  made-up data, never `.env` or the development database; a kit finding names screen, window,
  branch and commit. [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md), "Review pictures for the kit".
- The website has no minimum text size (decided 2026-12-14: its approved layout stays).
- Long sweeps run only at night, never as the daytime proof.
- A docs-only change, or one that cannot alter a screen, needs no pictures; the report says why.

## Git

- One branch per topic. Merge into `master` only when all checks are green and the owner has
  approved.
- Always push the working branch, even when it is not being merged.
- After a branch is merged and the CI run on `master` for the merge commit is green, delete
  the branch on origin (`git push origin --delete <branch>`) and locally (`git branch -d`,
  merged branches only, never `-D`) without asking (decided 2026-10-17). `master` is never
  deleted; `.claude/settings.json` denies it.
- No force push, no history rewriting.
- Agents (decided 2026-10-20): `.claude/settings.json` asks for nothing. Merges happen only
  when a task says the owner approved them; the deny rules (force push, mirror, rebase, amend,
  `reset --hard`, worktrees, `gh api`, repository edits, deleting `master`, risky `rm`, `.env`
  reads) stay. Run git and gh steps as single simple commands, not chained with `;`, `&&` or
  pipes into other tools, so each one matches the allow list on its own.

## Command guard

The command rules above are enforced by a Claude Code PreToolUse hook, not only by this text
(decided 2026-12-03): `.claude/hooks/command-guard.mjs`, registered in `.claude/settings.json`
for the Bash, PowerShell, Agent and Task tools. It blocks (exit code 2, a one-line reason):

- more than one command per call: `&&`, `||`, `;`, a pipe `|` or a second command line outside
  quotes (a heredoc is fine when it is the only command; operators inside quotes are fine);
- `git worktree` (any subcommand) and an Agent/Task call with `isolation: "worktree"`;
- `git push` with `--force`, `-f`, `--force-with-lease` or a `+refspec`, and `git filter-branch`,
  `git filter-repo`, `git replace`;
- a command whose quotes or heredoc do not balance (it cannot be checked, so it fails closed).

A running session loads hooks at start: restart the Claude Code chat once after pulling this.
The tests are `server/test/commandGuard.test.js` and run with `npm test --workspace server`.

## Decisions

- Never quote the owner in the repository. State decisions as facts with a date, for example
  "License: AGPL-3.0-or-later (decided 2026-10-16)."

## Working cheaply

Spend fewer tokens without testing or checking less: the saving rules of Seasonal Bingo Royale
(in force there since 2026-11-06) apply to every Seasonal project (decided 2026-11-23).

- Read [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md) before the first check of every task. Whenever
  a check had to be searched, guessed or retried, write the working way into the sheet in the
  same commit. A run that searches for something the sheet already answers is a defect of the
  sheet: fix the sheet (decided 2026-12-09, kit rule K156).

- Test runs print failures only. This repository has no quiet scripts; pass the runners' dot
  reporter on the command line: `npm test --workspace server -- --reporter=dot` (likewise
  `client`, `shared`) and `npm run test:e2e -- --reporter=dot`. Never read a passing run's full
  output.
- Long logs (`npm run verify`, the installer tests in `deploy/test/`, rehearsals, load checks
  such as `deploy/calls/loadtest.sh`, CI job logs) go to a file in `reports/logs/` (git-ignored
  through `reports/*/`); read only the failing part (search or tail), never the whole log.
- Behaviour is checked with assertions. Pictures are for a change that can alter a screen
  ("How we check screens"): there the look at the picture is part of the proof.
- Wait for CI with one blocking command (`gh run watch <id> --exit-status`, output to a file),
  not by polling.
- Read large files by searching first and reading only the lines needed.
- Never re-run a check on an unchanged tree.
- A flaky test is fixed at its cause the first time it flakes, not re-run.

## Reports

A task's report is short by default (decided 2026-12-06):

- The commits, the CI run id and its result, what was checked locally, the open questions.
- A per-file line table (before, after) only for files that grew by more than 30 lines or
  crossed 300 lines.
- Removed, moved out, and noticed but left alone: one short list each.

## Where things are

- How to run every check and helper (dev site, demo data folder, dev admin, one spec, CI):
  [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md)
- Architecture, ports and folder layout: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Creating or adapting games: [docs/GAME-INTEGRATION.md](docs/GAME-INTEGRATION.md).
  Start there for website login, chat, account synchronization and deployment contracts;
  update it alongside contract changes and distinguish implemented behavior from proposals.
- Open and closed work: [docs/BACKLOG.md](docs/BACKLOG.md)
