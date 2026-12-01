# SETTINGS.md — site settings admins change without code changes

Admin → Settings (`/admin/settings`) lists every site setting in its group. A setting's default
is the site's usual behaviour, so nothing changes until an admin changes it (decided
2026-10-23). Organisers change the site banner's on/off and text, and nothing else, on their own page
(below, "Who").

## How settings work

- **Where**: each group's settings are defined in `server/src/settings/groups/<group>.js`,
  gathered by `definitions.js`: kind, label, one-line explanation, unit, default and the rules a
  value must meet, with the reason for each bound beside it.
- **Kinds** (`server/src/settings/types.js`): on/off, whole number (from a minimum to a maximum,
  both included), short text (one line, at most a length, optionally a rule of its own) and a
  choice from a list.
- **Who**: admins, with 2FA like every admin route (`/api/admin/settings`), every setting.
  Organisers, with 2FA like every staff route, exactly two settings: `banner.enabled` and
  `banner.text` (decided 2026-11-01; `ORGANISER_BANNER_KEYS` in
  `server/src/settings/bannerRoutes.js`). The banner's link and style stay admin-only.
  `GET /api/banner` returns the whole "Site banner" group (link and style read-only) and the
  keys it may change (`editable`); `PUT /api/banner` sends several values, all checked before
  any is stored, and any other key, the link and the style included, refuses the request (403,
  nothing stored). The route takes the same two keys from admins too; they change the rest on
  Admin → Settings. The page Site banner (`/banner`, in the sidebar below the divider for
  organisers; `client/src/pages/BannerPage.jsx`) shows the banner now on the site, on/off and
  text as on Admin → Settings, the link and style read-only ("Link and style: an admin changes
  them in Admin → Settings."), a live preview and one Save. The admin route stays admins only.
- **Audit**: every change, on either route, writes one entry (`setting.change`, with the old
  and the new value) through the one helper `changeSetting` (`server/src/settings/change.js`);
  the values are checked by the same rules (`checkSetting`, `store.js`).
- **When**: a value is read at its use and kept in memory per database; a change drops it, so it
  takes effect at the next use, without a restart (`server/src/settings/store.js`).
- **Stored**: only changed values, as text in `site_settings`. Nothing else is stored there by
  this mechanism; the approved embedding sites and the weekly recap's last week share the table
  under their own keys.
- **The page**: one section per group (Chat, Other sites, Calls, Accounts, Home, Weekly recap,
  Site banner, Alerts; empty groups are left out), one card per setting with its explanation,
  bounds and default, saved on its own (`client/src/admin/AdminSettingsPage.jsx`,
  `SettingForm.jsx`; the organisers' Site banner page reuses its fields). Under Alerts, "Send a
  test e-mail" (`OutageTestMail.jsx`). A setting that something outside the database follows
  (the outage watchdog's recipient file) is passed on after its change (`onChanged`,
  `server/src/settings/adminRoutes.js`).

## The settings

| Group        | Setting (key)                                                        | Kind         | Default                                  | Bounds                                  | Effect                                                                                                                                                                                        |
| ------------ | -------------------------------------------------------------------- | ------------ | ---------------------------------------- | --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Chat         | File uploads in rooms (`chat.uploads`)                               | on/off       | on                                       | —                                       | members attach images and PDFs; off: no "Attach file", the upload route refuses (403 `uploads_off`)                                                                                           |
| Chat         | Largest file (`chat.uploadMaxMb`)                                    | whole number | 10 MB (`config.uploads.maxBytes`)        | 1–25 MB                                 | one upload, rooms and direct messages, voice too (public: the recorder stops before it); the server holds a whole file in memory while checking it                                            |
| Chat         | Uploads per member per day (`chat.uploadDailyMb`)                    | whole number | 50 MB (`config.uploads.dailyBytes`)      | 1–1000 MB                               | rooms and direct messages together, over 24 hours                                                                                                                                             |
| Chat         | Largest image (`chat.imageMaxMegapixels`)                            | whole number | 50 megapixels (`config.imageMaxPixels`)  | 12–100                                  | width x height from the header (an animation: all frames together), before decoding: uploads, link previews, event bot images                                                                 |
| Chat         | Link previews in rooms (`chat.roomPreviews`)                         | on/off       | `LINK_PREVIEWS` (on)                     | —                                       | the server fetches a card for a member's first https link                                                                                                                                     |
| Chat         | Link previews in direct messages (`chat.directPreviews`)             | on/off       | `LINK_PREVIEWS` (on)                     | —                                       | off: the preview route refuses; each member's own switch still applies                                                                                                                        |
| Chat         | Files in direct messages (`chat.directFiles`)                        | on/off       | on                                       | —                                       | off: no file button, the upload route refuses (403 `files_off`); stored files stay                                                                                                            |
| Chat         | Voice messages in rooms (`chat.voiceRooms`)                          | on/off       | on                                       | —                                       | members record and send voice messages (decided 2026-12-02); off: no microphone, the upload route refuses voice (403 `voice_off`); files and playing stay                                     |
| Chat         | Voice messages in direct messages (`chat.voiceDirect`)               | on/off       | on                                       | —                                       | the same in direct messages, apart from "Files in direct messages"; the server sees only ciphertext, so the sender's `voice=1` picks the switch                                               |
| Chat         | Longest voice message (`chat.voiceMaxMinutes`)                       | whole number | 20 minutes                               | 1–60                                    | the recorder stops there and keeps the recording; the server refuses a longer one (400 `voice_too_long`, 2 s slack); file limit and quota still apply                                         |
| Chat         | Open connections per member (`chat.maxConnectionsPerMember`)         | whole number | `CHAT_MAX_CONNECTIONS_PER_MEMBER` (5)    | 1–100                                   | tabs, drawer and embedded chats of one account                                                                                                                                                |
| Chat         | Open connections per guest address (`chat.maxGuestConnectionsPerIp`) | whole number | `CHAT_MAX_GUEST_CONNECTIONS_PER_IP` (20) | 1–1000                                  | guests, per address                                                                                                                                                                           |
| Chat         | Messages per member (`chat.memberMessages`)                          | whole number | 5 per 10 seconds                         | 1–30                                    | sending limit                                                                                                                                                                                 |
| Chat         | Messages per guest (`chat.guestMessages`)                            | whole number | 2 per 10 seconds                         | 1–30                                    | sending limit                                                                                                                                                                                 |
| Chat         | Keep messages (`chat.retentionDays`)                                 | whole number | `CHAT_RETENTION_DAYS` (90)               | 7–3650 days                             | older messages are deleted by the retention job (every 6 hours)                                                                                                                               |
| Other sites  | Guests can read on other sites (`embed.guestsRead`)                  | on/off       | on                                       | —                                       | guests read the open rooms in the embedded chat; per site: inherit / on / off (Admin → Embedding)                                                                                             |
| Other sites  | Guests can write on other sites (`embed.guestsWrite`)                | on/off       | off                                      | —                                       | guests write there under a guest name kept by a signed token (docs/EMBED.md); per site as above                                                                                               |
| Other sites  | Uploads on other sites (`embed.uploads`)                             | on/off       | off                                      | —                                       | members attach images and PDFs in the embedded chat (docs/EMBED.md); per site as above                                                                                                        |
| Other sites  | Images on other sites (`embed.images`)                               | on/off       | off                                      | —                                       | members see images and downloads of members-only rooms there through 5-minute signed links; independent of uploads; per site as above                                                         |
| Calls        | Speakers on stage at most (`calls.maxSpeakers`)                      | whole number | 10                                       | 1–25                                    | how many can speak at once in one call                                                                                                                                                        |
| Calls        | Participants per call at most (`calls.maxParticipants`)              | whole number | 250                                      | 2–1000                                  | speakers and listeners together; the call service's UDP range is sized for 250                                                                                                                |
| Calls        | Recording allowed (`calls.recording`)                                | on/off       | on                                       | —                                       | off: no new recording, no button; a running one can still be stopped, recordings stay; hidden anyway without a recording service                                                              |
| Calls        | Reminder before a call (`calls.reminderLeadMinutes`)                 | whole number | 10 minutes                               | 1–120                                   | when "Remind me" sends "soon"; the notice counts the minutes to the start                                                                                                                     |
| Accounts     | Sign out after (`accounts.sessionIdleDays`)                          | whole number | 7 days without use                       | 1–90                                    | a session unused this long ends; use renews it                                                                                                                                                |
| Accounts     | Registration open (`accounts.registrationOpen`)                      | on/off       | on                                       | —                                       | off: the register page and route say "Registration is closed at the moment."; the first admin's bootstrap still works                                                                         |
| Accounts     | Require 2FA for every member (`accounts.require2faAll`)              | on/off       | off                                      | —                                       | on: a member without 2FA is a guest outside /auth and /2fa (member routes answer `two_factor_required`), sees a banner and is taken to the setup after login; organisers and admins unchanged |
| Home         | Season clock (`home.seasonClock`)                                    | on/off       | on                                       | —                                       | the token in season and the next halving in the home banner                                                                                                                                   |
| Home         | "Start here" (`home.startHere`)                                      | on/off       | on                                       | —                                       | the sidebar item and home's "New here? Start here"; the page stays reachable                                                                                                                  |
| Weekly recap | Post the weekly recap (`recap.enabled`)                              | on/off       | on                                       | —                                       | off: nothing is posted                                                                                                                                                                        |
| Weekly recap | Weekday (`recap.weekday`)                                            | choice       | Monday                                   | Monday–Sunday                           | the day it is posted; never twice in one week                                                                                                                                                 |
| Weekly recap | Time (`recap.time`)                                                  | choice       | 09:00                                    | 00:00–23:00 (whole hours, Vienna time)  | the hour it is posted                                                                                                                                                                         |
| Weekly recap | Room (`recap.room`)                                                  | choice       | Announcements                            | the rooms everyone reads (listed, open) | where it is posted                                                                                                                                                                            |
| Site banner  | Show the banner (`banner.enabled`)                                   | on/off       | off                                      | —                                       | one line at the top of every page for everyone; dismissible until its text changes                                                                                                            |
| Site banner  | Banner text (`banner.text`)                                          | short text   | empty                                    | one line, at most 200 characters        | plain text: HTML and Markdown show as typed                                                                                                                                                   |
| Site banner  | Banner link (`banner.link`)                                          | short text   | empty                                    | a path on this site (one leading /)     | "Read more"                                                                                                                                                                                   |
| Site banner  | Banner style (`banner.style`)                                        | choice       | Info                                     | Info, Warning                           | warning: announced at once, red edge                                                                                                                                                          |
| Alerts       | Outage alert address (`alerts.outageAddress`)                        | short text   | empty                                    | one e-mail address, at most 254         | where the server's watchdog sends "down" and "back up" e-mails (docs/DEPLOYMENT.md, "An e-mail when the site is down"); written to a file the watchdog reads; empty: none                     |

## Admin → Games

The games hub's cards are not site settings but have their own admin page (`/admin/games`,
`server/src/games/adminRoutes.js`): name, description, image, status, path, who may see it, and
(since 2026-11-04) an optional **Sign-up status URL**: where the game lists its open sign-ups
(docs/OPEN-ROUNDS.md). https only, at most 300 characters, no credentials in it; empty for none, except that a
switched-on embedded game is then read at its own `/games/<slug>/api/public/open-rounds`
(decided 2026-11-21).
Every change is audited (`game.create`, `game.edit` with the fields that changed, the status URL
among them, `game.delete`); a saved URL is read at once.

## What stays fixed, and why

- End-to-end encryption of direct messages: the server must never be able to read them.
- The recording notice and its confirmation: everyone in a call must know it is recorded.
- What production refuses to start with (`server/src/productionConfig.js`): a wrong setup must
  never reach visitors.
- The audit log: it records every admin action, including setting changes (also the
  organisers' banner changes).
- 2FA for organisers and admins.
- The guest-name release (30 days) and the reported copies of direct messages (kept 90 days).
