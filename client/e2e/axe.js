// ============================================================
// File:        axe.js
// Path:        client/e2e/axe.js
// Project:     Seasonal Entertainment
// Description: axe-core for the browser specs: wcagFindings() runs the WCAG 2.0 to 2.2 A/AA rules
//              (target size included) on a page or a frame and lists the violations.
// ============================================================

import axe from 'axe-core';

const WCAG = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

// scope: a Playwright page or frame; selector: only inside that element, default the whole
// document. Returns the findings as "rule: element" lines.
export async function wcagFindings(scope, selector) {
  await scope.evaluate(axe.source);
  return scope.evaluate(
    async ({ tags, include }) => {
      const result = await window.axe.run(include ? { include: [[include]] } : document, {
        runOnly: { type: 'tag', values: tags },
      });
      return result.violations.flatMap((v) => v.nodes.map((n) => `${v.id}: ${n.target.join(' ')}`));
    },
    { tags: WCAG, include: selector }
  );
}
