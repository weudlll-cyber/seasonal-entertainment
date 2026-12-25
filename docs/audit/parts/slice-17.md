Slice 17: 7 files, 4302 lines read, 11 findings.

### 17-1 ARCHITECTURE "Planned areas" describes work that is done or dropped [small]
- Where: docs/ARCHITECTURE.md:730-734; contradicts docs/AUTH.md:123-125 and :198-203 ("Telegram login is not planned any more"), docs/BACKLOG.md:67-72, docs/ARCHITECTURE.md:232-239.
- Today: "Still to come: logging in with Discord or Telegram, group roles from those groups, and the race game connected to the games hub." Discord login is built (server/src/discord/), Telegram is not planned (decided 2026-11-02), the race's website part is done (PR #64).
- Simpler: delete the section (BACKLOG "Proposals not decided" already holds the open rest).
- Owner sees a difference? No.
- Size: small.

### 17-2 ARCHITECTURE "Games hub" contradicts itself on the race game [small]
- Where: docs/ARCHITECTURE.md:230-231 ("the race game itself stays in its own repository and is not connected yet") against :232-235 (Seasonal Race at /games/race is an embedded game, "the site's part since 2026-11-11"), and server/src/games/embedded.js:25.
- Today: one paragraph says both "not connected" and "embedded since 2026-11-11".
- Simpler: say once: the race card is "coming soon" until the race is switched on; drop "not connected yet".
- Owner sees a difference? No.
- Size: small.

### 17-3 ARCHITECTURE stack facts out of date [small]
- Where: docs/ARCHITECTURE.md:38 ("The override is 11.0.8 since 2026-12-01") against package.json:50 (`"minimatch": "11.0.17"`); docs/ARCHITECTURE.md:14 ("Node 24 LTS") against package.json:9 (`"node": ">=22.22.0 <23 || ^24"`); :40-43 name `domutils` 4.1.2 / `css-what` 8.1.0 while package.json:51-53 carry ranges `^8.1.0` / `^4.1.2`.
- Today: dated version narrative in a reference doc that already drifted from the manifest.
- Simpler: state the reason for each override once without a version number ("see package.json"), and say Node "22.22+ or 24" as the engines field does.
- Owner sees a difference? No.
- Size: small.

### 17-4 Runtime-configuration table and layout list miss real entries [small]
- Where: docs/ARCHITECTURE.md:77-129 has no row for `GAMES_LOCAL_ORIGINS` (read at server/src/config.js:206, listed in .env.example:109, used by docs/ADDING-A-GAME.md:145 and docs/GAME-INTEGRATION.md:374); docs/ARCHITECTURE.md:631-635 lists the shared files but omits `profileRules.js` and `pollRules.js` (both exist in shared/).
- Today: the doc that presents itself as the list of what the server reads is incomplete; test `server/test/envExample.test.js` guards only .env.example, not this table.
- Simpler: add the row and files, or drop the file lists and point at `.env.example` and `ls shared/`.
- Owner sees a difference? No.
- Size: small.

### 17-5 CALLS.md statements that no longer match the code [small]
- Where: docs/CALLS.md:25 ("nothing is recorded") against the whole "Recording" section (:575-779); :38 ("The site reads three environment keys") above a table of five rows (:40-46); :386 cites `client/src/pages/CallPage.jsx:255`, the box is rendered at CallPage.jsx:266 (OpenGamesBox.jsx:26 is the hook line, `useOpenGames.js:17` is still right).
- Today: an architecture bullet, a count and a line number have drifted.
- Simpler: "nothing is recorded unless recording is set up (Recording)"; "five keys (the last two optional)"; drop line numbers (they rot at every edit; the file names suffice).
- Owner sees a difference? No.
- Size: small.

### 17-6 A chat-upload paragraph sits inside "The price bot's admin page" [small]
- Where: docs/AUTH.md:882-887 ("**Chat file uploads** are a member route ...") directly after the price-bot section (:868-880), before "Embedded games" (:889).
- Today: an unrelated paragraph, left over from a section move, reads as part of the price bot section. Its content repeats ARCHITECTURE.md:381-389 and AUTH.md:813-822 ("Chat identities").
- Simpler: delete it (ARCHITECTURE "Uploaded files are not public" already says it) or move it under "Chat identities".
- Owner sees a difference? No.
- Size: small.

