// ============================================================
// File:        EmbedChatPage.jsx
// Path:        client/src/embed/EmbedChatPage.jsx
// Project:     Seasonal Entertainment
// Description: /embed/chat?room=<slug>&theme=<light|dark|auto>: the chat alone, compact, no site
//              shell, for an iframe (docs/EMBED.md). Without ?room=, or with a room the reader may
//              not read, the reader's first room opens (RoomPanel). Rooms for everyone; "Direct"
//              for members. On this site's own pages (the games under the main domain) it uses the
//              site's login cookie and device unlock exactly like the site. On an approved foreign
//              site it has no cookie: "Log in" opens a popup on this site, which hands over an
//              embed token and the unlocked key, both kept in memory only (useEmbedLogin.js); there
//              a guest reads and writes as the site's rules allow (the "Other sites" settings or
//              the site's own, given with the site's check; a guest name lasts through a guest
//              token in the frame's storage), else gets "Log in to write" or "Log in to read", and
//              members "Attach file" only where the site allows uploads, and members-only images
//              (through short-lived links) only where it allows images. Until the site is verified
//              the room waits. Talks to the framing page only once its origin is verified
//              (embedProtocol.js): ready (once the account is known and the room chosen, naming
//              the room shown), unread (messages while the host says the chat is out of sight),
//              resize; it takes visible, theme and view. After an update of the site it says "A
//              new version of the chat is available" with Reload, by the site's own rule
//              (UpdateNotice.jsx). In a frame under 120 px high (a game's docked strip, useLowFrame)
//              the low form: the newest messages and the input, a channel picker in its row
//              instead of the tabs, "Open the chat page" beside it (ChatPageLink), no account line
//              for a member, and for private messages a link to the chat page. The pin bar
//              (docs/CHAT.md, "Pinned messages") shows only while the host's last "view" message
//              says 'open' (the kit's chat frame, decided 2026-12-07); 'strip', or no message at
//              all, shows none and asks for no pins.
// ============================================================

import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import ChatTabs from '../app/ChatTabs.jsx';
import DirectTab from '../app/DirectTab.jsx';
import UpdateNotice from '../app/UpdateNotice.jsx';
import { RoomPanel, onDirectRequest, useNewMessageCount, useUnread } from '../chat/index.js';
import { useSession } from '../session/SessionContext.jsx';
import { useTheme } from '../theme/ThemeContext.jsx';
import ChannelPicker, { DIRECT } from './ChannelPicker.jsx';
import ChatPageLink from './ChatPageLink.jsx';
import EmbedAccount, { LogInToRead, LogInToWrite } from './EmbedAccount.jsx';
import EmbedDirect from './EmbedDirect.jsx';
import {
  embedUploads,
  guestsMayRead,
  guestsMayWrite,
  isForeignEmbed,
  markForeignEmbed,
} from './embedAuth.js';
import { onHostMessage, parentOrigin, toHost, verifyHost } from './embedProtocol.js';
import { useEmbedLogin } from './useEmbedLogin.js';
import { useLowFrame } from './useLowFrame.js';
import './EmbedChat.css';

const THEMES = ['light', 'dark', 'auto'];
const themeOf = (value) => (THEMES.includes(value) ? value : 'auto');

// The parent as the browser reports it, decided before anything loads: another site's page
// makes this a foreign embed (no cookie, memory-only key).
function reportedParent() {
  const origin = parentOrigin();
  if (origin && origin !== window.location.origin) markForeignEmbed();
  return origin;
}

