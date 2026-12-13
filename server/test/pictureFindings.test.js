// ============================================================
// File:        pictureFindings.test.js
// Path:        server/test/pictureFindings.test.js
// Project:     Seasonal Entertainment
// Description: How the picture run matches its findings with the previous run's
//              (scripts/pictures/findings.mjs): the same finding by screen, sign-in state,
//              window, kind and element, never by pixel values; screens not pictured now or
//              never pictured before; what the next run gets; the printed table; the data file.
// ============================================================

import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  carryOver,
  compare,
  readRun,
  report,
  scopeOf,
  writeRun,
} from '../../scripts/pictures/findings.mjs';

const finding = (over = {}) => ({
  screen: 'home',
  state: 'guest',
  window: '390x844',
  kind: 'cut',
  what: 'text cut below',
  element: 'div.card > p.text',
  by: '12px',
  text: 'Some words',
  ...over,
});

const run = (findings, scopes = findings.map(scopeOf)) => ({
  when: '2026-12-13 10:00',
  commit: 'abc1234',
  scopes,
  findings,
});

describe('compare', () => {
  it('matches a finding whose pixels and text differ', () => {
    const result = compare(run([finding()]), run([finding({ by: '40px', text: 'Other words' })]));
    expect(result.stayed).toHaveLength(1);
    expect(result.new).toEqual([]);
    expect(result.gone).toEqual([]);
  });

  it.each([
    ['screen', { screen: 'chat' }],
    ['sign-in state', { state: 'member' }],
    ['window', { window: '1280x630' }],
    ['kind', { kind: 'overlap', what: 'covered' }],
    ['element', { element: 'div.card > h2' }],
  ])('tells findings apart by %s', (_, change) => {
    const scopes = [scopeOf(finding()), scopeOf(finding(change))];
    const result = compare(run([finding()], scopes), run([finding(change)], scopes));
    expect(result.new).toHaveLength(1);
    expect(result.gone).toHaveLength(1);
    expect(result.stayed).toEqual([]);
  });

  it('counts like rows once', () => {
    const rows = [finding({ text: 'one' }), finding({ text: 'two' })];
    expect(compare(run(rows), run(rows)).stayed).toHaveLength(1);
  });

  it('leaves out a screen this run did not picture', () => {
    const other = finding({ screen: 'chat' });
    const result = compare(run([finding(), other]), run([finding()]));
    expect(result.gone).toEqual([]);
  });

  it('calls a screen never pictured before "first", not "new"', () => {
    const result = compare(run([finding()]), run([finding(), finding({ screen: 'chat' })]));
    expect(result.new).toEqual([]);
    expect(result.first).toEqual([finding({ screen: 'chat' })]);
  });

  it('finds a new fault on a screen that had none', () => {
    const result = compare(run([], [scopeOf(finding())]), run([finding()]));
    expect(result.new).toEqual([finding()]);
  });

  it('is all "first" without a previous run', () => {
    const result = compare(null, run([finding()]));
    expect(result.first).toHaveLength(1);
    expect(result.new).toEqual([]);
  });
});

describe('carryOver', () => {
  it('keeps what this run did not picture and replaces what it did', () => {
    const chat = finding({ screen: 'chat' });
    const next = carryOver(run([finding(), chat]), run([], [scopeOf(finding())]));
    expect(next.findings).toEqual([chat]);
    expect(next.scopes).toEqual([scopeOf(finding()), scopeOf(chat)]);
  });
});

describe('report', () => {
  it('prints the rows, the counts by kind and the new findings by name', () => {
    const previous = run([finding()], [scopeOf(finding())]);
    const added = finding({ kind: 'overlap', what: 'covered', by: 'under button.x' });
    const text = report(previous, compare(previous, run([finding(), added])));
    expect(text).toContain('Compared with the run of 2026-12-13 10:00 at abc1234.');
    expect(text).toContain('home | guest | 390x844 | 1 | 0 | 1 | 0');
    expect(text).toContain('overlap | 1 | 0 | 0 | 0');
    expect(text).toContain('NEW:\n  home guest 390x844: overlap (covered, under button.x)');
  });
});

describe('the data file', () => {
  it('is read back per branch, and null where there is none', () => {
    const folder = mkdtempSync(path.join(tmpdir(), 'findings-'));
    try {
      expect(readRun(folder, 'fix/a')).toBeNull();
      writeRun(folder, 'fix/a', run([finding()]));
      expect(readRun(folder, 'fix/a')).toEqual(run([finding()]));
      expect(readRun(folder, 'fix/b')).toBeNull();
    } finally {
      rmSync(folder, { recursive: true, force: true });
    }
  });
});
