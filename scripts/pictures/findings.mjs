// ============================================================
// File:        findings.mjs
// Path:        scripts/pictures/findings.mjs
// Project:     Seasonal Entertainment
// Description: What the picture run found, compared with the previous run of the same branch
//              (shoot.mjs; docs/HOW-TO-CHECK.md, "Pictures of the filled state"). A finding is
//              the same finding when screen, sign-in state, window, kind and the element's
//              stable selector are the same; pixel values and texts never count. Prints the
//              NEW / GONE / STAYED table. The runs' data lies beside the pictures, in
//              reports/pictures-data, so a new run or deleted pictures leave it standing.
// ============================================================

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const KINDS = ['text size', 'overlap', 'cut', 'scroll', 'other'];

export const scopeOf = ({ screen, state, window }) => `${screen} | ${state} | ${window}`;

export const keyOf = (finding) =>
  [scopeOf(finding), finding.kind, finding.what, finding.element].join(' | ');

// One entry per key: a list of like rows is one finding, not one per row.
export function distinct(findings) {
  return [...new Map(findings.map((finding) => [keyOf(finding), finding])).values()];
}

// previous: { scopes, findings } of the last run, or null. run: this run's. A screen the last run
// never pictured has nothing to compare with: its findings are "first", not "new". A screen this
// run did not picture (named arguments, a failure) is left out.
export function compare(previous, run) {
  const current = distinct(run.findings);
  const seen = new Set(previous?.scopes);
  const shot = new Set(run.scopes);
  const before = distinct(previous?.findings ?? []).filter((f) => shot.has(scopeOf(f)));
  const beforeKeys = new Set(before.map(keyOf));
  const nowKeys = new Set(current.map(keyOf));
  const comparable = current.filter((f) => seen.has(scopeOf(f)));
  return {
    new: comparable.filter((f) => !beforeKeys.has(keyOf(f))),
    stayed: comparable.filter((f) => beforeKeys.has(keyOf(f))),
    gone: before.filter((f) => !nowKeys.has(keyOf(f))),
    first: current.filter((f) => !seen.has(scopeOf(f))),
  };
}

// What the next run compares with: this run, and the last one's screens this run did not picture.
export function carryOver(previous, run) {
  const shot = new Set(run.scopes);
  return {
    ...run,
    scopes: [...new Set([...(previous?.scopes ?? []), ...run.scopes])],
    findings: [
      ...(previous?.findings ?? []).filter((f) => !shot.has(scopeOf(f))),
      ...distinct(run.findings),
    ],
  };
}

const COLUMNS = ['new', 'gone', 'stayed', 'first'];
const HEAD = 'NEW | GONE | STAYED | FIRST';

const counts = (result, matches) =>
  COLUMNS.map((column) => result[column].filter(matches).length).join(' | ');

const line = (f) =>
  `  ${f.screen} ${f.state} ${f.window}: ${f.kind} (${f.what}${f.by ? `, ${f.by}` : ''}) ` +
  `${f.element}${f.text ? ` "${f.text}"` : ''}`;

// The run's report as text: a row per screen, state and window with a finding, the counts by
// kind, then every NEW, GONE and first finding by name.
export function report(previous, result) {
  const scopes = [...new Set(COLUMNS.flatMap((column) => result[column]).map(scopeOf))].sort();
  const lines = [
    previous
      ? `Compared with the run of ${previous.when} at ${previous.commit}.`
      : 'No previous run of this branch: this run is the baseline (all FIRST).',
    '',
    `screen | signed | window | ${HEAD}`,
    ...scopes.map((scope) => `${scope} | ${counts(result, (f) => scopeOf(f) === scope)}`),
    '',
    `kind | ${HEAD}`,
    ...KINDS.map((kind) => `${kind} | ${counts(result, (f) => f.kind === kind)}`),
    `all | ${counts(result, () => true)}`,
  ];
  for (const column of ['new', 'gone', 'first']) {
    if (result[column].length === 0) continue;
    lines.push('', `${column.toUpperCase()}:`, ...result[column].map(line));
  }
  return lines.join('\n');
}

const fileOf = (folder, branch) =>
  path.join(folder, `findings-${branch.replace(/[^\w.-]+/g, '-')}.json`);

export function readRun(folder, branch) {
  try {
    return JSON.parse(readFileSync(fileOf(folder, branch), 'utf8'));
  } catch (err) {
    if (err.code === 'ENOENT') return null;
    throw err;
  }
}

export function writeRun(folder, branch, run) {
  mkdirSync(folder, { recursive: true });
  writeFileSync(fileOf(folder, branch), JSON.stringify(run, null, 2));
}
