Slice 29: 44 files, 3900 lines read, 8 findings.

### 29-1 The same 2FA test helpers are written again in each 2FA test file [medium]
- Where: server/test/twoFactor.test.js:30-49 (PASSWORD, codeNow, enableTwoFactor, loginWith), server/test/twoFactorAtRest.test.js:38-57 (PASSWORD, codeNow, enable), server/test/twoFactorSessions.test.js:19-34 (PASSWORD, codeNow, turnOn, login). More copies of PASSWORD / enable-2FA steps in accountDelete.test.js, recoveryCodes.test.js, loginKeySplit.test.js (grep count 26 hits in 8 files).
- Today: three names (enableTwoFactor, enable, turnOn) for the same setup+enable two-step; `codeNow` is defined three times, with and without an offset.
- Simpler: one `enableTwoFactor(agent, password)` and `codeNow(secret, offset)` in server/test/helpers/ (next to accountKeys.js), imported by every 2FA test.
- Owner sees a difference? No.
- Size: medium (several files, mechanical).

### 29-2 The upload limits object is typed out in four tests [small]
- Where: server/test/uploads.test.js:71-78, server/test/voiceMessages.test.js:121-128, server/test/directFiles.test.js:~118-124; defaults at server/src/config.js:97 (`thumbWidth: 480`).
- Today: `{ maxBytes, dailyBytes, thumbWidth: 480, pendingMinutes: 60, nameMax: 100 }` copied; a new field in config.uploads must be added to every copy (the overrides replace the whole object).
- Simpler: a `smallUploads({ maxBytes, dailyBytes })` helper in helpers/uploads.js, or make chatApp merge `uploads` over the defaults.
- Owner sees a difference? No.
- Size: small.

### 29-3 The "local path" rule lets control characters through [small] [security]
- Where: shared/localPath.js:12 (`/^\/(?![/\\])[^\\]*$/`); used in client/src/app/sw.js:32, client/src/session/nextPage.js:20, server/src/discord/routes.js:60.
- Today: the rule excludes "//" and backslash, but "/\t/evil.example" passes (checked with node): `new URL('/\t/evil.example', 'https://site.example').href` gives `https://evil.example/` because URL parsing strips tabs and newlines. In the service worker (sw.js:32, `new URL(localPathOr(...), origin)` then open) that leaves the site. The Discord flow is safe only because Express's res.redirect percent-encodes the tab; the client router stays on the origin. Today the url in sw.js comes from the server, so risk is low, but the comment "only a path on this site" is not true for the rule alone.
- Simpler: add control characters (and space-like tab/CR/LF) to the refusal: `/^\/(?![/\\])[^\\\u0000-\u001f\u007f]*$/`, plus a test row in localPath.test.js for '/\t/evil.example' and '/\n/evil.example'.
- Owner sees a difference? No.
- Size: small.

### 29-4 roleAtLeast says yes for an unknown required role [small] [security]
- Where: shared/accountRules.js:63-65.
- Today: `ROLES.indexOf(role) >= ROLES.indexOf(required) && ROLES.includes(role)`: when `required` is a typo or unknown, indexOf is -1 and every real role passes (a 'member' passes 'organsier'). Callers pass literals today (Layout.jsx:76, RequireUser.jsx:27, LoginPage.jsx:54), so nothing is open, but a typo in a route guard fails open. The test (accountRules.test.js:48-55) checks only an unknown `role`.
- Simpler: `const need = ROLES.indexOf(required); return need >= 0 && ROLES.indexOf(role) >= need;` and one test row for an unknown required role.
- Owner sees a difference? No.
- Size: small.

### 29-5 Stale reason for the 72-byte password limit [small]
- Where: shared/accountRules.js:17-19 ("bcrypt reads at most 72 bytes"), :43-45, accountRules.test.js:35 ("which bcrypt would silently cut"); deploy/install/lib/services.sh:123-124 mirrors it; .env.example:33; docs/AUTH.md:23 already says "from when bcrypt read the password itself; kept unchanged".
- Today: the server hashes the 44-character auth key (server/src/accounts/loginRoutes.js:77, passwords.js), never the password, so bcrypt cannot cut a password; the limit is now a form rule only. The code comments and the test title still give the old reason.
- Simpler: either drop PASSWORD_MAX (and the installer mirror), or reword the comments to "a limit kept from the bcrypt days" as AUTH.md does.
- Owner sees a difference? Only if the limit is dropped (very long passwords then allowed); otherwise no.
- Size: small.

### 29-6 crypto.js repeats constants that cryptoFormat.js already exports; magic 5 and 8 [small]
- Where: shared/crypto.js:22 (`KEY_BYTES = 32`, same as cryptoFormat.js:12), :227-229 (`crypto_generichash(8, ...)`, loop to 5), :278 (`i < 5`, `g * 5`, while SAFETY_DIGITS is also 5 but means digits, not bytes).
- Today: two KEY_BYTES; the 5-bytes-per-group number is a bare literal used for two different things (hash bytes per group and digits per group are equal only by chance of the comment "2^40 > 10^5").
- Simpler: import KEY_BYTES from cryptoFormat.js; name `GROUP_BYTES = 5` for the byte slice used in handoverCode and safetyNumber.
- Owner sees a difference? No.
- Size: small.

### 29-7 callEntries.js header and comments omit what the code now passes [small]
- Where: shared/callEntries.js:9-11 (header says `listen: { id, live }`), code at :58-62 adds `teamOnly`; header line 10 is also far over the line width.
- Today: header describes a two-field listen object; code has three.
- Simpler: correct the header to `listen: { id, live, teamOnly }` and rewrap.
- Owner sees a difference? No.
- Size: small.

### 29-8 Same `testTimeout` config in three vitest configs and a second default for the upload size [small] [FOR THE KIT?]
- Where: server/vitest.config.js:10-16, shared/vitest.config.js:10-16, client's config (comment "As in the client"); shared/siteSettings.js:15 (`'chat.uploadMaxMb': 10`) against server/src/settings/groups/chat.js:25-31 (`default: (config) => config.uploads.maxBytes / MIB`).
- Today: (a) the 45 s timeout and its reasoning repeated in each workspace config; if the kit offers a base vitest config it could carry it. (b) the largest file has two default sources: 10 in the shared table (browser fallback) and config.uploads.maxBytes on the server; only a test pin (settingsCallsAccounts.test.js:101 compares the public set, not this value against config) keeps them equal; every other shared default is read by the server from the shared table.
- Simpler: (a) one shared base config (root or kit) imported by the three; (b) make config.uploads.maxBytes read the shared default (or add a test comparing the two).
- Owner sees a difference? No.
- Size: small.
