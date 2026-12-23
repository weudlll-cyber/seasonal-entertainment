# Backlog

An entry moves from part one to part two only when its branch is merged into `master`.

## PART ONE — open

Checked against the code by the project audit of 2026-10-23 (SE-AUDIT-1); grouped by what each
entry waits for.

### For the next order

Found by the audit of 2026-12-23 and not fixed in it (each is a change of behaviour or a decision):

- **No rate limit on the static file route** (`server/src/app.js:304-306`, CodeQL `js/missing-rate-limiting` #5): the route serves files from disk. Proposal: put the site's general limiter in front of it, or dismiss the alert with the reason that nginx limits it in production.
- **Accessibility, axe 2026-12-23 (home, chat, account, polls, calls, login at the three windows, both themes; no contrast finding):**
  - `label-content-name-mismatch`, serious, on every page: the brand link `.sidebar__brand` (`aria-label="Seasonal Entertainment, home"`, wordmark `aria-hidden`), the chat item with unread messages (`aria-label="Chat: 9 unread private messages"`, visible badge "9") and the account card's user link (`aria-label` "Name (Member), your account", visible name). WCAG 2.5.3: the visible words should start the accessible name. Proposal: for the badge and the user link begin the label with the visible text ("9 unread private messages, Chat"; the visible name first); for the brand, let the wordmark be read (drop its `aria-hidden`) or label it "Seasonal Entertainment".
  - `scrollable-region-focusable`, serious, `main.shell__main` on `/polls` at 1280 x 630 (nothing focusable inside while it scrolls). Proposal: the kit's `useScrollTabStop` on the shell's main, as the kit's boxes do.
- **The kit's `useTheme` keeps its state per instance** (`client/src/app/Sidebar.jsx`, `AccountCard.jsx`): the two toggles can differ after a resize across 760 px. Proposal: a kit change so `useTheme` follows the shown theme; the website keeps no own copy meanwhile.
- **`deploy/test/server.Dockerfile` runs as root** (Trivy DS-0002, HIGH): a test-only image, never deployed. Proposal: leave it, or add a `USER node` if the test image allows it.
- **`better-sqlite3-session-store` 0.1.0 is GPL-3.0-only** (licence check): compatible with AGPL-3.0-or-later (GPLv3 section 13), noted only.
- **`renovate.json` and Semgrep's `renovate-missing-minimum-release-age`**: a false positive; the three-day age is set for every package by the `*` rule (decided 2026-12-16).
- **Watch the `composerNarrow` flake** (`client/e2e/composerNarrow.spec.js:115`, once on 2026-12-23): fix at its cause if it recurs in the nightly (decided 2026-12-23).

### Needs the owner's decision

- **Up next and Community: the kit's "and N more" line** (`data-sk-more-line`): not added for now (decided 2026-12-22); the owner may still decide otherwise.
- **Real sites to approve for the chat embed** — which game sites go on Admin → Embedding once
  the site is live (only exact `https://` origins).

### Waiting for a dependency's release

- **Kit finding: `useWholeItems` in a box filled from its bottom** (the low chat of a game's strip, `feat/kit-0.66.6-whole-items`, 2026-12-19): the kit sees only what runs past the box's bottom edge, so a column that ends at the bottom (`justify-content: flex-end`) shows its top message cut. The strip's list therefore flows from the top now, and its first message takes the free room above it (`ChatLow.css`), which keeps the messages on the composer while they all fit; when the kit has to hide some, the leftover room is below them, not above. The newest message is marked `data-sk-own` so the kit never hides it, as before (the kit has no "keep at least one"); **temporary** (decided 2026-12-22): remove the mark in `LowMessageList.jsx` when the kit has a proper setting. Both are for the kit: a box filled from its bottom, and a mark for the item that stays.

### Waiting for the games

- **The player figure through each game's proxy** — the site sends `X-Acting-User-Figure` with
  every member's authorize answer since 2026-12-07 (docs/AUTH.md, "Embedded games";
  docs/GAME-INTEGRATION.md, section 2). This repository writes no game's route file: each game's
  own installer must copy the header to the game and clear one a browser sends, like the other
  identity headers, and the game reads it with the kit's `parseFigure`. Waiting for Bingo, Mini
  Games, the race and Cases, each in its own repository.
- **Way back from a game to the website** — contract written 2026-11-17
  (docs/GAME-INTEGRATION.md, section 8; decided 2026-11-17): in website mode every screen of an
  embedded game shows a small "← Seasonal Entertainment" link at the top left to `/games`,
  same tab; not in standalone mode; a screen without room is reported to the owner. Bingo has
  it since its PR #51 (merged 2026-11-19); waiting for Mini Games and the race to build it, each
  in its own repository.
- **Cases' results on a member's profile** — the site's side is built (docs/GAME-INTEGRATION.md,
  section 7); waiting for Seasonal Cases to offer the member-summary route, then its local
  origin in `GAMES_LOCAL_ORIGINS` (see "Game results need each game's address" below).
