// ============================================================
// File:        RecordingItem.jsx
// Path:        client/src/calls/RecordingItem.jsx
// Project:     Seasonal Entertainment
// Description: One recording in a list (a call's page, CallRecordings.jsx; the archive,
//              pages/RecordingsPage.jsx; docs/CALLS.md, "Recording"): in the archive its call's
//              title linking to the call; its date in the site's format, its length (the
//              file's own; none while unknown) and a player (the video streams from this site;
//              seeking asks for parts of it; before it plays it shows the recording's chosen
//              preview image, RecordingPreviewPicker); a "Share" button with its stable link
//              (ShareRecording); its chapters (RecordingChapters); organisers and admins delete
//              it (file and row), after a question; onDeleted, when given, instead of a reload
//              (the recording's own page leaves for the archive).
// ============================================================

import { useRef, useState } from 'react';
import { Link } from 'react-router';
import { formatDuration } from '@seasonal-entertainment/shared/chapterRules.js';
import { api } from '../api/http.js';
import { formatWhen } from '../app/dates.js';
import ConfirmDelete from '../components/ConfirmDelete.jsx';
import { FormMessage } from '../components/FormField.jsx';
import RecordingChapters from './RecordingChapters.jsx';
import ShareRecording from './ShareRecording.jsx';
import './recordings.css';

// recording: { id, startedAt, seconds, chapters, preview }; title: the call's (archive) or none;
// onChanged: reload after a change; onDeleted: after the delete instead (default onChanged).
/**
 * @param {{ callId: any, recording: any, title?: string, canManage: any, onChanged: any,
 *   onDeleted?: any }} props
 */
export default function RecordingItem({
  callId,
  recording,
  title,
  canManage,
  onChanged,
  onDeleted = onChanged,
}) {
  const video = useRef(null);
  const [error, setError] = useState(null);
  const when = formatWhen(recording.startedAt);

  async function remove() {
    try {
      await api(`/calls/${callId}/recordings/${recording.id}`, { method: 'DELETE' });
      onDeleted();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <li className="recording">
      {title && (
        <h2 className="recording__title">
          <Link to={`/calls/${callId}`}>{title}</Link>
        </h2>
      )}
      <p>
        {when}
        {recording.seconds !== null && ` · ${formatDuration(recording.seconds)}`}
      </p>
      <video
        ref={video}
        controls
        preload="metadata"
        poster={recording.preview?.full}
        src={`/api/calls/${callId}/recordings/${recording.id}/video`}
        aria-label={`Recording of ${when}`}
      />
      <ShareRecording recordingId={recording.id} title={title ?? `Recording of ${when}`} />
      <RecordingChapters
        callId={callId}
        recording={recording}
        canManage={canManage}
        onSeek={(seconds) => {
          video.current.currentTime = seconds;
        }}
        onChanged={onChanged}
      />
      {canManage && (
        <ConfirmDelete
          label="Delete recording"
          what="recording"
          question="Delete this recording for good?"
          onConfirm={remove}
        />
      )}
      <FormMessage error={error} />
    </li>
  );
}
