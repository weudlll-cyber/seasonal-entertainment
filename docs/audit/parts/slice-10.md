Slice 10: 41 files, 4355 lines read, 13 findings.

Known items from the brief: useWholeItems and polls/aboveKeyboard.js do not occur in this slice (useWholeItems is at chat/LowMessageList.jsx:15, pages/CommunityCard.jsx:15, pages/homeCards.jsx:17; aboveKeyboard at polls/PollVote.jsx:19). Nothing to confirm here. No serious security finding in this slice; the embed hand-over (origin, source, window checks both ways; token in memory only; popup not frameable because /embed-login is outside /embed/) was checked and holds. Server side joinUrl is validated (server/src/games/openRoundsContract.js:35-41), so the href in OpenRoundHint.jsx:58 is safe.

### 10-1 Five hand-built modal dialogs [medium] [FOR THE KIT] [KIT-BLOCK]
- Where: client/src/keys/DeviceRequestPrompt.jsx:66-96, client/src/keys/RecoveryOffer.jsx:40-76; same shape in client/src/calls/RecordingConsent.jsx, client/src/chat/ReportDirectDialog.jsx, client/src/chat/SafetyNumberDialog.jsx (rg `aria-modal`).
- Today: each builds `.modal-backdrop` > `section.modal.card role=dialog aria-modal aria-labelledby tabIndex=-1`, moves focus with its own ref/effect (DeviceRequestPrompt:27,44; RecoveryOffer:26,28) and its own Escape handler (DeviceRequestPrompt:75, RecoveryOffer:48). No focus trap, no focus return, no inert background in any copy; the kit has no dialog block (rg finds role=dialog only in kit testing/probeCover.js).
- Simpler: one kit `Dialog` block (title, onEscape, actions) that does focus in, trap, return and Escape once; the five dialogs shrink to their content.
- Owner sees a difference? Yes, small: keyboard users could no longer tab out behind the dialog; otherwise identical.
- Size: medium (kit block plus five call sites).

### 10-2 KeyContext knows about the embed, and a comment says it returns a code it does not [small]
- Where: client/src/keys/KeyContext.jsx:60, 64, 73, 97 (four `isForeignEmbed()` checks); 128-132 (comment).
- Today: the key module reaches into embed/embedAuth.js four times to decide "no device copy" and "locked until adopted". The comment at 128-131 says "Returns the code, to be shown once" and "newCode below", but `setUpWithRecoveryCode` returns nothing; it puts the code in `offer` (line 135). Stale comment.
- Simpler: KeyProvider takes one prop or reads one `persistDevice` value (false in a foreign embed), so the policy sits in one place; fix the comment. The context value is also one 15-member object rebuilt in a useMemo with `set` and `stored` helpers; splitting the recovery-code actions (createRecoveryCode, removeRecoveryCode, setUpWith*) into keyActions would shorten it.
- Owner sees a difference? No.
- Size: small (comment) / medium (policy move).

### 10-3 `const crypto = () => import('@seasonal-entertainment/shared/crypto.js')` copied eight times [small]
- Where: client/src/keys/DeviceRequestPrompt.jsx:21, client/src/keys/DeviceUnlock.jsx:20, keys/keyActions.js:21, chat/directFile.js:16, chat/useDirectConversation.js:20, chat/useSafetyNumber.js:15, session/credentials.js:17, session/passwordHashing.js:13.
- Today: the same lazy-import line in eight files, each shadowing the global `crypto`.
- Simpler: one `lazyCrypto.js` exporting the loader (named so it does not shadow `crypto`).
- Owner sees a difference? No.
- Size: small.

### 10-4 DeviceUnlock polling: self-rescheduling timer is never cleared [small]
- Where: client/src/keys/DeviceUnlock.jsx:53-58, 78-82; also the ref-plus-effect at 30-33.
- Today: `ask` schedules the next `ask` with a bare `setTimeout` (line 57); the effect cleanup clears only `first` (line 81). After leaving the screen one more request to `/keys/handover/:id` still goes out before the `active` check stops it (the check comes after the await). The `adopt` ref plus no-deps effect (30-33) is a second mechanism to read the latest `fromOtherDevice`.
- Simpler: keep the timer id in one variable cleared in the cleanup (or a small `usePoll` helper; the same poll shape is in embed/EmbedSharedCallPage.jsx:54-85); read `keys.fromOtherDevice` through one `useRef` pattern the repo already uses (useEmbedLogin.js:24-25 does the same with `keysNow`: two copies of the pattern).
- Owner sees a difference? No.
- Size: small.

### 10-5 EmbedCallView: the same words computed three times, two Listen buttons [small]
- Where: client/src/embed/EmbedCallView.jsx:198 and 222-225 (`joined ? speaking?.name : text` three times), 121-132 and 180-184 (Listen built twice: icon button in `listenOrMute`, text button in the middle), 130 `canListen` branch inside `listenOrMute` plus `joined &&` guard at 161 to avoid showing it twice.
- Today: the picture form hides the icon Listen with `joined && listenOrMute` and shows its own text Listen; the other forms use `listenOrMute`. The 20-line header describes four forms in one 150-line function.
- Simpler: compute `const line = ...` once; split the four forms into four small components (Picture, Column, Strip, Low) sharing `marks`, `leave`, `listenOrMute`.
- Owner sees a difference? No.
- Size: small.

