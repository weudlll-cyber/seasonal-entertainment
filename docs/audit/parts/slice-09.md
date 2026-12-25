Slice 09: 52 files, 4362 lines read, 8 findings.

No useWholeItems, useScrollPin, useOlderOnTop or aboveKeyboard appears in this slice (nothing to confirm or correct).

### 09-1 The "password proof, busy flag, error line" block is written out six times although useAttempt exists [medium]
- Where: client/src/components/ChangePasswordForm.jsx:27-57; client/src/components/DeleteAccountForm.jsx:31-58; client/src/discord/DiscordSection.jsx:43-60 (PasswordAction); client/src/discord/FirstPasswordForm.jsx:28-45; client/src/components/PrivacySettings.jsx:20-35; client/src/components/TwoFactorSetup.jsx:23-45 and TwoFactorDisable.jsx:17-30 (same without busy, see 09-2). The helper client/src/components/useAttempt.js:14-27 (`attempt(work)` sets busy, clears error, catches into `error`) is used only by keys/UnlockPanel.jsx and keys/PasswordlessKeys.jsx.
- Today: useAttempt.js:5-6 says it exists for "the two key panels"; every other form repeats `setBusy(true); setError(null); try { ... } catch (err) { setError(err.message); setBusy(false) }`. Even the proof step `keysForPassword(user.username, password)` then `.authKey` appears in 4 files (DeleteAccountForm:43, DiscordSection:54, TwoFactorDisable:24, TwoFactorSetup:28).
- Simpler: one `useAttempt` for all (a form passes its work to `attempt`); the useAttempt header stops naming two users. A DeleteAccount-style "stay busy on success because we navigate away" is the one real difference and can be a parameter or simply `setBusy(false)` on an unmounted form (harmless).
- Owner sees a difference? No (same forms and messages), except 09-2 gets fixed on the way.
- Size: medium (7 files, each a few lines shorter; tests exist for most).

### 09-2 Turning 2FA on and off derive an Argon2id key but give no "Checking..." and can be submitted twice [small] [security?]
- Where: client/src/components/TwoFactorDisable.jsx:19-30, 50-52; client/src/components/TwoFactorSetup.jsx:23-33, 79-81.
- Today: BusyButton.jsx:5-7 says it exists so "a second of Argon2id never looks like a dead button", and ChangePassword, Delete account, Discord link/unlink, first password all use it. These two forms call `keysForPassword` (key derivation) and then a request with a plain `<button type="submit">` and no busy state: a second click starts a second derivation and a second `POST /2fa/disable` or `/2fa/setup` (setup twice generates a second secret and QR while the first is on screen). `/2fa/disable` is an auth-sensitive action that the server rate-limits (twoFactorDisable.test.jsx:63), so double submits also burn tries.
- Simpler: use BusyButton plus useAttempt (09-1) in both.
- Owner sees a difference? Yes, small: the button reads "Checking..." and is disabled while the key is derived.
- Size: small.

### 09-3 Two different ways to choose "app code or recovery code" [small]
- Where: client/src/components/SecondFactorForm.jsx:14, 24, 35-54 (toggle button between two inputs); client/src/components/DeleteAccountForm.jsx:24-26, 44 (one input, regex `^\d{6}$` decides) and its label at :87; TwoFactorDisable.jsx:41-48 (app code only, no recovery code possible).
- Today: three forms, three conventions for the same server contract (`{ code }` or `{ recoveryCode }`, server/src/twofa/routes.js:43-44). The server already trims `code` (routes.js:43) so DeleteAccountForm's `.trim()` is a second trim; the login form does not trim recovery codes either way. A member who lost the phone can log in with a recovery code but cannot turn 2FA off with one.
- Simpler: one small shared field/helper for "code from the app or a recovery code" (the DeleteAccount version, which needs no toggle), used by login, delete and disable; or at least one `secondFactorBody(value)` function. Whether disable may take a recovery code is a decision, flag it.
- Owner sees a difference? Yes if the login toggle goes (one box instead of a link), otherwise no.
- Size: small to medium.

### 09-4 EmbedCall.css says "Tokens only" but writes the 44 px hit target as a literal; the same literal is in 27 stylesheets [small]
- Where: client/src/embed/EmbedCall.css:12-13 (header), :38-39 (`width: 44px; height: 44px`), :171 (`min-height: 44px`); token client/src/styles/tokens.css:109 `--hit-target: 44px`, used by Disclosure.css:28. Repo-wide `44px` count in *.css: 68 occurrences in 27 files (Sidebar.css 4, ChatComposer.css 7, ChatDirect.css 9, ChatMessage.css 7, VoicePlayer.css 5, ...).
- Today: one token exists and most sheets bypass it; the header also still claims "Tokens only". The call view's "spacing in px" comments (:91, :217) are deliberate for spacing, but a hit target is not spacing.
- Simpler: `var(--hit-target)` everywhere (px token, so the large-root-font reasoning in :217 still holds); fix the header words. Probably also a lint rule (stylelint `declaration-property-value-disallowed-list`) so it stays.
- Owner sees a difference? No.
- Size: small (mechanical, many files).

