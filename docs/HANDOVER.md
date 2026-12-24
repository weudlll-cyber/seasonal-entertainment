# Handover

The page a new session reads first (after [CLAUDE.md](../CLAUDE.md)). Written 2026-12-24 and checked against
the repository and GitHub that day; anything dated later is not here. English everywhere.

## 1. What this is and who decides

The Seasonal Entertainment website (React client, Node server, chat, calls, polls, accounts, embedded
games). The owner decides. Planning comes from Plan-Claude as copyable English blocks; this session
works them and reports back in a short report the owner can read. Decisions are dated facts in
[DECISIONS.md](DECISIONS.md), never quotes.

## 2. State on 2026-12-24

- `master` is `985e8d3` (the merge of PR #167, docs only). CI on it: run 51671680691, success; CodeQL
  run 51671680742, success.
- The kit is pinned at `@seasonal/kit` v0.67.6 (`client/package.json`, `server/package.json`; adopted by
  PR #166, merge `54d7593`, CI run 51657160261, success).
- Open pull requests: none. Branches on origin: `master` only. Renovate had no branch or pull request
  open that day (a TypeScript 7 update, if Renovate opens one again, stays open: blocked upstream because
  typescript-eslint does not support TypeScript 7 yet).
- The working folder holds an untracked `reports/` (files of other sessions): never commit it.

## 3. The plan

The owner's decisions of 2026-12-24 are in [DECISIONS.md](DECISIONS.md); the full plan is the page
"Umbau-Plan für Kit, Webseite und Spiele": https://claude.ai/artifact/RqiEhKs4HYp6MNzcaz4gNt.

Order: kit steps 1 to 4 before the owner's test, then the owner's test, then the accounts module and
points, settings from one value list, one installer.

1. List and fit rebuild (no "More below" text, a visible soft shadow, only lists scroll inside their
   boxes, the own row sticky and never covered, half rows at list edges normal, text floor 14 px).
2. Test tools reduced to two (capture and compare), with night-to-night comparison.
3. Header and bars by CSS container queries.
4. Kit CSS cleanup.

The kit is rebuilt and tested against all games and the website first. The website adopts only the
released version.

## 4. Until the kit's rebuild is released

- Only: red CI, security and dependency updates, real faults.
- No layout work on signs, fades or "More below". No picture runs on the old state.
- When the rebuild comes: adopt it (`docs/HOW-TO-CHECK.md`, "New kit version"), then search the website
  for the removed names and replace them: `useScrollHint`, `useOwnPin`, `useWholeItems`, `data-sk-more`,
  `data-sk-edge`, `data-sk-scrolls`, `data-sk-own-seen`, `data-sk-own-shown`, `--sk-own-pin-room`,
  `--sk-fade-zone`, `--sk-scroll-fade-height`, `--sk-scroll-keep`. Set `--sk-list-ground` where a list
  sits on a picture or gradient. Then one final picture run, every picture viewed.
- The nightly run covers each game alone and embedded; for the website that means it includes the
  embedded games' screens. Other checks need not run in both modes.

## 5. The website's part after the owner's test (do not start before)

- Scored rounds received from the games; a cross-game leaderboard per week, month and season (UTC, the
  week from Monday 0:00) and a per-game view.
- The step position per Discord ladder, sent with the steps.
- Password length 12 and the common-password block, checked in the browser (the password never leaves
  the browser, decision of 2026-10-17).
- Admin sessions: 30 minutes idle, 8 hours at most. Players: 7 days.
- Quick sign-in on development builds only.
- A settings switch, off by default, that keeps admins signed in like players for test phases, with a
  clearly visible notice while on.

## 6. Open items

[BACKLOG.md](BACKLOG.md) part one has no numbers; here they are in file order. Each entry's own text has
the detail.

1. "For the next order", `better-sqlite3-session-store` is GPL-3.0-only: noted only, compatible with
   AGPL-3.0-or-later.
2. `renovate.json` and Semgrep's `renovate-missing-minimum-release-age`: a false positive, noted only.
3. The `composerNarrow` flake (`client/e2e/composerNarrow.spec.js`, once on 2026-12-23): watched in the
   nightly runs, fixed at its cause if it recurs.
4. The nightly cross-browser suite is red on some nights, one spec each time (Firefox and WebKit; the
   Chromium run in CI passes): waits that are too short in a slower browser. Fixed at their cause by the
   kit's test-tool step (step 2 above), not as single patches, and the slow waits of
   `callDelete.spec.js` with them. Not now.
5. "Needs the owner's decision": the kit's "and N more" line for Up next and Community (not added for
   now), and which real game sites to approve for the chat embed.
6. "Waiting for a dependency's release": the kit finding about `useWholeItems` in a box filled from its
   bottom; its temporary mark goes when the kit's rebuild brings a proper setting (it is step 1).
7. "Waiting for the games": the player figure header, the way back to the website, Cases' results and
   installer, the call view and the shared call in the games' slots: each game does its part in its own
   repository.
8. "Proposals not decided", "Planned" (nightly mutation testing, three slow whole-app client tests) and
   "Known limits": no action without an order.

A full code review of this repository (Copilot) is running. Its findings come through the planner; do
not start on them before they arrive.

## 7. The preview for the owner

Made-up data only; ports 5381 (pages), 3801 (API), 7885 (calls). Check that all three are free first and
never stop another program ([HOW-TO-CHECK.md](HOW-TO-CHECK.md), "Pictures").

- Start: `node scripts/pictures/demo.mjs` in the background (it deletes and rebuilds
  `data/pictures-demo/`; it answers after about 15 seconds). Then fill it once with the made-up members,
  chat, polls and calls: set `SE_E2E_DIR` to `data/pictures-demo` and call the `seed()` export of
  `scripts/pictures/seed.mjs` (a second call fails with 409; restart the demo first).
- Open `http://localhost:5381/`; sign in at `http://localhost:5381/login`. The build is the `commit` field
  of `http://localhost:5381/api/health`.
- Accounts: the made-up members are the usernames in `client/e2e/members.js`, all with that file's
  `MEMBER_PASSWORD` (a test fixture in the repository; read it there). The admin is not offered: its
  second factor is not known to a session.
- Stop: stop the demo by its own task id (never by name), check the three ports are free, then delete
  `data/pictures-demo` and `reports/pictures`. Leave the rest of `reports/` alone.

## 8. The rules that matter most

The full rules are [CLAUDE.md](../CLAUDE.md), the kit's HANDBOOK and [HOW-TO-CHECK.md](HOW-TO-CHECK.md).

- A fault found is fixed at once, at its cause. A new fault from a change means reworking that change,
  never a patch on a patch.
- After a change, a quick check of what changed; expensive checks once, at the end.
- Every picture with a real difference is viewed at full size, never a sample.
- Never merge before CI on the pull request's head is green; always check CI on the merge commit.
- A cause in the kit is reported to the kit, never worked around.
- One branch per task, deleted after the merge (`git branch -d`); no force push, no history rewrite, no
  worktrees. State-changing commands are one per call (the command guard).
- Never read or change `.env` or `data/DEV-ADMIN.txt`; never print secrets. Nothing on the VPS.
- Nothing is quoted from the owner: facts with dates.

## 9. The first three things a new session does

1. Read [CLAUDE.md](../CLAUDE.md) and this page; then `git status`, `gh pr list` and the last runs on
   `master` and the nightly ones ([HOW-TO-CHECK.md](HOW-TO-CHECK.md), "CI and the nightly runs"); anything
   red goes on the BACKLOG fault list.
2. Check that this page's section 2 still matches (master, kit pin, open branches); correct it in the
   same change as the next order if not.
3. Wait for the next order. Do not start anything in section 5 or any layout work in section 4.
