# Decisions

One file for the website's decisions: a fact with its date. Settled ones move to `docs/archive/`.
Earlier decisions stay in the docs of the topic they belong to (`docs/CHAT.md`, `docs/AUTH.md` and so on).

## 2026-12-23

- The website's code ends smaller (decision of 2026-12-22). The website keeps no own solution where the
  kit has a part.
- Theme: the kit's `useTheme`, `ThemeToggle` and `themeInit()`; the website's own theme code and
  `public/theme-init.js` are gone. The storage key is the same (`se.theme`).
- Countdown: the kit's `useCountdown`, on the server's clock (the polls answers carry `serverTime`).
- Disclosure: the kit's `useDisclosure`, whatever the look; the differences are named in the report.
- The two small form duplicates (`FirstPasswordForm`, `DiscordSignupPage` against `RegisterPage`) stay.
- The audit's finding on `returnCheck.js` (a kit `safeNext` copy) is wrong: it is a session check.
- The ten files over 300 raw lines stay; the lint rule's count decides.
- The audit file is kept as the annotated tag `audit-2026-12-23`; its branch is deleted.
- Trivy runs in the audit of the night of 2026-12-23.
- `.claude/settings.json` lets the audit run unattended: `gh api` on this repository's own path and
  `docker run --rm` are allowed; the blanket `gh api *` deny is replaced by denies for `graphql`, every
  DELETE and any call that starts with an option. Every other rule is kept.
- The `composerNarrow` flake is watched in the nightly runs and fixed at its cause if it recurs.
- The general read limiter stands in front of the client-route route (`app.js`); CodeQL #5 is closed by the fix.
- Each accessible label starts with its visible text (brand link, unread-chat item, account link, the
  calendar and reminder buttons); the shell's main column is a keyboard stop while it scrolls (the kit's
  `useScrollTabStop`).
- The floating chat button gets its name the same way: the word and the unread counts as text
  out of sight, no `aria-label`.
- `useTheme` is not changed locally: the kit fixed the two toggles' state in v0.67.2, adopted 2026-12-23; `client/e2e/theme.spec.js` checks that both toggles, the hidden one too, show the same theme after a resize across 760 px.
- `deploy/test/server.Dockerfile` stays root by design (decided 2026-12-23): the image stands in for a whole fresh
  server (systemd as PID 1, an installer that needs root); started as a non-root user, systemd exits at once.
  The production image runs non-root. Trivy's DS-0002 is ignored on that file only, with the reason beside it.
- The local branch `audit/2026-12-23` is deleted with `-D`; its commit stays in the tag `audit-2026-12-23`.

## 2026-12-22

- Rules: only rules that apply to all projects and make sense. The kit's HANDBOOK is the one shared
  rule page; the website keeps a pointer (CLAUDE.md) and only its own rules.
- Every project gets smaller; code (without tests) and docs lines are counted before and after.
- All working states are merged into `master` regularly. A branch lives as long as one task and is
  merged when finished and checked. The server changes only when the owner runs his update.
- Read-only commands may be chained in one call; anything that changes state stays one command per call.
- Decisions stay in one DECISIONS file; settled ones move to `docs/archive/`.
- Every game stays installable standalone with its own login. Embedded on the website, only the
  website's login is reachable.
- Closed BACKLOG entries and the night reports are not kept in the tree; they are in the git history.

## 2026-12-22 (earlier the same day)

- The kit's "and N more" line is not added for Up next and Community for now.
- The strip's `data-sk-own` mark on the newest message is temporary until the kit has a setting for it.

## 2026-11-20

- The season colours' source is the website.
