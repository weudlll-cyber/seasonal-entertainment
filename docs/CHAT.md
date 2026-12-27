# CHAT.md — the chat module

The chat is one self-contained module on each side: a client component that can be placed on any
page of this site, and a server area mounted with one call. Embedding it in other applications
(the race game, other sites) is the next task; this module is built so that it can follow without
a rewrite (last section).

## Client: `<ChatPanel>`

Everything chat lives in `client/src/chat/`: data access, the live connection, message list,
composer, picker, moderation actions and styles. Pages import **only** `client/src/chat/index.js`:

```jsx
import { ChatPanel } from '../chat/index.js';

<ChatPanel room="general" variant="full" showRoomTabs />;
```

| Input                    | Type                    | Default          | Meaning                                                                  |
| ------------------------ | ----------------------- | ---------------- | ------------------------------------------------------------------------ |
| `room`                   | string (room slug)      | required         | the room shown; the panel follows when it changes                        |
| `variant`                | `'full'` \| `'compact'` | `'full'`         | a page of its own, or a box beside other content                         |
| `showRoomTabs`           | boolean                 | `false`          | let the reader switch between the rooms they may read                    |
| `unlisted`               | boolean                 | `false`          | `room` may be an unlisted room (a call's chat): asked for by name        |
| `roomNote`               | string                  | `null`           | a host's line about its room, shown until the reader picks another       |
| `files`                  | boolean                 | `true`           | offer members "Attach file"; `false` where uploads are refused           |
| `voice`                  | boolean                 | `true`           | offer members the microphone; `false`: voice messages are played only    |
| `guestPrompt`            | React node              | `null`           | shown to a guest instead of the composer (e.g. a login offer)            |
| `emptyText`              | string                  | `null`           | said inside the list once loaded with no message (an ended call)         |
| `readOnlyNote`           | string                  | `null`           | the host's words where the reader cannot write, for the general line     |
| `--chat-list-max-height` | CSS custom property     | `60vh` / `18rem` | cap of the message list; `none` lets it fill a container of fixed height |
| account                  | from `SessionProvider`  | —                | who is signed in (`client/src/session`); a guest if no                   |

### Which room opens

A host never assumes a room (decided 2026-11-04): **`<RoomPanel room>`** (`chat/RoomPanel.jsx`,
same inputs as `ChatPanel` plus `onRoom(slug)`) opens the room asked for while the reader may read
it, else the **first room of the reader's own list** (`GET /api/chat/rooms`, the order shown; so
"General" whenever they may see it). A room asked for that is not in that list gets the neutral
"This room isn't available." (`roomNote`), the same for a room closed to the reader (a Discord
step, members only) and for one that does not exist, so nothing tells the two apart. A reader with
no room gets "No rooms available." (`<NoRooms>`) instead of an error. The rule lives in
`useRoomToShow.js` (`roomToShow(asked, rooms)`), used by:

| Place                                       | Before                                         | Now                                                         |
| ------------------------------------------- | ---------------------------------------------- | ----------------------------------------------------------- |
| Chat page `/chat` (`pages/ChatPage.jsx`)    | no `?room=`: "general"; any `?room=` as given  | `RoomPanel`; a named room may be a call's chat (`unlisted`) |
| Embedded chat (`embed/EmbedChatPage.jsx`)   | same as the chat page                          | `RoomPanel`; `ready` and `unread` name the room shown       |
| Chat drawer and its compact chat            | remembered room, else the first (`roomToShow`) | unchanged rule; "No rooms available." instead of nothing    |
| Notification clicks (`notify/`)             | `/chat?room=<slug>`                            | unchanged link; the chat page applies the rule              |
| Links to `/chat` (drawer, home, start, nav) | the chat page's default "general"              | unchanged links; the reader's first room                    |

A call's chat (`calls/CallChat.jsx`) names its own unlisted room and has no fallback: it is that
call's room or nothing.

