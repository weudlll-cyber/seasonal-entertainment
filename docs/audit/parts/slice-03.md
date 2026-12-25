Slice 03: 43 files, 4448 lines read, 10 findings.

Known items from the task (useWholeItems, chat/useScrollPin.js, useOlderOnTop.js, polls/aboveKeyboard.js, .claude/hooks/command-guard.mjs): none of these files is in slice 03, nothing to confirm or correct here.

### 03-1 The "local path" rule is weaker than the kit's, and it guards the service-worker click and the login ?next= [small] [security] [FOR THE KIT]
- Where: client/serviceWorkerPlugin.js:21-23 (pastes shared/localPath.js in front of src/app/sw.js); shared/localPath.js:12 (`/^\/(?![/\\])[^\\]*$/`); used by client/src/app/sw.js:32, client/src/session/nextPage.js:20, server/src/discord/routes.js:60. Kit: node_modules/@seasonal/kit/dist/localPath.js:17-19 (`isLocalPath`).
- Today: the website's rule accepts any character except a backslash after the first slash, so "/\t/evil.example" or "/\n/evil.example" counts as a local path. The kit's own comment (localPath.js:6-10) says the URL parser drops a tab or newline, so that value becomes "//evil.example" (an open redirect after login, and a notification click that opens another site). The kit fixed this (audit 2026-11-22, "printable ASCII only"); the website's copy did not follow. shared/localPath.test.js has no case with a tab or newline (grep found none). The kit does not export `isLocalPath` in its public index (only internal use in websiteSignIn, chatEmbed, server/returnPath).
- Simpler: the kit exports `isLocalPath`; the website's `localPathOr` becomes `isLocalPath(v) ? v : fallback` (or shared/localPath.js takes the kit's regex until then). One rule, fixed once. The service worker still needs it as text (serviceWorkerPlugin.js), which is the reason for the paste trick; with the rule in the kit the plugin could paste the kit's file the same way.
- Owner sees a difference? No (only the attack input is refused).
- Size: small. FOR THE KIT: export `isLocalPath`.

### 03-2 Four admin pages build their own "load, change, reload" next to useRunAndReload [medium]
- Where: client/src/admin/AdminGamesPage.jsx:18-40 (own `error`, `version`, `run`), AdminInfoListPage.jsx:16-35 (own `version`, own try/catch in `move`), AdminUsersPage.jsx:21 and UserRow.jsx:55-82 (own `busy`, `change`, `confirmed`), AdminEmbeddingPage.jsx:21-63 (own `error`, `busy`, `change`, `remove`), AdminRecap.jsx:15-30 and OutageTestMail.jsx (own busy/error/notice). Shared version: useRunAndReload.js:20-44.
- Today: useRunAndReload.js:5-9 says it was moved out of three pages when the copy check found the same block; five more pages have the same block (error line, version counter, try/catch that sets the error, reload after a change), some with `busy` and confirm added by hand (UserRow `confirmed`, AdminEmbeddingPage `remove`), which is exactly `runConfirmed`.
- Simpler: AdminGamesPage, AdminInfoListPage, AdminEmbeddingPage use `useRunAndReload` (they only differ in what they do after success: AdminGamesPage also closes the editor; give `run` an optional `after`); UserRow's `confirmed` becomes `runConfirmed` plus a message. The embedding page's `change` returns a boolean and sets a notice: `run` could return it.
- Owner sees a difference? No.
- Size: medium (five pages, tests keep passing as they test by role and text).

