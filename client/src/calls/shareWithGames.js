// ============================================================
// File:        shareWithGames.js
// Path:        client/src/calls/shareWithGames.js
// Project:     Seasonal Entertainment
// Description: Sharing a call with the games from the browser (docs/CALLS.md): only one call
//              is shared, so when the server answers that another one is (409 shared_elsewhere,
//              with its title), the organiser is asked whether to replace it (the kit's
//              confirmation, useConfirm). Used by the switch (ShareSwitch.jsx) and the New call
//              form (pages/CallsPage.jsx).
// ============================================================

import { ApiError } from '../api/http.js';

// send(replace) makes the request; sent() runs once it went through. ask: useConfirm().ask.
// Resolves to true once it went through at once, false when another call is shared: the question
// is asked, and sent() runs only if the organiser replaces it (nothing changes otherwise).
export async function sendOrAskToReplace(send, ask, sent) {
  try {
    await send(false);
  } catch (err) {
    if (!(err instanceof ApiError) || err.code !== 'shared_elsewhere') throw err;
    const { title } = err.details.call;
    ask({
      question: `"${title}" is shared with the games. Replace it with this call?`,
      confirmLabel: 'Replace it',
      action: async () => {
        await send(true);
        await sent();
      },
    });
    return false;
  }
  await sent();
  return true;
}