`index.js` also exports **`useChatRooms()`**: the rooms the current reader may read and who they
are in the chat (`{ info: { rooms, me }, error, reload }`), for a host's own room picker (the
site's chat drawer, docs/DESIGN.md). The panel itself uses the same hook. For the same picker
it exports the member's favourites: **`useFavourites()`** (`{ member, rooms, users,
isFavouriteUser, setRoom, setUser }`; one shared copy per page, so every place agrees),
**`groupRooms(rooms, favouriteSlugs)`** (favourites first, both groups in the rooms' own order)
and **`<RoomStar room>`** (the star; renders nothing for guests). For direct messages it exports
**`<DirectPanel keyId privateKey variant>`** (the conversation list or one conversation; the host
passes the member's unlocked key and shows the unlock step while there is none) and
**`<MenuButton items label buttonLabel className>`** (the module's small keyboard menu: arrows,
Escape, Tab; an item with `confirm` asks first — the call stage uses it for its speaker menu) and
**`useNewMessageCount(room, counting)`** (messages that arrived in a room while counting — a
collapsed call chat, whose unlisted room is not in the unread counters),
**`useRoomGlimpse()`** (the Community box, below),
**`onDirectRequest(callback)`** (a name menu asked for a conversation: the host brings its Direct
tab forward) and **`onReconnect(listener)`** (the one connection is open again after a drop: the
site's update notice asks then whether the server was updated, docs/DEPLOYMENT.md, "Updating"). The module encrypts and decrypts with `shared/crypto.js`, the only other outside
import it is allowed.

Its second entry, `client/src/chat/events.js`, exports **`usePersonalEvents(handler)`** (the signed-in
member's own live events on the one connection: the site's call reminders, `callReminder`,
docs/CALLS.md, a new device asking for the key, the notifications, a poll that changed). It is a leaf
of its own, decided 2026-12-16: `polls/usePolls.js` needs the hook, and the chat's screens show poll
cards, so the hook behind `index.js` made an import cycle (chat, poll card, poll hook, chat).

The module uses nothing else from the page around it. From outside its folder it imports only React,
the shared chat rules (`@seasonal-entertainment/shared/chatRules.js`), the account context
(`client/src/session/SessionContext.jsx`), the site's API client (`client/src/api/http.js`) and the
site's stroke icons (`client/src/app/icons.jsx`, a leaf file without imports; since 2026-10-18, so
the stars and bells match the rest of the site) and the never-throwing browser storage
(`client/src/app/storage.js`, also a leaf file; since 2026-10-21, for the safety numbers' per-device
marks) and the embed state (`client/src/embed/embedAuth.js`, which imports only that storage; since
2026-10-23, so a file in the chat on another site loads through its short-lived link,
`useFileLinks.js`) and the Discord ladders' names (`@seasonal-entertainment/shared/discordLadders.js`,
since 2026-11-04, for the step badge) and, for polls in a room (docs/POLLS.md; since 2026-11-11),
a poll's card (`client/src/polls/ChatPollCard.jsx`) and the poll form
(`client/src/polls/PollForm.jsx`), which use only the chat's `events.js` in return, and a member
profile's address (`client/src/profiles/profilePath.js`, a leaf file; since 2026-11-11, for "View
profile" in a name's menu and the member search; docs/AUTH.md, "Member profiles") and the kit's
`Figure` (`@seasonal/kit/react`; since 2026-12-07, for the sender's figure bust) and two small
helpers that import only React (since 2026-12-13): a name that wraps at "_", "." or "-"
(`client/src/components/Breakable.jsx`) and, from the kit (`@seasonal/kit/react`, allowed as for the
figure), the kit's `useWholeItems`, which hides the list entries that do not fit whole (for a game
strip's messages);
`client/src/chat/chatModule.test.js` fails on any other import, and on any page
importing a file of the module other than `index.js` and `events.js`.

- **Styles** sit under one root class, `.se-chat` (`ChatPanel.css`, `ChatPanelVariants.css`,
  `ChatMessage.css`, `ChatPicker.css`), with the module's own buttons and notices. Colours and
  spacing come from the site's tokens (`--color-text`, `--space-1`, … in
  `client/src/styles/tokens.css`) only, with no hard-coded fallback colours: a panel is shown on
  this site's own pages and in its embed, which load the tokens (decided 2026-12-09).
- **One connection per page** (`connection.js`): however many panels a page shows, they share one
  WebSocket; each room is subscribed once, and every pushed event names its room, so each panel
  receives only its own. The socket reconnects after a drop and closes right after the render
  in which the last panel left (a panel that comes straight back, as under React's StrictMode,
  reuses it).
- **Connection limits** (security check 2026-10-22; site settings since 2026-10-23, the env
  values below are their defaults, docs/SETTINGS.md): at most 5 open connections per member
  account, counting every tab, the chat drawer and chats embedded on other sites together, and
  at most 20 per address for guests without an account (`CHAT_MAX_CONNECTIONS_PER_MEMBER`,
  `CHAT_MAX_GUEST_CONNECTIONS_PER_IP`). The address is the one our own proxies forwarded
  (`TRUST_PROXY` hops, as for the rate limits). One more is accepted and closed at once with
  close code 4008 (`server/src/chat/socket.js`), so the browser can tell it from a network drop;
  the close reason is the limit that applies now (a site setting), never a number the page
  carries. The page then shows "You have the chat open in too many windows (at most N). Close
  one and try again." in the chat area (`ConnectionLimitNotice.jsx`; N from the reason). It does not retry in a loop: it
  tries again when the reader presses "Try again", or when another tab of the same browser
  closes its connection (a `BroadcastChannel` message). Tests: `server/test/chatLimits.test.js`,
  `client/src/chat/connectionLimit.test.jsx`.
- **Account changes** (login, logout, switching account) while a panel stays on the page: the
  server knows a socket's reader only from the session cookie at connect time, so the panel
  tells the connection the new account (`connectAs`), which drops the old socket and opens a
  new one that subscribes every room again; the rooms and the messages are loaded again for
  the new reader. Without this, a panel opened as a guest kept a guest's connection after
  logging in (no live events from members-only rooms).
- **Nothing is lost while a connection (re)opens** (SE-NIGHT-2 part 1): a message stored after
  the panel's load but before the server has confirmed the new socket's subscription is neither
  in the load nor pushed. So on every `subscribed` the panel fetches what it missed
  (`GET /api/chat/rooms/<room>/messages?after=<newest id it has>`, same read rule as the plain
  load), and a load or catch-up is merged by id into what was pushed meanwhile instead of
  replacing it.
- **The composer** writes one message at a time: optional text plus at most one attachment. A
  sticker or GIF from the picker is shown small above the field with an ×; Send sends both
  together (`{ body, attachment }` to `POST /api/chat/rooms/<room>/messages`). Members also
  get **Attach file** (images and PDFs): the file is uploaded first (`POST /api/chat/uploads`)
  and then sent like any attachment; uploaded files are fetched only through the access-checked
  `/api/chat/files/...` (ARCHITECTURE.md, "Chat").
- **Sending**: the text stays in the field until the server has answered (a refused message is
  not lost), then the field clears. The live connection often delivers the sender's own message
  before that answer: it is listed once, since the list keeps one entry per message id
  (`applyEvent`, `mergeMessages` in `useChatRoom.js`). For that moment the same text is both in
  the list and in the field, so a test looking for a just-sent message looks inside the message
  list (`client/src/chat/chatPanel.test.jsx`).
- **The message list** (`MessageList.jsx`, `useScrollPin.js`) opens at the newest message and
  stays pinned to it while the reader is at or near the bottom (48 px), also when an image, a
  preview card or a decrypted file makes any message grow (every message is watched, not only
  the newest; 2026-10-22). Only scrolling up unpins: the list's own jumps go down, and their
  scroll events may arrive after the content grew further. A reader who scrolled up is not
  moved and gets a "New messages" button that scrolls down; while it shows it has its own place
  between the list and the message field, so it covers no message. A room switch starts at the
  newest message again. The same in both variants and in direct messages
  (`client/src/chat/scrollPin.test.jsx`).
- **Layout**: a panel is a column that fills the height its container gives it; the message list
  takes the room left and the composer stays at the bottom. `full` fills its container (the
  `/chat` page's main column), with room tabs as a column on the left (a row below 600px).
  `compact` caps its list at 18rem unless the host sets `--chat-list-max-height`, and draws the
  composer as one row: a single-line field and icon buttons, their texts kept as accessible
  names (docs/DESIGN.md, "Compact chat composer").
- **No page paths or layout assumptions** inside the module: it calls the API and the WebSocket on
  the page's own origin (`/api/chat/...`, `/ws/chat`, `/media/...`) and fits the width it is given.
- **Test-only page** `/test/chat-panels` (two compact panels side by side) is routed by the Vite
  dev server only; production builds leave it out (`import.meta.env.DEV`).

## Message actions

Every message — in a room (the `/chat` page, the drawer, a call's chat) and in a private
conversation — has a **"…"** button at its top right (`MessageMenu.jsx`; shown on hover and
keyboard focus, always on touch screens). It opens a keyboard-operable menu (`MenuButton.jsx`:
Enter, Space or ArrowDown open it, arrows move, Escape closes) with the same actions, permissions
and server routes as the former row of links under each message (2026-10-18, SE-CALLS-3):
**Report** for everyone (in a private conversation: the partner's readable messages); for
moderators also **Hide** and **Ban** (both ask first in the menu), **Mute 10 min / 1 h / 24 h**,
**Remove file**, **Remove preview**, and in a room **Pin** or **Unpin** ("Pinned messages" below).

## Pinned messages

Decided 2026-12-07. Pins belong to a room: everyone who may read the room sees them.

- **Who pins**: the room's moderators, organisers and admins with 2FA (the same
  `allow('organiser')` as hiding), with **Pin** / **Unpin** in a message's "…" menu. Several messages may be pinned
  per room, one pin per message; unpinning is always possible. Both are audited (`chat.pin`,
  `chat.unpin`). Rooms only: no pins in direct messages, no personal bookmarks.
- **Server** (`server/src/chat/pins.js`, table `chat_pins`: message, room, who pinned, when):
  `POST /api/chat/messages/<id>/pin` and `/unpin`; `GET /api/chat/rooms/<slug>/pins` lists the
  pins, the newest pin first, each with its message as the room list renders it (404 for a room
  the reader may not read, as for its messages). A hidden message cannot be pinned, and hiding
  one unpins it in the same write. A message deleted for any other reason (its account, its
  room) takes its pin along (cascade). Every room message carries `pinned`.
- **Live**: the room's readers hear `pinned` (with the pin) and `unpinned` (with the message id)
  on the chat socket; a hidden message's pin also goes with `unpinned`.
- **Retention**: a pinned message is kept past the chat retention, with its uploaded file and
  link preview, for as long as it is pinned; once unpinned the normal retention applies again
  (deleted at the next run if older). The privacy page says so.
- **The pin bar** (`client/src/chat/PinBar.jsx`, `usePins.js`, `ChatPins.css`): a slim bar over
  an opened room's messages while it has pins: the current pin's sender and the start of its
  text in at most two lines, "n of m", and previous / next arrows (they go round). Activating it jumps to
  the message. A pinned message shows a small pin mark beside its time (no extra height).
- **Jumping** (`useMessageJump.js`): a message already in the list is scrolled into view and
  outlined; an older one loads the page around it
  (`GET /api/chat/rooms/<slug>/messages?around=<id>`: up to 50 before and 50 after, `newest` when it reaches the room's newest message; 404 when this
  reader may not see that message in that room). While that page is not the newest, new messages
  are not added to it and **Back to latest** (in place of "New messages") loads the newest again;
  sending a message does too. Edits pushed meanwhile (hidden, previews, files, pins) still apply.
- **Where the bar shows**: the site's own chat (the `/chat` page, the drawer, a call's chat).
  Never in the low form. In the chat embedded in a game (`/embed/chat`) the frame cannot tell a
  docked chat from an opened chat window itself, so the host says it: the kit's chat frame sends
  `{ source: 'seasonal-chat-host', type: 'view', view: 'open' | 'strip' }` (decided 2026-12-07,
  docs/EMBED.md). The bar shows only while the last `view` is `open`; `strip`, or no message at
  all, shows no pin bar and asks for no pins (`pins={opened}` in `EmbedChatPage.jsx`). The pin
  mark in its list stays inline.

## Player figure beside the name

Decided 2026-12-07: a member's player figure (docs/AUTH.md, "Member profiles") shows as a small
bust before their name in room messages, direct messages and the compact in-game list
(`client/src/chat/AuthorFigure.jsx`): one line high (`1lh`; browsers without it, older than
Chrome 109, Firefox 120 or Safari 16.4, keep the `1.2em` set before it, decided 2026-12-08), so
no line grows taller, and
decorative (empty alt text, hidden from screen readers: the name says who it is). A room message
carries `authorFigure`, the saved code joined from the author's profile as it is now, or `null`,
when the client draws the account's random figure from `authorId`; a direct conversation's
partner carries `figure`, one's own comes from the session. Guests and the site's own messages
have none. The kit (`@seasonal/kit`) draws every figure. Tests:
`client/src/chat/chatFigure.test.jsx`, `server/test/profileFigure.test.js`.

## Staff badges

In a room (decided 2026-11-01), an admin's message shows the name in the admin colour with an
**Admin** badge, an organiser's in the organiser colour with an **Organiser** badge, beside the
existing **Guest** and **Site** badges (`client/src/chat/ChatMessage.jsx`). The colours are the
ETH and POL coin tokens (`client/src/styles/tokens.css`, a light and a dark value each), far
from the four season colours (`client/src/chat/ChatMessage.css`).

- **The role is the server's**: every message carries `authorRole` (`'admin'`, `'organiser'` or
  `null`), joined from the author's account as it is **now** (`server/src/chat/messages.js`). A
  former organiser's old messages lose the badge; nothing a client sends can set it.
- **Room messages only**: direct messages carry no role.

## Discord steps

A member's Discord steps show next to their name (decided 2026-11-02: **variant C** of the
design probe, `reports/discord-design/variant-c-*.png`). Steps and how they are read:
docs/AUTH.md, "Discord: steps and the daily read".

- **The badge** (`client/src/chat/StepBadge.jsx`): the member's up to three steps (the highest
  Holder, Farmer and Investor step), as icons in **one outlined badge** after the name and after
  the Admin / Organiser badge, set apart from it. One tooltip names every step ("Golden · Farmer
  Silver · Level 2"). It opens on hover and keyboard focus, and on a **tap**: the badge is a
  button, so touch screens can open it too, and a full 44 px touch target around its small frame
  (negative margins keep the line's height).
- **Icons**: the one an admin uploaded, or a **neutral placeholder** until then: the ladder's
  shape (Holder round, Farmer square, Investor a diamond) with the step's initials ("UD" for
  Ultimate-Dragon Whale, "4" for Level 4). They use neutral surfaces and borders, never a token
  colour (docs/DESIGN.md).
- **Full names**: the name menu shows them above its items (`NameMenu.jsx`, MenuButton's
  `header`), and so does the account page (`StepList`, `client/src/discord/DiscordSection.jsx`).
  The member search shows the badge's look without its button (`StepMarks`: an option may hold
  nothing to operate).
- **From the server only**: every room message carries `authorSteps` (`[{ ladder, name, icon }]`,
  `server/src/chat/authorSteps.js`), computed from the author's account as it is now, like the
  staff badge's role. Each member search result carries `steps`. Nothing a client sends can set
  them. A guest's message, the site's own and an author without steps carry none.
- Tests: `server/test/discordRooms.test.js`, `client/src/chat/stepBadge.test.jsx`,
  `client/e2e/discord.spec.js`.

## Rooms for Discord steps

Some rooms are open only from a chosen Discord step on (decided 2026-11-02; steps:
docs/AUTH.md, "Discord: steps"). An admin sets this per room, on top of its read and write
levels.

- **The rule** (`room_step_rules`, `server/src/discord/schema.js`): at most one step per ladder;
  the room lets in anyone who has, in **any one** of those ladders, that step or a higher one
  ("Holder ≥ Golden, or Farmer ≥ Farmer Silver"). Higher means the order the admins set now:
  reordering the steps moves the rule along. A room without a rule is open as before. A step a
  room names cannot be removed (the database refuses it, `ON DELETE RESTRICT`): removing it must
  never open the room.
- **Reading and writing alike** follow the rule (`canRead` in `server/src/chat/viewer.js`; one
  rule set for HTTP and the WebSocket; writing always comes after reading). **Staff always pass.**
  Guests have no steps; neither does an account whose Discord link needs a login again, or that
  is not on the Seasonal Tokens server.
- **Everywhere the chat decides access**: the room lists, history, sending, uploads, the files
  of its messages, mentions, the member search's room filter, unread counters, and the live
  socket: subscribing, and every push, re-check the viewer as they are now. The viewer's steps
  are computed when a room with a rule asks (`stepsOfUser`, `server/src/discord/steps.js`).
- **When steps drop** (the daily read, a login, linking or unlinking), the member's open sockets
  leave every room now closed to them at once (`recheckRooms` in `server/src/chat/hub.js`, through
  `chat.sessions.stepsChanged`), each told `not_allowed` for that room, and their pages hear
  `access` to reload their room lists (`useChatRooms.js`).
- **When an admin changes who may read** (a room saved in Admin → Chat, with its rule; in Admin
  → Discord steps a step added, edited (its role id), reordered or removed), every open socket
  does the same re-check at once (`recheckAllRooms`, through `chat.sessions.stepRulesChanged`
  and the room editor): rooms lost leave with `not_allowed`, and every page hears `access`, so
  rooms gained appear in the reloaded list (decided 2026-11-04).
- **Set** in Admin → Chat, per room: one choice per ladder, "Holder ≥ Golden" or not needed
  (`client/src/admin/RoomStepRule.jsx`; `stepIds` on `/api/admin/chat/rooms`, at most one per
  ladder, existing steps only). A room for steps cannot be written by guests.
- Tests: `server/test/discordRooms.test.js`, `server/test/discordRoomsRecheck.test.js`,
  `client/src/admin/adminDiscord.test.jsx`, `client/e2e/discord.spec.js`.

## Accounts without a password

An account made with Discord has no password to seal its private key with (docs/AUTH.md,
"Discord: accounts without a password"; direction decided 2026-10-17 for passwordless logins).

- **Before the first private message** it has no key pair. Where a password account would see
  "Unlock private messages", it gets a plain choice (`client/src/keys/PasswordlessKeys.jsx`):
  - **Save a recovery code**: a key pair is made in the browser and sealed with a new recovery
    code alone. `POST /api/keys` carries the recovery seal along (`recovery: { salt, sealed }`),
    stored in the same transaction; the stored sealed key is that same recovery seal. The code
    is shown once, in the recovery dialog (`RecoveryOffer.jsx`, with no way to skip it).
  - **Set a password**: as on the account page (`POST /api/auth/password/first`). The key pair is
    then made and sealed for it as at a registration, and the recovery code offered.
  - One is enough; the other can be added later on the account page. Both need the fresh Discord
    login the server asks for instead of a password.
- **On another device** (or after a logout): the recovery code opens the key (nothing to re-seal
  without a password), or **Confirm on another device** hands it over, or **Start over** makes a
  new pair with a new recovery code.
- **A password set later** seals the key that is open on that device in the same request. A
  device without it open leaves the stored seal as it was; the recovery code opens it there and
  seals it for the password then (the usual "broken" path).
- Tests: `server/test/discordKeys.test.js`, `client/src/keys/passwordlessKeys.test.jsx`.

## Unread counters

Members (never guests: no account to keep read state) see how many messages they have not read,
in two colours (decided 2026-10-18): **blue** (winter) for room messages, **orange**
(summer), both with dark text (`--color-on-badge`; 7.0:1 and 5.3:1, WCAG AA).

- **Where**: two badges side by side on the floating chat button and the sidebar's "Chat" item
  (blue: all rooms; orange: all private messages); per room in the drawer's room picker and the
  full chat's room list; per conversation in the Direct list; the "Rooms" and "Direct" tabs carry
  their totals. A badge is hidden at 0 and shows "99+" above 99. Accessible names say both numbers,
  e.g. "Chat: 2 unread room messages, 3 unread private messages".
- **Read markers** (`chat_reads`, one table and one helper for rooms and conversations,
  `server/src/chat/readMarkers.js`): a room's unread messages are those after the member's marker
  in a room they may read, not their own, not hidden; before the first marker, only messages
  written after the account was created count. A conversation's are the partner's messages after
  the marker. Markers only move forward.
- **Reading**: a room panel (drawer or `/chat`) that shows the newest message — scrolled to the
  bottom, no "New messages" waiting — moves the marker (`POST /api/chat/rooms/<slug>/read`); an
  opened conversation does the same (`POST /api/chat/direct/<id>/read`).
- **Muting a room** (members): a bell (`RoomBell`, `aria-pressed`, label "Mute: <room>"; the bell
  icon when sounding, the bell with a slash when muted) beside each room in the full chat's room
  list and beside the drawer's room picker. A muted room stays
  readable as normal; its own count is shown dimmed and left out of the blue total. Stored per
  account on the server (`chat_room_mutes`, `PUT`/`DELETE /api/chat/rooms/<slug>/mute`), so it
  holds across reloads and devices; the member's other sockets hear "muted" and recount.
- **One store** (`client/src/chat/unread.js`, `useUnread()`): all counts come from one request,
  `GET /api/chat/unread`; no badge fetches on its own. The server pushes "activity" to every
  account socket that may read a room when a message arrives or is hidden there, and "read" to all
  of a member's sockets when they read, so the counts stay live and the same in every tab.

## Favourites

Members (never guests) keep favourite **rooms** and favourite **members**, stored on the server
per account (`chat_favourite_rooms`, `chat_favourite_users`; deleted with either account).

- **Rooms**: a star beside each room in the full chat's room list and beside the drawer's room
  picker (`aria-pressed`, label "Favourite: <room>"; an outline star when off, a filled autumn
  star when on). Favourite rooms come first under a
  "Favourites" heading (in the picker: a "Favourites" group of the listbox), then the rest; the
  keyboard moves through both as one list. Rooms keep their colour mark by their place among all
  rooms. Only rooms the member may read can be favourites, and a favourite the member can no
  longer read (role or room change) is left out.
- **Members**: in every message, another member's name is a button opening a small menu ("Send
  private message", "Add to favourites" / "Remove from favourites"; Enter, Space or ArrowDown
  open it on the first item, arrows move, Escape closes and returns to the name). The same star
  as for rooms (`UserStar`; every star and bell is one `ToggleButton` with the site's stroke
  icons, `client/src/app/icons.jsx`, docs/DESIGN.md "Icons") sits beside each conversation in
  the Direct list and each "Find a member" result (there in a column beside the listbox, since a
  button inside an option could not be operated); all of them change the same favourites, and
  favourite partners stay listed first. Guests' names and one's own name stay
  plain text, and guests see no menus or stars. Messages carry the author's account id
  (`authorId`, `null` for guests) for this.
- **API** (`server/src/chat/favouriteRoutes.js`, members only): `GET /api/chat/favourites` →
  `{ rooms: [slug], users: [{ id, username, online }] }` (online: see "Online status");
  `PUT`/`DELETE /api/chat/favourites/rooms/<slug>` and `/users/<id>`. The account always comes
  from the session, so nobody can read or change another member's favourites. A guest is not an
  account and so cannot be a favourite; neither can oneself.

## Keys and the recovery code

Direct messages between members are end-to-end encrypted; every member has an **X25519 key pair**
(`crypto_box_keypair`), made **in the browser** at registration or at the first login after keys
were introduced (`client/src/keys/`, server `server/src/keys/`, `/api/keys`).

- **Stored on the server**: the public key with a key id and its creation time (`user_keys`, a
  history: a new pair gets a new id, old ones stay so old messages still name their key), and the
  private key **only sealed** (`user_secret_keys`): `crypto_secretbox_easy` with the wrapping key
  derived from the password (docs/AUTH.md, "Login key split"), fresh random nonce. The server can
  open nothing; it checks only the shapes (a sealed key is always 72 bytes).
- **Proof of the password**: every change to the keys — creating the first pair (`POST
/api/keys`), replacing it (`POST /api/keys/replace`), re-sealing it (`PUT /api/keys/sealed`),
  setting or removing the recovery seal (`PUT`/`DELETE /api/keys/recovery`, since 2026-10-18) —
  needs the current password's auth key (failed tries limited per account), so a taken-over
  session alone can neither swap the keys others encrypt to nor take away a member's way back
  in.
  `POST /api/keys/check` answers whether a password is right at all: when the sealed key does not
  open, the browser asks it first, so a typo is never mistaken for a lost key.
- **Recovery code — optional** (decided 2026-10-17). Right after a key pair is made, a dialog
  offers it: **Create recovery code** — 30 characters in 6 groups of 5 from an alphabet without
  look-alikes (about 148.6 bits), shown once with **Copy** and the required checkbox "I have saved my
  recovery code"; the private key is additionally sealed with `crypto_pwhash(code, its own
salt)` and that seal stored (`PUT /api/keys/recovery`) — the code itself never leaves the
  browser. Or **Skip**, with the warning "Without a recovery code, your private messages are lost
  if you forget your password."; nothing is stored and it is not asked again automatically. The
  account page ("Private messages") offers **Create recovery code** when there is none, **Create a
  new recovery code** (the old one stops working) and **Remove recovery code**; all of them need
  the key unlocked on that device and the current password (typed there; the offer right after a
  new key pair reuses the auth key of the flow that made it, kept in memory only until the offer
  closes).
- **Unlocked on a device**: a non-extractable Web Crypto AES-GCM key in IndexedDB wraps a local
  copy of the private key (`client/src/keys/deviceKey.js`), so the device stays unlocked across
  reloads and tabs until **logout, which deletes the copy and that key**. Nothing goes to
  `localStorage`. Without it (new device, after logout) the account page — and the Direct tab —
  shows **Unlock private messages** (the password, its keys derived with the pre-login salt),
  or **Confirm on another device**, where a device that has the key unlocked hands it over
  (docs/AUTH.md, "Unlock on another device"). Rooms never need unlocking.
- **Password change**: the browser re-seals the same private key for the new password and sends
  it in the same request as the new verifier; the server stores both in one transaction.
- **When the sealed key no longer opens** (an admin reset the password; a forgotten password was
  reset): with a recovery seal, the recovery code opens it and it is sealed again for the current
  password (`PUT /api/keys/sealed`). Always offered too, and the only way without a recovery seal:
  **Start over without my old messages** — a new key pair (new key id), the recovery seal gone,
  old direct messages unreadable for this member, the recovery-code dialog offered again; the
  conversation partners see that the key changed.

## Direct messages

End-to-end encrypted messages between **members only** (decided 2026-10-17); guests can neither
open nor send them. Any member can write to any member.

- **Where**: "Send private message" in the name menu of another member's message; the chat
  drawer's **Direct** tab and the **Direct** tab of the full `/chat` page (members only; its
  address is `/chat?tab=direct`, so a reload or the way back from "Confirm with Discord" opens it
  again; `client/e2e/discordConfirm.spec.js`). The
  conversation list shows favourite members first (with an online mark), then the most recent
  conversations, each with its **unread count** (orange; see "Unread counters"). Without an
  unlocked key on the device, the Direct tab shows "Unlock private messages" (see "Keys and the
  recovery code").
- **Encryption** (in the browser, `shared/crypto.js`): message = `crypto_box_easy(JSON { text,
mediaItemId?, preview? }, nonce, recipientPublicKey, senderPrivateKey)`, a fresh random nonce each time.
  Either side opens it with the other's public key and its own private key. The server stores
  ciphertext, nonce, sender and recipient ids, both key ids and the time (`direct_messages`) and
  pushes each new message over the existing WebSocket to both members' open sockets (no
  subscription needed). It never sees the text.
- **What a message can hold (v1, decided 2026-10-18)**: text, emoji, and stickers/GIFs from the
  site's library (the library id travels inside the ciphertext; the browser loads the public
  library file, `GET /api/chat/media`, once per page and shares it with the picker:
  `client/src/chat/mediaLibrary.js`, SE-NIGHT-2 part 5), and a link preview card (below).
  The ciphertext may be up to 120,000 base64 characters (`CIPHERTEXT_MAX`), and
  `/api/chat/direct` takes bodies up to 160 kB (its own JSON parser, before the general 100 kB
  one), for the card's small image.
- **Link previews in direct messages** (decided 2026-10-22): while a member writes, their
  browser sends the first https link of the draft to `POST /api/chat/direct/preview { url }`, a
  moment after typing stops (`client/src/chat/useDirectLinkPreview.js`).
  - **The route** (`server/src/previews/directPreview.js`, members only) uses the room
    previews' fetcher (`fetchPreview.js`, `safeFetch`'s network guard). It answers the title,
    description, site name and an optional image re-encoded by the server: WebP at most 320px
    wide and 50 KB (lower quality, then narrower, else no image), as a data URL.
  - **It keeps nothing**: no cache row, no file, no database write, and no log line, not even
    the host of a failing link. Nothing records which account asked for which link: only the
    per-account rate-limit counter (`linkPreviews.perUser`, plus the site-wide `overall`).
  - **The card**: the writer sees it in the composer above the field and can remove it (×,
    "Remove link preview"); then no card is sent for that link. One card per message, the
    first link's. It travels inside the encrypted message (`preview` in the payload), so the
    server sees only ciphertext.
  - **The recipient's browser never contacts the linked site**: it shows a card only as the
    sender's browser makes it (`safePreview`): an https link, plain text, and an image only as
    inline `data:image/webp;base64` (anything else is dropped). Clicking the link is the
    reader's own choice.
  - **Account setting** "Link previews in direct messages" (account page, Privacy; on by
    default; `users.dm_link_previews`, `PUT /api/auth/privacy { dmLinkPreviews }`). Off, the
    browser makes no preview request at all; the route refuses one too (`403 previews_off`).
    The "Link previews in direct messages" setting (default: `LINK_PREVIEWS`) switches the
    route off.
  - Tests: `server/test/directPreview.test.js`, `client/src/chat/directLinkPreview.test.jsx`,
    `client/src/components/privacySettings.test.jsx`.
- **Files in direct messages** (decided 2026-10-22): members attach a file with the composer's
  usual **Attach file** (`ComposerUpload.jsx`), of any type, under the room uploads' limits:
  at most 10 MB per file, one daily quota of 50 MB together with room uploads (both site
  settings, docs/SETTINGS.md; "Files in direct messages" off hides the button), 10 uploads a
  minute.
  - **Encrypted in the sender's browser** (`client/src/chat/directFile.js`): a fresh random
    key per file, `crypto_secretstream_xchacha20poly1305` in 64 KB chunks
    (`encryptFile` in `shared/crypto.js`; every chunk authenticated, the last one tagged final).
  - **Only ciphertext reaches the server**: `POST /api/chat/direct/:id/files` (raw body, no
    name in the address). It is stored under a generated name in `MEDIA_DIR/direct/`, never
    public (`server/src/directFiles/`). The file's key, name, type and size travel only inside
    the encrypted message (`file` in the payload). The message names the upload's id
    (`fileId`), so the server can link the two for access and clean-up. Only the uploader's own
    upload for that partner, sent once.
  - **Served to the two members only**: `GET /api/chat/direct/files/:fileId` (a pending upload
    to its uploader only; anyone else gets 404, as for an unknown file). Always as
    `application/octet-stream`, a download, `no-store`, sandboxed.
  - **The recipient's browser downloads and decrypts** (`DirectFile.jsx`). **Safety rule**: only
    PNG, JPEG, GIF and WebP, recognised by their first bytes after decryption (`rasterType`),
    are shown inline, as an object URL in an `img` element. The name and type the sender stated
    do not count. Everything else, SVG and HTML included, is only offered as a download, always
    as plain data.
  - **No server-side thumbnails or content checks**: the server cannot see the content. It
    enforces size and participant access only.
  - **Deletion**: a file lives as long as its message. When the message goes (retention), the
    retention job deletes the row and the file on disk; when an account is deleted, its direct
    files and its partners' go at once, rows and files (docs/AUTH.md, "Deleting an account").
    The retention job also removes any file in `direct/` that no row names. Direct messages have
    no delete action of their own.
  - Tests: `server/test/directFiles.test.js`, `client/src/chat/directFiles.test.jsx`,
    `shared/crypto.test.js`.
- **Rules** (`server/src/chat/directRoutes.js`): the same mute/ban and the same per-sender rate
  limit as room messages (one shared limiter); a locked account has no session. The partner must
  have a key; both key ids must be the current ones, else `409 key_changed` with the partner's
  current key, and the browser encrypts once more. A member reaches only their own conversations;
  moderators and admins have no access (see "Reporting a direct message").
- **Key changes**: when the partner's key id changes (they started over), the conversation shows
  "<name>'s security key changed" at that point; messages made for an earlier key of one's own
  say they cannot be read.
- **Older messages** (SE-NIGHT-2 part 4): a conversation opens with its newest 100 messages.
  Reaching the top, or **Load older messages** there, loads the 100 before the oldest shown
  (`GET /api/chat/direct/:id?before=<id>`, oldest first within the page, with `more` telling
  whether older ones remain and the public keys that page's messages name). They are decrypted
  in the browser like the rest, key-change notices included, and the reader stays on the
  message they were looking at (`client/src/chat/useOlderOnTop.js`). Pages are merged by id
  (`mergeMessages`, shared with the rooms), so a live reload of the newest page keeps them. Only
  the two members of a conversation can page through it, as with the newest page.
- **Retention**: direct messages follow the same `CHAT_RETENTION_DAYS` as room messages.
- **A deleted account** takes every conversation it was in along at once, for the partner too
  (decided 2026-11-01; docs/AUTH.md, "Deleting an account"), and with it the partner's read mark
  of it.
- **Safety numbers** (decided 2026-10-21): the server hands out the public keys, so a
  compromised server could give a member a key of its own instead of the partner's and read
  what is then sent (an active attack). Two members detect that by comparing their safety
  number outside the site.
  - **Where**: a conversation's "…" in its header → "Verify safety number"
    (`SafetyNumberDialog.jsx`), with a plain-English explanation of what to do with it.
  - **The number**: both public keys (one's own from the private key, the partner's current
    one) sorted, joined and hashed with BLAKE2b (`crypto_generichash`, 64 bytes); each 5-byte
    slice gives one group of 5 digits, 12 groups (`safetyNumber` in `shared/crypto.js`). Both
    members see the same number; a new key on either side makes another one. Made in the
    browser; no server change.
  - **Verified** (marks kept on the server, decided 2026-12-27): "Mark as verified" adds the
    number to the member's marks, `{ [partnerId]: "12345 …" }`, one block per member. The
    browser seals it with libsodium's secretbox under a key derived from the member's private
    key (`sealSafetyMarks` in `shared/crypto.js`; the key is never sent) and the server keeps
    the sealed blob (`user_safety_marks`, at most 64,000 base64 characters; `GET` and `PUT
