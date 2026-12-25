Slice 05: 43 files, about 4700 lines read, 8 findings.

Not in my slice (so not confirmed or corrected here): useWholeItems, chat/useScrollPin.js, chat/useOlderOnTop.js, polls/aboveKeyboard.js, .claude/hooks/command-guard.mjs. No security finding in this slice: the files are client-side views; every right check named in them (canManage, canDelete, team-only) is the server's answer shown, not decided here.

### 05-1 FullscreenButton rebuilds the kit's useFullscreen [small] [FOR THE KIT?] [KIT-BLOCK]
- Where: client/src/calls/FullscreenButton.jsx:14-34; kit node_modules/@seasonal/kit/dist/react/useFullscreen.js (exported at dist/react/index.d.ts:26); `rg useFullscreen client/src` finds no use.
- Today: the website keeps its own `fullscreenchange` listener and state, tests `document.fullscreenEnabled`, and calls `requestFullscreen()` / `exitFullscreen()` with no `.catch`, so a refused request is an unhandled promise rejection. `full` is true when anything is full screen, not when the stage is.
- Simpler: `const { supported, on, toggle } = useFullscreen(target)` from `@seasonal/kit/react`; the button shrinks to the icon and label. The kit hook follows only its own element, catches a refusal, and returns false inside another page's frame (the stage in an embed then shows no button, which is right).
- Owner sees a difference? Hardly: same button. Only the embedded call view could lose the button inside a frame; check EmbedCallView.
- Size: small.