export default function EmbedChatPage() {
  const [params] = useSearchParams();
  const asked = params.get('room');
  // RoomPanel's choice: undefined until made; null when the reader has no room.
  const [shownRoom, setShownRoom] = useState(undefined);
  // What unread counts: the room shown, else the one asked for.
  const room = shownRoom ?? asked;
  const [reported] = useState(reportedParent);
  const [host, setHost] = useState(null); // the verified origin; null: talk to nobody
  const [theme, setTheme] = useState(() => themeOf(params.get('theme')));
  const [visible, setVisible] = useState(true); // the host says whether its chat is in sight
  // The host's last "view": only an opened chat window shows the pin bar; a strip, or a host
  // that never says, shows none.
  const [opened, setOpened] = useState(false);
  const [tab, setTab] = useState('rooms');
  const [picked, setPicked] = useState(null); // a room chosen in the low form's picker
  const low = useLowFrame();
  const { user } = useSession();
  const { force } = useTheme();
  const unreadCounts = useUnread();
  const login = useEmbedLogin(host);
  const root = useRef(null);
  const unread = useNewMessageCount(room, !visible);
  const foreign = isForeignEmbed();
  // A guest on another site who may not read gets "Log in to read": no room is chosen there.
  const readsRooms = !foreign || Boolean(user) || guestsMayRead();

  useEffect(() => {
    verifyHost(reported).then(setHost, () => setHost(null));
  }, [reported]);

  // "Send private message" in a name menu brings the Direct tab forward, as in the drawer.
  useEffect(() => onDirectRequest(() => setTab('direct')), []);

  // 'auto' follows the site's own rule (the visitor's choice, else the system setting).
  useEffect(() => {
    force(theme === 'auto' ? null : theme);
    return () => force(null);
  }, [theme, force]);

  useEffect(
    () =>
      onHostMessage(host, (message) => {
        if (message.type === 'visible') setVisible(message.visible !== false);
        if (message.type === 'theme') setTheme(themeOf(message.theme));
        if (message.type === 'view') setOpened(message.view === 'open');
      }),
    [host]
  );

  // Once the account is known (undefined while it loads) and the room chosen, so the host hears
  // the room actually shown, once (again only if the account or that room changes).
  useEffect(() => {
    if (user === undefined || (readsRooms && shownRoom === undefined)) return;
    toHost(host, 'ready', { room: readsRooms ? shownRoom : null, signedIn: Boolean(user) });
  }, [host, readsRooms, shownRoom, user]);

  useEffect(() => toHost(host, 'unread', { room, count: unread }), [host, room, unread]);

  // The content's height, for a host that sizes the iframe to it.
  useEffect(() => {
    const element = root.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(() =>
      toHost(host, 'resize', { height: Math.ceil(element.scrollHeight) })
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [host]);

  const shown = user ? tab : 'rooms';
  const picker = low ? (
    <ChannelPicker
      value={shown === 'direct' ? DIRECT : shownRoom}
      member={Boolean(user)}
      onPick={(value) => {
        setTab(value === DIRECT ? 'direct' : 'rooms');
        if (value !== DIRECT) setPicked(value);
      }}
    />
  ) : null;
  // Before the input: the picker and the way to the shown room's full chat.
  const lead = low ? (
    <>
      {picker}
      {shownRoom && <ChatPageLink room={shownRoom} />}
    </>
  ) : null;
  return (
    <main ref={root} className={`embed-chat${low ? ' embed-chat--low' : ''}`}>
      <UpdateNotice what="the chat" />
      {foreign && !(low && user) && <EmbedAccount login={login} ready={Boolean(host)} />}
      {user && !low && (
        <ChatTabs
          value={shown}
          onChange={setTab}
          idPrefix="embed"
          counts={{ rooms: unreadCounts.roomTotal, direct: unreadCounts.directTotal }}
        />
      )}
      <div id="embed-panel" className="embed-chat__panel">
        {shown === 'rooms' ? (
          // On another site the room waits for the verified site and its rules: members
          // upload only where the site allows it; a guest reads and writes only as the
          // site's rules allow, else is offered the login.
          foreign && !host ? null : !readsRooms ? (
            <LogInToRead login={login} ready />
          ) : (
            <RoomPanel
              room={picked ?? asked}
              onRoom={setShownRoom}
              variant="compact"
              voice={false}
              pins={opened}
              low={low}
              lead={lead}
              files={!foreign || (Boolean(user) && embedUploads())}
              guestPrompt={
                foreign && !guestsMayWrite() ? <LogInToWrite login={login} ready /> : null
              }
            />
          )
        ) : low ? (
          // Private messages need more height than the strip has.
          <div className="embed-chat__direct">
            {picker}
            <a href="/chat" target="_blank" rel="noopener">
              Open the chat page
            </a>
          </div>
        ) : foreign ? (
          <EmbedDirect onUnlock={login.logIn} />
        ) : (
          <DirectTab variant="compact" voice={false} />
        )}
      </div>
    </main>
  );
}
