// ============================================================
// File:        mount.js
// Path:        server/src/chat/mount.js
// Project:     Seasonal Entertainment
// Description: The whole chat area behind one call: rooms and messages, unread counters,
//              favourites, the member search, direct messages, moderation and pins, the
//              sticker/GIF library, link previews, members' file uploads, the live WebSocket and
//              the retention job. The rest of the server knows only mountChat() and the handle it
//              returns (docs/CHAT.md, "Server: mountChat()").
// ============================================================

import { ICON_MAX_BYTES } from '@seasonal-entertainment/shared/adminLimits.js';
import express from 'express';
import { adminMediaRoutes } from '../media/adminRoutes.js';
import { MEDIA_URL_PREFIX, deleteMediaFile, mediaUrl } from '../media/files.js';
import { ICON_TOO_LARGE, storeIcon } from '../media/icons.js';
import { ImageRejected } from '../media/imageCheck.js';
import { mediaRoutes } from '../media/routes.js';
import { seedChatMedia } from '../media/seed.js';
import { fetchImage } from '../previews/fetchImage.js';
import { FetchRefused, safeFetch } from '../previews/safeFetch.js';

// The real internet as the guarded fetch reaches it, for a development network that answers
// one fake host itself and hands every other one on (games/statusFixture.js, through index.js).
export { realNetwork as internetNetwork } from '../previews/safeFetch.js';
import { imageMaxPixels, uploadLimits } from '../settings/derived.js';
import { IMAGE_TYPES, processUpload } from '../uploads/process.js';
import { getSetting } from '../settings/store.js';
import { directFileRoutes } from '../directFiles/routes.js';
import { directPreviewRoutes } from '../previews/directPreview.js';
import { previewModerationRoutes } from '../previews/routes.js';
import { createPreviewService } from '../previews/service.js';
import { uploadRoutes } from '../uploads/routes.js';
import { deleteChatData, deleteChatFiles, messagesDeleted } from './accountData.js';
import { afterRoomDeleted, deleteRoomData } from './roomDeletion.js';
import { directReportRoutes } from './directReportRoutes.js';
import { directRoutes } from './directRoutes.js';
import { favouriteRoutes } from './favouriteRoutes.js';
import { withAuthorSteps } from './authorSteps.js';
import { withMentions } from './mentions.js';
import { addMessage, addSystemMessage } from './messages.js';
import { memberRoutes } from './memberRoutes.js';
import { ChatHub } from './hub.js';
import { adminChatRoomRoutes, chatModerationRoutes } from './moderationRoutes.js';
import { chatPinRoutes } from './pins.js';
import { startChatRetention } from './retention.js';
import { chatRoutes } from './routes.js';
import { ensureGameRooms, seedChatRooms } from './seed.js';
import { ensureGuest } from './guestIdentity.js';
import {
  activeSanction,
  closeRoom,
  createUnlistedRoom,
  findRoom,
  findRoomBySlug,
  openRoomToEveryone,
} from './store.js';
import { findUserById } from '../accounts/userStore.js';
import { sendError } from '../http/errors.js';
import { refuseSanctioned } from './sanctionRefusal.js';
import { accountViewer, canRead, canWrite, chatViewer } from './viewer.js';
import { makeSenderLimit } from './senderLimit.js';
import { attachChatSocket } from './socket.js';
import { unreadRoutes } from './unreadRoutes.js';

// Public media file names: <32 hex>.<ext> at the top (library) or in previews/.
// Library files, link-preview images, the event bot's images (bots/images.js) and the Discord
// steps' icons (step-icons/, discord/adminRoutes.js).
const PUBLIC_MEDIA =
  /^\/(?:previews\/|bot-images\/|step-icons\/)?[0-9a-f]{32}\.(?:webp|png|gif|jpg)$/;

