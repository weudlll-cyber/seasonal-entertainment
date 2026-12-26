// ============================================================
// File:        chartGeometry.test.js
// Path:        client/src/prices/chartGeometry.test.js
// Project:     Seasonal Entertainment
// Description: nearestIndex (binary search) picks exactly the point a linear scan picks, ties
//              included, over many random ascending lines with equal x values and whole-number
//              positions that sit exactly between two points.
// ============================================================

import { describe, expect, it } from 'vitest';
import { nearestIndex } from './chartGeometry.js';

// The reference: the first point with the smallest distance.
function linearNearest(points, x) {
  let best = 0;
  points.forEach(([px], i) => {
    if (Math.abs(px - x) < Math.abs(points[best][0] - x)) best = i;
  });
  return best;
}

// A small seeded generator, so a failure repeats.
function random(seed) {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('nearestIndex', () => {
  it('picks what the linear scan picks over random lines and positions', () => {
    const next = random(7);
    for (let round = 0; round < 400; round += 1) {
      const length = 1 + Math.floor(next() * 12);
      const xs = Array.from({ length }, () => Math.floor(next() * 20)).sort((a, b) => a - b);
      const points = xs.map((x, i) => [x, i]);
      for (let probe = -3; probe <= 24; probe += 0.5) {
        expect(nearestIndex(points, probe)).toBe(linearNearest(points, probe));
      }
      const fine = (next() - 0.2) * 26;
      expect(nearestIndex(points, fine)).toBe(linearNearest(points, fine));
    }
  });

  it('takes the earlier point on a tie and the first of equal ones', () => {
    expect(
      nearestIndex(
        [
          [1, 0],
          [3, 0],
        ],
        2
      )
    ).toBe(0);
    expect(nearestIndex([[2], [2], [2]], 2)).toBe(0);
    expect(nearestIndex([[1], [2], [2], [4]], 3)).toBe(1);
  });

  it('can fail: a wrong pick is told apart from the right one', () => {
    expect(nearestIndex([[0], [10]], 9)).toBe(1);
    expect(nearestIndex([[0], [10]], 1)).toBe(0);
  });
});
