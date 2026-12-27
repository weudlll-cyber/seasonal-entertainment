// ============================================================
// File:        FormField.jsx
// Path:        client/src/components/FormField.jsx
// Project:     Seasonal Entertainment
// Description: Labelled input and select (SelectField; Select bare) and the shared form
//              error/notice line, so every form on the site looks and reads the same.
// ============================================================

import { useId } from 'react';

// The hint is linked with aria-describedby, not put inside the label: inside, it would
// become part of the field's accessible name.
/** @param {{ label: string, hint?: import('react').ReactNode } & import('react').ComponentProps<'input'>} props */
export function FormField({ label, hint, ...inputProps }) {
  const hintId = useId();
  return (
    <div className="form-field">
      <label>
        <span className="form-field__label">{label}</span>
        <input {...inputProps} aria-describedby={hint ? hintId : undefined} />
      </label>
      {hint && (
        <span id={hintId} className="form-field__hint">
          {hint}
        </span>
      )}
    </div>
  );
}

// A choice from a list: options are { value, label }; onChange gets the chosen value (not the
// event). The bare form, with an aria-label, for a select in a table row or a row of selects.
/** @param {{ options: { value: string | number, label: import('react').ReactNode }[], onChange: (value: string) => void } & Omit<import('react').ComponentProps<'select'>, 'onChange'>} props */
export function Select({ options, onChange, ...selectProps }) {
  return (
    <select {...selectProps} onChange={(e) => onChange(e.target.value)}>
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}

// Select with a visible label and an optional hint, laid out as FormField is.
/** @param {{ label: string, hint?: import('react').ReactNode } & import('react').ComponentProps<typeof Select>} props */
export function SelectField({ label, hint, ...selectProps }) {
  const hintId = useId();
  return (
    <div className="form-field">
      <label>
        <span className="form-field__label">{label}</span>
        <Select {...selectProps} aria-describedby={hint ? hintId : undefined} />
      </label>
      {hint && (
        <span id={hintId} className="form-field__hint">
          {hint}
        </span>
      )}
    </div>
  );
}

// role="alert" makes screen readers announce the message when it appears.
/** @param {{ error?: string | null, notice?: string | null }} props */
export function FormMessage({ error, notice }) {
  if (error) {
    return (
      <p className="form-message form-message--error" role="alert">
        {error}
      </p>
    );
  }
  if (notice) {
    return (
      <p className="form-message form-message--notice" role="status">
        {notice}
      </p>
    );
  }
  return null;
}