/api/keys/safety-marks`, the signed-in member's own only, 30 a minute per account,
    `rateLimits.safetyMarks`; the embedded chat's token reaches no `/keys` path). The server
    cannot open it and never sees who verified whom. When a conversation opens, the browser
    reads and opens the blob (`chat/safetyMarks.js`), so the marks hold on every device and
    after logging out and in; a change reads the blob again first, so a mark made on another
    device meanwhile is not lost. Nothing of the marks stays on the device: they live in memory
    while a conversation is open. A blob that does not open (changed, or sealed with an earlier
    private key) reads as no marks; "Start over" with a new key pair deletes the blob. Deleting
    the account deletes it. While the current number is the marked one, the header shows
    "Verified"; a mark that could not be saved says so.
  - **Trust on first use**: this browser remembers the partner's key id
    (`se.dm.seenKey.<me>.<partner>`, `chat/safetyStore.js`; per device). When a conversation opens with another key than last
    seen here, it shows "<name>'s security key changed — verify the safety number again" and
    the verified mark is removed. Sending is never blocked. The notices in the message list
    where the key changed carry the same words.

## Voice messages

Decided 2026-12-02: members (not guests) can record and send voice messages, in rooms and in
direct messages; admins can switch them off, rooms and direct messages separately, like files;
in the embedded chat (a game's low strip and every other embed) they can be played, not recorded;
retention, deletion with the account and backups are those of the other chat files. A recording
is never lost and reaching a limit is never an error (decided 2026-12-02). There is no second
upload system: a room's recording is a room upload, a direct message's an encrypted file.

- **Recording** (`client/src/chat/`: `VoiceButton.jsx`, `VoiceDraftPanel.jsx`, `voiceDraft.js`,
  `voiceRules.js`, `voiceLevel.js`): a 44 px microphone button showing "Voice message", named
  "Record a voice message" (its tooltip too), beside "Attach file". It asks for the microphone, records with `MediaRecorder` at 32 kbit/s (about 4 KB a
  second; Safari ignores the number) in `audio/webm;codecs=opus`, else `audio/mp4`, and shows a
  running timer with the time left, **Stop** and **Cancel**. After Stop the recording is played
  in the player, then **Send voice message** or **Discard**; Send sends the message with the
  text in the field. A refused or missing microphone says so beside the button and nothing else
  changes. Not offered to guests, where the browser has no recorder or no secure page, while the
  setting is off, or while the message already has an attachment (a message has one).
- **Level meter** (decided 2026-12-04; `voiceLevel.js`): while recording, a small horizontal bar
  beside the time shows how loud the input is, so the member sees that the microphone picks
  something up. One `AnalyserNode` on the recorder's own stream (no second microphone request),
  read about 18 times a second and smoothed (rises at once, falls slowly). The bar is hidden from
  screen readers, drawn in the chat's text colour on the field's background (the site's contrast
  in both themes), and moves in five steps for a member who prefers reduced motion. If the input
  stays near zero for 3 seconds, one line under it says "No sound is coming in. Check your
  microphone." (a polite live region: announced once, gone with the first sound); the recording
  is not stopped or changed. The reading and its audio context end wherever the recording ends
  (Stop, a limit, Cancel, the panel going away). A browser without Web Audio shows no meter. The
  embedded chat's low strip cannot record, so it has no meter either.
- **Composer buttons** (decided 2026-12-04): the emoji / stickers / GIFs button is the site's
  smiley icon alone (named and titled "Emoji, stickers, GIFs", "Emoji" for guests; the picker is
  unchanged), the voice button says "Voice message" (below 600 px it is the microphone icon, as
  before). On a wide panel the whole row stays on one line and no button's text wraps; on a
  narrow one whole buttons move to the next row. All stay 44 px.
- **Limits** (settings below): while recording, the time left shows next to the timer. One
  minute before the longest length, and at 90 % of the largest file, a warning appears (visible
  and in a polite live region for screen readers) and the recording goes on. At the longest
  length, or when the size comes within a margin of the file limit (64 KiB and three of the
  recorder's one-second pieces, `stopBytes`; the file is always accepted), the recording stops
  by itself and lands exactly as after Stop, ready to play, send or discard, with a note that the
  maximum was reached. It is never discarded or refused for its length or size.
- **Never lost**: the recording lives in `voiceDraft.js`, outside React, one draft per room or
  conversation. Closing the drawer or changing room mid-recording stops it whole and keeps it;
  coming back shows it. A failed send (network, quota, server) keeps it in the composer with the
  reason and a **Retry**; an upload that arrived is not made twice (after two failed deliveries
  it is uploaded afresh, since a pending upload expires). It goes only when the member chooses
  **Discard** or **Cancel**, or sends it. While any recording is unsent, leaving the page (reload,
  closing the tab) asks first (`beforeunload`).
- **Sending**: a room's recording is `POST /api/chat/uploads?voice=1&seconds=N` (raw body), then
  sent like any attachment. The server takes only a WebM or MP4 container (by its first bytes;
  `processVoice`) with no video track (its track list is read, `media/trackCheck.js`; a video
  sent as a voice message is refused with "This is not a voice recording."), only with
  `voice=1`, while "Voice messages in rooms" is on (independent of
  "File uploads in rooms"), keeps it as it is (no re-encoding) as kind `voice` with its length
  (`chat_uploads.duration_s`), and refuses a claimed length over the setting plus 2 seconds
  (`voice_too_long`; `voiceClaim.js`, the same setting the recorder stops at, so the two cannot
  disagree), a file over the largest file (413) and the daily quota (429). A direct message's
  recording is encrypted in the browser like any file (`POST /api/chat/direct/:id/files` with
  `?voice=1&seconds=N`): the server cannot see that it is audio, so the switch "Voice messages in
  direct messages" and the length check hold for whoever says `voice=1`, and the file limits for
  every file; the length, name and type travel again inside the encrypted message
  (`file.seconds`).
- **Playing** (`VoicePlayer.jsx`): a play / pause button, a position slider (arrow keys skip) and
  "position / length", all 44 px, one message playing at a time. The length is the recorder's (a
  WebM recording carries none). A room's file plays from `GET /api/chat/files/:id/audio` (range
  requests answered, so it can be skipped through; the usual access rule; sandboxed;
  `no-store`); a direct message's from an object URL of the decrypted bytes, and only when those
  bytes are a WebM or MP4 container (`audioType`), whatever the sender stated; otherwise it is
  the usual download. A recording the browser cannot play says so and offers a download. In the
  embedded chat the low strip's row says "[voice message]" and has a play button only (44 px
  wide, at least 24 px high, as high as the row where it is higher; in the 90 px strip the
  button stands centred and reaches 3 px over its row, `ChatLowVoice.css`, since the rows are
  fixed lines); the other embeds play in full. On another site the audio address is
  a short-lived link like an image's (`useFileLinks`). The page's Content-Security-Policy allows
  audio from this origin and from `blob:` (`media-src`, `securityHeaders.js`; found by the browser
  test: the unit tests and the development server know no policy). Notices (the home page's
  community box) say "[voice message]".
- **Moderation**: a room's voice message is a room attachment: members report it from its "…"
  menu, moderators play it (also while hidden, like other files) and use **Remove file**. A
  direct message's is reported through the existing path: the reporter's browser decrypts it and
  uploads its copy, which moderators download (audited).
- **Settings** (docs/SETTINGS.md): "Voice messages in rooms", "Voice messages in direct
  messages" (both default on) and "Longest voice message" (default 20 minutes, 1 to 60); the
  per-file limit (10 MB) and the daily quota (50 MB with the other uploads) are the existing
  ones. The recorder reads them from the session's public settings.
- **Tests**: `client/src/chat/voiceRecording.test.jsx` (recording, the limits, retry, leaving),
  `voiceLevel.test.js` and `voiceMeter.test.jsx` (the meter, the hint, the audio context's end,
  the two buttons),
  `voicePlaying.test.jsx`, `voiceDirect.test.jsx`, `client/src/embed/embedChatLow.test.jsx`,
  `server/test/voiceMessages.test.js`.

## @mentions

Typing `@` and a member's name in a room message mentions them (decided 2026-10-18). Rooms are not
end-to-end encrypted, so the server reads the names; direct messages are left out (one-to-one
anyway).

- **Which names count**: "@" and a username-shaped name (3–24 letters, digits, `_`, `-`, `.`),
  not inside a word or an email address; a full stop right after the name ends the sentence
  (`shared/chatRules.js`, `splitMentions` / `mentionedNames`, the same rule on both sides). A
  mention counts only for an existing member who may read that room and is not the sender; it is
  stored per message and member (`chat_mentions`, `server/src/chat/mentions.js`). Unknown names do
  nothing. Guests may type "@name" too: it notifies only if it resolves as above. Sender limits and
  rate limits apply unchanged.
- **For the mentioned member**: the message is highlighted for them; their room count shows an
  "@" marker; the blue dot on the chat button and the sidebar shows an "@" while any unread mention
  exists — **also in muted rooms** (decided 2026-10-18). Reading the message (the room's marker
  passing it) clears it. `GET /api/chat/unread` counts each room's unread mentions.
- **For everyone**: a resolved `@username` is a highlighted name chip; clicking it opens the
  existing name menu. Everything stays text: nothing in a message is ever HTML.
- **Suggestions**: in a room's composer, a member typing "@" and at least 2 more characters gets a
  list of members who may read that room (the member search with a room filter, "Finding a
  member"). Arrow keys move, Enter or Tab inserts "@username ", Escape closes the list. Guests get
  no suggestions.

## Finding a member

"Find a member" at the top of the Direct tab (drawer and `/chat`), members only: a combobox with a
listbox of up to 10 members. From 2 characters (debounced), usernames containing the text,
case-insensitively, names starting with it first, then by name. Arrow keys move, Enter opens the
conversation (or starts it), Escape closes the list. Members who have not set up private messages
(no key yet) are shown greyed, "Has not set up private messages yet", and cannot be chosen.

`GET /api/chat/members?q=<text>[&room=<slug>]` (`server/src/chat/memberRoutes.js`): members only,
its own rate limit per account (`rateLimits.memberSearch`, 60 a minute). Never the searcher,
locked accounts or members banned from the chat. With a room (the @mention suggestions), only
members who may read it, judged by the same rule as their own requests; the searcher must be able
to read it too. Each result is exactly `{ id, username, canReceive, online }`: never an email or
anything else.

## Online status

A member counts as online while they have the chat open (an open chat socket). The site shows it
beside favourite members, in the Direct list and conversation, and in "Find a member" results.

- **"Show when I'm online"** (account page, "Privacy"; decided 2026-10-18): a switch, **on** by
  default for new and existing accounts (`users.show_online`, `PUT /api/auth/privacy`, the
  member's own account only). Off, the member appears offline to everyone else everywhere: every
  presence the server hands out goes through one place (`hub.onlineUserIds()`), which leaves them
  out. Their own view of others does not change.
- **Live**: a change is pushed as "presence" to every member's open sockets; open lists (the
  favourites, the Direct list) reload their online marks at once, and an open conversation asks
  `GET /api/chat/direct/:id/online` for the partner's mark alone (never the messages, which
  reload only when a direct message arrives).
- There are no room online lists. The one count — the home page's Community box, "● N online"
  (2026-10-21) — uses the same place: only the number leaves the server, never who.

## Community box (home page)

The home page shows a glimpse of the public room "general" (decided 2026-10-21): "● N online" and
its newest 3 messages (name, short text, time), then "Open the chat".

- **Server**: `GET /api/chat/glimpse` (public): `{ online, room, messages }`. Messages only while
  "general" may be read by everyone, with no rule for Discord steps (`room` is then `"general"`, else `null` and no messages),
  never a hidden one, not even for moderators. Never another room, never direct messages. When
  the online count changes (a member connects or leaves, or shows or hides their status), the
  hub pushes `{ type: 'online', count }` to the readers of "general", and the current count to
  each socket as it subscribes there (`server/src/chat/hub.js`, `subscribe`). Without that, a
  member's own page could stay at "0 online": its own connection counted only after the page's
  GET was answered, and the push for it went out before that socket had subscribed (seen on the
  live site, 2026-11-01).
- **Client**: the module's **`useRoomGlimpse()`** (`index.js`): the glimpse, kept live on the one
  connection — a new message added (only while `room` is set), a hidden one or a deleted
  account's (`deleted`, docs/AUTH.md "Deleting an account") makes it ask again,
  a new count replaces the old. Once the connection has told a count, a later GET answer does not
  replace it (that answer was counted earlier). The box (`client/src/pages/CommunityCard.jsx`) shows text only:
  an attachment as `[image]` (stickers, pictures), `[GIF]` or `[file]`.
- **24-hour rule**: when the newest message is more than 24 hours old, the box shows only the
  count and "Open the chat".

## Notifications

Browser notifications while the site is open (decided 2026-10-22; `client/src/notify/`).

- **What**: a mention of the member in a room they can read ("<name> mentioned you in <room>:
  <first 80 characters>"), and a new direct message ("New message from <name>" only, never the
  message's text).
  - **The server** sends a personal `mention` event to each mentioned member's pages, with the
    author, the room and the first 80 characters (`server/src/chat/routes.js`; only members the
    mention counts for, who may read the room). The `direct` event now also names the sender
    (`senderName`); its message is ciphertext.
- **When**: only when no tab of the site is visible at that moment. Each tab notes its own
  visibility in browser storage, renewed while visible (`se.visibleTab.*`), so a closed tab's
  note fades within seconds. One notification per event across tabs: the first tab to claim the
  event shows it (`se.notified.*`, like the call notices), with the event as the notification's
  tag. Clicking it focuses the site and opens the room where it is shown (`/chat?room=<slug>`; a
  call's chat on its call page, `/calls/<id>`, `roomPagePath` in `shared/callRoom.js`, decided
  2026-11-04) or the conversation (`/chat?direct=<id>&name=<name>`).
- **Permission**: asked only when the member presses **Turn on notifications**, on the account
  page ("Notifications") or in the chat menu ("…" on the chat page and in the chat drawer);
  never on page load. When both switches are still off, allowing it turns both on. If the
  browser blocks notifications, the account page explains how to allow them in the browser
  (the chat menu leads there).
- **Account setting**: three switches, "When someone mentions me", "New direct messages" and
  "Weekly recap" (2026-10-23: "Weekly recap is out", opening its room; see "Weekly recap"),
  off until the member turns them on (`users.notify_mentions`, `notify_direct`,
  `notify_recap`; `PUT /api/auth/notifications`). "Turn on notifications" turns on the first
  two only.
- **Not while the site is closed**: with no tab of the site open these notifications do not
  come. The one exception is a web push when a call starts, its own switch (docs/CALLS.md,
  "Push when a call starts"; decided 2026-11-10).
- Tests: `client/src/notify/notifications.test.jsx`, `server/test/notifyEvents.test.js`.

## Reporting a direct message

Moderators and admins may see direct messages **only when the affected member releases them**
(decided 2026-10-17).

- **Report** on a message of the partner opens a dialog: a reason, the messages of the
  conversation up to the reported one (it is selected; earlier ones can be added), and the
  checkbox **"Share the selected messages with the moderators"**. Only when it is ticked does the
  reporter's browser send the selected messages — as it decrypted them — as copies with the
  report. Without the tick, moderators get only the reason and the fact that a private
  conversation was reported (`direct_reports`).
- **At most 20 reports waiting** per member (`OPEN_REPORTS_MAX`,
  `server/src/chat/directReportRoutes.js`, since 2026-11-04): a 21st before the moderators have
  reviewed one is refused (`429 too_many_open_reports`).
- **The server checks the ids**: the reported message and every shared one must be a message the
  reporter sent or received in that conversation; anything else refuses the whole report
  (`400 not_in_conversation`), nothing stored. The author and time of each copy come from the
  server, the text from the reporter (`direct_report_copies`).
- **Files of shared messages** (2026-10-22): when a shared message carries a file, the
  reporter's browser decrypts it, as it did the text, and uploads that copy
  (`POST /api/chat/direct/:id/reports/:reportId/files/:messageId?name=`). This works only for
  the reporter's own report and a shared message that has a file; once per reporter and message,
  whatever the report (`409 already_shared`; the browser then goes on, the moderators have the
  earlier copy), and never larger than the stored file (`413`). The copy is outside the upload
  quota, as the file was counted when it was sent; these two rules (since 2026-11-04) keep it from
  being a way around that quota.
  - **Stored** in `MEDIA_DIR/direct-reports/` (`direct_report_files`).
  - **For moderators**: offered only as "Download <name>", never shown
    (`GET /api/chat/direct-reports/:id/files/:messageId`, organisers and admins). Every
    download is audited (`chat.direct_report_file_view`).
  - **Deleted** with the report's copies.
- **Moderators** (organisers and admins with 2FA) find them in Admin → Chat, "Reported private
  conversations" (`GET /api/chat/direct-reports`). Shared copies are loaded only on request and
  labelled "Shared by the reporter from a private conversation — content as provided by the
  reporter"; every such view writes an audit entry (`chat.direct_report_view`), as do the report
  (`chat.direct_report`, with the number of copies, never their text) and the review
  (`chat.direct_report_review`).
- **Deletion**: shared copies are deleted 90 days after the report was marked reviewed (decided
  2026-10-18; the retention job, `server/src/chat/retention.js`). A report goes at once, with its
  copies and shared files, when the reporter's or the reported member's account is deleted.

## Weekly recap

Every Monday from 09:00 Vienna time the site posts a recap in **Announcements** (in General
when there is no such room), as itself (decided 2026-10-23; `server/src/recap/`). Its settings
(docs/SETTINGS.md, "Weekly recap"): on/off, the weekday, the hour (Vienna time, right on
daylight-saving days: `weekTime` in `shared/localWeek.js`) and the room, a choice of the rooms
everyone reads; only a week later than the last one posted is due, so moving the day or hour
never posts twice in one week.

- **The sender**: "Seasonal Entertainment", a message with no account and no guest behind it
  (`chat_messages.author_system`; no username can contain a space, so no account can take the
  name, and nobody can log in as it). The chat shows it with a **Site** badge and no name menu;
  only in these messages, paths on this site ("/calls/12") become links within the site
  (`MessageParts.jsx`).
- **What it says** (`recap/text.js`), facts only, no advice, dates in the site's format in
  UTC, labelled "UTC" (`UTC_ZONE`; decided 2026-11-11: one text for readers in every zone; the
  heading names the posting week's Monday, a date of the schedule's Vienna week):
  - each season token's price change over the past 7 days, from the first to the last price in
    the price bot's file (read-only; a token without data is left out, and without the price
    bot the whole part);
  - the next 7 days' events and calls, the same merged list as "Up next"
    (`shared/callEntries.js`), a canceled event marked;
  - the call recordings finished in the past 7 days, with links, and the archive
    (`/calls/recordings`);
  - last, "Information only — not financial advice." with the Disclaimer link.
- **Once per week** (`recap/job.js`): the job checks every minute, like the call jobs; the week
  it posted for is stored as a site setting (`recap.lastWeek`), so a restart never posts it
  again, and a server that was down at 09:00 posts it when it is back that week. A new site's
  first start counts the week begun as done: its first recap comes the next Monday.
- **Post recap now**: admins can post one at once from the admin chat page, to try it out
  (`POST /api/admin/recap`, audited `recap.post`). It does not count as the week's.
- **Notification**: members with "Weekly recap" on (off by default) who may read the recap's
  room (a rule for Discord steps may close it to some) get a personal `recap` event, shown as
  the browser notification "Weekly recap is out" (see "Notifications").
- Tests: `server/test/recap.test.js`, `client/src/chat/systemMessage.test.jsx`,
  `client/src/notify/notifications.test.jsx`, `client/src/admin/adminRecap.test.jsx`.

## Server: `mountChat()`

`server/src/chat/mount.js` mounts the whole chat area — rooms and messages, moderation, the
sticker/GIF library (`server/src/media/`), link previews (`server/src/previews/`), members' file
uploads (`server/src/uploads/`), the WebSocket hub and the retention job:

```js
const chat = mountChat({ app, api, db, config, sessionParser, previewNetwork, embedOrigins });
// chat.sessions.ended(sessionId)                 logout: close that session's sockets
// chat.sessions.accountChanged(userId, keepSid)  role, lock, password, 2FA: close the account's sockets
// chat.sessions.presenceChanged()                 someone showed or hid their online status
// chat.sessions.embedRevoked(which)              embed tokens ended: their sockets close
// chat.sessions.stepsChanged(userId)             a member's steps changed: their sockets
//                                                re-check their rooms
// chat.sessions.stepRulesChanged()               an admin changed the steps: every socket
//                                                re-checks its rooms
// chat.accounts.deleteData(userId)               an account's deletion, in its transaction: the
//                                                chat rows the schemas keep; returns
//                                                { files, messages }
// chat.accounts.afterCommit(removed)             after the commit: those files on disk, and
//                                                open pages told which messages went
// chat.notify.member(userId, event)              an event to every open page of a member
//                                                (call reminders); returns how many got it
// chat.system.post(slugs, body)                  the site's own message (weekly recap) in
//                                                the first room of `slugs` that exists
// chat.rooms.createUnlisted(room)               a room of another area (a call's chat), unlisted
// chat.rooms.close(id)                           that room becomes read-only for everyone
// chat.rooms.openToEveryone(id, guestWritable)   a team-only call's room (organisers' level)
//                                                becomes readable and writable by everyone
// chat.rooms.remove(id)                          that room deleted with everything in it, in the
//                                                caller's transaction (a call's deletion)
// chat.rooms.afterRemove(removed)                after the commit: its files, and pages on it told
// chat.rooms.find(id) / findBySlug(slug)          read a room
// chat.people.identify(req, res)                 who asks to join a call: an account, or a
//                                                guest with their chat identity
// chat.people.sanction(who)                      their mute or ban, if any
// chat.images.fetch / url                        the guarded image fetch and a media file's
//                                                public address (the event bot's images)
// chat.images.storeIcon(buffer) / remove(file)    an admin's icon into a 64 x 64 WebP, and its
//                                                removal (the Discord steps)
// chat.images.download(url, options, network)    the guarded fetch, raw: { ok, status, body }
//                                                or { ok: false, reason } (the steps' icon
//                                                from a link, discord/iconLink.js)
// chat.images.iconLimit                          { bytes, message }: the icon limit (256 KB)
//                                                and the upload's answer beyond it
// chat.images.storePicture(buffer)               a member's profile picture by the chat
//                                                images' rules, stored like them: { ok, stored }
//                                                or { ok: false, message } (profiles/routes.js)
// chat.images.pictureMaxBytes()                  the size setting now, its upload's limit
// chat.attach(httpServer)                        the WebSocket, once the server listens
// await chat.start()                             first-start rooms, the embedded games' rooms
//                                                where missing, media, retention job
```

**Unlisted and closed rooms** (2026-10-19, for calls, docs/CALLS.md): an unlisted room is left
out of the room lists (`GET /api/chat/rooms`, the drawer, the admin's room editor) and the
unread counters; `GET /api/chat/rooms?include=<slug>` adds it for a panel that shows it, when the
viewer may read it. A closed room keeps its messages (normal retention) but nobody may write in
it any more (`canWrite` is false, posting answers 403 `read_only`). A guest's chat identity
(`chat/guestIdentity.js`: a unique guest name kept in the session) is given on the first
message, report or call join.

`api` is the `/api` router after sessions, the current user and the 2FA gate; call `mountChat`
before the API's catch-all 404. The chat area is `server/src/chat/`, `media/`, `previews/`,
`uploads/` and `directFiles/`. Outside it only `mount.js` (and the table definitions the database
layer registers) may be imported; `server/test/chatBoundary.test.js` enforces it.

## Embedding

The chat runs as an iframe of `/embed/chat?room=<slug>&theme=<light|dark|auto>`: the compact
panel, for members with **Rooms | Direct** tabs, the room's rules, and a small postMessage API
(ready, unread, resize; visible, theme) with strict origin checks. Details and the snippet:
docs/EMBED.md.

- **On this site's own pages** (the games under the main domain; SE-NIGHT-2 part 6): the site's
  login cookie and device unlock, exactly as on the site. The embedded games have rooms of their
  own, `bingo`, `mini-games` and `cases`, made by the site while the game is switched on (guests read,
  members write; afterwards an ordinary room an admin edits; never deleted by switching the
  game off; docs/EMBED.md, "The embedded games' rooms"; decided 2026-11-04), and `race`, the
  first-start room "Seasonal Race" with its own rules, members read and write (its slug was
  `seasonal-race` until 2026-11-11, renamed once at the start).
- **On other sites an admin approved** (SE-NIGHT-2 follow-up, part A; owner decision
  2026-10-19): no cookie there. A login popup on this site hands the frame an embed token
  (docs/AUTH.md, "Embed tokens") and, unlocked with the password in the popup, the member's
  private key. Both stay in the frame's memory only. **Direct messages work there**: read and
  sent with that key, encrypted and decrypted in the frame as everywhere; the host page never
  sees a token, a key or a message text. Without the key (page reloaded, or the member left it
  locked), the Direct tab offers to unlock it in the popup again. Uploads, moderation and account
  actions are not available there.
- `frame-ancestors` for `/embed/*` is `'self'` plus exactly the approved sites; everything else
  keeps `'none'`. The API and WebSocket calls stay on this site's origin inside the frame, so no
  CORS opening is needed.
