Slice 23: 61 files, 4570 lines read, 11 findings.

Checked and found sound (no finding): csrf.js (Origin/Referer rule, fail-closed forwardedRequest, strict mode forced on in productionConfig.js:40, Host fallback only without PUBLIC_ORIGIN which production refuses, productionConfig.js:33), session.js (regenerate on login, epoch, idle limit, `__Host-` cookie), tokenMatches.js (hash then timingSafeEqual), safeFetch.js + ipPolicy.js (https/443 only, one DNS answer, all addresses public, connect to resolved address, redirects re-checked, body cap), media upload (generated names, sniffed type, pixel limits before decode, public /media only for exact generated names, chat/mount.js:126-131), keys/handover.js (memory only, one request per account, only the requesting session collects, sealed value length-checked), polls (visibility checked before every read and vote, rights per route).

### 23-1 The "is this a Buffer" guard is copied seven times [small]
- Where: media/imageCheck.js:70-76, media/icons.js:63-69, media/adminRoutes.js:94-95; outside the slice: uploads/process.js:83 and :114, uploads/routes.js:105, directFiles/routes.js:111 and :172.
- Today: `typeof x === 'string' || Array.isArray(x) || !Buffer.isBuffer(x)` (and `length === 0`). The first two terms are dead: `!Buffer.isBuffer(x)` already covers strings and arrays. In media/adminRoutes.js:94 the check is repeated although `checkImage` (imageCheck.js:70) answers the same 400 `invalid_file` "No file sent." for the same input.
- Simpler: one `isFileBody(x)` (`Buffer.isBuffer(x) && x.length > 0`) next to rawBody in http/bodies.js, used by checkImage, storeIcon and the routes; delete media/adminRoutes.js:94-95 (checkImage already rejects).
- Owner sees a difference? No.
- Size: small.

### 23-2 The "same set of ids" reorder check and the reorder SQL are copied per area [small]
- Where: info/adminRoutes.js:122-133 and info/store.js:81-84; media/adminRoutes.js:77-88 and media/store.js:67-70; discord/adminRoutes.js:115-118 and discord/stepStore.js:51 (outside the slice).
- Today: each area builds `sameSet` with `[...ids].sort().join()` and a loop `UPDATE ... SET position = ? WHERE id = ?`. The default `sort()` is a string sort, and the comparison is on joined strings, so `["1","2"]` (strings) passes for ids 1 and 2 and then reaches SQL as text (harmless, SQLite coerces, but the check is not what it says).
- Simpler: one `idListField(label, currentIds)` in http/validate.js (checks integers, no duplicates, same set) and one `setPositions(db, table, ids)` helper.
- Owner sees a difference? No.
- Size: small.

### 23-3 `queryId` exists twice, and its comment sits on the wrong function [small]
- Where: polls/routes.js:67-69 (local `queryId(req, name)`, returns null) and http/validate.js:51 (`queryId(value)`, returns undefined); validate.js:42-51 (the comment "A paging id from the query string..." is above `isControl`, the `isControl` comment is above it too, `queryId` itself has none).
- Today: two readers of "?x=<digits>" with different "absent" values (null vs undefined); the polls code compares with `=== null`.
- Simpler: polls uses validate.js `queryId(req.query.call)` and tests `undefined`; fix the comment order in validate.js.
- Owner sees a difference? No.
- Size: small.

### 23-4 Comments and headers that no longer match the code [small]
- Where: keys/store.js:48-49 (two comments stacked above `currentKeyId`; "The same private key, sealed again ... false without a key." belongs to `resealKey` at :68); polls/store.js:131-134 (two comments for `mayChange`; the first says "and a ballot that names its account", which the code does not check, the second is the true one); media/seed.js:8 (a stray `///` line); media/files.js:7 (says the files are served "by app.js"; it is chat/mount.js:126-131); index.js:4-15 (header lists every start job except `app.locals.polls.start()` at :67); validate.js:42-45 (see 23-3); previews/fetchImage.js:5-11 (header line breaks mid-sentence, harmless).
- Simpler: move/delete the comments.
- Owner sees a difference? No.
- Size: small.

### 23-5 Seed refresh by a growing list of old hashes [medium]
- Where: info/seed.js:63-85 (`earlierSeeds`, `refreshSeedPages`), info/seed/earlier-seeds.json (28 hashes for `privacy`, a changelog in the `description` field), and the rule at earlier-seeds.json:2 "When a seed page listed here changes, add the hash of its text before the change".
- Today: to bring never-edited seed pages up to the new seed text, every old text of the page must be remembered as a hash by hand; one forgotten hash means a stale page that is never refreshed (silently), and the JSON grows with every privacy change (10+ entries since 2026-11).
- Simpler: store the hash of the text a page was last seeded with (new column `seed_hash` on info_pages, set by seeding/refresh/admin edit = cleared). A page is "never edited" when `sha256(body) == seed_hash`; refresh when the current seed file's hash differs. No JSON, no manual step, no history to maintain. Existing rows: one-time fill from the JSON.
- Owner sees a difference? No (same behaviour; one less manual step per seed change).
- Size: medium.

