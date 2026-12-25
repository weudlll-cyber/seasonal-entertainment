Slice 07: 49 files, 4454 lines read, 10 findings.

Security: no finding in this slice. Checked: DirectFile.jsx shows a picture/sound only when the decrypted bytes are one (rasterType/audioType), never by stated type, and anything else is a download; DirectMessage.jsx runs a received preview through safePreview (https link only, image only inline data) before PreviewCard; MessageParts.jsx only makes https links (rel nofollow noopener noreferrer ugc) and renders everything as React text; MessageFile.jsx links only server-given file addresses. ReportDirectDialog.jsx sends message text only when the share box is ticked.

### 07-1 Connection limit "5" is written into the client text, but it is a site setting [small]
- Where: client/src/chat/ConnectionLimitNotice.jsx:6 and :19; client/src/chat/connectionLimit.test.jsx:17 (the same string); server/src/chat/socket.js:93-98.
- Today: the notice says "at most 5". The server reads the limit per connection from the site settings `chat.maxConnectionsPerMember` (members) and `chat.maxGuestConnectionsPerIp` (guests), so the number is wrong the moment an admin changes either setting, and a guest has a different limit than a member.
- Simpler: the text without a number ("too many windows. Close one and try again"), or the server sends the limit in its refusal. Drop "at most 5 per account" from the header too.
- Owner sees a difference? Yes, only if a setting is not 5 (then the text is no longer false); otherwise the line reads a little shorter.
- Size: small.

### 07-2 Two copies of "what stands for a message without text" [small]
- Where: client/src/chat/PinBar.jsx:17-25 (`KINDS`, `summary`) and client/src/chat/LowMessageList.jsx:27-35 (`KINDS`, `stands`). PinBar's own comment says "as the low list does".
- Today: the same table `{ sticker: 'Sticker', gif: 'GIF' }` and the same Poll / "File removed" / `File: name` branches twice; they already differ (the low list also names a voice message `[voice message]`, LowMessageList.jsx:32; the pin bar has no such branch and would say `File: <name>`).
- Simpler: one `messageLabel(message)` in a small chat file, used by both (and by any other place that names an attachment-only message).
- Owner sees a difference? Yes, a small one: a pinned voice message would read "[voice message]" in the pin bar too.
- Size: small.

