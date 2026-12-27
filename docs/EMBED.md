# Embedding the chat

For integrating an entire standalone game, start with
[GAME-INTEGRATION.md](GAME-INTEGRATION.md). This document is the detailed chat contract.

The chat can be placed as an iframe of `/embed/chat` on:

- **this same site's pages**: the games, which live under the main domain (decided
  2026-10-17). Built in SE-NIGHT-2 part 6.
- **other sites an admin has approved** (owner decision 2026-10-19), with direct messages
  working there too. Built in the SE-NIGHT-2 follow-up, part A.

The call view inside a game, `/embed/call/<id>` and `/embed/call/shared` (the call shared with
the games), is a separate embed with its own rules (only this site's games frame it, listen only, its own `seasonal-call` messages): its contract is
[GAME-INTEGRATION.md, section 9](GAME-INTEGRATION.md#9-call-view-inside-a-game).

## The embed page

`/embed/chat?room=<slug>&theme=<light|dark|auto>` shows only the chat, compact, with no site
header, sidebar or footer (`client/src/embed/EmbedChatPage.jsx`): the room, and for members a
**Rooms | Direct** tab pair as in the chat drawer.

- **room**: a room's slug, e.g. `general` or `race`. Without it, the reader's first room
  (docs/CHAT.md, "Which room opens"; `general` whenever they may read it).
- **theme**: `light` or `dark` shows that theme in the frame without storing it; `auto`
  (default, also for any other value) follows the site's own rule: the visitor's stored choice,
  else the system setting.
- **Room rules apply unchanged**: a guest can read `general` but not `race` (members
  only); there the frame opens the guest's first room with "This room isn't available." (the same
  as for a room that does not exist); a reader with no room at all gets "No rooms available." instead.
- **After an update of the site** the frame shows "A new version of the chat is available." with
  a Reload button at its top, by the site's own rule (`client/src/app/UpdateNotice.jsx`;
  docs/DEPLOYMENT.md, "What visitors see"; since 2026-11-02). Reload reloads only the frame.
- **Low form** (decided 2026-11-28): in a frame under 120 px high, as in a game's 100 px docked
  strip, the chat is the newest two or three messages and the input
  ([GAME-INTEGRATION.md](GAME-INTEGRATION.md#9-call-view-inside-a-game), "The low forms").

### On this site's own pages

- **Login state**: the site's own. The frame is on the same site, so the session cookie applies
  as on any page, and private messages unlock with the device unlock (docs/CHAT.md) exactly as
  on the site. Logging in happens on the site's login page (link to
  `/login?next=<the game page>`); a frame that is already open shows the new state after it
  reloads.

### The embedded games' rooms

Each embedded game (docs/AUTH.md, "Embedded games") shows this site's chat through this same-site
embed, in a room of its own (decided 2026-11-04 for Bingo and Mini Games, 2026-11-11 for the race, 2026-11-21 for Cases; Bingo
uses one room of this site's chat as its chat, decided 2026-10-19):

| Game                  | Room slug    | Room name        | Embed URL inside the game                |
| --------------------- | ------------ | ---------------- | ---------------------------------------- |
| Seasonal Bingo Royale | `bingo`      | "Bingo"          | `/embed/chat?room=bingo&theme=auto`      |
| Seasonal Mini Games   | `mini-games` | "Mini Games"     | `/embed/chat?room=mini-games&theme=auto` |
| Seasonal Race         | `race`       | "Seasonal Race"  | `/embed/chat?room=race&theme=auto`       |
| Seasonal Cases        | `cases`      | "Seasonal Cases" | `/embed/chat?room=cases&theme=auto`      |

`theme` may also be `light` or `dark` ("The embed page" above).

- **Who creates them**: the site, at its start, while the game is switched on and no room has
  that slug (`ensureGameRooms` in `server/src/chat/seed.js`, keyed by the game's slug; the
  first-start rooms come first). Defaults: everyone reads (guests included), members write, not
  guest-writable, listed, the usual moderation.
- **The race's room is the first-start room "Seasonal Race"** (one race room, decided
  2026-11-11): seeded with the slug `race`, so its game finds it there and the start adds
  nothing. It keeps its own rules, members read and write (not the defaults above). A database
  from before has it as `seasonal-race`; the start renames that slug once to `race`
  (`migrateChat`, `server/src/chat/schema.js`), keeping its messages, rules and favourites.
- **After that they are ordinary rooms**: admins change their rules in the admin area like any
  room, and a later start never changes them again. Switching a game off never deletes its room
  or messages. A room an admin deleted, or gave another slug, comes back with the defaults on
  the next start while its game is on, as the game shows it (recorded choice, 2026-11-06).
- **Framing**: the game's pages are under `/games/<slug>/` on this site's own domain, so
  `frame-ancestors 'self'` lets them frame `/embed/chat` (`server/src/http/securityHeaders.js`);
  nothing to approve.

### On an approved other site

- **No cookie there**: browsers block or partition third-party cookies, so the frame does not
  rely on them. It shows **Log in**, which opens a small popup window **on this site**
  (`/embed-login?origin=<site>`, its address visible). There:
  - a visitor who is not logged in uses the normal login (2FA included), or registers from there:
    both return to the popup's own step, naming the site (`?next=` survives the switch from
    login to registration; `client/src/session/nextPage.js`); inside the popup these pages show
    no chat button;
  - a logged-in member sees a confirm step naming the site that asks;
  - the popup asks for the password, which opens the private key **in the popup** (the same
    derivation as everywhere, docs/AUTH.md); "Allow without private messages" skips that;
  - the popup gets an **embed token** for that site from the server and hands token, account and
    key to the frame that opened it (its opener, this same site), then closes.
