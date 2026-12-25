Slice 24: 50 files, 4560 lines read, 10 findings.

### 24-1 Web push is delivered with a plain `fetch` (redirects followed, no address check); the kit has `guardedFetch` [medium] [security] [FOR THE KIT? no, the kit already has it: website should use it]
- Where: server/src/push/send.js:35-40 (`fetch(request.endpoint, ...)`), server/src/push/config.js:15-23 and :53-54, server/src/push/routes.js:28-43. Cross-reference (other slice): server/src/previews/safeFetch.js and server/src/previews/ipPolicy.js:59 (`isPublicAddress`).
- Today: the only protection against a member steering the server at an internal address is the host check at subscribe time (routes.js:40: host equals or ends with `.fcm.googleapis.com` etc., any port, userinfo allowed). At delivery time (send.js:35) Node's `fetch` runs with default `redirect: 'follow'` and no check of the resolved address, so a redirect from a push-service host, or a later DNS change of a stored endpoint, is followed. The website also keeps its own copy of the guarded-fetch idea for link previews (previews/safeFetch.js + ipPolicy.js), while node_modules/@seasonal/kit/dist/server/guardedFetch.d.ts offers `guardedFetch({ allowedHosts, timeoutMs })`: https only, every resolved address public, checked in the socket's own lookup, redirects refused, one connection per call, timeout, size cap (supports POST).
- Simpler: build `const send = guardedFetch({ allowedHosts: push.endpointHosts, timeoutMs: push.timeoutMs })` once in `pushSender` and call it instead of `fetch`/`AbortSignal.timeout`; test seam `allowLocal` replaces the `allowHttp` + `endpointHosts` config fields (see 24-5). Then also move previews/safeFetch.js + ipPolicy.js onto the kit (other slice) so the server has one guarded outbound path, not two.
- Owner sees a difference? No (same notifications); a redirecting or rebinding endpoint is refused instead of followed.
- Size: medium (send.js, config.js, the push tests' fake service need `allowLocal`).

### 24-2 TOTP and recovery codes are written again on the website; the kit has both [medium] [security] [FOR THE KIT? already there]
- Where: server/src/twofa/totp.js:1-76 (base32, HOTP, step match, otpauth URL), server/src/twofa/store.js:19-27 and :53-56, :84-100 (recovery code format, HMAC hash, constant-time match), twofa/store.js:20-24 comment ("The scheme and its names are seasonal-kit's").
- Today: kit exports `newSecret, stepAt, hotp, matchingStep(secret, code, now, lastStep), base32Encode/Decode, otpauthUri` (dist/server/totp.d.ts) and `newRecoveryCodes('hex'), recoveryHash, recoveryLookups, recoveryMatches` (dist/server/recoveryCodes.d.ts). grep shows the server imports the kit only for `figure` (profiles/figure.js:13): 2FA runs on the website's copy. The comment in store.js admits the copy follows the kit. A second implementation of security code means a fix in the kit (e.g. a timing or replay fix) does not reach the website.
- Simpler: import the kit's totp and recovery functions; keep in the website only the table access and the `legacy` SHA-256 branch (twofa/store.js:27 `legacyHash`, which is the website's own history). `matchingStep(..., lastStep)` also folds the replay rule (`last_step < step`) into one call. totp.js and the test of the RFC vectors then live in the kit.
- Owner sees a difference? No (codes, QR and recovery codes identical; stored hashes must stay compatible, which the kit comment says it is).
- Size: medium (twofa/totp.js goes; store.js shrinks; secretBox.js imports `base32Decode`, which returns `null` in the kit instead of throwing, a few lines; tests that import `codeForStep` need the kit's `hotp`).

### 24-3 The same "only a Buffer is a file" guard is pasted into ten places [small] [security]
- Where: server/src/uploads/process.js:83 and :114, server/src/uploads/routes.js:105; the same line also in media/adminRoutes.js:94, media/icons.js:66, media/imageCheck.js:73, directFiles/routes.js:112 and :173 (other slices). The comment at process.js:80-82 says three tests are "one rule" and are spelled out only so CodeQL sees guards.
- Today: `typeof x === 'string' || Array.isArray(x) || !Buffer.isBuffer(x)` repeated; `Buffer.isBuffer(x)` alone is the whole rule. The upload route checks it, then `processUpload`/`processVoice` check it again on the same value (routes.js:105 then process.js:83/114).
- Simpler: one `isFileBody(value)` helper (or keep only the check in `processUpload`/`processVoice`, which already throw `ImageRejected`, and drop the route's copy); if CodeQL needs the explicit tests, annotate once in the helper.
- Owner sees a difference? No. Size: small.

### 24-4 Day, MiB and "7 days" constants are defined again in each file [small]
- Where: `DAY_MS` defined separately in 16 server files (uploads/routes.js:47, recap/sources.js:19, reference/sync.js:17, directFiles/routes.js:48, http/session.js:22, backup/backup.js:31, backup/recordings.js:41, chat/retention.js:29, accounts/deletionJournal.js:17, bots/*.js, calls/eventLink.js:20, discord/store.js:12 ...), three different spellings (`24 * 60 * 60_000`, `24 * 60 * 60 * 1000`, `24 * HOUR_MS`); `MIB` in settings/groups/chat.js:13 and settings/derived.js:12 and the inline `/ 1024 / 1024` at uploads/routes.js:111, process.js:91 and :119; recap/sources.js:50 and :66 and text.js repeat the 7-day window next to the same number in comments.
- Simpler: one `shared/time.js` (`SECOND_MS, MINUTE_MS, HOUR_MS, DAY_MS`) and `MIB` next to the upload limits; recap sources keep one `WEEK_MS`.
- Owner sees a difference? No. Size: small (mechanical, many files).

### 24-5 Reads that delete, and test seams inside the production config [small]
- Where: server/src/push/store.js:75-90 (`subscriptionsToSend` runs `DELETE FROM push_subscriptions WHERE vapid_key != ?` at line 79 before selecting), server/src/push/config.js:51-54 (`endpointHosts`, `allowHttp` with the comment "Tests point these at their own fake push service; not an env key").
- Today: a function named like a query silently deletes every subscription made for another key at each call start (documented in the comment, but a reader of send.js:78 does not see it); the production config object carries two fields only tests change, and routes.js:37-40 branches on them in the request path.
- Simpler: make the clean-up its own named call (`dropStaleKeySubscriptions(db, key)`) made explicitly in `callStarted`, or at start; replace the two fields by the kit's `allowLocal` (24-1).
- Owner sees a difference? No. Size: small.

### 24-6 accessBeforeLookup test checks 5 hand-picked id routes out of about 42 [small] [security test quality]
- Where: server/test/accessBeforeLookup.test.js:31-37.
- Today: the claim in the header ("an unauthorised caller cannot tell which ids exist") is proven for five routes. grep of `router.<verb>('...:param...', allow('organiser'|'admin'))` finds 42 such routes in 16 files (admin/userRoutes 4, calls/routes 4, chat/moderationRoutes 5, discord/adminRoutes 6, media/adminRoutes 4, polls/routes 4, uploads/routes.js:175 `/messages/:id/file/remove`, uploads `POST /files/:id/links`, ...). A new route that loads before it checks is not covered, only `router.param` is.
- Simpler: walk the route table (the same walk `findUndeclaredRoutes` in http/access.js:45 does), pick every route with a `:param` and a staff level, and call it with an existing and a missing id as each unauthorised caller; the five rows stay only as seed ids. This is a security test: break `loadById` order once, see it red, restore (CLAUDE.md rule 2).
- Owner sees a difference? No. Size: medium (needs a seed id per table).

### 24-7 Backup tests repeat the same helpers in three files [small] [test quality]
- Where: server/test/backup.test.js:36, :51-69, :149-155; backupEncrypted.test.js:38, :55-74, :77-83, :159-165; backupRecordings.test.js:34, :72-77. `DAY_MS` (x3), `site()` (x2: same two members and one sticker), `usernames()` (x2, identical), `backupRoot()`/`target()` (x2, identical), `execFileSync` script runner `run` (x2, identical apart from env), age `Decrypter` use (x3: `decryptOnThePc`, `decrypt`).
- Simpler: `test/helpers/backup.js` with `site`, `usernames`, `restoreTarget`, `runScript`, `decryptAge`; `KEEP_DAYS`/`DAY_MS` imported.
- Owner sees a difference? No. Size: small.

### 24-8 Assertions that cannot fail [small] [test quality]
- Where: server/test/backupEncrypted.test.js:118 (`['age1notakey', /./]`: `/./` matches any message, so any thrown error, including a typo in the test, passes); server/test/backup.test.js:132-133 (`if (existsSync(log)) expect(...)`: the check is skipped when the file is absent, which is the likely case); accountDeleteData.test.js:96 inserts a recovery code with the fake hash `'h'` (fine for counting rows, but proves nothing about hashed codes).
- Simpler: give the third row its real message (`/not a valid age public key/` or whatever `makeEncryptedBackup` throws), and assert the shared-log case unconditionally (`expect(existsSync(log) ? readFileSync(log, 'utf8') : '').not.toContain('old log')`).
- Owner sees a difference? No. Size: small.

### 24-9 2FA test setup is copied between test files [small] [test quality, security tests]
- Where: server/test/accountDelete.test.js:40-46 (`currentCode`, `withTwoFactor`: `savePendingSecret(sealSecret(...))` then `enableTwoFactor`), accountDeleteData.test.js:141 and :93-96 (raw INSERT instead of the store), plus the same `codeForStep(STAFF_TOTP_SECRET, stepAt(Date.now()))` in chatStaffAccess.test.js:109, discordLogin.test.js:290 and the same `savePendingSecret` sequence in recoveryCodes.test.js:39 (other slices).
- Today: five tests build "an account with 2FA on" or "the current code" their own way; accountDeleteData goes around the store with a raw INSERT, so a change of the two_factor table needs five edits.
- Simpler: `helpers/testApp.js` (which already owns `STAFF_TOTP_SECRET`/`makeStaff`) gets `withTwoFactor(t, userId)` and `currentCode()`.
- Owner sees a difference? No. Size: small.

### 24-10 Three mechanisms for "which variant of a file exists, and its URL" [small]
- Where: server/src/uploads/routes.js:74-77 (`VARIANTS`), :138-141 (a ternary chain mapping variant to file), :166-171 (URL built as `/api/chat/files/${id}/${variant}?link=...` plus a `names` map `thumb -> thumbUrl ...`), server/src/uploads/view.js:10-28 (`base(id)` and the same URL names `thumbUrl/url/downloadUrl/audioUrl`).
- Today: the set of variants per kind, the field names of the answer and the path prefix `/api/chat/files/` are each written in two files; adding a kind needs edits in view.js, VARIANTS, the file-route chain and `names`.
- Simpler: one table in view.js, `{ image: { thumb: ['thumbUrl','thumbFile'], full: ['url','file'] }, pdf: { download: ['downloadUrl','file'] }, voice: { audio: ['audioUrl','file'] } }`, from which `fileView`, the route's variant lookup and `links` all read; `fileView` takes an optional `sign` to add `?link=`.
- Owner sees a difference? No. Size: small.

### 24-11 Headers and comments that no longer read right [small]
- Where: server/src/settings/groups/recap.js:6-8 (header line 7 is one 140-character line holding two sentences, past the file's own wrapping), server/src/settings/store.js:9-13 (header wrapped mid-sentence "a setting that is not\n defined here"), server/src/uploads/routes.js:7-9 (a line break after "and the"), server/src/uploads/routes.js:19-45 imports out of the repository's alphabetical order (`../embed/tokens.js` and `../http/bodies.js` at the end).
- Simpler: re-wrap the headers; sort the imports (prettier/eslint import order if the kit's config has one).
- Owner sees a difference? No. Size: small.
