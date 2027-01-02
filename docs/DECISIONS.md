# Decisions

One file for the website's decisions: a fact with its date. Settled ones move to `docs/archive/`.
Earlier decisions stay in the docs of the topic they belong to (`docs/CHAT.md`, `docs/AUTH.md` and so on).

## 2027-01-02

- The Prices page's "Fair price" and "Converter" headings stay the kit's small uppercase captions (the
  Panel's own title look). The two forms (`CallForm.jsx`, `AdminEmbeddingPage.jsx`) stay `.card`, as the
  kit's table says. The Source lines of the copied configs follow the pinned kit version (the kit changed
  no template between v0.69.0 and v0.70.1).
- The pictures workflow takes the three dialogs and the admin embedding and chat pages too, every window,
  theme and text size (`scripts/pictures/panelViews.mjs`); a picture proof opens every differing picture.

## 2027-01-01

- Pictures are taken only on GitHub (`.github/workflows/pictures.yml`), never on this PC: the four
  windows, light and dark, at 100 % and 130 % text, in parallel shards, for two refs, with a compare job
  that lists the pictures that differ and draws a sheet of each. The data times and the browser's clock of
  both sides stand at one named instant (`SE_PICTURES_NOW`); prices and the sample week come from the
  fixture built at that instant. The site's own clock is not shifted (the call server rejects tokens
  signed on a shifted clock). The demo site for the owner stays a local start.
- The nightly layout sweep (`sweep.yml`) is the `pictures.yml` schedule now: master against the last green
  night, and its findings hint list stays (a NEW finding turns the head's shards red). The live-call
  noise (who speaks) stays in the lists. `npm run review-pictures` for the kit stays as it is.
- The kit's `package.json` says 0.69.0 at the tag v0.69.1; the workflows' Source lines follow that field
  (the deployment check), and the planner reports it to the kit.

## 2026-12-30

- libsodium 0.9 refuses a `crypto_generichash` output under 16 bytes. The device hand-over code
  (`handoverCode`, `shared/crypto.js`) hashes with 16 bytes instead of 8, so the same key shows another
  code than before; a hand-over open across that update is started again (`docs/AUTH.md`). The safety
  numbers (64 bytes) are unchanged.
- The standing re-pin rule (a kit round or tag needs only the re-pin, CI and the checks of what the round
  touches) goes into the kit's HANDBOOK, for every project; the kit does that. Until then it stands in
  `docs/HOW-TO-CHECK.md`, "New kit version".

## 2026-12-29

- The website follows kit v0.68.0. The lists of Up next, Community and a game's chat strip scroll inside
  their boxes and rest at the newest, a half entry at the edge is normal, and each is a Tab stop while
  it scrolls (the kit's `useScrollTabStop`). The kit has no "and N more" line any more and the website
  adds none; the strip's `data-sk-own` mark is gone with `useWholeItems`.
- Recovery codes are checked by the kit's `recoveryHash` and `recoveryMatches` (style `hex`). The plain
  SHA-256 codes of before 2026-11-22 no longer work (owner decision of 2026-12-25, for every project): the
  server deletes those rows and the `scheme` column when it starts. A member with 2FA on keeps their
  authenticator and can make new codes.
- Where a path may be followed (`?next=` after a login, the Discord sign-in), the kit's `isLocalPath`
  decides. The service worker cannot import it and keeps a copy of the rule, which a test holds equal to
  the kit's. A guest's chat connections are counted by the kit's `rateLimitKey` (an IPv6 visitor by their
  /64). Web push is delivered through the kit's `guardedFetch` (https and public addresses only, no
  redirect).

## 2026-12-27

- There is one live installation, plus the development machine. The installer, the server's schema code and
  the settings carry no upgrade steps for states from before November 2026 and no `GAMES_BINGO_EMBEDDED`
  setting; `GAMES_EMBEDDED` is the only switch for embedded games.