### 23-6 `migratePolls` repeats the table definition and reaches into the chat table [small]
- Where: polls/schema.js:94-111 (migration), schema.js:23-43 (CREATE TABLE with the same columns), database.js:73 (call), chat/schema.js:175 (the chat has its own migration list for `preview_id`, but `chat_messages.poll_id` is added only here, schema.js:107).
- Today: columns `voters`, `call_id`, `room_id` are in the CREATE TABLE and again in the migration "for a development database that ran an earlier state of the branch"; the two indexes `polls_by_call`/`polls_by_room` exist only in the migration; `chat_messages.poll_id` is defined by the polls area, not by the chat schema, so reading chat/schema.js does not show it.
- Simpler: when the owner's server database has run once with the current code, drop the three polls columns from the migration (the CREATE has them), move the two indexes into POLLS_SCHEMA, and put `poll_id` in the chat's own migration list/CREATE.
- Owner sees a difference? No.
- Size: small.

### 23-7 Small leftovers in media and polls [small]
- Where: media/store.js:77 (`publicItem = toItem`, two names for one function) and media/routes.js:17-32 (re-lists every public field by hand that `toItem` already returns, minus mime/bytes/position/active/packId); polls/store.js:311-312 (`mayVoteIn` computed twice per poll); polls/lists.js:24-33 (`seenPolls` runs `findPoll` = three queries per poll, then `shownPoll` adds about six more, for every open poll on every summary call; the sidebar dot polls this).
- Simpler: export one name; give `toItem` a public variant (or let the route pick with a destructure of fewer fields); compute `mayVote` once; leave the N+1 unless the poll count grows (note only).
- Owner sees a difference? No.
- Size: small.

### 23-8 SVG icon check is a regex block-list [security] [small]
- Where: media/icons.js:41-49 (`SVG_FORBIDDEN`), :73 (check), :84-90 (rasterise with sharp).
- Today: an uploaded SVG (admins only, 256 KB) is refused when it matches a list of patterns, then drawn by sharp (librsvg) into a 64 px WebP; only the WebP is kept. Because the SVG is never served, the only real danger is librsvg reading something while rendering (external or local file via href/url()/@import). The patterns cover href (any form with quotes), `url(`, `@import`, DOCTYPE/ENTITY. They would not cover a CSS-escaped `u\72l(` (not tested whether librsvg honours it) or an unquoted attribute (invalid XML, so the parse fails first).
- Simpler: keep the "render to WebP" step (it is the real protection) and replace the block-list by an allow-list, for example refuse any SVG that contains `href`, `url(`, `<style`, `<image`, `<use` at all (the Discord step icons are flat shapes), or drop SVG input and accept PNG/WebP only.
- Owner sees a difference? Only if an admin uploads an SVG that uses styles or references; then it is refused with the same message style.
- Size: small. Low risk today (admin-only upload).

### 23-9 The privacy seed text hard-codes values the owner can change [small]
- Where: info/seed/privacy.md:51-52 ("after 7 days without use": this is the setting `accounts.sessionIdleDays`, session.js:24, default 7), :61-62 and :65 ("90 days (the configured retention period)"), :170 and :235-237 (14 days / newest 30 backups, set by the backup job), :182 (10 devices).
- Today: the text states a number as fact while the code reads it from a setting or a config; changing the setting makes the published privacy page false, and nothing checks it.
- Simpler: write "the idle limit set by the site (7 days by default)", or fill the number from the setting when the page is shown; at least add a test that the number in the seed equals the default in settings/config.
- Owner sees a difference? Yes, wording only (and the page would stay true).
- Size: small.

### 23-10 The room preview and the direct preview each build the same pair of limiters [small]
- Where: previews/directPreview.js:53-55 and :65; previews/service.js:26-28 and :38.
- Today: both read `config.linkPreviews.perUser` / `.overall`, build two `makeWindowLimit`s, and test `!perUser('user:'+id) || !overall('all')`. Note they are two separate counters, so a member can use the room quota and the direct quota each in full.
- Simpler: one `makePreviewLimit(config)` returning `(userId) => boolean` in chat/senderLimit.js, shared by both (and decide on purpose whether the two counters are shared).
- Owner sees a difference? No (unless the counters are merged: then the combined limit is the lower one).
- Size: small.

### 23-11 Profile picture route checks the variant after using it; a route file exports a helper [small]
- Where: profiles/routes.js:99-103 (`req.profile[VARIANTS[req.params.variant]]` is read before `Object.hasOwn(VARIANTS, variant)` is tested; for `__proto__` or `constructor` the lookup key is an object/function, the result is undefined and the answer is 404, so not exploitable), profiles/routes.js:75 + profiles/adminRoutes.js:17 (`deleteFiles` lives in routes.js and is imported by the admin routes).
- Simpler: test the variant first (`const key = VARIANTS[variant]`, `Object.hasOwn`), then read the file; move `deleteFiles` to profiles/store.js or figure out one `removeFiles(chat, files)` next to `removePicture`.
- Owner sees a difference? No.
- Size: small.
