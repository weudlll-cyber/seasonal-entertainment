// ============================================================
// File:        RecordingPage.jsx
// Path:        client/src/pages/RecordingPage.jsx
// Project:     Seasonal Entertainment
// Description: /recordings/:id, the page a shared recording link opens (docs/CALLS.md, "Sharing a
//              recording"): only that recording, for everyone: its call's title, a link to the
//              call, and the recording as in a list (RecordingItem: date, length, player,
//              "Share", chapters; organisers and admins edit and delete, and after a delete the
//              page goes to the archive), and for organisers and admins the choice of its
//              preview image (RecordingPreviewPicker). A recording that does not exist (or no
//              longer) shows
//              the normal "Page not found". The preview card's meta tags come from the server
//              (server/src/calls/recordingShare.js), not from this page.
// ============================================================

import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { api } from '../api/http.js';
import { useKeptLoad } from '../api/useKeptLoad.js';
import PageHeader from '../brand/PageHeader.jsx';
import RecordingItem from '../calls/RecordingItem.jsx';
import RecordingPreviewPicker from '../calls/RecordingPreviewPicker.jsx';
import NotFoundPage from './NotFoundPage.jsx';
import { LoadState } from '@seasonal/kit/react';

export default function RecordingPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [turn, setTurn] = useState(0); // after a change, the recording is read again
  const { value, error, loading, retry } = useKeptLoad(
    () =>
      api(`/calls/recordings/${encodeURIComponent(id)}`).catch((err) => {
        if (err.status === 404) return null; // no such recording
        throw err;
      }),
    `${id}|${String(turn)}`
  );
  const load = () => setTurn((t) => t + 1);

  if (value === null) return <NotFoundPage />;
  const answer = value; // { canManage, recording }; undefined while loading
  const recording = answer?.recording;
  return (
    <section className="page page--wide">
      <PageHeader quarter="calls" title={recording?.title ?? 'Recording'} />
      {!answer && loading && <LoadState status="loading" />}
      {error && (
        <LoadState status="failed" onRetry={retry}>
          {error}
        </LoadState>
      )}
      {recording && (
        <>
          <p>
            <Link to={`/calls/${recording.callId}`}>To the call</Link> ·{' '}
            <Link to="/calls/recordings">All recordings</Link>
          </p>
          <ul className="recording-list" aria-label="Recording">
            <RecordingItem
              callId={recording.callId}
              recording={recording}
              canManage={answer.canManage}
              onChanged={load}
              onDeleted={() => navigate('/calls/recordings')}
            />
          </ul>
          {answer.canManage && (
            <RecordingPreviewPicker
              callId={recording.callId}
              recording={recording}
              onChanged={load}
            />
          )}
        </>
      )}
    </section>
  );
}