### 03-3 Two ways to confirm a delete in the admin area [small]
- Where: client/src/admin/AdminGamesPage.jsx:94-112 (first click turns the button into "Really delete X?", `confirmDelete` state); MediaItemRow.jsx:38-42, AdminEmbeddingPage.jsx:56, UserRow.jsx:75-90 and useRunAndReload.js:35 (native `window.confirm`).
- Today: the games page is the only one with an in-page second click; every other admin delete/removal uses `window.confirm`. Its header (AdminGamesPage.jsx:5) says "delete asks once more". MediaItemRow and UserRow.deleteAccount call `window.confirm` directly, without the busy guard that `runConfirmed` has (a double click can send two deletes; the second gets a 404 shown as an error).
- Simpler: one way: `runConfirmed` everywhere (also for MediaItemRow and the account delete). The games page drops `confirmDelete`.
- Owner sees a difference? Yes, small: deleting a game card asks with the browser's dialog like the other deletes (or, if the in-page second click is preferred, the other deletes use that: decide once).
- Size: small.

### 03-4 The "swap two ids and send the order" move code exists three times, the arrow buttons three times [small]
- Where: client/src/admin/AdminChatMediaPage.jsx:34-38, AdminDiscordPage.jsx:30-38, AdminInfoListPage.jsx:26-35 (all: `ids = list.map(id); [ids[i], ids[i+d]] = [ids[i+d], ids[i]]; POST {ids}`); buttons: AdminInfoListPage.jsx:69-88 (↑ ↓, link-button), StepRow.jsx:61-80 (↑ ↓, secondary button), MediaPackSection.jsx:57-62 ("Move up"/"Move down" text).
- Today: one job, three spellings, and the three differ in direction: StepRow `move(step, -1)` is "down the ladder" (list shown reversed), the others -1 is up. StepRow.jsx:18 comment says "-1 up, 1 down" while AdminDiscordPage.jsx:30 says "1 one step higher, -1 one lower" and the button for ↓ passes -1: the StepRow comment is the wrong one.
- Simpler: one helper `swapped(ids, index, delta)` in useRunAndReload.js (or a small `reorder.js`) and one `MoveButtons` component (aria-label "Move X up/down").
- Owner sees a difference? No (the buttons could look the same on all three pages: today one is text, two are arrows).
- Size: small.

### 03-5 Three tricks to reset a row's draft after a reload [small]
- Where: client/src/admin/AdminChatPage.jsx:165,167 (key `${room.id}-${version}`), AdminChatMediaPage.jsx:73 (key `${pack.id}-${version}`) + MediaPackSection.jsx:79 (key `${item.id}-${item.name}-${item.active}`), AdminSettingsPage.jsx:50 (key `${setting.key}:${setting.value}`).
- Today: each row copies its server state into `useState(draft)` and is rebuilt by changing the key; every page picked a different key. The item key (name + active, but not alt or credit) misses a change of alt/credit by the server (rare), and AdminChatMediaPage.jsx:8-9 needs a whole extra `refusedUploads` state because the pack section is rebuilt on every change.
- Simpler: one rule (key = id + `version` from useRunAndReload) for rows; keep upload errors in the section itself since it would not be rebuilt on an upload, only its items.
- Owner sees a difference? No.
- Size: small.

### 03-6 Comments and headers that no longer match [small]
- Where: client/src/admin/adminPages.test.jsx:63 and adminEmbedding.test.jsx:81 name "adminConfirm.test.jsx", which does not exist (Glob: no file; the confirm tests live in adminPages.test.jsx:143-204, adminEmbedding.test.jsx:87-103, adminDiscord.test.jsx:119-131). client/src/admin/StepRow.jsx:18 ("-1 up, 1 down", the code is the reverse, see 03-4). client/src/admin/admin.css:5-8 lists the contents but not the Discord step rows (127-181), the room step rule (183-187), the site rules (113-119) or the setting check (121-125); its heading comment at 38 lists "the info pages' arrows and the users list's Reset password/Delete" only. client/src/admin/UserRow.jsx:5-15 says "Every control calls its own admin route" and then a long run-on list; client/index.html:6 header line runs past the others (formatting only).
- Simpler: fix the three references and the admin.css description.
- Owner sees a difference? No.
- Size: small.

