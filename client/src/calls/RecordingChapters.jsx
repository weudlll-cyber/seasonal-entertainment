// ============================================================
// File:        RecordingChapters.jsx
// Path:        client/src/calls/RecordingChapters.jsx
// Project:     Seasonal Entertainment
// Description: A recording's chapters under its player (docs/CALLS.md, "Recording"): each a
//              time and a title; a click seeks the player there. Organisers and admins add,
//              change and delete them (a time in m:ss or h:mm:ss, a title of at most 80
//              characters; checked here as the server checks, shared/chapterRules.js).
// ============================================================

import { useState } from 'react';
import {
  CHAPTER_TITLE_MAX,
  chapterError,
  formatDuration,
} from '@seasonal-entertainment/shared/chapterRules.js';
import { api } from '../api/http.js';
import { FormField } from '../components/FormField.jsx';
import { KitButton, SubmitButton } from '../components/KitButtons.jsx';
import { ActionMessage, ConfirmButton, useAction } from '@seasonal/kit/react';

// initial: the chapter being changed, or none for a new one.
/** @param {{ initial?: any, busy: boolean, onSave: any, onCancel: any }} props */
function ChapterForm({ initial, busy, onSave, onCancel }) {
  const [at, setAt] = useState(initial ? formatDuration(initial.at) : '');
  const [title, setTitle] = useState(initial?.title ?? '');
  return (
    <form
      className="form"
      aria-label={initial ? 'Change chapter' : 'New chapter'}
      onSubmit={(event) => {
        event.preventDefault();
        onSave({ at, title });
      }}
    >
      <FormField
        label="Time"
        type="text"
        hint="m:ss or h:mm:ss"
        value={at}
        onChange={(event) => setAt(event.target.value)}
        placeholder="12:30"
      />
      <FormField
        label="Title"
        type="text"
        value={title}
        maxLength={CHAPTER_TITLE_MAX}
        onChange={(event) => setTitle(event.target.value)}
      />
      <SubmitButton busy={busy} busyLabel="Saving…">
        Save chapter
      </SubmitButton>
      <KitButton onClick={onCancel}>Cancel</KitButton>
    </form>
  );
}

// recording: { id, seconds, chapters }; onSeek(seconds): moves the player; onChanged: reload
// the list.
export default function RecordingChapters({ callId, recording, canManage, onSeek, onChanged }) {
  const [editing, setEditing] = useState(null); // a chapter's id, 'new', or null
  const { busy, error, run } = useAction();
  const base = `/calls/${callId}/recordings/${recording.id}/chapters`;
  const { chapters } = recording;

  function changed() {
    setEditing(null);
    onChanged();
  }

  const save = (chapter) => (input) =>
    void run(async () => {
      const problem = chapterError(input, recording.seconds);
      if (problem) return { ok: false, error: problem };
      await api(chapter ? `${base}/${chapter.id}` : base, {
        method: chapter ? 'PUT' : 'POST',
        body: input,
      });
      changed();
      return undefined;
    });

  if (chapters.length === 0 && !canManage) return null;
  return (
    <div className="recording-chapters">
      {chapters.length > 0 && (
        <ol aria-label="Chapters">
          {chapters.map((chapter) =>
            editing === chapter.id ? (
              <li key={chapter.id}>
                <ChapterForm
                  initial={chapter}
                  busy={busy}
                  onSave={save(chapter)}
                  onCancel={() => setEditing(null)}
                />
              </li>
            ) : (
              <li key={chapter.id}>
                <button className="link-button" type="button" onClick={() => onSeek(chapter.at)}>
                  {formatDuration(chapter.at)} {chapter.title}
                </button>
                {canManage && (
                  <>
                    {' '}
                    <KitButton
                      aria-label={`Change chapter ${chapter.title}`}
                      onClick={() => setEditing(chapter.id)}
                    >
                      Change
                    </KitButton>{' '}
                    <ConfirmButton
                      danger
                      label="Delete"
                      question={`Delete the chapter "${chapter.title}"?`}
                      confirmLabel="Delete"
                      action={() => api(`${base}/${chapter.id}`, { method: 'DELETE' })}
                      onDone={changed}
                    />
                  </>
                )}
              </li>
            )
          )}
        </ol>
      )}
      {canManage &&
        (editing === 'new' ? (
          <ChapterForm busy={busy} onSave={save(null)} onCancel={() => setEditing(null)} />
        ) : (
          <KitButton onClick={() => setEditing('new')}>Add chapter</KitButton>
        ))}
      {error && <ActionMessage tone="error">{error}</ActionMessage>}
    </div>
  );
}
