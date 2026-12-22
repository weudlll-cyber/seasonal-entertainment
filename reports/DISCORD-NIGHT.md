# SE-DISCORD-1 — night sheet (branch `feat/se-discord`)

Not in git. Merged into `master` (PR #38); nothing on the VPS. Last update: 2026-11-04, about 03:10 (local).

## Night run 2026-11-04 (audit, fix, merge)

Merged: PR #38 into `master` as `4c40c79` (01:54 UTC). CI on the merge commit: the first run
failed in one browser test, `client/e2e/directReport.spec.js:33` (the Send button of a private
conversation stayed disabled for 90 s: the typed text was gone, so the draft was empty). The same
tree passed the PR's CI run and both local verifies; the test and the Send rule are unchanged by
this branch (piece 5 only moved the button into ChatButton.jsx). Re-run of the failed job (attempt 2): **success** — CI on `4c40c79` green. Branches: `feat/se-discord`
deleted at origin and locally; origin has `master` and the unmerged `spike/discord-probe` only.

| Step            | What happened                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Minutes                         |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------- |
| 1 Browser check | All owner items pass in a real browser (fake Discord, own test accounts): back on Direct after "Confirm with Discord"; repeat password on sign-up, password change, admin reset, first password (account page mismatch, Direct panel mismatch and match); 3 files with one refused in Chat media; keycaps 0-9; star and bell tooltips both states; badge with three real icons, names on hover and tap; step room hidden without the step, shown with it and for staff; `?room=<restricted>` gives "This room isn't available.". No defect. | 8                               |
| 2 Audit         | A fresh reviewer (not this session's work) read the diff; own checks of every finding; live-update check on a database made by master's code with rows in every table (97 rows in 36 tables unchanged, no broken reference, deletion cascades through 21 tables, second start does nothing).                                                                                                                                                                                                                                                | 10 (reviewer ran beside step 1) |
| 3 Fixes         | 4 defects fixed, each with a test red before and green after (one break each); 1 cleanup; 8 items listed (BACKLOG part one).                                                                                                                                                                                                                                                                                                                                                                                                                | 30                              |
| 4 Verify        | First run red: format (this untracked sheet), chat module boundary (from the cleanup, fixed), one phone check (a parallel spec's call "Fit"; passes alone, untouched by the branch, listed). Second run on the final tree: all green (lint, format, shared 66, server 670, client 535, browser 160).                                                                                                                                                                                                                                        | 27                              |
| 5 Merge         | PR #38, checks green, merged with a merge commit like earlier PRs; CI on master red once (flaky directReport), re-run green; branch deleted.                                                                                                                                                                                                                                                                                                                                                                                                | 14                              |

**Defects fixed**

- `server/src/chat/routes.js:65` — the home glimpse showed General's newest messages to everyone even
  when a Discord step rule closed General. Fix `a6e1b8b`; test `server/test/chatOnline.test.js`.
- `server/src/recap/job.js:56` — the weekly recap event went to members a step rule keeps out of the
  room (room slug and message id). Fix `6749f03` (`chat.rooms.readableBy`); test
  `server/test/recap.test.js`.
- `server/src/discord/refresh.js:106` — a daily read during an unlink or account deletion brought the
  link back (or broke the job's round) and left the new grant alive at Discord. Fix `dfbe102`
  (`saveRefreshed`, update only the claimed link; revoke the new token if it is gone); test
  `server/test/discordRoles.test.js`.
- `server/src/accounts/schema.js:88` — the one-time users rebuild checked the whole database for
  broken references, so any old stray row would have kept the live server from starting. Fix
  `e7bebca` (only references the rebuild broke); test `server/test/accountsRebuild.test.js`.

**Cleanup**: the ladder names in one place (`shared/discordLadders.js`, `1072032`, `6284b3e` boundary
test); DEPLOYMENT.md no longer asks for role ids; AUTH.md names `prompt=none`.

**Listed, not built** (docs/BACKLOG.md part one): Farmer icons identical to Holder icons (owner's
word); a local database copy on every `--update` when backups are off; revoking dropped Discord
grants; re-checking open chat connections after admin step changes; the 2 MB download for a 256 KB
icon; the mention link into a call's chat; the embed's double `ready`; the short call-title link on
the home page.

## Done

| Piece                                         | Commit    | Tests                                                          | Deliberate breaks                                                     |
| --------------------------------------------- | --------- | -------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1 Discord login and linking                   | `80d06f6` | green                                                          | 21 of 22 red; the 22nd is guarded twice (red with both layers broken) |
| 2 Roles and the daily read                    | `570cb19` | green                                                          | 9 of 9 red                                                            |
| 3 Admin: steps, role ids, icons               | `d125684` | green                                                          | 15 of 15 red                                                          |
| 4 Badge (variant C), rooms for steps          | `532dd0d` | green, browser tests too                                       | 14 red; one dead check removed, one meaningless break replaced (red)  |
| 5 Key of accounts without a password          | `b68c691` | green                                                          | 14 of 14 red                                                          |
| 6 Installer, docs, privacy, deletion, backlog | `7c87938` | green; shellcheck clean                                        | 9 of 10 red; the 10th (privacy hash) cannot be unit-tested            |
| Touch target and member search test           | `b2042bb` | full verify: every stage green (browser stage re-run: 158/158) | the phone test was the red                                            |

## Follow-up of 2026-11-03 (evening)

| Piece                                    | Commit    | Tests                          | Deliberate breaks                                      |
| ---------------------------------------- | --------- | ------------------------------ | ------------------------------------------------------ |
| 1 Bug: "Set a password" → dev API reload | `228d48c` | new test red on `node --watch` | 2 of 2 red                                             |
| 2 Discord hint on the sign-up page       | `3483981` | client 10/10                   | 2 of 2 red                                             |
| 3 Icon from link                         | `e6103de` | server 14/14, client 7/7       | 11 of 11 red                                           |
| 4 Steps shipped with the project         | `6f1989a` | seed and export 6/6            | 5 of 7 red; double check red together; read-only: none |
| Watch test cleanup under load            | `292e7ba` | full verify: every stage green |                                                        |

- 4c (export of the PC's steps): a deliberate break had seeded 21 duplicate steps into the dev
  database; removed with the owner's approval after checks. The export itself is follow-up 2,
  piece 0 (`1c35d73`).

## Follow-up 2 of 2026-11-03 (late evening)

| Piece                                        | Commit    | Deliberate breaks |
| -------------------------------------------- | --------- | ----------------- |
| 0 Steps exported (holder 8, farmer 8, inv 4) | `1c35d73` | -                 |
| 1 Chat tab in the address (?tab=direct)      | `ab45608` | 2 of 2 red        |
| 2 Repeat password (5 forms)                  | `654760b` | 6 of 6 red        |
| 3 Several files per media upload             | `3f3efa1` | 5 of 5 red        |
| 4 Keycap digits 0-9                          | `e74d6fe` | 2 of 2 red        |
| 5 Tooltips on icon-only buttons              | `3c325a3` | 8 of 8 red        |

Full verify on the piece 5 tree: every stage passed (shared 66, server 666, client 528, browser 159).

## Follow-up 3 of 2026-11-04

| Piece                                        | Commit    | Deliberate breaks                    |
| -------------------------------------------- | --------- | ------------------------------------ |
| Reader's first room, never a fixed "general" | `c5614fd` | 8 red (6 unit + e2e on the old page) |

## Running

- Dev servers on `master` (`4c40c79`) with the real Discord config: <http://localhost:5380>
  (background task bj98ti53w of this session); `/api/health` commit `4c40c7929735`.

## Für morgen: Discord auf dem VPS (in dieser Reihenfolge)

1. **Redirect bei Discord neu tippen.** Im Developer Portal die App (Client ID 1566923848543117513) öffnen → OAuth2 → Redirects. Den Eintrag für stentertainment.net löschen
   (er hatte unsichtbare Leerzeichen vorne) und von Hand neu tippen, nicht einfügen:
   `https://stentertainment.net/api/auth/discord/callback` → Save. Prüfen: im URL-Generator darf
   vor `https` kein `+` und kein `%20` stehen.
2. **Backup prüfen.** Auf dem VPS: `ls -l /var/backups/seasonal/`. Steht dort ein Backup von heute
   Nacht (03:30), ist alles gut; `--update` macht vorher ohnehin noch eins. Gibt es den Ordner
   nicht (Backups nie eingerichtet), zuerst
   `sudo /opt/seasonal-entertainment/deploy/install.sh --backups`, denn das Update baut einmalig
   die Kontentabelle um.
3. **Secret-Datei auf den VPS kopieren**, z. B. vom PC aus:
   `scp C:\Users\weudl\.seasonal\discord-client-secret.txt root@<VPS>:/root/discord-client-secret.txt`,
   dann auf dem VPS `chmod 600 /root/discord-client-secret.txt`. Der Installer nimmt jeden Pfad,
   den du ihm nennst; er liest nur die erste Zeile und legt das Secret in
   `/opt/seasonal-entertainment/deploy/site/site.env` (Rechte 600) ab. Danach kannst du die Datei
   löschen.
4. **Update starten:** `sudo /opt/seasonal-entertainment/deploy/install.sh --update`. Er fragt
   (nur beim ersten Mal, weil Discord dort noch nicht eingerichtet ist):
   - „Discord login: the application's client id" → `1566923848543117513`
   - „The Seasonal Tokens Discord server's id" → `902220302199689266` (vorgeschlagen, Enter)
   - „A file holding the client secret" → `/root/discord-client-secret.txt`

   Das Secret wird nie angezeigt oder protokolliert. Fragt er nichts zu Discord, mit
   `--update --discord` noch einmal starten.

5. **Auf der Live-Seite prüfen:**
   - Alle Konten noch da: Admin → Users, gleiche Anzahl wie vorher; dein Login mit Passwort geht.
   - „Log in with Discord" funktioniert (zurück auf der Seite, eingeloggt).
   - Ein Abzeichen mit deinen Stufen neben deinem Namen im Chat.
   - Admin → Discord steps: 8 Holder, 8 Farmer, 4 Investor mit Rollen-IDs und Icons.
   - Ein normales Mitglied wird bei `/bot-admin/admin` abgewiesen (nur Organiser und Admins).

**Braucht dein Wort:**

- Farmer-Icons: Die 8 Farmer-Icons im Seed sind byte-gleich mit den 8 Holder-Icons. Absicht,
  oder neu hochladen und erneut exportieren (`npm run steps:export`)?
- Die acht Punkte unter „Discord review of 2026-11-04" in docs/BACKLOG.md (Teil eins): bauen oder
  lassen?
- Eine Probe-Wiederherstellung eines Live-Backups nach dem Update (steht schon in der Backlog).
