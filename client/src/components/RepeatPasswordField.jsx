// ============================================================
// File:        RepeatPasswordField.jsx
// Path:        client/src/components/RepeatPasswordField.jsx
// Project:     Seasonal Entertainment
// Description: "Repeat password" for every form that sets a new password (registration, the
//              first password of an account made with Discord, the password change, the admin's
//              reset), so a typo cannot slip in unnoticed. Checked in the browser only: the
//              repeat never goes to the server. A mismatch blocks the form, and the message
//              shows at this field. The password rules stay the forms' own validatePassword
//              (shared/accountRules.js), checked before this.
// ============================================================

import { validatePassword } from '@seasonal-entertainment/shared/accountRules.js';
import { useId, useState } from 'react';
import { FieldMessage } from '@seasonal/kit/react';

export const PASSWORDS_DIFFER = 'The passwords do not match.';

// name: the new-password field's name; its repeat is `${name}Repeat`. matches(formData): true
// when both are the same, otherwise false and the message shows at the field. passwordOf(formData):
// { password } once it passes validatePassword and the repeat (the order every such form checks
// in), else { refused }: what the form's action returns (the kit's useAction shows the reason of
// a refused ack; a repeat that differs shows at its field and refuses nothing).
export function useRepeatPassword(name) {
  const [mismatch, setMismatch] = useState(false);
  const matches = (form) => {
    const same = form.get(name) === form.get(`${name}Repeat`);
    setMismatch(!same);
    return same;
  };
  const passwordOf = (form) => {
    const password = form.get(name);
    const problem = validatePassword(password);
    if (problem) return { refused: { ok: false, error: problem } };
    return matches(form) ? { password } : { refused: undefined };
  };
  return { matches, passwordOf, fieldProps: { name: `${name}Repeat`, mismatch } };
}

// ariaLabel: for a compact form without visible labels (the admin's user row).
/** @param {{ name: string, mismatch: boolean, ariaLabel?: string }} props */
export function RepeatPasswordField({ name, mismatch, ariaLabel }) {
  const messageId = useId();
  const input = (
    <input
      name={name}
      type="password"
      autoComplete="new-password"
      aria-label={ariaLabel}
      aria-invalid={mismatch || undefined}
      aria-describedby={mismatch ? messageId : undefined}
    />
  );
  const message = mismatch && <FieldMessage id={messageId}>{PASSWORDS_DIFFER}</FieldMessage>;
  if (ariaLabel) {
    return (
      <>
        {input}
        {message}
      </>
    );
  }
  return (
    <div className="form-field">
      <label>
        <span className="form-field__label">Repeat password</span>
        {input}
      </label>
      {message}
    </div>
  );
}
