// ============================================================
// File:        ConfirmDelete.jsx
// Path:        client/src/components/ConfirmDelete.jsx
// Project:     Seasonal Entertainment
// Description: A delete button that asks first: "Delete poll" becomes "Delete this poll and its
//              votes for good? [Delete] [Keep it]". One place for the question's wording and
//              markup, shared by a recording's and a poll's delete (decided 2026-12-16, after the
//              nightly copy check found the same block twice).
// ============================================================

import { useState } from 'react';

// label: the first button's text; what: the thing's name in the group's label ("Delete this
// poll"); question: the sentence asked; onConfirm: runs when "Delete" is pressed.
/** @param {{ label: string, what: string, question: string, onConfirm: () => void }} props */
export default function ConfirmDelete({ label, what, question, onConfirm }) {
  const [asking, setAsking] = useState(false);
  if (!asking) {
    return (
      <button type="button" className="button button--secondary" onClick={() => setAsking(true)}>
        {label}
      </button>
    );
  }
  return (
    <p role="group" aria-label={`Delete this ${what}`}>
      {question}{' '}
      <button
        type="button"
        className="button"
        onClick={() => {
          setAsking(false);
          onConfirm();
        }}
      >
        Delete
      </button>{' '}
      <button type="button" className="button button--secondary" onClick={() => setAsking(false)}>
        Keep it
      </button>
    </p>
  );
}