- **The token** (docs/AUTH.md, "Embed tokens") is valid 12 hours, for one member and one site.
  The frame keeps it and the key **in memory only**: never in storage, since storage on another
  site is partitioned and must not outlive the page. Closing the page means logging in again next
  time. The token ends at once on **Log out** in the frame, a logout on the site, a password
  change (or anything else that moves the session epoch), a lock, or the site's removal from the
  list. The frame then forgets the account and the key on the spot and shows **Log in** again.
  It travels in the `X-Embed-Token` header and, for the chat socket, in the WebSocket protocol
  header; the site's Caddy leaves both out of its logs (`deploy/site/Caddyfile`, 2026-10-23).
- **What works there**: rooms and **direct messages**, read and write under the usual rules,
  emoji, stickers and GIFs, @mentions, favourites, unread counts, mutes and reporting.
- **What does not**: account, 2FA, key, moderation and admin actions (the server answers 403 to
  a token there). Files only where the site allows uploads (see "Files on other sites" below;
  otherwise no "Attach file", and uploaded images in members-only rooms do not show, since an
  image request cannot carry the token). Guests: see "Guests on other sites" below; where they
  may not write, they get **Log in to write** in place of the composer, the same popup as **Log
  in**.
- **Private messages locked** (the page was reloaded, or "Allow without private messages"):
  the Direct tab offers **Unlock in a login window**, the same popup. The password is never typed
  into the other site's page.

### Guests on other sites

Built 2026-10-23, behind switches: the "Other sites" settings "Guests can read on other sites"
(on) and "Guests can write on other sites" (off), and each approved site's own rule for each
(inherit / on / off, Admin → Embedding). A site's own "on" or "off" beats the global setting.

- **The frame names its site**: once its parent is verified (`/api/embed/check`, which also
  answers what guests may do there), a guest's requests carry `X-Embed-Origin` with that site
  (`client/src/embed/embedAuth.js`). The server checks the site is approved and its rules allow
  the request, and then treats it as a guest on the guest routes only: the session, reading
  rooms, writing and reporting in them (`server/src/embed/auth.js`); anything else is 403.
