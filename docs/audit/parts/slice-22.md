Slice 22: 46 files, 4484 lines read, 17 findings.

### 22-1 Games seed header and ARCHITECTURE.md still say the race is "not connected" [small]
- Where: server/src/games/seed.js:5-6; docs/ARCHITECTURE.md:230-232 (same sentence); server/src/index.js:43.
- Today: the header says "The race game itself lives in its own repository and is not connected yet". Since 2026-11-11 the race is an embedded game (games/embedded.js:25, config GAMES_EMBEDDED); the seeded card is still "coming soon".
- Simpler: reword both to say what the seed is (the first-start card for /games/race, "coming soon" until an admin edits it) and drop the "not connected" claim.
- Owner sees a difference? no (comment/doc only).
- Size: small.

### 22-2 Card-path logic copied in three places; the trailing-slash variant cannot occur [small]
- Where: server/src/games/testers.js:17 (cardPaths with `/games/<slug>` and `/games/<slug>/`), :24, :38; server/src/games/openRounds.js:38 (regex `^/games/([a-z0-9-]+)$`); shared/gameRules.js:24 (GAME_PATH_PATTERN, no trailing slash allowed).
- Today: admin input is validated with GAME_PATH_PATTERN (games/adminRoutes.js:57), so a card path never ends in "/". testers.js still tests both spellings in SQL and in mayOpenCard. openRounds.js has its own regex that is a looser copy of the shared pattern.
- Simpler: one helper `slugOfCardPath(path)` next to EMBEDDED_GAMES (slug or null); testersOnly uses `path = ?` with `/games/${slug}`, mayOpenCard and statusUrlOf use the helper. Drop the slash variant (or document the old rows that justify it).
- Owner sees a difference? no.
- Size: small.

### 22-3 The "plain http on this machine's own names" option is built three times [small]
- Where: server/src/embed/adminRoutes.js:23-24, server/src/embed/auth.js:115-116, server/src/embed/routes.js:22-23 (identical line and identical comment).
- Today: each file builds `{ allowLocalHttp: !config.isProduction }` and passes it to normaliseOrigin.
- Simpler: normaliseOrigin takes `config` (or origins from createEmbedOrigins exposes `origins.normalise(input)` that already knows the flag); the three files stop knowing about it.
- Owner sees a difference? no.
- Size: small.

### 22-4 Small helpers and magic numbers repeated across the repo [small]
- Where: DAY_MS defined in 15 files (server/src/directFiles/routes.js:48, discord/store.js:12, chat/retention.js:29, uploads/routes.js:47, http/session.js:22, backup/backup.js:31, bots/events.js:34, ...); `saved(req)` (promise around req.session.save) in server/src/discord/routes.js:72-73, twofa/routes.js:51, chat/guestIdentity.js:18; SNOWFLAKE `/^\d{17,20}$/` in discord/config.js:18 and discord/adminRoutes.js:41; NAME_MAX = 100 in directFiles/routes.js:51 beside config.uploads.nameMax (config.js:99, used by uploads/process.js:112); the sync token's `32` in config.js:53 beside SECRET_MIN (productionConfig.js:13); PUBLIC_ORIGIN read twice in config.js:113 and :131 (second one could use `config.publicOrigin`).
- Today: each copy is correct today, but a change (e.g. a longer minimum secret, a different name limit) must be found and made in several places.
- Simpler: one `time.js` (DAY_MS, HOUR_MS) and one `saveSession(req)` in http/session.js; export SNOWFLAKE from discord/config.js; use config.uploads.nameMax and SECRET_MIN where the same number is meant.
- Owner sees a difference? no.
- Size: small (mechanical, many files).

### 22-5 Encrypted-file overhead is a hand-written copy of the crypto's chunk format [small]
- Where: server/src/directFiles/routes.js:49-50 (`24 + 17 * (ceil(maxBytes / (64 * 1024)) + 1)`); shared/crypto.js:156 (FILE_CHUNK = 64 * 1024), :196-197 (HEADERBYTES, ABYTES); :113 (`req.body.length < 24 + 17`); client/src/chat/voiceRules.js:22 (another `64 * 1024`).
- Today: the server re-states the secretstream layout (header 24, 17 per chunk, 64 KB chunk) as bare numbers; if shared/crypto.js changes its chunk size the upload limit silently becomes wrong.
- Simpler: shared/crypto.js exports `encryptedSize(plainBytes)` and `MIN_ENCRYPTED_BYTES`; the route and the client use them.
- Owner sees a difference? no.
- Size: small.

