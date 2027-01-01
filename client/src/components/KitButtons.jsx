// ============================================================
// File:        KitButtons.jsx
// Path:        client/src/components/KitButtons.jsx
// Project:     Seasonal Entertainment
// Description: The kit's button look for the buttons the kit's own components cannot be: a form's
//              submit button (`SubmitButton`, busy while the form's action runs, "Checking…") and a
//              plain button that only changes the page (`KitButton`: "Edit", "Add", "Cancel"; an
//              action that calls the server is the kit's ActionButton or ConfirmButton). The kit has
//              no submit button (its ActionButton is type=button and `buttonClass` is not exported),
//              so the class names are written here once; replaced by the kit's own with v0.70.0
//              (BACKLOG).
// ============================================================

const TONES = {
  plain: 'sk-btn',
  primary: 'sk-btn sk-btn--primary',
  danger: 'sk-btn sk-btn--danger',
};

// `ref` reaches the button (the poll form keeps it above the phone's keyboard).
export function SubmitButton({
  busy = false,
  busyLabel = 'Checking…',
  secondary = false,
  disabled = false,
  children,
  ref,
}) {
  return (
    <button
      ref={ref}
      type="submit"
      className={TONES[secondary ? 'plain' : 'primary']}
      disabled={busy || disabled}
      aria-busy={busy}
    >
      {busy ? busyLabel : children}
    </button>
  );
}

export function KitButton({ tone = 'plain', children, ...rest }) {
  return (
    <button type="button" className={TONES[tone]} {...rest}>
      {children}
    </button>
  );
}
