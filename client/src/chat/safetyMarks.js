// ============================================================
// File:        safetyMarks.js
// Path:        client/src/chat/safetyMarks.js
// Project:     Seasonal Entertainment
// Description: The safety numbers a member marked as verified (docs/CHAT.md, "Safety numbers"),
//              kept on the server as one sealed blob (/api/keys/safety-marks): { [partnerId]:
//              "12345 …" }, sealed in the browser with a key derived from the private key, so the
//              server never sees who verified whom and every device of the member that has the
//              key reads the same marks. Nothing is kept on the device: the marks live in
//              memory while a conversation is open. A blob that does not open (the member
//              started over with a new key, or it was changed) reads as no marks.
// ============================================================

import { api } from '../api/http.js';
import { loadCrypto } from '../api/loadCrypto.js';

const URL = '/keys/safety-marks';

// The member's marks, from the server; {} without any, or when the blob does not open.
export async function loadMarks(privateKey) {
  const { sealed } = await api(URL);
  if (!sealed) return {};
  const { openSafetyMarks } = await loadCrypto();
  return (await openSafetyMarks(sealed, privateKey)) ?? {};
}

// Makes `partnerId`'s mark `number` (the groups' text) or, for null, removes it: reads the
// server's marks first, so a mark made on another device meanwhile is not lost. Returns the marks
// now stored.
export async function changeMark(privateKey, partnerId, number) {
  const marks = await loadMarks(privateKey);
  if ((marks[partnerId] ?? null) === number) return marks;
  const next = { ...marks };
  if (number === null) delete next[partnerId];
  else next[partnerId] = number;
  const { sealSafetyMarks } = await loadCrypto();
  await api(URL, { method: 'PUT', body: { sealed: await sealSafetyMarks(next, privateKey) } });
  return next;
}
