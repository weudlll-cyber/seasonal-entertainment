// ============================================================
// File:        useChatRoom.js
// Path:        client/src/chat/useChatRoom.js
// Project:     Seasonal Entertainment
// Description: A chat panel's state: the rooms this viewer may read, the current room's
//              messages (loaded once the account is known, then kept live through the shared
//              connection), sending, and per-message actions (report, moderation). When the
//              account changes (login, logout, switch) it reloads the rooms and messages and
//              the shared connection reconnects as the new reader. Nothing sent meanwhile is
//              lost: a load is merged with what was pushed while it ran, and every time the
//              server confirms the room's subscription the panel fetches what it missed.
//              loaded: the current room's messages have arrived (an empty list is then empty).
//              Jumping to an older message (a pin) shows the page around it (useMessageJump.js);
//              a message's pinned mark follows the live "pinned" and "unpinned" events.
// ============================================================

import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api/http.js';
import { connectAs, joinRoom } from './connection.js';
import { roomPath } from './roomPath.js';
import { useChatRooms } from './useChatRooms.js';
import { useMessageJump } from './useMessageJump.js';

const ACTION_DONE = {
  report: 'Reported. Thank you.',
  hide: 'Message hidden.',
  mute: 'Author muted.',
  ban: 'Author banned from the chat.',
  'preview/remove': 'Preview removed.',
  'file/remove': 'File removed.',
  pin: 'Message pinned.',
  unpin: 'Message unpinned.',
};

// A pushed event applied to the message list. moderator: hidden messages and held-back
// previews stay visible to moderators.
function applyEvent(list, event, moderator) {
  const update = (change) => list.map((m) => (m.id === event.id ? { ...m, ...change } : m));
  switch (event.type) {
    case 'message':
      return list.some((m) => m.id === event.message.id) ? list : [...list, event.message];
    case 'hidden':
      return moderator ? list : list.filter((m) => m.id !== event.id);
    // A deleted account's messages (server: chat/accountData.js): gone for moderators too.
    case 'deleted':
      return list.filter((m) => !event.ids.includes(m.id));
    case 'preview':
      return update({ preview: event.preview });
    case 'previewRemoved':
      return update({ preview: null });
    case 'previewHidden':
      return moderator ? list : update({ preview: null });
    case 'fileRemoved':
      return update({ file: { removed: true } });
    case 'pinned':
      return list.map((m) => (m.id === event.pin.id ? { ...m, pinned: true } : m));
    case 'unpinned':
      return update({ pinned: false });
    default:
      return list;
  }
}

// Fetched messages merged into the list: one entry per id (the fetched copy wins), by id.
// A plain replace would drop a message pushed while the fetch was on its way.
export function mergeMessages(list, fetched) {
  const byId = new Map(list.map((m) => [m.id, m]));
  fetched.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
}

