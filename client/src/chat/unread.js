// ============================================================
// File:        unread.js
// Path:        client/src/chat/unread.js
// Project:     Seasonal Entertainment
// Description: The unread counters, held once per page (docs/CHAT.md, "Unread counters"): every
//              readable room's count and every direct partner's count, loaded in one request
//              and kept in step by the live events, which carry what changed (one more message,
//              the new counts after the member's own read, the new mute state): applied without
//              a request. Loaded again (briefly debounced) only when an event cannot be applied
//              (a hidden message, a room not held yet, an unknown type) and after a dropped
//              connection.
//              Every badge reads from here; none fetches on its own. Muted rooms keep their own
//              count but stay out of the room total. Unread @mentions of the member are counted
//              per room, muted rooms included. Members only: guests have no counters.
// ============================================================

import { useEffect } from 'react';
import { api } from '../api/http.js';
import { useSession } from '../session/SessionContext.jsx';
import { createAccountStore } from './accountStore.js';
import { roomPath } from './roomPath.js';
import { connectAs, joinPersonal, onReconnect } from './connection.js';

const EMPTY = { rooms: {}, direct: {} };
const DEBOUNCE_MS = 150;
const store = createAccountStore(EMPTY, async () => {
  const data = await api('/chat/unread');
  return {
    rooms: Object.fromEntries(
      data.rooms.map((r) => [r.slug, { count: r.count, muted: r.muted, mentions: r.mentions }])
    ),
    direct: Object.fromEntries(data.direct.map((d) => [d.partnerId, d.count])),
  };
});

const sum = (counts) => counts.reduce((total, n) => total + n, 0);

// What a live event changes, applied to the held counters without asking the server again
// (store.apply): each returns the next state, or null when the event names what the page does
// not hold (a room it has not counted yet), which loads the counters afresh. `me` is the
// signed-in account.
const withRoom = (state, slug, change) =>
  state.rooms[slug]
    ? {
        ...state,
        rooms: { ...state.rooms, [slug]: { ...state.rooms[slug], ...change(state.rooms[slug]) } },
      }
    : null;
const withDirect = (state, partnerId, count) => ({
  ...state,
  direct: { ...state.direct, [partnerId]: count },
});
const CHANGES = {
  // A message in a readable room: one more, unless it is the member's own (another tab's).
  activity: (e, state, me) =>
    e.room === undefined || e.id === undefined
      ? null
      : e.authorId === me
        ? state
        : withRoom(state, e.room, (r) => ({ count: r.count + 1 })),
  mention: (e, state) =>
    e.room === undefined ? null : withRoom(state, e.room, (r) => ({ mentions: r.mentions + 1 })),
  // The member's own read, in any tab: the server sends the new counts.
  read: (e, state) => {
    if (e.partnerId !== undefined && e.count !== undefined) {
      return withDirect(state, e.partnerId, e.count);
    }
    if (e.room === undefined || e.count === undefined) return null;
    return withRoom(state, e.room, () => ({ count: e.count, mentions: e.mentions }));
  },
  muted: (e, state) =>
    e.room === undefined ? null : withRoom(state, e.room, () => ({ muted: e.muted })),
  direct: (e, state, me) => {
    const from = e.message?.senderId;
    if (from === undefined) return null;
    return from === me ? state : withDirect(state, from, (state.direct[from] ?? 0) + 1);
  },
  access: () => null, // the rooms the member may read changed
};
// Events that cannot change a counter.
const IGNORED = new Set(['presence', 'callReminder', 'keyRequest', 'recap', 'polls']);

let me = null;
let watchers = 0;
let stopWatching = null;
function onEvent(event) {
  if (IGNORED.has(event.type)) return;
  const change = CHANGES[event.type];
  // A type nobody here knows may well change a counter: load them afresh.
  store.apply(me, (state) => (change ? change(event, state, me) : null));
}
// One subscription for the page, however many components show counters: each event is applied
// once. After a drop of the connection the counters are loaded afresh (events were missed).
function watch(userId) {
  me = userId;
  watchers += 1;
  if (watchers === 1) {
    const leave = joinPersonal(onEvent);
    const stopReconnect = onReconnect(() => store.reloadSoon(me, DEBOUNCE_MS));
    stopWatching = () => {
      leave();
      stopReconnect();
    };
  }
  return () => {
    watchers -= 1;
    if (watchers === 0) stopWatching();
  };
}

// Returns { member, room(slug), muted(slug), mention(slug), setMuted(slug, on),
// direct(partnerId), roomTotal, mentionTotal, directTotal }; zeros for guests.
export function useUnread() {
  const { user } = useSession();
  const userId = user?.id ?? null;
  const current = store.useAccountState(userId);

  useEffect(() => {
    if (userId === null) return undefined;
    connectAs(userId);
    return watch(userId);
  }, [userId]);

  const rooms = Object.values(current.rooms);
  return {
    member: userId !== null,
    room: (slug) => current.rooms[slug]?.count ?? 0,
    muted: (slug) => current.rooms[slug]?.muted ?? false,
    mention: (slug) => current.rooms[slug]?.mentions ?? 0,
    // The server tells every tab ("muted"), which then recounts.
    setMuted: (slug, on) => api(`${roomPath(slug)}/mute`, { method: on ? 'PUT' : 'DELETE' }),
    direct: (partnerId) => current.direct[partnerId] ?? 0,
    roomTotal: sum(rooms.filter((r) => !r.muted).map((r) => r.count)),
    mentionTotal: sum(rooms.map((r) => r.mentions)),
    directTotal: sum(Object.values(current.direct)),
  };
}

// A count as a badge shows it: "99+" above 99.
export const badgeText = (count) => (count > 99 ? '99+' : String(count));
