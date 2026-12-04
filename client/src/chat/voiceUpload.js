// ============================================================
// File:        voiceUpload.js
// Path:        client/src/chat/voiceUpload.js
// Project:     Seasonal Entertainment
// Description: Sending a recorded voice message: a room's upload is the existing one (POST
//              /api/chat/uploads) told that it is a voice message and how long it is; a direct
//              message takes the existing encrypted file path (directFile.js). The server checks
//              the length against the same "Longest voice message" setting the recorder stops at.
// ============================================================

import { upload } from '../api/http.js';

// The recording as a file with a name and the type the recorder made (WebM or MP4).
export const voiceFile = (blob) =>
  new File([blob], `Voice message.${blob.type.includes('mp4') ? 'm4a' : 'webm'}`, {
    type: blob.type,
  });

// blob: the recording; seconds: its length. Returns the stored upload ({ id, kind: 'voice', ... }).
export async function uploadRoomVoice(blob, seconds) {
  return (await upload('/chat/uploads', blob, { voice: 1, seconds })).upload;
}