// roomInput: the panel's `room` input. The reader's tab choice holds while the input stays the
// same; a new input (the host switched rooms) wins.
// unlisted: the input names an unlisted room (a call's chat), which the room list then includes.
export function useChatRoom(roomInput, user, unlisted = false) {
  const rooms = useChatRooms(unlisted ? roomInput : null);
  const info = rooms.info; // { rooms, me }
  const [choice, setChoice] = useState({ input: roomInput, room: roomInput });
  const room = choice.input === roomInput ? choice.room : roomInput;
  const setRoom = (slug) => setChoice({ input: roomInput, room: slug });
  const [messages, setMessages] = useState([]);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  // The room and reader whose messages have been loaded: until then an empty list means
  // "not known yet", not "no messages".
  const [loadedFor, setLoadedFor] = useState(null);
  const moderator = useRef(false);
  const seen = useRef({ room: null, id: 0 }); // the read marker already sent for this room
  const latest = useRef(0); // the newest message id in the list: where a catch-up starts
  const userId = user?.id;
  // undefined while the account is still loading: wait, so rooms and messages are fetched once
  // for the right reader (a second fetch would replace live updates that arrived meanwhile).
  const known = user !== undefined;
  const loadKey = `${room}:${userId}`;
  moderator.current = Boolean(info?.me.moderator);
  latest.current = messages.at(-1)?.id ?? 0;
  const jump = useMessageJump(room, messages, setMessages, setError);
  const { awayNow } = jump;

  useEffect(() => {
    if (!known) return;
    let current = true; // a load for an earlier room or reader must not land in this list
    setMessages([]);
    api(`${roomPath(room)}/messages`)
      .then((data) => {
        if (!current) return;
        setMessages((list) => mergeMessages(list, data.messages));
        setLoadedFor(`${room}:${userId}`);
      })
      .catch((err) => current && setError(err.message));
    return () => {
      current = false;
    };
  }, [known, room, userId]);

  // Before joinRoom below: on an account change the socket is reopened as the new reader.
  useEffect(() => {
    if (known) connectAs(userId ?? null);
  }, [known, userId]);

  useEffect(() => {
    let current = true; // as above: a catch-up for a room left meanwhile is dropped
    const leave = joinRoom(room, (event) => {
      // An older page is shown (a jump): new messages wait for "Back to latest".
      if (awayNow.current && (event.type === 'message' || event.type === 'subscribed')) return;
      if (event.type !== 'subscribed') {
        return setMessages((list) => applyEvent(list, event, moderator.current));
      }
      // The server pushes this room from now on. A message stored before that (while the
      // connection reopened, e.g. right after a login) was never pushed: fetch what is newer
      // than the newest one here (or the newest messages, if none has arrived yet).
      const after = latest.current ? `?after=${latest.current}` : '';
      api(`${roomPath(room)}/messages${after}`)
        .then((data) => current && setMessages((list) => mergeMessages(list, data.messages)))
        .catch(() => {}); // a failed catch-up leaves the list as it was; the next one retries
    });
    return () => {
      current = false;
      leave();
    };
  }, [room, awayNow]);

  // The newest message in view: the member's read marker moves (guests keep none). Only
  // forward, and once per message.
  const markSeen = useCallback(
    (lastId) => {
      if (!userId) return;
      if (seen.current.room === room && seen.current.id >= lastId) return;
      seen.current = { room, id: lastId };
      api(`${roomPath(room)}/read`, { method: 'POST', body: { lastId } }).catch(() => {});
    },
    [room, userId]
  );

  // payload: the request body. true when sent, so the composer can clear itself.
  async function send(payload) {
    setError(null);
    try {
      const { message } = await api(`${roomPath(room)}/messages`, {
        method: 'POST',
        body: payload,
      });
      // Away on an older page: the reader's own message shows with the newest ones.
      if (jump.away) jump.showLatest();
      else setMessages((list) => applyEvent(list, { type: 'message', message }));
      if (!user && !info?.me.guestName) rooms.reload(); // the new guest name
      return true;
    } catch (err) {
      setError(err.message);
      return false;
    }
  }

  async function act(action, message, minutes) {
    setError(null);
    setNotice(null);
    try {
      const body = action === 'mute' ? { minutes } : {};
      await api(`/chat/messages/${message.id}/${action}`, { method: 'POST', body });
      setNotice(ACTION_DONE[action]);
      if (action === 'preview/remove') {
        setMessages((list) => applyEvent(list, { type: 'previewRemoved', id: message.id }));
      }
      if (action === 'file/remove') {
        setMessages((list) => applyEvent(list, { type: 'fileRemoved', id: message.id }));
      }
      if (action === 'hide') {
        setMessages((list) =>
          list.map((m) =>
            m.id === message.id ? { ...m, hiddenAt: 'now', hiddenBy: user.username } : m
          )
        );
      }
    } catch (err) {
      setError(err.message);
    }
  }

  const current = info?.rooms.find((r) => r.slug === room) ?? null;
  return {
    info,
    room,
    setRoom,
    current,
    messages,
    loaded: loadedFor === loadKey,
    error: error ?? rooms.error,
    notice,
    send,
    act,
    markSeen,
    focus: jump.focus,
    away: jump.away,
    jumpTo: jump.jumpTo,
    showLatest: jump.showLatest,
  };
}
