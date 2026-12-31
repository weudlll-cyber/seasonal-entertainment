// ============================================================
// File:        SubmitButton.jsx
// Path:        client/src/components/SubmitButton.jsx
// Project:     Seasonal Entertainment
// Description: A form's submit button in the kit's look (the `sk-btn` pill, primary unless
//              `secondary`), busy while the form's action runs ("Checking…"). The kit has no submit
//              button (its ActionButton is type=button and `buttonClass` is not exported), so the
//              class names are written here once; replaced by the kit's own with v0.70.0 (BACKLOG).
// ============================================================

export function SubmitButton({ busy, busyLabel = 'Checking…', secondary = false, children }) {
  return (
    <button
      type="submit"
      className={`sk-btn${secondary ? '' : ' sk-btn--primary'}`}
      disabled={busy}
      aria-busy={busy}
    >
      {busy ? busyLabel : children}
    </button>
  );
}
