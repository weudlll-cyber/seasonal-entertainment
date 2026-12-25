Slice 11: 39 files, about 4,600 lines read, 9 findings.

### 11-1 Three identical switches and a repeated support check in the notifications section [small]
- Where: client/src/notify/NotificationSettings.jsx:57-68 and 69-98.
- Today: three copies of the same `<label class="form-check"><input role="switch" ...>` for notifyMentions, notifyDirect and notifyRecap; `notificationsSupported()` is called four times in four separate conditional lines.
- Simpler: a `SWITCHES = [['notifyMentions','When someone mentions me'], ...]` list mapped to one switch element; compute `const supported = notificationsSupported()` once and pick one status line.
- Owner sees a difference? No.
- Size: small.

### 11-2 CommunityCard depends on kit `useWholeItems`, which the docs say the kit rebuild removes [small] [FOR THE KIT]
- Where: client/src/pages/CommunityCard.jsx:11, 15, 51. Same hook elsewhere (outside this slice): client/src/pages/homeCards.jsx:17,164; client/src/chat/LowMessageList.jsx:15,98.
- Today: confirmed, imported from '@seasonal/kit/react' in 3 places. The installed kit still exports it (node_modules/@seasonal/kit/dist/react/index.js:46), so nothing is broken today. docs/HANDOVER.md:46 and docs/DECISIONS.md:28 list `useWholeItems` among the names the rebuilt kit removes; LowMessageList.jsx:63 and docs/BACKLOG.md name a missing "keep at least one" option, which Community needs ("at least 3rem", docs/HOW-TO-CHECK.md:100).
- Simpler: when the kit rebuild lands, replace the 3 uses with the kit's new block, and have the kit offer "keep at least one" so no website workaround is needed.
- Owner sees a difference? No, if the replacement behaves the same.
- Size: small per place, but all 3 must move together.

### 11-3 Push turn-on: stale header, dead field, one-line alias [small]
- Where: client/src/notify/push.js:12-13; client/src/notify/pushPending.js:27, 50, 74.
- Today: push.js header says "PushSwitch.jsx says it in words", but the words are in pushFailure.js (PushSwitch only shows them). pushPending.js:50 writes `{ userId, at: Date.now() }`; `at` is never read (only `.userId`, lines 93 and 123), so a marker left by a crashed page never expires. `startPushOn` (line 74) is a bare alias of `begin`.
- Simpler: fix the header; drop `at`, or use it to expire a stale marker; name the function once.
- Owner sees a difference? No.
- Size: small.

### 11-4 Username and age validation copied in the two sign-up pages [small]
- Where: client/src/pages/DiscordSignupPage.jsx:43-53 and 96-99; client/src/pages/RegisterPage.jsx:57-64, 131 (seen by search, not in my slice).
- Today: the same `validateUsername(...) ?? (ageConfirmed ? null : 'Please confirm that you are at least ...')` rule and the same age checkbox are written twice.
- Simpler: one shared function (shared/accountRules.js) for the problem text and one age-checkbox component.
- Owner sees a difference? No.
- Size: small.

### 11-5 The same "try, setError" wrapper and version bump repeated [small]
- Where: client/src/pages/CallsPage.jsx:83-112 (act, remove, link: three identical `setError(null); try {...} catch (err) { setError(err.message) }`); client/src/pages/CallPage.jsx:147-166 and `setVersion((v) => v + 1)` at lines 121, 151, 211, 214.
- Today: each handler repeats the error plumbing; CallPage repeats the version bump inline. NotificationSettings.run (line 33) and BannerPage.save (49) do the same again.
- Simpler: one `useAction()` helper that clears and sets the error; a named `reload` in CallPage.
- Owner sees a difference? No.
- Size: small.

### 11-6 Test copies a polling interval of the component [small]
- Where: client/src/keys/deviceHandover.test.jsx:39-40 (`POLL_MS = 2000`, comment "(DeviceUnlock.jsx)"); client/src/keys/DeviceUnlock.jsx:21 (not exported).
- Today: the number exists twice; if the component changes, the test waits the wrong time.
- Simpler: export POLL_MS from DeviceUnlock.jsx and import it.
- Owner sees a difference? No.
- Size: small.

### 11-7 BotAdminFrame embeds a same-origin page without sandbox [security] [small]
- Where: client/src/pages/BotAdminFrame.jsx:92-101.
- Today: the iframe has no sandbox; the comment justifies it (same-origin page needing scripts, forms, dialogs). Access is enforced by nginx authorize and the route (header lines 13-14), not here. As same-origin, any XSS in the bot admin app is an XSS on the site.
- Simpler: nothing to simplify; record as an accepted risk. A separate origin for the bots would be the real fix (large; owner decision).
- Owner sees a difference? No.
- Size: small (record only).

### 11-8 Device key: wrapping key stored next to the ciphertext [security] [small]
- Where: client/src/keys/deviceKey.js:44-51.
- Today: the non-extractable AES key and the ciphertext sit in one IndexedDB entry. This stops copying the key bytes, but script running on the site (XSS) can still call decrypt with the key object. The header only claims "cannot be exported", which is accurate.
- Simpler: none; a documented limit. Say so in the header (or docs/CHAT.md) so nobody assumes more.
- Owner sees a difference? No.
- Size: small (comment only).

### 11-9 HomePollCard writes the error line by hand [small]
- Where: client/src/pages/HomePollCard.jsx:104-108.
- Today: `<p className="form-message form-message--error" role="alert">` copied from components/FormField.jsx:36 (FormMessage); every other page in this slice uses `<FormMessage error=...>`.
- Simpler: `<FormMessage error={error} />`.
- Owner sees a difference? No (same classes).
- Size: small.