- **The guest name without a cookie**: the guest's first message there gets a name as on the
  site (the same rules), and the answer hands back a **guest token** in the `X-Embed-Guest`
  header (`server/src/embed/guestTokens.js`): the guest's id, name, the site and the time it was
  made, signed with a key derived from the session secret. The frame keeps it in its own storage
  (which the browser keeps per site) and sends it with the next requests; a token for another
  site, a damaged one, one older than 30 days or one whose name was released meanwhile counts as
  no token (a new name). Every guest message or report is answered with a fresh token, so it
  lapses after 30 days of not being used, as the chat's own guest does (`GUEST_LIFETIME_DAYS`,
  decided 2026-12-27). It gives no rights of its own: the site's rules and the chat's guest rules
  decide every request. Whoever holds it writes under that guest name there, so the site's Caddy
  leaves it
  out of its logs both ways (`deploy/site/Caddyfile`, 2026-11-04;
  `server/test/proxyLogs.test.js`).
- **The same rules as on the site**: guest-name rules, the guest message limit and the per-address
  limits, mutes and bans, reporting. A cookie's guest from this site never counts in the frame.
- **Off**: writing off shows **Log in to write**; reading off shows "Guests cannot read the chat
  on this site." with **Log in to read** in place of the room, and the server refuses the
  frame's reads (`403 embed_guests_off`). Members are not affected.

### Files on other sites

Built 2026-10-23, behind two independent switches (decided 2026-10-23), both off by default,
each with its own rule per approved site (inherit / on / off, Admin → Embedding): "Uploads on other
sites" (`uploads`) and "Images on other sites" (`images`). Each works without the other.

- **Voice messages** (decided 2026-12-02): the embedded chat, the games' low strip included, plays
  voice messages and never records them (no microphone; `ChatPanel` and `DirectPanel` take
  `voice={false}`). On another site a voice message's audio address is a short-lived link like an
  image's, asked for while the "images" rule is on (`audio` in `POST /api/chat/files/:id/links`).
- **Uploading** (`uploads`): a member there gets **Attach file**; the upload carries the embed token
  like every request, and the site's limits apply as on the site (size, pixels, type, daily quota;
  "File uploads in rooms" off refuses it too). Off, `POST /api/chat/uploads` with a token answers
  `403 embed_uploads_off`.
- **Seeing a file** (`images`): an image or a download in the frame is a plain request that cannot
  carry the token, so the frame asks for **short-lived links** (`POST /api/chat/files/:id/links`,
  token only, `client/src/chat/useFileLinks.js`): `?link=<token id>.<expiry>.<signature>` for each
  variant (`server/src/uploads/fileLinks.js`), good for 5 minutes, for that file and variant only,
  and only while the token is active. The file route then asks, as always, whether the token's
  member may read the message's room (a hidden message: moderators only); no file becomes public,
  and guests get no links. Off, the links route answers `403 embed_images_off` and the frame asks
  for none: images of rooms everyone reads still show by their plain address, as before;
  members-only ones do not (with uploads on, also the preview of one's own new upload until it is
  sent to such a room).

## Who may frame it

The server sends, for every path under `/embed/`, `frame-ancestors 'self'` followed by exactly
the approved sites, read per request from the list (kept in memory, replaced on every change).
Everything else keeps `frame-ancestors 'none'` (`server/src/http/securityHeaders.js`); the rest
of the policy is identical. The one exception under `/embed/` is the call view,
`/embed/call/<id>`: `frame-ancestors 'self'` only, never the approved sites, and a
`Permissions-Policy` that lets nothing capture camera, microphone or screen there. The login popup `/embed-login` cannot be framed by anyone, and it is
the one page without `Cross-Origin-Opener-Policy`: with it, the browser would cut the popup off
from the frame that opened it on the other site's page.

### Approving a site (admins)

**Admin → Embedding** (`/admin/embedding`): add a site by its address, e.g.
`https://game.example.org`. Only exact `https://` origins are allowed: no wildcards, paths, queries
or login parts. The server normalises them (lower case, no default port) and refuses this site
itself, which needs no entry. Adding and removing are audited (`embed.origin_add`,
`embed.origin_remove`). Removing a site ends every embed token for it and closes their live
connections at once, and forgets its own rules. Each site's own rules for guests (inherit / on /
off; inherit shows the global value) are set there too (`PUT /api/admin/embed-origins/rules`,
audited `embed.rule_change`). In development only, `http://` on `localhost`, `127.0.0.1` and `[::1]`
can be approved too, to try it on one machine (see "Trying it").

