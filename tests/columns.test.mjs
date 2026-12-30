import { test } from 'node:test';
import assert from 'node:assert/strict';
import { subCols } from '../public/lib/columns.mjs';

// Sub chips (2026-12-12): five were four and one alone, its names cut.
test('sub chips: never one alone on a row', () => {
  assert.deepEqual([1, 3, 4, 5, 6, 7, 8].map(subCols), [1, 3, 4, 3, 3, 4, 4]);
});