### 05-2 Three hand-built modal dialogs with the same focus/Escape code [medium] [KIT-BLOCK]
- Where: client/src/calls/RecordingConsent.jsx:14-44 (backdrop, `role="dialog"`, `tabIndex -1`, focus on mount, Escape handler); the same pattern in client/src/keys/DeviceRequestPrompt.jsx:67-75 and client/src/keys/RecoveryOffer.jsx:40-48.
- Today: each copy builds `modal-backdrop` + `modal card` + focus effect + `onKeyDown` Escape itself. None traps Tab, so focus can leave a dialog marked `aria-modal`.
- Simpler: one Modal component (website's own in client/src/components, or a kit block if the games need it too) taking title, body, actions, onEscape; the three call it.
- Owner sees a difference? No (could gain a Tab trap).
- Size: medium (three files plus tests).

### 05-3 Two ways to ask "are you sure": window.confirm and the ConfirmDelete component [medium]
- Where: client/src/calls/deleteCall.js:19-23, client/src/calls/TeamOnly.jsx:23-36, client/src/calls/shareWithGames.js:22 (read only by grep: not in my slice); the same `window.confirm` in admin/AdminEmbeddingPage.jsx:56, admin/MediaItemRow.jsx:39, admin/UserRow.jsx:75,85, admin/useRunAndReload.js:35, profiles/MemberProfilePage.jsx:51. Against it: client/src/calls/RecordingItem.jsx:83-90 uses components/ConfirmDelete.jsx.
- Today: deleting a recording asks in the page (ConfirmDelete); deleting the whole call, opening a team-only call, replacing the shared call, removing an embedding origin etc. use the browser's confirm. Two looks, two test styles (callDelete.test.jsx stubs `confirm`, callRecording.test.jsx clicks buttons).
- Simpler: one in-page confirmation (ConfirmDelete generalised, or the Modal of 05-2) for every destructive or irreversible action; drop the stubbed `confirm` in tests.
- Owner sees a difference? Yes: the question looks like the site instead of a browser box.
- Size: medium.

### 05-4 CSS declared twice or in the wrong file [small]
- Where: client/src/calls/audience.css:64-66 and :88-98 (`.audience-chip` twice); client/src/calls/callControls.css:131-135 (`.call-controls__danger`) repeats :65-69 (`.call-control--danger`) colours; `.call-notice` in client/src/calls/callControls.css:138-148 and in client/src/calls/calls.css:45-55 (two rule sets for one class, used by CallNotices.jsx:70 and CallStage.jsx:54, which are different things that share a class name); client/src/calls/callPage.css:70-75 and :219-221 (`.call-page__join` twice).
- Today: the result depends on which file loads last. callControls.css also holds the site-wide `[data-tooltip]` tooltip rule (:77-97) used by CallChat.jsx:62, FullscreenButton.jsx:28 and others, though its header says it is the control bar's file; those buttons only get a tooltip while that file is in the bundle.
- Simpler: merge the duplicates; give the reminder banner (CallNotices) and the stage notice (CallStage) their own class names; move the `[data-tooltip]` rule to the shared stylesheet.
- Owner sees a difference? No (if merged carefully); the fix removes a hidden load-order dependency.
- Size: small.

### 05-5 "Narrow window" is a number in three places [small]
- Where: client/src/calls/callPage.css:156 and client/src/calls/callOpenGames.css:79 (`@media (max-width: 999.98px)`), client/src/calls/useNarrowWindow.js:14 (`NARROW_WINDOW_QUERY`, not in my slice, seen by grep).
- Today: the breakpoint is typed three times; the JS constant exists but CSS cannot read it, and the call page's chat drawer (CSS) and the open-games Disclosure (JS) must switch at the same pixel by hand.
- Simpler: a custom media or container query in one place, or drop the JS switch and let CSS collapse the box (a `details` element), so one breakpoint remains.
- Owner sees a difference? No.
- Size: small.

### 05-6 Stale or overlong header descriptions [small]
- Where: client/src/calls/CallNotices.jsx:5-12 (lead time sentence broken mid-line; says "Shown at the top of the main column, like the shell's banners": the component only renders a `div`, placement is the caller's); client/src/calls/SpeakerStandIn.jsx:6-11 (line 9 runs past the usual width; "twice the letter's size (6rem" is repeated by the constant comment at :17); client/src/calls/audience.css:5-7 (header says collapsed row "wrapping, never cut" with the search sentence glued on one line); client/src/calls/callPage.css:11 ("Also a running recording's red mark" is a second topic in a layout file); client/src/calls/callControls.css:7-9 says the file styles the tooltip "also on the stage's full-screen button" and the notice, neither of which is the control bar.
- Today: descriptions grew by appending clauses; they still match the code in meaning but not in scope.
- Simpler: one sentence per file purpose; move the recording-mark and notice rules into recordings.css / their own parts (see 05-4).
- Owner sees a difference? No.
- Size: small.

### 05-7 Reminder and chat-collapse state: storage keys and hooks spread across components [small]
- Where: client/src/calls/CallChat.jsx:18,78-86 (`COLLAPSED_KEY`, `useChatCollapsed` exported from a component file and the key exported for the test callLayout.test.jsx:17); client/src/calls/CallNotices.jsx:21-22 (prefix `se.callNotice.`, test hard-codes the key at callNotices.test.jsx:78).
- Today: a component file exports a hook and a storage key only so tests can reach them; the notices test writes the raw key string, so a rename of `PREFIX` breaks the test silently only for that case.
- Simpler: export the key builder from one place (the same storage module that offers `readStored`/`writeStored`) and have tests import it; `useChatCollapsed` into its own file (react-refresh also warns about mixed exports).
- Owner sees a difference? No.
- Size: small.

### 05-8 Recording upload preview picker holds three different "request" shapes [small]
- Where: client/src/calls/RecordingPreviewPicker.jsx:36-49 (`change`), :93-98, :119-123, :130-135; client/src/calls/RecordingChapters.jsx:67-76 (`run`) and :78-87.
- Today: RecordingPreviewPicker.jsx, RecordingChapters.jsx, RecordingItem.jsx:45-52, ShareSwitch.jsx:21-37 and TeamOnly.jsx:34-46 each write the same try / set busy / call api / set error / finally busy block by hand (five copies in this slice). Elsewhere `admin/useRunAndReload.js` already exists for the same job.
- Simpler: one `useAction()` hook returning `{ busy, error, run }` that every one of these calls; each component loses 8-10 lines and cannot forget `finally`.
- Owner sees a difference? No.
- Size: medium (touches five components; tests stay).