## The postMessage API

Every message is a plain object with a `source` and a `type`. Both sides check the other:

- The embed first determines its parent's origin (`location.ancestorOrigins`, or the referrer
  in Firefox) and asks the server whether it is this site or an approved one
  (`GET /api/embed/check?origin=`, which answers per origin without revealing the list). Until
  then, and for any other parent, it says nothing at all.
- It posts only to that origin as `targetOrigin` (never `*`). It acts only on messages whose
  `event.origin` is that origin, whose `event.source` is its own parent window, and whose
  `source` is `seasonal-chat-host`.
- Nothing secret ever goes to the host: no token, no key, no message text.
- The host page should check `event.origin` (the chat's origin, i.e. this site's),
  `event.source === frame.contentWindow` and `data.source === 'seasonal-chat'`.
- Host pages on other sites must not set `Referrer-Policy: no-referrer`: Firefox then cannot
  tell the frame who its parent is, and the frame stays silent.

### From the chat (`source: 'seasonal-chat'`)

| `type`   | Fields             | When                                                                                                                                                                              |
| -------- | ------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ready`  | `room`, `signedIn` | Once, when the account is known and the room is chosen (again only if either changes); `room`: the room actually shown, `null` with no room (none readable, or "Log in to read"). |
| `unread` | `room`, `count`    | Messages that arrived while the host said the chat is out of sight (`visible: false`); 0 again when it is shown.                                                                  |
| `resize` | `height` (px)      | The content's height changed, for a host that sizes the frame.                                                                                                                    |

### To the chat (`source: 'seasonal-chat-host'`)

| `type`    | Fields                            | Effect                                                                                                                                                                       |
| --------- | --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `visible` | `visible` (`true` / `false`)      | Out of sight: count new messages (`unread`).                                                                                                                                 |
| `theme`   | `theme` (`light`, `dark`, `auto`) | Switches the frame's theme, as the `theme` parameter.                                                                                                                        |
| `view`    | `view` (`open` / `strip`)         | `open`: an opened chat window, which shows the room's pin bar (docs/CHAT.md, "Pinned messages"). `strip`, or never sent: no pin bar, no pins asked for. The last one counts. |

## The snippet

The same for this site's pages (the race game) and for an approved other site; only the
address in `src` differs: a relative one on this site, the full `https://<this site>/embed/chat…`
elsewhere. In the page's HTML:

```html
<iframe
  id="se-chat"
  title="Chat"
  src="https://<this site>/embed/chat?room=race&theme=auto"
  style="width: 100%; height: 32rem; border: 0"
></iframe>
```

and in one of the page's own JavaScript modules (this site's CSP forbids inline scripts, and
other sites should not need them either):

```js
const CHAT_ORIGIN = 'https://<this site>'; // on this site itself: window.location.origin
const frame = document.getElementById('se-chat');

// Messages from the chat: its origin and this frame only.
window.addEventListener('message', (event) => {
  if (event.origin !== CHAT_ORIGIN) return;
  if (event.source !== frame.contentWindow) return;
  const message = event.data;
  if (message?.source !== 'seasonal-chat') return;
  if (message.type === 'unread') showChatBadge(message.count); // the page's own badge
  if (message.type === 'resize') frame.style.height = `${message.height}px`; // optional
});

// To the chat: only to this frame, only at the chat's origin.
function tellChat(message) {
  frame.contentWindow.postMessage({ source: 'seasonal-chat-host', ...message }, CHAT_ORIGIN);
}

// When the page hides or shows its chat:
// tellChat({ type: 'visible', visible: false });
// When the page switches its theme:
// tellChat({ type: 'theme', theme: 'dark' });
```

`showChatBadge` stands for whatever the page does with the count. A page on another site must
allow pop-ups from the frame for **Log in** (the default in browsers, as the popup opens on a
click).

## Trying it

With the dev server running (`npm run dev`), `/test/embed-chat`
(`client/src/devPages/EmbedDemoPage.jsx`, never in production builds) frames the chat, logs what
it sends and has buttons for `visible` and `theme`.