### 09-5 The list of picture types is written three times [small]
- Where: client/src/components/pictureTypes.js:11 (`image/jpeg,image/png,image/webp,image/gif`); client/src/chat/ComposerUpload.jsx:15 (`ACCEPT = 'image/jpeg,image/png,image/webp,image/gif,application/pdf'`); server/src/uploads/process.js:29 (`IMAGE_TYPES = ['jpeg','png','webp','gif']`) plus its sentence at :32.
- Today: pictureTypes.js header says it is the chat images' rules for the profile picture and the recording preview; the chat's own picker repeats the same four types by hand.
- Simpler: `ACCEPT = `${PICTURE_TYPES},application/pdf``. (The client list could also come from a shared module the server imports, `shared/`.)
- Owner sees a difference? No.
- Size: small.

### 09-6 Stale and misplaced wording [small]
- Where: client/src/devPages/StripTestPage.jsx:7 says "the kit's 100 px docked strip (seasonal-kit v0.41.0)"; client/package.json:15 pins v0.67.6. client/src/components/privacySettings.test.jsx:3-10: its third test (:74-107) tests the Direct list and favourites reloading on a "presence" event (DirectPanel), not the privacy section; the header sentence is also hard-wrapped oddly (:7-8).
- Today: a comment names a kit version 26 releases old; a test sits in a file named for another component.
- Simpler: drop the version from the comment (it cannot stay true) or say "the kit's"; move the presence test next to the direct-list tests.
- Owner sees a difference? No.
- Size: small.

### 09-7 Starting a recording twice during the microphone prompt leaves a microphone open [small] [security?]
- Where: client/src/chat/voiceDraft.js:91-116 (`start`), :92 (guard), :96 (`await getUserMedia`), :115 (status set only after); client/src/chat/VoiceButton.jsx:33 (disabled when `state.status !== 'idle'`).
- Today: `start` checks `status !== 'idle'` and then awaits the browser's permission prompt; the status changes to `recording` only after it resolves, so a second click (or a second panel for the same scope) during the prompt starts a second `getUserMedia`. The second call overwrites `#recorder`, `#stream`, `#timer`, `#closeMeter` (:103-114); the first stream's tracks are never stopped (`#stopped` stops only the current `#stream`), so the browser's recording indicator stays on until the page closes, and the first interval timer keeps running.
- Simpler: set a `'starting'` status (or a private `#starting` flag) before the await; the button already disables on `status !== 'idle'`.
- Owner sees a difference? Only in the bug case (no stuck microphone indicator).
- Size: small.

### 09-8 Small leftovers [small]
- client/src/discord/discordLinks.js:21 `goToDiscord(intent, next = window.location.pathname + window.location.search)`: its only caller (DiscordSection.jsx:120) always passes `BACK_HERE`, so the default is dead; the function could be inlined as `window.location.assign(discordStartUrl('link', BACK_HERE))`.
- client/src/discord/DiscordSection.jsx:139-145 and Discord.css:51-56 (`.discord-section__actions`, flex-wrap row): the wrapper holds one conditional button; the row can go (or the button sits directly).
- client/src/chat/voiceDraft.js:246-251 `forgetVoiceDrafts` is "for the tests" and lives in the production module (also :217-218 `>= 2` failures as an unnamed number; documented in the comment above only).
- client/src/components/Disclosure.jsx:50-52 runs `remembered(storageKey)` (a localStorage read and JSON parse) on every render although `useDisclosure` uses the value only for the first render.
- client/src/devPages/EmbedDemoPage.jsx:35-45 and GameCallTestPage.jsx:41-52 are two copies of the host side "check origin, source, then message" listener (dev only; kit's `frameMessages` may offer it).
- Owner sees a difference? No. Size: small each.

Not findings (checked): Markdown.jsx is safe (react-markdown, `skipHtml`, default URL filter, `noopener noreferrer`, test at Markdown.test.jsx covers script, onerror and javascript:). The discordProof 10 minutes and the 60 s margin (discordLinks.js:48-55) match the header. DeleteAccountForm sends only the auth key (test :92-97). EmbedCallPage only shows for a framing game of this site (framingGame; origin pinned to `window.location.origin`, :67). PICTURE_TYPES, ConfirmDelete, Breakable, voiceFile and uploadRoomVoice are all used. Breakable (regex split plus `<wbr>`) is not what the kit's useLongWords does (that one is for the result frame only), so no kit duplicate.
