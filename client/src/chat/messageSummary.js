// ============================================================
// File:        messageSummary.js
// Path:        client/src/chat/messageSummary.js
// Project:     Seasonal Entertainment
// Description: The one line that stands for a chat message in the places that show it small (the
//              pin bar and the low chat list): its text, or for a message without text a word for
//              what it carries (poll, voice message, file, sticker, GIF).
// ============================================================

const KINDS = { sticker: 'Sticker', gif: 'GIF' };

// The words for a message without text.
function stands(message) {
  if (message.pollId) return 'Poll';
  if (message.file?.kind === 'voice') return '[voice message]';
  if (message.file) return message.file.removed ? 'File removed' : `File: ${message.file.name}`;
  return KINDS[message.kind] ?? '';
}

export function messageSummary(message) {
  return message.body || stands(message);
}
