import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { findSimilarIds } from './fuzzy.ts';

describe('findSimilarIds', () => {
  it('returns similar ids within distance 2 (excludes exact match)', () => {
    const ids = ['T1', 'T2', 'T3', 'T10'];
    assert.deepStrictEqual(findSimilarIds(ids, 'T2'), ['T1', 'T3', 'T10']);
  });

  it('sorts by distance', () => {
    const ids = ['T1', 'T2', 'T3'];
    // T1 and T3 are both distance 1 from T2, order depends on array order
    assert.deepStrictEqual(findSimilarIds(ids, 'T2'), ['T1', 'T3']);
  });

  it('returns empty array when nothing is similar', () => {
    const ids = ['T1', 'T2'];
    assert.deepStrictEqual(findSimilarIds(ids, 'X99'), []);
  });
});