### 22-6 Body checks written out twice, and redundant [small]
- Where: server/src/directFiles/routes.js:109-114 and :168-174 (`typeof req.body === 'string' || Array.isArray(req.body) || !Buffer.isBuffer(req.body)`); :46 (import of rawBody sits after the local imports); :70 (`raw` wrapper "built per request").
- Today: `!Buffer.isBuffer(req.body)` already covers the string and array cases, so the first two terms are dead. The same condition is repeated in both handlers.
- Simpler: `const isFile = (body, min = 1) => Buffer.isBuffer(body) && body.length >= min;`; move the rawBody import up with the others.
- Owner sees a difference? no.
- Size: small.

### 22-7 /authorize is registered twice; a limiter branch that cannot be reached [small]
- Where: server/src/games/embeddedRoutes.js:89-92 (router.all with allow, gameOn, 405 check) and :97 (router.get with allow('public') again); :111-114 (`typeof limit === 'function' ? limit(...) : next()`).
- Today: the 405 for other methods needs a second route plus a second allow('public'). feedLimit runs only after gameOn, and feedLimits has an entry for every switched-on slug, so the `: next()` branch never runs.
- Simpler: one `router.all('/:game/authorize', allow('public'), gameOn, handler)` that answers 405 inside the handler when `req.method !== 'GET'`; `feedLimits.get(slug)(req, res, next)` without the typeof test.
- Owner sees a difference? no.
- Size: small.

### 22-8 The poller's error handler is written twice [small]
- Where: server/src/games/openRounds.js:110 and :112 (identical `.catch((err) => log(...))`).
- Simpler: `const poll = () => pollAll().catch(...)`; call it once and pass it to setInterval.
- Owner sees a difference? no.
- Size: small.

### 22-9 The three ladders are listed in three more places [small]
- Where: server/src/discord/schema.js:46 (CHECK IN ('holder','farmer','investor')); server/src/discord/steps.js:76 and server/src/polls/store.js:48 (`CASE ladder WHEN 'holder' THEN 1 WHEN 'farmer' THEN 2 ELSE 3`); shared/discordLadders.js (the source, LADDERS).
- Today: adding or renaming a ladder means editing the shared list, the table definition (an existing table cannot get a new CHECK without a rebuild) and two SQL strings; the ELSE 3 hides a typo.
- Simpler: build the CASE text from LADDERS in one exported helper (`LADDER_ORDER_SQL`) used by both files; keep the CHECK but generate it from LADDERS.
- Owner sees a difference? no.
- Size: small.

### 22-10 The Discord sign-up re-implements readMember, and `back()` builds a fake URL [small]
- Where: server/src/discord/routes.js:183-188 vs server/src/discord/refresh.js:45-54 (readMember) and :60-70; routes.js:147-152 (`new URL(page, 'http://x')`).
- Today: three places turn "member record or not_member or failure" into `{ status, roleIds }` with slightly different failure rules: refresh.js readMember rethrows unknown errors, storeRead swallows them and keeps what was known, holdSignup swallows them and answers status "member" with no roles.
- Simpler: export `readMember` (and one `readMemberOrKnown(api, token, known)`) from refresh.js and use it in holdSignup. For `back()` build the query by string (`${page}?discord=${reason}`), the pages are fixed literals.
- Owner sees a difference? no (a sign-up during a Discord outage stays as it is).
- Size: small.

### 22-11 Embed site rules: setRule is longer than the job, normaliseOrigin checks the same thing twice [small]
- Where: server/src/embed/origins.js:96-104 (setRule: destructure, spread, Object.fromEntries, filter 'inherit' again), :45 (`url.pathname !== '/' || url.search || url.hash || !/^https?:\/\/[^/]+\/?$/i.test(text)`).
- Today: setRule builds the site's map with four array/object steps for "set this key, or delete it when inherit". In normaliseOrigin the regex alone already rejects any path, query or fragment, the URL checks are the same test again.
- Simpler: `const own = { ...readRules()[origin] }; value === 'inherit' ? delete own[rule] : (own[rule] = value);` and keep only the regex (or only the URL checks).
- Owner sees a difference? no.
- Size: small.