### 17-7 Website keeps copies of kit server code and the docs call them "the kit's scheme" [medium] [FOR THE KIT?]
- Where: docs/AUTH.md:459-462 ("This is the scheme of the shared game kit ... `src/server/recoveryCodes.ts`") and :451-452 (own TOTP) against server/src/twofa/store.js:20-26 (own `recoveryHash` via `createHmac`) and server/src/twofa/totp.js (76 lines); node_modules/@seasonal/kit/dist/server/index.d.ts:23,31,32 exports `recoveryHash`, `newRecoveryCodes`, `recoveryMatches`, `base32Decode`, `hotp`, `matchingStep`, `newSecret`, `otpauthUri`, `secretMatches`, `safeNext`, `guardedFetch`, `isPublicAddress`, `writeCheck`, `sessionCookie`. Website copies: server/src/http/tokenMatches.js (17 lines, kit `secretMatches` in trust.js), shared/localPath.js (16 lines, kit `localPath.js`/`safeNext`), server/src/previews/ipPolicy.js (64 lines, kit `guardedAddress.js`). No server file imports `@seasonal/kit/server` (grep of server/src finds only profiles/figure.js using the main entry).
- Today: two implementations of the same security checks (TOTP, keyed recovery hashes, constant-time token compare, public-address policy, same-site `next`); a fix in the kit does not reach the site and the docs imply they are one thing. DECISIONS.md:39-40 (2026-12-23) says the website keeps no own solution where the kit has a part.
- Simpler: import the kit's functions in twofa (TOTP, recoveryHash), tokenMatches, localPath and ipPolicy and delete the copies; keep only the storage schemes (`legacy` hash) locally. Where the kit's API does not fit (e.g. its `recoveryHash` style vs the site's legacy rows), that is a FOR THE KIT request.
- Owner sees a difference? No (behaviour must stay byte-identical; the recovery-code and TOTP tests guard it).
- Size: medium.

### 17-8 Reference docs carry change history instead of the current state [medium]
- Where: docs/AUTH.md:74-82 ("No legacy login any more"), :128-134 ("Server-side checks lost"), :81 ("Unchanged"), :207 and :349 (a hard-coded guild id 902220302199689266 next to `DISCORD_GUILD_ID`), :598-607 (the per-username lock-out and the shared deletion counter are explained twice, also in the table :575 and :602); docs/CALLS.md:329-335 (a 2026-10-18 eye-test story), :525-532 (Chrome push timing measured on one PC), :855-866 (a one-off load-test table); docs/BACKLOG.md:127-144 (a flake that was never reproduced, 18 lines of the attempts); docs/BACKLOG.md:7-8 still says "Checked ... by the project audit of 2026-10-23 (SE-AUDIT-1)".
- Today: the first paragraph of AUTH.md says "Where this file and the code disagree, the code is right", yet the files are full of dated stories (what was removed, what was tried, what was measured), 4300 lines for seven files. The same fact stands in several places and drifts (see 17-1, 17-3, 17-5).
- Simpler: keep decisions in DECISIONS.md with one line and a date, keep each fact once, move measurements and attempt logs to git history (as BACKLOG already does for closed entries, DECISIONS.md:77), read the guild id from config instead of printing it.
- Owner sees a difference? No (only shorter docs).
- Size: medium (docs only; about 300 lines).

### 17-9 BACKLOG structure no longer matches its own sections [small]
- Where: docs/BACKLOG.md:79-83 (a test-timing observation under "Planned"), :96-98 (a feature that is built, under "Known limits"), :127-144 (a flake under "Known limits"), :150-151 (the "Closed work" section holds one line while saying closed entries are not kept), :12 ("For the next order" holds a licence note and a false positive that need no order).
- Today: five sections but entries sit in the wrong ones, so a reader cannot tell what is open work.
- Simpler: move the two test observations next to the flake entries under "For the next order", delete the built-feature entry, delete "Closed work" or leave only the pointer sentence.
- Owner sees a difference? No.
- Size: small.

### 17-10 CALLS.md port table says 7880 is reachable by nobody but the proxy; Caddy mode binds all addresses [small] [security?]
- Where: docs/CALLS.md:802 ("7880 | TCP | nobody ... only the reverse proxy reaches it (nginx mode: on 127.0.0.1 only)") against deploy/install/lib/config.sh:189-194 (`livekit_bind` returns 0.0.0.0 in Caddy mode) and docs/BACKLOG.md:22.
- Today: the doc states the safe case; in Caddy mode only the firewall closes the port (the backlog notes it as latent and LiveKit still wants a signed token).
- Simpler: add "Caddy mode: bound on every address, closed by the firewall alone (BACKLOG)" to the table, or fix the binding (a Docker network name instead of host-gateway), which is the backlog's decision for step 7.
- Owner sees a difference? No (doc); a binding change is invisible too.
- Size: small.

### 17-11 Security notes found while checking the docs against the code [small] [security?]
- Where: docs/AUTH.md:128-134 and docs/DECISIONS.md:18-24; server/src/config.js:218-224; docs/AUTH.md:598-601.
- Today: (a) password length 10 and maximum 72 bytes are enforced only in the browser, the server accepts any 32-byte auth key (documented, a consequence of the key split; the planned 12-character rule has the same limit, so a direct API client can set a weak password for its own account only, no cross-account effect). (b) The per-username login limit (10 failed in 15 min, config.js:222) lets anyone lock a known name's logins for 15 minutes (documented as accepted, AUTH.md:598-601). (c) The Caddy-mode LiveKit bind (17-10). No new exploitable fault found in the claims checked: session idle 7 days with a once-a-minute renew (session.js:26, 93-97), cookie `__Host-se.sid` (session.js:49), embed token 12 h (embed/tokens.js:17), recovery-code HMAC under its own key (twofa/store.js:26), push max 10 devices (push/store.js:20), open direct reports 20 (directReportRoutes.js:38) and the rate-limit numbers match the docs.
- Simpler: no change; keep (a) and (b) in the planner's list of accepted limits so a later server-side rule is not assumed.
- Owner sees a difference? No.
- Size: small.