- **Cases' installer and route file** — the site is prepared for `cases` (2026-11-21); Seasonal
  Cases has no installer yet that writes its route file into the routes folder
  (docs/DEPLOYMENT.md, "Embedded games"). Until then `CASES=yes` switches on only the site's
  part.

- **The call view in the games' slots** — the site's `/embed/call/<id>` is built
  (`night/2026-11-22`; docs/GAME-INTEGRATION.md, section 9). Waiting for Bingo, Mini Games,
  the race and Cases to frame it in their slot and give the host the call-id field, each in its
  own repository.

- **The shared call in the games' slots** — the site's `/embed/call/shared` is built and merged
  (2026-11-27; docs/GAME-INTEGRATION.md, section 9, "The shared call"). Bingo has the slot and
  "Back to the call" on its master (seasonal-bingo-royale, read only:
  `apps/web/src/shell/DockedChat.tsx:13`, `apps/web/src/shell/sharedCall.test.tsx:87`). Still
  waiting for Mini Games, the race and Cases to build the slot and "Back to the call", and for
  each game to switch it on, each in its own repository. The slot shows only while the shared
  call is live (decided 2026-11-27).

### Proposals not decided

- **Group roles from Telegram** — steps or rooms tied to Telegram groups are not built (Telegram
  login is not planned, decided 2026-11-02).
- **Race-game connection** — the website's part is done (PR #64, 2026-11-11: the slug `race`,
  its routes, room and installer question). Open: the race's own side, in its own repository;
  then, once it is live, `RACE=yes` on the server and the /games card "Seasonal Race" switched
  from "coming soon" to available.

### Planned

- **Nightly mutation testing** — planned (decided 2026-12-06; CLAUDE.md, own rule 2): a
  nightly workflow mutates the code and reports surviving mutants, so the tests outside the
  security areas are shown able to fail without a sabotage run per change. Not built yet.
- **Three whole-app client tests can pass 45 s under load** — seen 2026-12-12, once in ten runs of
  the whole client suite (the slowest run, 805 s): `unlock.test.jsx` ("create one, replace it,
  remove it"), `accountSections.test.jsx` ("opens and closes, several at once") and
  `sessionEnded.test.jsx` ("drops the member"). In the other nine runs they took 12 to 38 s. Each
  renders the whole app on the account page; not yet measured step by step.

### Known limits

- **Guests at 1024x600 scroll the icon menu** by about 75 px to reach the last two icons (Log in
  and Register take the room); accepted 2026-12-11.
- **No export of one's own data** — the privacy page offers a copy of one's data on request
  ("Your rights"); the site has no self-service export. When one is built, it includes the
  player figure's code (`member_profiles.figure`; noted 2026-12-07).
- **A changed figure reaches a game at the next sign-in** — the account-changes feed has no kind
  for the figure: the games act on the kinds they know only, and no rule says they skip an
  unknown one (docs/AUTH.md, "Embedded games"; noted 2026-12-07).

- **The pin bar in a game's opened chat window** — built (docs/CHAT.md, "Pinned messages"): the
  bar shows once the game's host sends the chat frame `view: 'open'`; a game that does not send it
  shows no bar. Listed here until the games send it.
- **Game results need each game's address** — the site asks each embedded game for a member's
  results at the origin named in `GAMES_LOCAL_ORIGINS` (docs/GAME-INTEGRATION.md, section 7);
  the installer does not set it, and in production the site's container cannot reach
  `127.0.0.1` on the host. To be wired when the games implement the member-summary contract,
  each game's own installer registering where it is reachable for the site (decided
  2026-11-15).