- The safety numbers a member marked as verified are kept on the server as one sealed blob per member,
  not in the browser. The browser seals it (libsodium secretbox) under a key derived from the member's
  private key, which is never sent; the server stores and returns the blob, cannot open it and never sees
  who verified whom. The marks hold on every device and after logout and login; the device keeps no copy.
  A new key pair ("start over") deletes the blob, so the marks start empty. The "seen key" of trust on
  first use stays per device (`docs/CHAT.md`, "Safety numbers").
- Where a page states a number an admin can change, it shows the configured value through a placeholder
  the server fills in when it serves the page, never a fixed number: `{{chat.retentionDays}}` and
  `{{accounts.sessionIdleDays}}` on the privacy page (`docs/ARCHITECTURE.md`, "Info pages").
- The one `Banner` component has three tones. The two-factor reminder, the call reminders, the recording
  notice and the closed-registration line keep the plain look they had before (warning surface, thin
  border); the sign-in-ended notice and the update notice keep the winter-blue edge; the red edge is only
  for the admin's site-wide banner set to warning (and the page-load failure).
- The command guard (`.claude/hooks/`: `command-guard.mjs`, `readOnly.mjs`, `shell-scan.mjs`,
  `envRead.mjs`), its three tests (`server/test/command-guard*.test.ts`) and `.claude/settings.json` are
  the kit's files from `docs/templates/claude/`, copied unchanged; they change in the kit only. What the
  guard cannot read safely it blocks. Only deleting a release on GitHub is denied; merging stays allowed.
  The settings differ from the kit's template in the repository name of the `gh api` entry and in three
  leftovers it does not need: the `pnpm` and `corepack` entries and the read paths of this repository
  itself (`./**` covers them); the fixed machine paths of the sibling repositories stay.

## 2026-12-24

- Locking an account bumps its session epoch in the same transaction, so every session issued before the
  lock ends for good; unlocking restores none and the member signs in again (`docs/AUTH.md`).
- The owner tests after these kit steps are adopted by all projects, in this order: (1) list and fit
  rebuild: no "More below" text, a visible soft shadow, only lists scroll inside their boxes, the own row
  sticky and never covered, a list counts toward the fit only with its least rows, half rows at list edges
  are normal, text floor 14 px; (2) test tools reduced to two (capture and compare) with
  night-to-night comparison; (3) header and bars by CSS container queries; (4) kit CSS cleanup. The
  preview of 2026-12-24 (kit v0.67.6) is therefore not the owner's test.
- The nightly run covers both modes, each game alone and embedded in the website; other tests and checks
  need not run in both modes. For the website the nightly run includes the embedded games' screens.
- After the owner's test the website builds its part of the shared accounts module and points:
  receiving scored rounds from the games and a cross-game leaderboard per week, month and season (UTC,
  week from Monday 0:00) plus a per-game view; sending the step position per Discord ladder with the
  steps; password length 12 and the common-password block checked in the browser (the password never
  leaves the browser, decision of 2026-10-17); admin sessions 30 minutes idle and 8 hours at most,
  players 7 days; quick sign-in on development builds only; a settings switch, off by default, that
  keeps admins signed in like players for test phases, with a clearly visible notice while on. Not
  started.
- Until the kit's list and fit rebuild: no layout work on signs, fades or "More below"; only red CI,
  security, dependency updates and real faults. When the kit releases the rebuild: adopt it, search the
  website for the removed names (`useScrollHint`, `useOwnPin`, `useWholeItems`, `data-sk-more`,
  `data-sk-edge`, `data-sk-scrolls`, `data-sk-own-seen`, `data-sk-own-shown`, `--sk-own-pin-room`,
  `--sk-fade-zone`, `--sk-scroll-fade-height`, `--sk-scroll-keep`) and replace them, set
  `--sk-list-ground` where a list sits on a picture or gradient, then one final picture run viewing
  every picture.
- The cross-browser slow-wait flakes (BACKLOG) are fixed at their cause by the test-tool step, not as
  single patches.
- A full code review of this repository follows; its findings come through the planner.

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