### 07-3 Time of a message formatted twice [small]
- Where: client/src/chat/DirectMessage.jsx:22-23 and client/src/chat/ChatMessage.jsx:33-34 (identical `toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })`).
- Today: one expression, two files. Other places that show a time (polls, calls) were not checked.
- Simpler: one exported `messageTime(iso)` (next to chat's other small helpers) used by both.
- Owner sees a difference? No.
- Size: small.

### 07-4 The "preview image is a string, PreviewCard wants { url }" adapter is written twice [small]
- Where: client/src/chat/DirectConversation.jsx:227 and client/src/chat/DirectMessage.jsx:54 (`{ ...card, image: card.image && { url: card.image } }`); client/src/chat/PreviewCard.jsx:11-24 reads `preview.image.url/width/height`.
- Today: the direct message's card carries its image as a data-URL string (safePreview, useDirectLinkPreview.js:33), the room's card as an object. Each caller bends the shape before PreviewCard.
- Simpler: `safePreview` and the composer's card return `image: { url }` already (one place), and both callers pass the card as is; or PreviewCard accepts both forms.
- Owner sees a difference? No.
- Size: small.

### 07-5 DirectConversation builds the sent file by an in-line destructuring function and two near-equal upload wrappers [small]
- Where: client/src/chat/DirectConversation.jsx:82-96 (`uploadFile`, `uploadVoice`, the `uploads` Map) and :240-257 (`(({ id, key, name, type, bytes, seconds }) => ({ ... }))(uploads.current.get(...))`).
- Today: two functions that differ in one argument both store the result in a ref Map keyed by id; the composer hands back only the id, and the message-building code copies the fields back out through an immediately invoked arrow function (an explicit field-by-field copy that drops whatever else `uploadDirectFile` returns). The file is 263 lines, close to the 300-line limit.
- Simpler: `uploadDirectFile` returns exactly the message's `file` shape ({ id, key, name, type, bytes, seconds? }); the Map keeps that object, and `onSend` spreads `file: uploads.get(id)`. One `remember(done)` helper replaces the two bodies; the send callback moves to a small `directSend.js` so the component falls well below the line limit.
- Owner sees a difference? No.
- Size: small.

### 07-6 LowMessageList uses the kit's `useWholeItems` and a temporary `data-sk-own` mark [small] [FOR THE KIT]
- Where: client/src/chat/LowMessageList.jsx:11, 15, 61-64, 70, 97-98; chatModule.test.js:46-47 (allows `@seasonal/kit/react` for it); docs/DECISIONS.md:82.
- Today: confirmed. `useWholeItems` is imported in 3 places (also pages/CommunityCard.jsx:15, pages/homeCards.jsx:17); the rebuilt kit removes it (docs/HANDOVER.md:46, docs/DECISIONS.md:28), the installed kit still has it. In this file the newest message carries `data-sk-own` so the kit never hides it, and the comment says it is "temporary until the kit has a keep-at-least-one setting". So this file needs the kit's replacement plus that setting.
- Simpler: the kit's replacement for the whole-entries list with a "keep at least one (the newest)" option; then `data-sk-own` and its comment go (LowMessageList.jsx:61-64, :70) and `SHOWN = 3` is the only count left. Nothing to plan around: wait for the kit.
- Owner sees a difference? No (the strip should look the same).
- Size: small here (the change is two lines plus the import); the kit work is separate.

### 07-7 Scroll place of the message lists is bookkept in JavaScript [medium] [FOR THE KIT]
- Where: client/src/chat/MessageList.jsx:32 and client/src/chat/DirectConversation.jsx:71-72, 150-153 (callers); client/src/chat/useScrollPin.js (94 lines: `pinned`, `lastTop`, `lastId`, `focused`, `NEAR_BOTTOM_PX = 48`, a ResizeObserver on the list and on every child, `scrollTop = scrollHeight`) and client/src/chat/useOlderOnTop.js (42 lines: `fromBottom`, `NEAR_TOP_PX = 48`, a layout effect that restores `scrollTop`). Both files are outside this slice; read here only to confirm the known item.
- Today: two hooks keep a list at the newest message, tell the reader of new messages, keep the place while older messages load above, and keep it while images and previews grow. `DirectConversation` wires two onScroll handlers into one (`onScroll(); older.onScroll()`, :150-153). The "pin to the end" is done by assigning `scrollTop` after every message, every resize and every child.
- Simpler: a list that grows from the bottom with CSS: `display: flex; flex-direction: column-reverse` on the scroller (the end stays where it is when content above or inside grows, with no observer), and `overflow-anchor: auto` for the place while older messages are inserted at the top. What would stay in JS: the "New messages" flag and the jump to a message. Caveats to check before deciding: Safari does not implement `overflow-anchor` (as far as the author knows; verify), so "older messages on top" would still need the `fromBottom` fix there; `column-reverse` also reverses keyboard/tab order visually vs DOM (the DOM order stays oldest first only if items are reversed in markup), and screen readers read DOM order. If it is a block the kit should offer (the game chats have the same lists), it belongs in the kit as one scroll-to-end box.
- Owner sees a difference? Possibly in Safari (the place while loading older messages); otherwise no.
- Size: medium (the two hooks and their tests go; MessageList, DirectConversation and the CSS change).

### 07-8 Fallbacks and literal sizes against rule 6 (tokens, never a fallback) [small]
- Where: client/src/chat/StepBadge.css:20-21 (`var(--hit-target, 44px)`), :39 (`var(--radius-pill, 999px)`), :22 (`margin: -14px 0`, derived from 44px), :36-:63 (3px / 5px / 12px / 16px / 13px); client/src/chat/VoicePlayer.css:26-27, 39, 71-72 (`44px`, five times, instead of `--hit-target`); client/src/chat/ChatPins.css:32, 59-60 (`36px`); client/src/chat/ChatUnread.css:18 (`999px`), ChatSafety.css:13 (`999px`); client/src/chat/ChatPanelVariants.css:64 (`44px 44px` in a grid template next to the row's token). Other chat CSS outside the slice shows the same pattern (ChatMenu.css:24, 44, 59, 64; ChatMessage.css:15, 124-125, 222-223; ChatPanel.css:21-22, 37).
- Today: CLAUDE.md rule 6 says colours come from tokens, never a literal or a fallback; sizes here do both: a fallback for `--hit-target` that exists as a token (set where?), and 44 px written out in six places. The file's own header says "every control at least 44 px" while the same figure appears as three different spellings (44px, `var(--hit-target, 44px)`, `2.75rem` in ChatPanelVariants.css:64).
- Simpler: use `var(--hit-target)` and `var(--radius-pill)` without a fallback (define them once at the chat root, `.se-chat`, and for the hosts that show a badge outside it, once on `:root`); `.step-badge` margin as `calc((var(--hit-target) - 1lh) / -2)`-style, so the badge no longer carries its own "14".
- Owner sees a difference? No, if the tokens are defined where the fallbacks are used; a missing token would surface as a visible gap (that is the point).
- Size: small.

### 07-9 Comments and headers that tell the history, point to a missing file or no longer match [small]
- Where:
  - client/src/chat/StepBadge.css:5 names `reports/discord-design/variant-c-*.png`; `reports/` is untracked in git (git status at the start), so the reference leads nowhere for anyone else. Also :13-14 "keep the line as high as before" and :7 (one header line runs far past the others).
  - client/src/chat/MessageMenu.jsx:7-8 "the same actions, permissions and server routes as the former row of links under each message", :18 "as before"; client/src/chat/MenuButton.jsx:10 "Taken out of NameMenu (SE-CALLS-3)"; client/src/chat/ChatPanelVariants.css:7-10 "Loaded after ChatPanel.css, so these rules win" (order dependence, see below).
  - client/src/chat/chatPanel.test.jsx:9 "(SE-NIGHT-3 piece 4)", client/src/chat/chatCatchUp.test.jsx:6 "(BACKLOG ...)" (tickets that are history, not description).
  - Odd line wraps in headers (text re-flowed by hand, not by sense): ChatPicker.jsx:5-8, ChatPins.css:5-9, VoiceButton.jsx:7, DirectConversation.jsx:7-10 and :14-17, StepBadge.jsx:9-11, chatFavourites.test.jsx:6-9.
  - client/src/chat/chatFigure.test.jsx:9-10, 69-74 tests that AuthorFigure.css contains `height: 1.2em; height: 1lh;` "for older browsers": it reads a CSS file as text; `1lh` has been in every current browser for long, and a test of a fallback line makes the fallback permanent.
- Simpler: each header says what the file does today, in one or two sentences; history belongs in git and docs/DECISIONS.md. Drop the picture reference or move the picture to docs/. Drop the `1.2em` fallback and the source-reading test.
- Owner sees a difference? No.
- Size: small.

### 07-10 Dialogs and listboxes built by hand twice (a chat dialog shell; a combobox) [medium] [KIT-BLOCK]
- Where:
  - Dialog shell: client/src/chat/ReportDirectDialog.jsx:57-72 and client/src/chat/SafetyNumberDialog.jsx:19-33: the same `chat-dialog-backdrop` + `chat-dialog` element with `role="dialog" aria-modal tabIndex={-1}`, focus moved in by `useEffect(() => dialog.current?.focus(), [])`, and the same Escape handler (`event.stopPropagation(); onClose()`) written twice. Neither traps Tab, nor returns focus to the opener on close, although `aria-modal` promises a modal (focus can leave the dialog by Tab).
  - Menu / combobox / listbox keyboard logic: MenuButton.jsx:46-60 (Arrow / Escape / Tab), MemberSearch.jsx:43-58 and MentionSuggestions.jsx:51-62 (the same `(at + step + length) % length`, the same Escape-stops-propagation rule, three times).
  - Tabs: ChatPicker.jsx:100-113 is a `role="tablist"` with `role="tab"` buttons but no arrow-key movement and no `aria-controls`/roving tabindex, which the tab pattern asks for.
- Today: three accessibility patterns (modal dialog, menu/listbox, tabs) implemented by the website itself, partly incomplete.
- Simpler: KIT-BLOCK: a kit `Dialog` (backdrop, focus in, Tab trap, Escape, focus back), and a small kit list-navigation helper for menu/combobox/listbox; both are things the game apps would need too. Until the kit has them, at least one `ChatDialog` component in the chat folder replaces the two copies (and does the Tab trap and focus return once).
- Owner sees a difference? Yes, small: Tab stays inside an open dialog and focus returns to the "…" menu button when it closes.
- Size: medium.

### Also seen, not worth a finding of its own
- client/src/chat/RoomStar.jsx and UserStar.jsx are the same ToggleButton with the same two star icons (RoomStar.jsx:20-24, UserStar.jsx:21-25); RoomBell.jsx the same shape. Could be one `FavouriteStar({ on, name, onToggle })`; small.
- client/src/chat/StepBadge.jsx builds the website's own step badge (outlined frame, tooltip, placeholder icons, `stepInitials`) while the kit has `StepBadges` and `Step`/`isStepIcon` (node_modules/@seasonal/kit/dist/react/StepBadges.d.ts, stepShape.d.ts), used by the kit's header and the games. Two looks for the same steps (kit: images only, header look; website: variant C with placeholders and a tooltip). If the owner wants one look everywhere this is FOR THE KIT (variant C into the kit); if the two are meant to differ, say so in docs/CHAT.md. Medium, owner would see a difference (one look).
- client/src/chat/VoiceDraftPanel.jsx:27 `reducedMotion()` reads `matchMedia('(prefers-reduced-motion: reduce)')` on each render; client/src/games/featuredRotation.js:34 has the same query; a shared `prefersReducedMotion()` would do. Small.
- Tests: chatCatchUp, chatAccount, chatPanel, chatMedia, chatComposer each build their own `msg(...)` factory and room mock (the shape differs slightly per file: some lack `file`, `mentions`, `authorId`); a shared `test/chatFixtures.js` would shorten each file by 15-25 lines. chatFavourites.test.jsx:107-114 asserts the same button three times in a row. Small.