- **Only the owner's own games are embedded** — if a game not run by the owner is ever embedded,
  revisit three proposals: keep the website's cookies from it (a separate origin), per-game
  capabilities beyond hosting, and a sync token per game. Not
  needed while the games are the owner's own on the same server (decided 2026-11-09).
- **A call recorded from its start blocks a second recording meanwhile** — while it waits for
  its first speaker, the egress keeps its Chrome and its 2.0-CPU share, so a recording started in
  a second call at the same time is declined ("did not start"). Accepted by the owner on
  2026-11-07; listed only (docs/CALLS.md, "Recording").
- **A restore does not revoke Discord tokens** — analysed by SE-AUDIT-2 (2026-11-04), kept: a
  restore deletes an account deleted after the backup again, its Discord link with it, and
  revokes nothing. The token in the backup is dead already: the deletion revoked that grant, and
  revoking ends the whole grant, older tokens included (docs/AUTH.md, "Discord: grants not
  kept"). Only a deletion whose one best-effort revocation failed (Discord unreachable) leaves a
  grant alive, restore or not. Revoking at the next start instead would mostly send a token
  Discord rotated out since the backup, and would end the grant of an account that has linked
  the same Discord user since; so the restore stays as it is.
- **A lost refresh token** — narrowed by SE-AUDIT-2 (2026-11-04): the new token used to be saved
  only after the member read, a second call to Discord; it is now saved the moment Discord gives
  it (`keepRefreshToken`, `server/src/discord/refresh.js`). Only a stop between Discord's answer
  and that one statement still loses it (the member then logs in with Discord again): the token
  exists only in that answer, and the old one is dead by then, so no ordering closes the gap
  (docs/AUTH.md, "Discord: steps and the daily read").
- **`devProxy.spec.js` failed once in a full verify** (2026-11-03): the guest's message never
  showed in General through the Vite dev proxy (20 s), and the spec passed alone. Not reproduced
  by SE-AUDIT-2 (2026-11-04): 5 runs alone, 5 next to the full server suite, and one with Vite's
  dependency cache cleared (a dependency reload of the open page was the suspect; none was
  logged). A guest's message enters the list from the POST answer (`useChatRoom.js`), so no
  list race was found either. Not reproduced on `night/2026-11-10` either (piece 10,
  2026-11-09): 10 runs, each with its own fresh servers (so the 5 registrations an hour never
  bind), 5 alone (26–32 s) and 5 started next to the full server suite (the first took 2.0 min
  and the second 52 s while the suite ran; the suite ended during the second, so the last three
  ran at 29–31 s on a quiet machine). All passed; the code stays as it is. Not found on
  `night/2026-11-22` (piece 5, one hour) either. Two causes were tested and ruled out: the per-address guest limits
  (`chatNewGuest`, 20 new guest names an hour; `chatGuestPost`, 20 messages a minute), which
  the e2e server does not raise: a full run (203 passed) made only 6 guest names and 3 guest
  messages, its database kept for the count; and a dev-server dependency reload of the open
  page, which Vite logs to stdout, which Playwright drops by default (so "none was logged"
  above could not have seen one): with Vite's log shown and an empty dependency cache, the
  dev-proxy specs alone and all five together gave no "optimized dependencies" reload. The
  spec passed in that full run too.
- **A backup `.tar` given to the restore on Windows** — seen in the trial restore of 2026-11-14:
  `openBackup` (`server/src/backup/archive.js`) hands `tar` the unpacking folder as an absolute
  path, and Git Bash's GNU tar 1.35 read `\14…` in that path (a scratchpad folder) as an escape,
  so the restore stopped with "is not a backup archive". Unpacking the `.tar` by hand and giving
  the restore the folder works (docs/DEPLOYMENT.md, "A restore drill on the PC"). The server's
  restore runs in the Linux container and is not affected; listed only.

## Closed work

Closed entries are not kept here (decided 2026-12-22). They are in the git history of this file: `git log -p -- docs/BACKLOG.md`.