### 03-7 OutageTestMail guards a race with two refs (a counter and a flag) [small]
- Where: client/src/admin/OutageTestMail.jsx:35-65; pinned by client/src/admin/outageTestMail.test.jsx:96-139 (two race tests).
- Today: `sends` (count of sends) and `sending` (a send is waiting) together decide whether a load's answer may be used; the file's header (lines 10-12) tells three separate days when a race was found and patched (2026-11-17, 2026-11-23). The "Check again" button is not disabled while a send runs although `busy` is known, so the guard exists only because that click is possible.
- Simpler: disable "Check again" while `busy` (the button is already shown only after an ask) and use one request counter: every load and send takes `++latest`, applies its answer only if it is still `latest`. Both ref variables and the second test then collapse into one rule.
- Owner sees a difference? No (the button is greyed for the seconds a send takes).
- Size: small.

### 03-8 A labelled select is built by hand five times [small]
- Where: client/src/admin/AdminChatPage.jsx:33-43 (`AccessSelect`), GameForm.jsx:29-42 (`Choice`), SiteRules.jsx:27-40, SettingForm.jsx:60-82 (choice), RoomStepRule.jsx:25-39; the FormField component (client/src/components/FormField.jsx) has `FormField` and `FormMessage` only, no select.
- Today: `Choice` (GameForm) and the choice branch of SettingControl are the same field (label span, select, optional hint); SiteRules and AccessSelect differ only in the label markup (aria-label on the select vs a visible label).
- Simpler: one `SelectField({label, value, options, labels, hint, onChange})` next to FormField.
- Owner sees a difference? No, or a small visual alignment where the label markup differs today (AccessSelect has no visible label by design, in a table).
- Size: small.

### 03-9 Numbers that the server owns are typed again in the page [small]
- Where: client/src/admin/AdminAuditPage.jsx:27 (`data.entries.length === 50`; server/src/admin/auditRoutes.js:5 says "50 per page"); MediaUploadForm.jsx:19 (`NAME_MAX = 60`, "the server's limit", server/src/media/adminRoutes.js:41,59,69 `required('Name', 60)`); AdminChatMediaPage.jsx:57-59 (the sticker and GIF limits in a sentence; the server holds them in `rules.maxBytes` in imageCheck.js:78); StepRow.jsx:44,13 (`maxLength={40}`, pattern `\d{17,20}`), AdminDiscordPage.jsx:85 (`maxLength={40}`), AdminDiscordPage.jsx:57 (256 KB icon limit in the text).
- Today: a change on the server is not seen by the page: the "Older entries" button disappears or never goes if the page size changes; the sentence about limits can go stale.
- Simpler: the server answers `more: true/false` on the audit route (or the page size comes from shared/); the limits sentence and the name length come from shared/ constants (shared/chatRules.js already exists for rooms).
- Owner sees a difference? No (unless a limit changes later).
- Size: small.

### 03-10 The axe helper and the WCAG tag list exist in two e2e specs [small]
- Where: client/e2e/voice.spec.js:29-42 and client/e2e/embedLow.spec.js:32-36; also the WebM header bytes `[0x1a,0x45,0xdf,0xa3]` typed in voice.spec.js:89,135 and voiceBrowsers.spec.js:110 (and server imageCheck.js:52, client directFile.js:69).
- Today: each spec has its own copy of the tag list and the "run axe on a selector, list the violations" function.
- Simpler: client/e2e/axe.js with `wcagFindings(page, selector)`; the WebM magic as one constant in e2e/.
- Owner sees a difference? No.
- Size: small.

No other security findings in the slice: the admin pages send no secrets (UserRow.jsx:107-108 sends only salt and auth key; the test adminPages.test.jsx:246-247 checks it), the shared-copy download link (AdminDirectReports.jsx:51) is a plain download with the route's own access check, twoFactor.spec.js:66-67 asserts the password is never sent.
