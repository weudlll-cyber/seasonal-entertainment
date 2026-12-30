// ============================================================
// File:        deleteCall.js
// Path:        client/src/calls/deleteCall.js
// Project:     Seasonal Entertainment
// Description: "Delete call" for admins on an ended call (docs/CALLS.md, "Deleting a call"), the
//              same on the calls list (CallsPage.jsx) and the call's page (CallPage.jsx): the
//              kit's confirmation (useConfirm) names the call and says its chat and recordings
//              go too (as account and media deletions ask, admin/UserRow.jsx), then DELETE
//              /api/calls/:id.
// ============================================================

import { api } from '../api/http.js';

export const deleteCallQuestion = (call) =>
  `Delete the call "${call.title}" completely? Its chat and its recordings are deleted too, ` +
  'and nothing of it can be restored.';

// The request for useConfirm().ask: after: runs once the call is deleted. The server's refusal
// (e.g. not ended) shows under the question.
export const deleteCallRequest = (call, after) => ({
  question: deleteCallQuestion(call),
  confirmLabel: 'Delete call',
  danger: true,
  action: async () => {
    await api(`/calls/${call.id}`, { method: 'DELETE' });
    after();
  },
});
