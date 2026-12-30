// ============================================================
// File:        eslint.config.js
// Path:        eslint.config.js
// Project:     Seasonal Entertainment
// Description: ESLint flat config for the whole repository: Node rules for server and scripts,
//              browser + React hooks rules for the client, Prettier owns formatting.
// ============================================================

import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';
import prettierConfig from 'eslint-config-prettier';
import { sonarjsGate } from './eslint-sonarjs.config.js';

export default [
  {
    ignores: [
      '**/node_modules/**',
      'client/dist/**',
      'coverage/**',
      'test-results/**',
      '.base-checkout/**',
      'gate-stock/**',
    ],
  },

  js.configs.recommended,

  // Dead code and dead variables are errors, not warnings (see CLAUDE.md).
  {
    rules: {
      // ignoreRestSiblings: "const { secret, ...shown } = x" leaves fields out on purpose.
      'no-unused-vars': ['error', { argsIgnorePattern: '^_', ignoreRestSiblings: true }],
    },
  },

  // Node: server, root scripts and tool configs.
  {
    files: [
      'server/**/*.js',
      'scripts/**/*.mjs',
      '.claude/hooks/*.mjs',
      '*.config.js',
      'client/vite.config.js',
    ],
    languageOptions: { globals: globals.node },
  },

  // Shared rules: run in both, so only globals both have.
  {
    files: ['shared/**/*.js'],
    languageOptions: { globals: globals['shared-node-browser'] },
  },

  // Browser: the React client.
  {
    files: ['client/src/**/*.{js,jsx}'],
    languageOptions: {
      globals: globals.browser,
      parserOptions: { ecmaFeatures: { jsx: true } },
    },
  },
  // The service worker runs in its own scope (self, clients, registration).
  {
    files: ['client/src/app/sw.js'],
    languageOptions: { globals: globals.serviceworker },
  },
  // Playwright specs run in Node; their page.evaluate callbacks run in the browser.
  {
    files: ['client/e2e/**/*.js'],
    languageOptions: { globals: { ...globals.node, ...globals.browser } },
  },
  {
    files: ['client/src/**/*.jsx'],
    ...reactHooks.configs.flat.recommended,
  },

  // File length (seasonal-kit HANDBOOK, decided 2026-12-09): at most 300 lines, 400 for a test or a
  // browser spec, counting neither blank lines nor comments, so a file header never costs room.
  // When a file grows past it, move a part into its own file.
  {
    rules: { 'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }] },
  },
  {
    files: ['**/*.test.{js,jsx}', '**/test/**/*.js', 'client/e2e/**/*.js'],
    rules: { 'max-lines': ['error', { max: 400, skipBlankLines: true, skipComments: true }] },
  },

  // Complex and nested code, only where the gate sets SK_SONARJS=1 (eslint-sonarjs.config.js).
  ...sonarjsGate,

  // Must stay last: switches off rules that would fight Prettier.
  prettierConfig,
];
