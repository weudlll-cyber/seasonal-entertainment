// ============================================================
// File:        AgeConfirmation.jsx
// Path:        client/src/components/AgeConfirmation.jsx
// Project:     Seasonal Entertainment
// Description: The age checkbox of the two sign-up pages (RegisterPage, DiscordSignupPage): the
//              field "ageConfirmed" and its wording, and ageProblem, the text shown when it was
//              left unchecked (null when it is checked).
// ============================================================

import { MINIMUM_AGE } from '@seasonal-entertainment/shared/accountRules.js';

export const ageProblem = (confirmed) =>
  confirmed ? null : `Please confirm that you are at least ${MINIMUM_AGE}.`;

export default function AgeConfirmation() {
  return (
    <label className="form-check">
      <input type="checkbox" name="ageConfirmed" />
      <span>I am at least {MINIMUM_AGE} years old.</span>
    </label>
  );
}
