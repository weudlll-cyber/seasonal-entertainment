// ============================================================
// File:        SiteRules.jsx
// Path:        client/src/admin/SiteRules.jsx
// Project:     Seasonal Entertainment
// Description: One approved site's own rules on Admin → Embedding (docs/EMBED.md): for each
//              rule (guests reading, guests writing, members' uploads, members-only images)
//              "Inherit" (the "Other sites" setting,
//              shown as on or off), "On" or "Off". A change is sent at once (audited).
// ============================================================

import { SelectField } from '../components/FormField.jsx';

export const RULE_LABELS = {
  guestsRead: 'Guests can read',
  guestsWrite: 'Guests can write',
  uploads: 'Uploads',
  images: 'Images',
};

// rules: { rule: 'inherit' | 'on' | 'off' }; globals: { rule: true | false };
// onChange(rule, value).
export default function SiteRules({ origin, rules, globals, onChange }) {
  return (
    <div className="site-rules" role="group" aria-label={`Rules for ${origin}`}>
      {Object.entries(RULE_LABELS).map(([rule, label]) => (
        <SelectField
          key={rule}
          label={label}
          value={rules[rule]}
          options={[
            { value: 'inherit', label: `Inherit (${globals[rule] ? 'on' : 'off'})` },
            { value: 'on', label: 'On' },
            { value: 'off', label: 'Off' },
          ]}
          onChange={(value) => onChange(rule, value)}
        />
      ))}
    </div>
  );
}