To try another site on one machine: `http://localhost:5380` and `http://[::1]:5380` are
different sites to the browser.

1. As an admin on `http://localhost:5380`, open **Admin → Embedding** and add
   `http://[::1]:5380`.
2. On the demo page, follow **Try it as another site**: the page now runs on `http://[::1]:5380`
   and frames the chat from `http://localhost:5380`.
3. **Log in** in the frame opens the popup on `localhost`; after it closes, the frame shows your
   name, and the Direct tab your private messages.

## Tests

- `server/test/embedOrigins.test.js`: the admin list (admins only, normalised, refusals,
  audit), `frame-ancestors` per route following each change, the popup's headers, the public
  check.
- `server/test/embedTokens.test.js`: tokens only for approved sites and signed-in members;
  rooms and direct messages with a token; uploads, keys, account, 2FA, moderation, admin and
  calls refused; the token ends after 12 hours, embed logout, site logout, password change,
  lock and the site's removal; cookies unchanged.
- `server/test/embedGuests.test.js`: guests writing off by default; on, a guest writes and keeps
  the name through the token; a site's own rule beats the global one; unapproved sites, foreign
  or damaged tokens, a cookie's guest; sanctions and the message limit; the admin rules (audited)
  and the check's answer.
- `server/test/embedFiles.test.js`: both refused while off; uploads alone (no links) and images
  alone (no upload); a members-only image through its links without a cookie, to members only; a
  link only for its file and variant, ending with time and with the token; no link for a hidden
  message; a site's own rule beats the global one for each.
- `server/test/embedSocket.test.js`: the WebSocket with a token (subprotocol), refused for an
  unknown token, closed at once on revocation, the member's own cookie socket untouched.
- The call view inside a game: `server/test/embedOrigins.test.js` (framed by this site only,
  nothing captured), `server/test/callJoin.test.js` (`listenOnly`),
  `client/src/embed/callView.test.js`, `client/src/embed/embedCall.test.jsx` and
  `client/e2e/callEmbed.spec.js` (GAME-INTEGRATION.md, section 9).
- `server/test/gameRooms.test.js`: the embedded games' rooms (created once with their defaults,
  an admin's edit kept, kept when the game is off; the race's the seeded room with its rules) and
  `/embed/chat?room=<slug>` framed from `/games/<slug>/` for every game.
- `server/test/raceRoomSlug.test.js`: the race room's one-time rename from `seasonal-race` to
  `race`, keeping its id, rules, messages and favourites; a second run and an existing `race`
  room change nothing.
- `client/src/embed/embedChat.test.jsx`: same-site embed (panel only, login state, guests,
  theme, origin checks, unread).
- `client/src/embed/embedForeign.test.jsx`: talks only to an approved parent; the hand-over
  only from its popup; the token on requests and the socket; a guest gets "Log in to write"
  instead of the composer, a member no "Attach file".
- `client/src/embed/embedGuests.test.jsx`: by the site's rules, "Log in to write", the guest
  composer naming the site and keeping the token, or "Log in to read".
- `client/src/embed/embedFiles.test.jsx`: "Attach file" by the "uploads" rule and file links by
  the "images" rule, each without the other.
- `client/src/embed/embedForeignDirect.test.jsx`: direct messages with the handed-over key;
  nothing secret to the host; a refused token takes account and key, and the key is gone from
  memory. (Shared setup: `client/src/test/foreignEmbed.jsx`.)
- `client/src/embed/embedLoginPopup.test.jsx`: the popup names the site, refuses unapproved
  ones, hands over only to its own opener at this origin; a wrong password or a foreign opener
  gets no token.
- `client/src/app/chatDrawer.test.jsx`: no chat button on the login and registration pages
  inside the popup.
- `client/src/admin/adminEmbedding.test.jsx`: the admin page, with a site's own rules.
- `client/e2e/embed.spec.js` and `client/e2e/embedForeign.spec.js` (real browser, real
  headers): framing per site; a member on an approved other site logs in through the popup,
  continues with cookies cleared, and exchanges private messages both ways; the host hears
  nothing secret; removing the site logs the frame out.