### 22-12 Guest tokens of a framed chat never expire [small] [security]
- Where: server/src/embed/guestTokens.js:27-42 (token = id, name, origin, HMAC; no time); server/src/embed/auth.js:105.
- Today: a guest token is good for ever on its site, as long as the session secret is unchanged (member tokens last 12 hours, embed/tokens.js:17). Rights are none beyond guest rules, and the chat releases an unused guest name after 30 days (chat/store.js touchGuest), so the effect is small, but a leaked token cannot be ended except by rotating SESSION_SECRET (which ends every session).
- Simpler: add an issued-at part and refuse tokens older than, say, 30 days (the chat's own guest lifetime); the frame gets a fresh one the next time it asks for a name.
- Owner sees a difference? no (a guest in a frame idle for over 30 days gets a new guest name, as on the site itself).
- Size: small.

### 22-13 BCRYPT_COST has no floor in production [small] [security]
- Where: server/src/config.js:126 (`readInt(env, 'BCRYPT_COST', 12, 4, 15)`); server/src/productionConfig.js (checks every other unsafe development value, not this one).
- Today: production starts with BCRYPT_COST=4 (tests use the low value). All other development shortcuts (REQUIRE_STAFF_2FA, COOKIE_SECURE, CSRF_STRICT, secrets) are refused in production by name.
- Simpler: add `if (config.bcryptCost < 10) fail(...)` to checkProduction, like the other switches.
- Owner sees a difference? no unless the server is deployed with a low cost.
- Size: small.

### 22-14 The member summary reads a game's whole answer before checking its size [small] [security]
- Where: server/src/games/memberSummary.js:74-75 (`await res.text()` then `Buffer.byteLength(raw) > LIMITS.bytes`); header line 11-12 promises "small answers".
- Today: the 4 KB limit is checked after the entire body is in memory; the 1.5 s timeout bounds it, and the game is a local, trusted process, so the exposure is small. The limit is not what the header says it is.
- Simpler: check the Content-Length first and read the stream with a byte cap (the way previews/safeFetch.js does), or reuse safeFetch's body cap through the local network handle.
- Owner sees a difference? no.
- Size: small.

### 22-15 database.js drops the events table at every start, with a reason that has gone [small]
- Where: server/src/db/database.js:65-67 (`DROP TABLE IF EXISTS events`; "Nothing was online yet, so the table simply goes", 2026-10-20).
- Today: one extra statement on every start for a table that no code creates any more; the comment says nothing was online, which is no longer true, so on an old server it is a silent data drop.
- Simpler: delete the line (and the comment) once the owner's server has started once since 2026-10-20; a one-off migration note in docs/DECISIONS.md is enough.
- Owner sees a difference? no.
- Size: small.

### 22-16 Three viewer constructors and one per-member loop [small]
- Where: server/src/chat/viewer.js:42-45 (chatViewer), :49-53 (accountViewer), :57-64 (sessionViewer); callers server/src/chat/memberRoutes.js:51 and chat/mentions.js:26 (accountViewer per candidate).
- Today: all three build the same object with the same `(u) => stepsOfUser(db, u.id)` lambda; accountViewer runs needsTwoFactorSetup (queries) for every member of a list the caller filters by canRead, so a member search with a room costs a couple of queries per candidate.
- Simpler: one `viewerOf(db, config, user, guest)` that all three call; for lists, compute the viewer once per user from a single query, or filter by room before building viewers.
- Owner sees a difference? no.
- Size: small to medium.

### 22-17 `@param {any}` JSDoc blocks that only silence the type checker [small]
- Where: server/src/discord/refresh.js:83-88, :137-141, :158-162; server/src/discord/steps.js:39-42.
- Today: four JSDoc blocks list every parameter as `any`; the line comment above each already says what they are, so they add noise and a second place to keep in step (refresh.js:80-82 and the block below repeat the same sentence).
- Simpler: type once in a shared typedef (`Discord = { api, key }`) or loosen the check for these files and drop the blocks.
- Owner sees a difference? no.
- Size: small.
