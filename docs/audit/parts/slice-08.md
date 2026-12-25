Slice 08: 49 files, 4450 lines read, 12 findings.

Confirmed at the code (known items): `useWholeItems` is not used in any file of this slice. It is used at client/src/chat/LowMessageList.jsx:15,98 and client/src/pages/CommunityCard.jsx:15,51 (plus comments naming it in ChatLow.css:38, homeBottomRow.css:119, homeCards.jsx:11): three code places in all, outside slice 08. `polls/aboveKeyboard.js` is not in this slice. useScrollPin.js and useOlderOnTop.js are in this slice: see 08-1.

### 08-1 The scroll place of the message lists is kept by hand in JavaScript [large] [FOR THE KIT]
- Where: client/src/chat/useScrollPin.js:18-94, client/src/chat/useOlderOnTop.js:11-42 (used only by MessageList.jsx:32 and DirectConversation.jsx:71-72); tests that assert the JS arithmetic: chatScroll.test.jsx:19-126, scrollPin.test.jsx:12-99, directOlder.test.jsx:58-122.
- Today: three cooperating mechanisms for "where is the reader": (a) useScrollPin keeps a `pinned` flag, `lastTop` (to tell the pin's own jump from a reader scrolling up, lines 24-28, 83-91), `focused`, `NEAR_BOTTOM_PX = 48`, a layout effect after every list change (52-67) and a ResizeObserver that is torn down and re-created over ALL children on every new message (72-81); (b) useOlderOnTop stores `scrollHeight - scrollTop` before a load and restores it in a layout effect keyed on the oldest id (29-35), `NEAR_TOP_PX = 48`; (c) useMessageJump's focus (scrollIntoView, useScrollPin:59-64). The "late scroll event" case (scrollPin.test.jsx:70) is a patch that exists only because the position is measured in JS. Neither the kit (dist/react/index.d.ts exports ScrollBox, useScrollHint, useScrollTabStop, usePinFit, no stick-to-bottom) nor the CSS helps today.
- Simpler: a kit hook/block `useStickToBottom` (pinned flag, near-bottom threshold, "new content below" flag, keep-distance-on-prepend, one observer on an inner wrapper instead of one per message) used by the room list, the direct list and any later chat list (call chat, low list). The CSS alternatives are real but not free: `flex-direction: column-reverse` makes bottom-pinning and prepend-anchoring native in the browser, but it needs the DOM in reverse order (reading order of screen readers and Tab order then run backwards, and the `role=list` order is wrong) and old Safari had scroll quirks with it; `overflow-anchor` alone keeps the position when content grows above the view but does not pin to the bottom, and Safari does not implement it at all. So the safe way is one tested hook in the kit, not a CSS switch. (The Safari/column-reverse remarks are reasoning, not something seen in the code.)
- Owner sees a difference? No (same behaviour), unless the CSS route is taken (then a11y order changes, to be avoided).
- Size: large (kit change plus rewriting three tests that assert scrollTop numbers).

### 08-2 Four copies of "tell the connection who the reader is" [small]
- Where: client/src/chat/useChatRoom.js:115-118, useNewMessageCount.js:25, useRoomGlimpse.js:49, usePersonalEvents.js:21-23; the module state it feeds is connection.js:55-57, 152-162.
- Today: every hook that joins the socket also calls `connectAs(userId ?? null)` itself, with its own `known` check. They are not even the same: usePersonalEvents calls it only for a signed-in member (never `null`), the other three also for guests. connection.js header (lines 8-10) and `account` (55-57) exist only to make that repeated call safe.
- Simpler: the session already knows the reader. One effect at the session/chat root (or connection.js subscribing to the session) calls `connectAs` once; joinRoom/joinPersonal then never need the hooks to pass the account, and the four `known`/`userId` pairs and the "undefined until a panel has told it" case go away.
- Owner sees a difference? No.
- Size: small to medium (must keep the order "connectAs before joinRoom" that useChatRoom.js:115 relies on).

### 08-3 Comments and headers that no longer match [small]
- Where: connection.js:34-36 (the comment "An unused socket is closed after the current render ... StrictMode remounts" sits above `const listeners`, but it describes `closeWhenUnused`/`idle` at 110-119 and 179, 192); connection.js header lines 11-17 and usePersonalEvents.js header lines 5-8 list the personal events but omit `recap`, `access` and `polls`, which the `PERSONAL` set (38-50) has; events.js header names only a few of them too.
- Today: the list of personal events is kept in four places (the set, two headers, events.js header).
- Simpler: move the stray comment to `closeWhenUnused`; in the headers say "the events in PERSONAL (connection.js)" and keep the list only in the set (it already has one-line reasons for recap/access/polls).
- Owner sees a difference? No.
- Size: small.

### 08-4 useChatRooms does not drop an answer for a reader it has left [small] [security? low]
- Where: client/src/chat/useChatRooms.js:28-33.
- Today: the effect fetches the room list with no "current" flag and never clears `info` when the account changes. A slow answer for the previous reader (login, logout, switch) can land after the new one, and until the new answer arrives the previous member's room list (including rooms only they may read, names visible) stays on screen for the next reader. useChatRoom.js:101 and usePins.js:41 do guard exactly this; this hook is the one that does not (and `setError` has the same hole).
- Simpler: add the same `let current = true` guard and `setInfo(null)` at the start of the effect (or key the state on `userId`, as useChatRoom does with `loadedFor`).
- Owner sees a difference? Only in a rare race (wrong or stale room list after a quick login/logout).
- Size: small.

### 08-5 A sender-chosen file id goes unchecked into a same-origin URL [small] [security]
- Where: client/src/chat/directFile.js:59-63 (`/api/chat/direct/files/${file.id}`), reached from DirectFile.jsx:30 and directFile.js:90 (report copy); `file` comes from the decrypted payload, DirectMessage.jsx:52. Also useFileLinks.js:30 (`/chat/files/${file.id}/links`) takes the id of a message object, which is server data, so that one is fine.
- Today: the encrypted payload is written by the partner, so `file.id` is any value the partner's browser put there ("../../auth/..."). The recipient's browser sends a credentialed GET to whatever same-origin path results (the URL is normalised by the browser). Only GET and the answer must decrypt, so the impact is small (a partner can make the other member's browser issue GETs to API paths; a GET with a side effect would be exposed), but nothing validates the payload's file object at all (id, key, name, bytes, type are all used as given).
- Simpler: validate the file object once where the payload is decrypted (e.g. `Number.isSafeInteger(id)`, key a string of the expected length, name a string, bytes a number) and drop the file otherwise; the same place would also be the natural home for safePreview (useDirectLinkPreview.js:25), which already does this for the card. Test would need a "hostile id" case that goes red without the check (CLAUDE.md rule 2).
- Owner sees a difference? No.
- Size: small.

### 08-6 The whole open conversation is reloaded and decrypted on every "presence" event [small]
- Where: client/src/chat/useDirect.js:26-34 (`useDirectEvents` reloads on `direct` and `presence`), used by useDirectConversation.js:78 and useDirect.js:54; favourites.js:39-47 reloads on `presence` too.
- Today: any member anywhere changing online visibility makes every open conversation fetch its newest 100 messages and decrypt them all again (decryptAll, useDirectConversation.js:24-38) and the list and favourites reload too, three requests per event per tab. The conversation view needs the event only for the partner's online mark.
- Simpler: the conversation reloads on `direct` only; the online mark comes from the list/favourites data or a small request for `presence` that names the partner. If `presence` carries a user id, ignore other ids.
- Owner sees a difference? No visible change (less load, less flicker).
- Size: small.

### 08-7 `const crypto = () => import('@seasonal-entertainment/shared/crypto.js')` is copied eight times [small]
- Where: in this slice client/src/chat/directFile.js:16, useDirectConversation.js:20, useSafetyNumber.js:15; elsewhere session/passwordHashing.js:13, session/credentials.js:17, keys/keyActions.js:21, keys/DeviceUnlock.jsx:20, keys/DeviceRequestPrompt.jsx:21.
- Today: the same lazy-loader one-liner in every file that needs libsodium; each also shadows the global `crypto`.
- Simpler: one `client/src/api/lazyCrypto.js` (`export const loadCrypto = () => import(...)`), imported by all. Vite keeps the chunk split.
- Owner sees a difference? No.
- Size: small.

### 08-8 Shared message helpers live inside one of the two users [small]
- Where: `mergeMessages` is defined in client/src/chat/useChatRoom.js:63-69 and imported by useDirectConversation.js:17; `useDirectEvents` is defined in useDirect.js:26-34 (the conversation list's file) and imported by useDirectConversation.js:18.
- Today: the direct conversation depends on the room hook (which pulls in useChatRooms, connection, useMessageJump) just for a 5-line merge; "merge by id, sort by id" also exists as an idea in useRoomGlimpse (dedupe by id) and applyEvent.
- Simpler: a small `messageList.js` (mergeMessages, and `applyEvent` if the direct view ever needs it) and `useDirectEvents` in useDirectConversation.js or its own file.
- Owner sees a difference? No.
- Size: small.

### 08-9 Magic numbers and the same pattern written twice [small]
- Where: connection.js:31 `RECONNECT_MS = 3000` and 4008 (connection.js:33 and server/src/chat/socket.js:33 are two copies of one protocol constant, the comment even says "see server"); useScrollPin.js:18 `NEAR_BOTTOM_PX = 48` and useOlderOnTop.js:14 `NEAR_TOP_PX = 48` (one idea, two constants); a module-level debounce timer that calls `store.reload(userId)` is written in unread.js:21-23,42-46 (150 ms) and favourites.js:19,39-47 (0 ms), each with its own `let timer`.
- Today: duplicated constants and two hand-rolled debounces over the same `createAccountStore`.
- Simpler: TOO_MANY_CONNECTIONS in shared/ (both sides import it); one `NEAR_EDGE_PX` (goes away with 08-1); a `store.reloadSoon(userId, ms)` in accountStore.js (outside this slice, not read here) used by both.
- Owner sees a difference? No.
- Size: small.

### 08-10 The safety-number store: entries never cleared, and a counter to force a render [small] [security? low]
- Where: client/src/chat/safetyStore.js:14-35, useSafetyNumber.js:23,47-50, test safetyNumber.test.jsx:126.
- Today: `se.dm.verified.<me>.<partner>` and `se.dm.seenKey.<me>.<partner>` stay in the browser's storage after logout and after account deletion (the only remover in the client is app/storage.js:27, no caller clears these; rg over client/src found none). They list which members this device chatted with, by id. On a shared device the next person can read them. `useSafetyNumber` keeps `const [, setVersion] = useState(0)` only to re-render after writing storage (line 23).
- Simpler: clear `se.dm.*` on logout and on account deletion (one prefix sweep next to where the session ends), and hold the verified flag in React state (initialised from storage) instead of the render counter.
- Owner sees a difference? Only that "Verified" is forgotten after a logout on that device (decide: the mark is per device today, a logout forgetting it may annoy; clearing on account deletion alone is the privacy minimum).
- Size: small.

### 08-11 Small leftovers in useChatRoom, useDirectConversation, useMessageJump, usePins [small]
- Where: (a) useDirectConversation.js:105 `send(payload, partnerKey = state.data?.partnerKey ...)` reads `state` while every other line reads `current` (lines 50, 82, 137-139): right after switching partners `state` still holds the previous partner's data, so a send in that moment would encrypt for the previous partner's key (the composer is hidden until `current.data` exists, which is the only thing preventing it). (b) useChatRoom.js:189 marks a hidden message with the sentinel `hiddenAt: 'now'`. (c) The room slug is put raw into URLs at useChatRoom.js:103,132,158, useMessageJump.js:37,50, usePins.js:43, but `encodeURIComponent` is used for the same slug at favourites.js:62 and unread.js:56. (d) useChatRoom.js:94-95 writes refs during render (`moderator.current`, `latest.current`).
- Today: the same value is handled in two ways in neighbouring files.
- Simpler: (a) use `current.data?.partnerKey`; (b) a boolean or the server's timestamp; (c) one `roomPath(room)` helper that encodes (slugs are server-made so this is hygiene, not an exploit as far as seen); (d) keep as is or move into an effect.
- Owner sees a difference? No.
- Size: small.

### 08-12 The test files repeat their set-up instead of using helpers [medium]
- Where: the open-the-direct-panel block (`act(() => showDirect(ZOE)); render(<SessionProvider><DirectPanel keyId={1} privateKey=.../></SessionProvider>)` plus a `GET /chat/direct/8` answer with partner, partnerKey, keys, messages) in directFiles.test.jsx:53-79, directLinkPreview.test.jsx:45-69, directOlder.test.jsx:74-100, directPanel.test.jsx:43-48,102-120, mediaLibrary.test.jsx:58-79, memberSearch.test.jsx:48-53, reportDirect.test.jsx:39-58, safetyNumber.test.jsx:37-59; the room message fixture (`msg`/`message` with id, room, author, isGuest, kind, body, media, file, preview, createdAt, hiddenAt) in chatPreviews.test.jsx:28, chatScroll.test.jsx:39, chatUploads.test.jsx:38, mentions.test.jsx:21, unread.test.jsx:25, userStar.test.jsx:55-74; the `GET /chat/rooms` + `GET /chat/rooms/general/messages` mock in six of them; `FakeSocket.reset(); vi.stubGlobal('WebSocket', FakeSocket)` in the beforeEach of about 20 chat tests.
- Today: each file builds the same fixtures by hand; a change of shape (a new message field, such as `authorRole` or `mentions`, already added unevenly: staffBadge.test has it, chatScroll.test does not) must be edited in many places. directFixtures.js already exists for stored messages, so the pattern is half there.
- Simpler: `test/chatFixtures.js` (`roomMessage(fields)`, `mockRooms(...)`) and `test/openDirect.jsx` (`openDirect({ messages, extra })` returning calls and list); the socket stub in the vitest setup file.
- Owner sees a difference? No.
- Size: medium (many files, mechanical).