// app: the Express app (chat media files are served at /media); api: the /api router, after
// sessions, current user and the 2FA gate; sessionParser: the session middleware, reused on
// the WebSocket upgrade; previewNetwork: how link previews reach the internet (tests replace
// it); embedOrigins: the sites approved for the embedded chat (embed/origins.js), for sockets
// that connect with an embed token. Call before the API's catch-all 404.
// The chat's part of deleting an account, also without a running chat (a restore deleting
// again, accounts/deletionJournal.js; no hub then): its rows inside the caller's transaction
// (returns what it removed), then after the commit the files on disk and, with a hub, the open
// pages told which room messages went.
export const chatAccounts = (db, config, hub = null) => ({
  deleteData: (userId) => deleteChatData(db, userId),
  afterCommit: ({ files, messages }) => {
    deleteChatFiles(config, files);
    if (hub) messagesDeleted(hub, db, messages);
  },
});

export function mountChat({ app, api, db, config, sessionParser, previewNetwork, embedOrigins }) {
  const hub = new ChatHub(db, config, embedOrigins);
  const previews = createPreviewService(db, config, hub, previewNetwork);

  // One per-sender rate limit for room and direct messages alike; how many per window are site
  // settings, read at each message (the window is config's).
  const { member, guest } = config.chat.rate;
  const allowMessage = makeSenderLimit({
    member: { ...member, max: () => getSetting(db, 'chat.memberMessages') },
    guest: { ...guest, max: () => getSetting(db, 'chat.guestMessages') },
  });

  api.use('/chat', chatRoutes(db, config, hub, previews, allowMessage));
  api.use('/chat/favourites', favouriteRoutes(db, hub));
  api.use('/chat', unreadRoutes(db, hub));
  api.use('/chat', memberRoutes(db, config, hub));
  // Before directRoutes: its /:id would take /preview.
  api.use('/chat/direct', directPreviewRoutes(db, config, previewNetwork));
  const directFiles = directFileRoutes(db, config);
  api.use('/chat/direct', directFiles.member);
  api.use('/chat/direct-reports', directFiles.moderator);
  api.use('/chat/direct', directRoutes(db, hub, allowMessage));
  const reports = directReportRoutes(db, config);
  api.use('/chat/direct', reports.member);
  api.use('/chat/direct-reports', reports.moderator);
  api.use('/chat', previewModerationRoutes(db, hub));
  api.use('/chat', chatModerationRoutes(db, hub));
  api.use('/chat', chatPinRoutes(db, hub));
  api.use('/chat', mediaRoutes(db));
  api.use('/chat', uploadRoutes(db, config, hub, embedOrigins));
  api.use('/admin/chat/rooms', adminChatRoomRoutes(db, hub));
  api.use('/admin/chat/media', adminMediaRoutes(db, config));

  // The sticker/GIF library, preview images and event images are public: generated names (an
  // event image's changes with its ?v=), never reused
  // (immutable cache); the type follows the checked extension, helmet adds nosniff. Only those
  // exact names are served: members' uploads share the media folder (uploads/) but are never
  // public, and anything else (other paths, "..", encodings) answers 404, never the client page.
  app.use(
    MEDIA_URL_PREFIX,
    (req, res, next) => (PUBLIC_MEDIA.test(req.path) ? next() : res.status(404).end()),
    express.static(config.mediaDir, { immutable: true, maxAge: '365d', index: false }),
    (_req, res) => res.status(404).end()
  );

  return {
    // For areas that show outside images from this site (the event bot's, bots/images.js):
    // the link previews' guarded image fetch (previews/fetchImage.js), with the site's pixel
    // limit (a setting) added, and the public media address of a stored file.
    // storeIcon: an admin's icon upload (the Discord steps, discord/adminRoutes.js) drawn into
    // a 64 x 64 WebP in step-icons/: { ok, file } or { ok: false, message }; remove: a stored
    // icon's file goes; iconLimit: its byte limit and the upload's answer beyond it. download:
    // the same guarded fetch, raw, for code that checks the bytes itself (the steps' icon from a
    // link, discord/iconLink.js): { ok, status, body } or { ok: false, reason } (safeFetch's
    // reason; anything else on the way is "unreachable").
    images: {
      fetch: (url, limits, options, network) =>
        fetchImage(url, { ...limits, maxPixels: imageMaxPixels(db) }, options, network),
      url: mediaUrl,
      async download(url, options, network) {
        try {
          return { ok: true, ...(await safeFetch(url, options, network)) };
        } catch (err) {
          return { ok: false, reason: err instanceof FetchRefused ? err.message : 'unreachable' };
        }
      },
      async storeIcon(buffer) {
        try {
          return {
            ok: true,
            file: await storeIcon(config, buffer, 'step-icons', imageMaxPixels(db)),
          };
        } catch (err) {
          if (!(err instanceof ImageRejected)) throw err;
          return { ok: false, message: err.message };
        }
      },
      remove: (file) => deleteMediaFile(config, file),
      iconLimit: { bytes: ICON_MAX_BYTES, message: ICON_TOO_LARGE },
      // A member's profile picture (profiles/routes.js) by the chat images' rules (image types,
      // the size and megapixel settings) and stored like them: { ok, stored } (processUpload's
      // row: file, thumbFile, mime) or { ok: false, message }. pictureMaxBytes: the size setting
      // now, the upload body's limit.
      async storePicture(buffer) {
        const limits = { maxBytes: uploadLimits(db).maxBytes, maxPixels: imageMaxPixels(db) };
        try {
          return {
            ok: true,
            stored: await processUpload(buffer, 'picture', config, {
              ...limits,
              types: IMAGE_TYPES,
            }),
          };
        } catch (err) {
          if (!(err instanceof ImageRejected)) throw err;
          return { ok: false, message: err.message };
        }
      },
      pictureMaxBytes: () => uploadLimits(db).maxBytes,
    },
    // For account code: open chat sockets follow logouts and account changes.
    sessions: {
      ended: (sessionId) => hub.disconnectSession(sessionId),
      accountChanged: (userId, keepSessionId) => hub.disconnectUser(userId, keepSessionId),
      // A member showed or hid their online status: open lists reload their presence.
      presenceChanged: () => {
        hub.sendToMembers({ type: 'presence' });
        hub.announceOnline();
      },
      // Embed tokens ended (embed/): { tokenId } | { origin } | { userId } — their sockets close.
      embedRevoked: (which) => hub.disconnectEmbeds(which),
      // A member's Discord steps changed (discord/): their sockets leave rooms now closed to them.
      stepsChanged: (userId) => hub.recheckRooms(userId),
      // An admin changed the steps (discord/adminRoutes.js): every socket re-checks its rooms.
      stepRulesChanged: () => hub.recheckAllRooms(),
    },
    // For deleting an account (accounts/deletion.js): chatAccounts above.
    accounts: chatAccounts(db, config, hub),
    // For areas with a chat room of their own (a call's chat, calls/): an unlisted room,
    // shown only where a panel names it, closed (read-only for everyone) when it is over.
    rooms: {
      find: (id) => findRoom(db, id),
      findBySlug: (slug) => findRoomBySlug(db, slug),
      createUnlisted: (room) => createUnlistedRoom(db, room),
      close: (id) => closeRoom(db, id),
      openToEveryone: (id, guestWritable) => openRoomToEveryone(db, id, guestWritable),
      // A whole room, deleted with its area's thing (a call: calls/deleteCall.js): remove() in
      // the caller's transaction, afterRemove() with its answer once that committed.
      remove: (id) => deleteRoomData(db, id),
      afterRemove: (removed) => afterRoomDeleted(config, hub, removed),
      // Whether that account may read the room now (its level and any rule for Discord steps):
      // a notification about a room goes only to its readers (the weekly recap, recap/).
      readableBy(slug, userId) {
        const room = findRoomBySlug(db, slug);
        const user = findUserById(db, userId);
        return Boolean(room && user && canRead(room, accountViewer(db, config, user)));
      },
    },
    // For the site's own messages (the weekly recap, recap/): posted in the first room of
    // `slugs` that exists, then pushed and counted for unread exactly as a member's post.
    // Returns the message as readers see it (with its room's slug), or null without a room.
    system: {
      post(slugs, body) {
        const room = slugs.map((slug) => findRoomBySlug(db, slug)).find(Boolean);
        if (!room) return null;
        // Internal ids stay on the server, as in routes.js.
        const { roomId, authorUserId, authorGuest, ...rest } = addSystemMessage(db, room, body);
        const [message] = withAuthorSteps(db, withMentions(db, [rest]));
        hub.broadcast(room.id, { type: 'message', message });
        hub.notifyReaders(room, { type: 'activity', room: room.slug });
        return { ...message, room: room.slug };
      },
    },
    // For areas that tell a member something live (call reminders, calls/reminders.js): an
    // event to every open page of that account; returns how many got it. members: to every
    // signed-in member's open pages (a poll changed, polls/routes.js).
    notify: {
      member: (userId, event) => hub.sendToUser(userId, event),
      members: (event) => hub.sendToMembers(event),
    },
    // For polls in a room (polls/routes.js; docs/POLLS.md): the room's own read rule for a
    // request (accounts and guests alike); whether its organiser or admin may post the card,
    // checked as a message (routes.js): the room's write rule, a chat mute or ban, the
    // sender's message limit (decided 2026-11-13); and the card posted as its creator's
    // message, pushed and counted for unread exactly as a member's post.
    polls: {
      readable: (req, roomId) => {
        const room = findRoom(db, roomId);
        return Boolean(room && canRead(room, chatViewer(req)));
      },
      // true when refused, the answer already sent.
      refused(req, res, room) {
        const viewer = chatViewer(req);
        if (!canWrite(room, viewer)) {
          sendError(res, 403, 'room_not_allowed', 'You cannot start a poll in this room.');
          return true;
        }
        const sanction = activeSanction(db, viewer);
        if (sanction) {
          refuseSanctioned(res, sanction);
          return true;
        }
        if (!allowMessage(`user:${req.user.id}`, false)) {
          sendError(res, 429, 'too_many_messages', 'You are sending messages too fast.');
          return true;
        }
        return false;
      },
      post(room, user, pollId) {
        const created = addMessage(db, room, { user, guest: null }, { kind: 'text', pollId });
        const { roomId, authorUserId, authorGuest, ...rest } = created;
        const [message] = withAuthorSteps(db, withMentions(db, [rest]));
        hub.broadcast(room.id, { type: 'message', message });
        hub.notifyReaders(room, { type: 'activity', room: room.slug });
      },
    },
    // For areas that let chat users in (a call, calls/): who is asking — an account, or a
    // guest with their chat identity (given now if needed; null after answering 503) — and
    // their chat sanction (mute or ban), if any.
    people: {
      identify: async (req, res) => {
        const viewer = chatViewer(req);
        return (await ensureGuest(req, res, viewer, db)) ? viewer : null;
      },
      sanction: (who) => activeSanction(db, who),
    },
    // The live connection, once the HTTP server listens.
    attach: (server) => attachChatSocket(server, { hub, sessionParser, db, config, embedOrigins }),
    // First-start rooms, the embedded games' rooms where missing, stickers/GIFs, then the
    // retention job (unless switched off).
    async start(log = console.log) {
      if (seedChatRooms(db)) log('Added the chat rooms (first start)');
      for (const slug of ensureGameRooms(db, config.games.embedded)) {
        log(`Added the chat room "${slug}" for its embedded game`);
      }
      const media = await seedChatMedia(db, config);
      if (media) log(`Added ${media} chat stickers and GIFs (first start)`);
      if (config.backgroundJobs) startChatRetention(db, config, log);
    },
  };
}
