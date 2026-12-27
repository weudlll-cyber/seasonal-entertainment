// ============================================================
// File:        storedRecording.js
// Path:        client/e2e/storedRecording.js
// Project:     Seasonal Entertainment
// Description: A finished call recording for the specs of the recording pages: a new call made
//              through the admin API and a call_recordings row written into the run's database
//              (no egress runs in the browser tests). Used by recordingPreview.spec.js and
//              recordingShare.spec.js.
// ============================================================

import { adminApi } from './adminState.js';
import { withDatabase } from './members.js';

// Creates a call called `title` and stores a recording of it (file name `file`, `seconds` long,
// from `startedAt` to `stoppedAt`); returns the call and the recording's id.
export async function storeRecording(baseURL, { title, file, seconds, startedAt, stoppedAt }) {
  const api = await adminApi(baseURL);
  const call = (await (await api.post('/api/calls', { data: { title } })).json()).call;
  await api.dispose();
  const id = withDatabase((db) =>
    Number(
      db
        .prepare(
          `INSERT INTO call_recordings (call_id, egress_id, file, started_at, stopped_at,
             started_by, seconds) VALUES (?, 'e2e', ?, ?, ?, 'e2eadmin', ?)`
        )
        .run(call.id, file, startedAt, stoppedAt, seconds).lastInsertRowid
    )
  );
  return { call, id };
}
