# CLAUDE.md — Seasonal Entertainment

A new session reads [docs/HANDOVER.md](docs/HANDOVER.md) first.

The shared rules for every Seasonal project (working principles, working routine, screens and pictures,
git, reports, working cheaply) are the kit's HANDBOOK:
[seasonal-kit docs/HANDBOOK.md](https://github.com/weudlll-cyber/seasonal-kit/blob/master/docs/HANDBOOK.md).
Follow it. This file holds only what is the website's own. English everywhere.

## Own rules

1. **Headers and size.** Every source file starts with a header comment (`File`, `Path`, `Project`,
   `Description`; JSON gets a `description` field where the format allows). At most 300 lines per file,
   400 for a test or browser spec, blanks and comments not counted (ESLint `max-lines`). No dead code.
2. **Tests.** A test of security (sign-in, sessions, 2FA, roles and rights, encryption and private
   messages, CSRF, Origin, proxy trust, account deletion, personal data) must be able to fail: break
   the behaviour once, see it go red, restore. Elsewhere no sabotage run.
3. **Before a push.** `npx eslint` and `npx prettier --check` on the touched files, the unit tests of the
   touched workspace(s) with the dot reporter, `npm audit --audit-level=high` before a task's first push.
   A browser spec only when the change touches what it checks. Never the full `npm run verify` locally,
   unless a CI run is red and its log cannot explain why.
4. **Done.** The pull request's CI run on its last push is green. Docs-only changes (Markdown at the
   root, `docs/**`, `reports/**`, `.github/**/*.md`) run only the `docs` job; a `.md` under `server/`, `client/`,
   `shared/` or `deploy/` runs everything (the server reads `server/src/info/seed/*.md`).
5. **Branches.** One branch per task, merged into `master` when finished and checked; then deleted on
   origin and locally (`git branch -d`, never `-D`). No force push, no history rewriting. The server
   changes only when the owner runs his update.
6. **Screens.** A change that can alter a screen is proven by pictures of the filled state at 1280 x 630
   at 150 %, 1279 x 663 at 150 % and 390 x 844, taken by the `pictures` workflow on GitHub, never on this
   PC (`docs/HOW-TO-CHECK.md`, "Pictures"). The demo site's own ports are 5381 (pages), 3801 (API)
   and 7885 (calls); a port another session holds is never taken or stopped. The website has no
   minimum text size. Colours come from tokens, never a literal or a fallback; the season colours'
   source is the website (decided 2026-11-20).
7. **Nightly runs.** Every order starts with the last scheduled runs (`docs/HOW-TO-CHECK.md`, "CI and
   the nightly runs"); anything red goes on the fault list. When the kit version changes, the
   workflows that name it move in the same change.
8. **Commands.** The command guard (`.claude/hooks/`: `command-guard.mjs`, `readOnly.mjs`,
   `shell-scan.mjs`, `envRead.mjs`), its tests (`server/test/command-guard*.test.ts`) and
   `.claude/settings.json` are copied unchanged from the kit (`docs/templates/claude/`, with its
   `command-guard-NOTES.md`); a change goes into the kit, never here. The guard allows read-only commands
   to be chained (git status/log/diff/show/grep, ls, cat, rg, wc and the like); anything that changes
   state is one command per call. It blocks `git worktree`, force pushes, history rewriting, a `.env`
   file given to a reading command, and what it cannot read (unbalanced quotes). Never touch `.env` or
   `data/DEV-ADMIN.txt`.
9. **Games.** Every game stays installable standalone with its own login; embedded on the website only
   the website's login is reachable.
10. **Decisions.** Never quote the owner. A decision is a fact with a date in `docs/DECISIONS.md`; a
    settled one moves to `docs/archive/`.

## Where things are

- Every check and helper: [docs/HOW-TO-CHECK.md](docs/HOW-TO-CHECK.md)
- Decisions: [docs/DECISIONS.md](docs/DECISIONS.md); open and closed work: [docs/BACKLOG.md](docs/BACKLOG.md)
- Architecture and ports: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- Games (login, chat, account synchronisation, deployment): [docs/GAME-INTEGRATION.md](docs/GAME-INTEGRATION.md)
