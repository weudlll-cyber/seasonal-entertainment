// ============================================================
// File:        eslint-sonarjs.config.js
// Path:        eslint-sonarjs.config.js
// Project:     Seasonal Entertainment
// Description: The sonarjs block of the ESLint config: complex and nested code, added only for
//              the gate (kit K272, K300). `sonarjsGate` is empty unless SK_SONARJS=1 is set (the
//              gate, `sk-gate sonarjs`, sets it), so a plain `npx eslint` runs what it ran
//              before. The gate keeps only the `sonarjs/` findings and fails on those that are
//              new against the base branch. Tests and specs are left out: they nest `describe`s
//              and repeat their setup on purpose.
// Source:      seasonal-kit docs/templates/eslint-sonarjs.config.js (v0.70.2), `files` set to
//              this repository's folders
// ============================================================

import sonarjs from 'eslint-plugin-sonarjs';

export const sonarjsGate =
  process.env['SK_SONARJS'] === '1'
    ? [
        {
          ...sonarjs.configs.recommended,
          files: [
            'server/src/**/*.js',
            'client/src/**/*.{js,jsx}',
            'shared/**/*.js',
            'scripts/**/*.mjs',
          ],
          ignores: ['**/*.test.*', '**/*.spec.*', '**/dist/**'],
        },
      ]
    : [];
