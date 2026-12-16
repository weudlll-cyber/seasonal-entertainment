// ============================================================
// File:        events.js
// Path:        client/src/chat/events.js
// Project:     Seasonal Entertainment
// Description: The chat module's second public entry, for what other areas of the site need
//              from its live connection and nothing else: usePersonalEvents (the member's own
//              events: call reminders, a new device asking for the key, notifications, a poll
//              changed). Kept apart from index.js on purpose: index.js reaches the chat's
//              screens, and the chat's screens show poll cards (polls/ChatPollCard.jsx), so a
//              poll hook that imported index.js made an import cycle (decided 2026-12-16;
//              chatModule.test.js allows exactly these two entries).
// ============================================================

export { usePersonalEvents } from './usePersonalEvents.js';
