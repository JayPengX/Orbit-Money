// 工具 › 設定 (Jay 12-28): the daily reminder to log.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import { logTimes } from '../public/lib/renew.mjs';

test('每天提醒記帳: the next seven days at its time; today left out once logged (not by a repeat) or its time gone; off is none', () => {
  const b = B.emptyBooks();
  const morning = Date.parse('2026-12-28T09:00:00');
  assert.deepEqual(logTimes(b, '2026-12-28', '', morning), []);
  const all = logTimes(b, '2026-12-28', '21:00', morning);
  assert.equal(all.length, 7);
  assert.deepEqual(all.map(x => x.day).slice(0, 2), ['2026-12-28', '2026-12-29']);
  assert.equal(all[0].at, Date.parse('2026-12-28T21:00:00'));
  B.put(b, 'entries', { id: 'r-rent-2026-12-28', d: '2026-12-28', k: 'out', amt: 100, a: 'cash' }, 1);
  assert.equal(logTimes(b, '2026-12-28', '21:00', morning)[0].day, '2026-12-28', 'a repeat logged itself: still asked');
  B.put(b, 'entries', { id: 'x', d: '2026-12-28', k: 'out', amt: 60, a: 'cash' }, 1);
  assert.equal(logTimes(b, '2026-12-28', '21:00', morning)[0].day, '2026-12-29');
  assert.equal(logTimes(B.emptyBooks(), '2026-12-28', '21:00', Date.parse('2026-12-28T22:00:00'))[0].day, '2026-12-29');
});