### 10-6 EmbedChatPage: three-level nested ternary and a hand-written copy of the chat-page link [small]
- Where: client/src/embed/EmbedChatPage.jsx:160-194 (nested ternary with comments inside JSX); 186-189 (plain `<a href="/chat" target="_blank">Open the chat page</a>`) beside ChatPageLink.jsx (same name, for the room link) and the CSS rule `.embed-chat__direct a` (EmbedChat.css:164-168).
- Today: rooms / log-in-to-read / low direct link / foreign direct / site direct are chosen in one expression; the low Direct link repeats the text and target of ChatPageLink.
- Simpler: a small `Body` component with early returns; let ChatPageLink take no room (href `/chat`) and use it at 186.
- Owner sees a difference? No (the link would look like the icon link unless the text form is kept as a prop).
- Size: small.

### 10-7 EmbedSharedCallPage builds the refused page for the not-refused "nothing shared" state [small]
- Where: client/src/embed/EmbedSharedCallPage.jsx:88-94, versus RefusedView at EmbedCallView.jsx:82-91.
- Today: the empty state reuses the class `embed-call--refused` and its own `<main>`; before the first answer (`id === undefined`) an empty `<main>` renders. The polling loop (54-85) is hand-made with `stopped` and `again` variables.
- Simpler: an `EmptyView({ text })` next to RefusedView, with a "Checking" or empty text for the undefined case; the loop as a shared poll helper (see 10-4).
- Owner sees a difference? No.
- Size: small.

### 10-8 callView.js: breakpoint and bar sizes as bare numbers [small]
- Where: client/src/embed/callView.js:19-23, 51.
- Today: `PHONE_MAX_WIDTH = 759` copies the shell breakpoint that is written as 760 / 759.98px in about 12 CSS files and the docs (a third spelling of one value); `BAR = 48`, `2 * BAR` and 267 x 150 duplicate the contract sizes in docs/GAME-INTEGRATION.md section 9 and in EmbedCall.css (not in this slice).
- Simpler: one exported constant for the shell breakpoint in JS (CSS cannot read it, so a comment in tokens.css pointing both ways), and the contract sizes in one table that the game side and the tests read.
- Owner sees a difference? No.
- Size: small.

### 10-9 featuredRotation: two guards for the same index, and a copied reduced-motion check [small] [FOR THE KIT?]
- Where: client/src/games/featuredRotation.js:50-52 and 95; 32-34 (with client/src/chat/VoiceDraftPanel.jsx:27).
- Today: "never past the end" is done twice: an effect resets `index` (50-52) and the return value is clamped (95). `go` and the timer use two different modulo forms (46, 56). `reducedMotion()` is written twice in the repo.
- Simpler: keep the clamp only (derive, do not set state in an effect); one `usePrefersReducedMotion` hook, which the kit should offer (the kit has nothing for it; rg `reduced-motion` in the kit finds no match).
- Owner sees a difference? No.
- Size: small.

### 10-10 gameBand: the test re-implements the function [small]
- Where: client/src/games/gameBand.js:12-19; client/src/games/gameBand.test.js:25-33.
- Today: the second test computes `expected` with the same formula as the code (lines 27-28), so it cannot fail for a wrong formula; only the third test (36-47) states real facts. BAND_ORDER is the fifth copy of the season names in the repo (also kit server/seasonFeed.js:29 in another order).
- Simpler: delete the formula-mirroring loop, keep the explicit expected lists and the "never its own season" assertion.
- Owner sees a difference? No.
- Size: small.

### 10-11 useEmbedLogin trusts the shape of the hand-over and its expiry [small] [security, low]
- Where: client/src/embed/useEmbedLogin.js:46-52.
- Today: after the origin, source and `data.origin` checks (correct), `data.user.id`, `data.key` and `data.expiresAt` are used unchecked; `Date.parse(...)` of a bad value gives NaN and `setTimeout(dropEmbedToken, NaN)` drops the token at once. The sender is this site's own popup, so this is robustness, not an attack path.
- Simpler: one check that `data.user?.id`, a number `expiresAt` and a string `token` exist before adopting; compute the delay once with a floor.
- Owner sees a difference? No.
- Size: small.

### 10-12 embedAuth/EmbedChatPage: module state set during render, doubled comment [small]
- Where: client/src/embed/EmbedChatPage.jsx:58-64, 73 (`useState(reportedParent)` runs `markForeignEmbed()` as a side effect in a state initialiser); client/src/embed/embedAuth.js:67-68 (two comments for `onEmbedTokenDropped`), 21-23 (three module-level mutable variables plus a second set at 42-44).
- Today: whether the page is a foreign embed is decided by writing a module variable inside a render initialiser; every reader (KeyContext, api/http.js, chat) reads it through `isForeignEmbed()`. Works because it runs once before first use, but depends on React calling the initialiser first.
- Simpler: decide it once at module load of the embed entry (main.jsx path for /embed/*) before React renders; delete the duplicate comment at line 67.
- Owner sees a difference? No.
- Size: small.

### 10-13 PasswordlessKeys.RecoveryUnlock copies UnlockPanel's recovery and start-over blocks [small]
- Where: client/src/keys/PasswordlessKeys.jsx:82-130 versus client/src/keys/UnlockPanel.jsx:49-57, 60-68, 88-113.
- Today: recovery-code form, "Confirm on another device" button with its `onOtherDevice` state, and the "Or start over" card with its explaining text exist twice with small wording differences ("Or start over: you get a new key and a new recovery code" versus "...a new key,").
- Simpler: one `RecoveryForm` and one `StartOverCard` component taking the `onSubmit` and a flag for the new code; both panels compose them.
- Owner sees a difference? Only if the two start-over texts are unified (one wording).
- Size: small.
