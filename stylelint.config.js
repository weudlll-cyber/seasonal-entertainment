// ============================================================
// File:        stylelint.config.js
// Path:        stylelint.config.js
// Project:     Seasonal Entertainment
// Description: The stylelint gate's rules: duplicate and dead style rules (kit K272, K300).
//              `stylelint-config-standard` plus `no-duplicate-selectors` and
//              `declaration-block-no-duplicate-properties`. The gate (`sk-gate stylelint --base
//              <dir>`) fails a pull request only on findings that are new against the base
//              branch, so the stock the stylesheets already have never blocks it. The globs the
//              gate reads are `stylelint` in sk-gate.json, not here.
// Source:      seasonal-kit docs/templates/stylelint.config.js (v0.69.0); the class pattern is
//              this site's BEM (block__element--modifier), which the standard kebab-case
//              pattern refuses
// ============================================================

export default {
  extends: ['stylelint-config-standard'],
  ignoreFiles: ['**/dist/**', '**/node_modules/**'],
  rules: {
    'no-duplicate-selectors': true,
    // A property written twice in one block is a fault, except a fallback for an older browser: the
    // same property with a value the browser may not know, written first, is allowed.
    'declaration-block-no-duplicate-properties': [
      true,
      { ignore: ['consecutive-duplicates-with-different-values'] },
    ],
    // The site's class names are BEM: block__element--modifier.
    'selector-class-pattern': [
      '^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$',
      { message: 'Expected a BEM class name (block__element--modifier)' },
    ],
    // Blank lines between comments, rules and declarations are layout, and layout is Prettier's.
    'comment-empty-line-before': null,
    'declaration-empty-line-before': null,
    'rule-empty-line-before': null,
    'at-rule-empty-line-before': null,
    'custom-property-empty-line-before': null,
  },
};
