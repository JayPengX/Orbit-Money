// 到期提醒 (lib/renew.mjs): anything that runs out or renews, when, and when the phone is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as R from '../public/lib/renew.mjs';
import * as U from '../public/lib/upgrade.mjs';

// The phone in Taiwan unless a test moves it.
process.env.TZ = 'Asia/Taipei';

const T = Date.UTC(2026, 9, 27);

test('a cycle: days, months (the month’s last when shorter), years', () => {
  assert.equal(R.addCycle('2026-10-27', 30, 'day'), '2026-11-26');
  assert.equal(R.addCycle('2026-01-31', 1, 'month'), '2026-02-28');
  assert.equal(R.addCycle('2026-11-15', 3, 'month'), '2027-02-15');
  assert.equal(R.addCycle('2028-02-29', 1, 'year'), '2029-02-28');
});

test('runs out: its last day from its start; a spend logged in its category starts the next one', () => {
  const b = B.emptyBooks();
  B.put(b, 'renew', { id: 'tpass', name: 'TPASS', start: '2026-10-01', n: 30, unit: 'day', cat: 'transport', sub: 'transport:tpass' }, T);
  let s = R.standing(b, b.renew.tpass, '2026-10-27');
  assert.deepEqual([s.due, s.left, s.src], ['2026-10-30', 3, 'set']);
  assert.equal(R.standing(b, b.renew.tpass, '2026-11-02').left, -3);
  B.put(b, 'entries', { id: 'e', d: '2026-10-31', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  s = R.standing(b, b.renew.tpass, '2026-11-02');
  assert.deepEqual([s.due, s.src, s.e.id], ['2026-11-29', 'entry', 'e']);
  // First ridden later than bought: its own `from`.
  B.put(b, 'entries', { ...b.entries.e, from: '2026-11-03' }, T);
  assert.equal(R.standing(b, b.renew.tpass, '2026-11-02').due, '2026-12-02');
  // Another sub of the category doesn't count.
  B.put(b, 'entries', { id: 'm', d: '2026-11-20', k: 'out', amt: 30, cat: 'transport', sub: 'transport:mrt', a: 'cash' }, T);
  assert.equal(R.standing(b, b.renew.tpass, '2026-11-02').due, '2026-12-02');
  assert.equal(R.renewedBy(b.renew.tpass, { due: '2026-12-02' }), '2026-12-03');
});

test('renews by itself: the next charge on or after today; nothing set: not placed', () => {
  const b = B.emptyBooks();
  B.put(b, 'renew', { id: 'n', name: 'Claude Pro', start: '2026-08-15', n: 1, unit: 'month', roll: true }, T);
  B.put(b, 'renew', { id: 'y', name: '信用卡年費', start: '2025-12-01', n: 1, unit: 'year', roll: true }, T);
  B.put(b, 'renew', { id: 'z', name: '健身房', start: '', n: 1, unit: 'month' }, T);
  const list = R.reminders(b, '2026-10-27');
  assert.deepEqual(list.map(x => [x.r.id, x.due, x.left]), [['n', '2026-11-15', 19], ['y', '2026-12-01', 35], ['z', '', null]]);
  assert.equal(R.standing(b, b.renew.n, '2026-11-15').due, '2026-11-15');
  // Counted from the start each time: begun on 1/31, it renews on the month's last day,
  // never the 28th ever after; begun on a 2/29, on the 29th when there is one.
  assert.equal(R.standing(b, { start: '2026-01-31', n: 1, unit: 'month', roll: true }, '2026-03-01').due, '2026-03-31');
  assert.equal(R.standing(b, { start: '2026-01-31', n: 1, unit: 'month', roll: true }, '2026-11-12').due, '2026-11-30');
  assert.equal(R.standing(b, { start: '2024-02-29', n: 1, unit: 'year', roll: true }, '2028-01-01').due, '2028-02-29');
  assert.equal(R.standing(b, { start: '2026-08-31', n: 3, unit: 'month', roll: true }, '2027-03-01').due, '2027-05-31');
  assert.equal(R.standing(b, { start: '2026-11-01', n: 7, unit: 'day', roll: true }, '2026-11-12').due, '2026-11-15');
});

test('when the phone is told: the days before in the evening (18:00), that day in the morning (08:00), unless set; off: never', () => {
  const r = { id: 'x', at: [0, 3, 1] };
  const t = R.remindTimes(r, { due: '2026-11-25' });
  // (The day before at 18:00, the evening before while still out (by 20:00 Jay's home, too late to renew); the day itself at 08:00.)
  assert.deepEqual(t.map(x => [x.n, new Date(x.at).toISOString()]), [[3, '2026-11-22T10:00:00.000Z'], [1, '2026-11-24T10:00:00.000Z'], [0, '2026-11-25T00:00:00.000Z']]);
  assert.deepEqual(R.remindTimes({ ...r, tm: '07:15' }, { due: '2026-11-25' }).map(x => new Date(x.at).toISOString()), ['2026-11-22T10:00:00.000Z', '2026-11-24T10:00:00.000Z', '2026-11-24T23:15:00.000Z']);
  assert.deepEqual(R.remindTimes({ ...r, tm: '07:15', eve: '21:30' }, { due: '2026-11-25' }).map(x => new Date(x.at).toISOString()), ['2026-11-22T13:30:00.000Z', '2026-11-24T13:30:00.000Z', '2026-11-24T23:15:00.000Z']);
  assert.equal(R.tmOf({ tm: '25:00' }), '08:00');
  assert.equal(R.eveOf({ eve: '9pm' }), '18:00');
  // (A reminder saved before, with only its morning time: the day before moves to 18:00.)
  assert.equal(R.timeFor({ tm: '08:00' }, 1), '18:00');
  assert.equal(R.timeFor({ tm: '08:00' }, 0), '08:00');
  assert.deepEqual(R.remindTimes({ id: 'x', on: false }, { due: '2026-11-25' }), []);
  assert.deepEqual(R.remindTimes({ id: 'x' }, { due: '' }), []);
});

test('abroad: told at the hour set where the phone is, not Taiwan\'s', () => {
  process.env.TZ = 'America/Los_Angeles';
  try {
    const t = R.remindTimes({ id: 'x', at: [0], tm: '20:00' }, { due: '2026-11-25' });
    assert.equal(new Date(t[0].at).toISOString(), '2026-11-26T04:00:00.000Z');
  } finally {
    process.env.TZ = 'Asia/Taipei';
  }
});

test('older books: the TPASS settings on the category become the list’s TPASS; a TPASS logged makes one; once', () => {
  const b = B.emptyBooks();
  B.put(b, 'cats', { id: 'transport:tpass', days: 30, start: '2026-10-10', remind: { on: true, at: [3] }, amt: 1200 }, T);
  assert.equal(U.oldTpass(b), 2);
  assert.deepEqual(b.renew.tpass && [b.renew.tpass.start, b.renew.tpass.n, b.renew.tpass.at], ['2026-10-10', 30, [3]]);
  assert.equal('days' in b.cats['transport:tpass'], false);
  assert.equal(b.cats['transport:tpass'].amt, 1200);
  assert.equal(U.oldTpass(b), 0);
  // Removed: stays removed.
  B.drop(b, 'renew', 'tpass', T + 3);
  B.put(b, 'entries', { id: 'e', d: '2026-11-01', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  assert.equal(R.tpassReminder(b), 0);
  const c = B.emptyBooks();
  B.put(c, 'entries', { id: 'e', d: '2026-11-01', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  assert.equal(R.tpassReminder(c), 1);
  assert.equal(R.standing(c, c.renew.tpass, '2026-11-02').due, '2026-11-30');
});

// (11-17) The TPASS reminder removed stays removed, however long ago: its mark
// outlives the 120 days other removals are kept, or a TPASS logged made it again.
test('the TPASS reminder removed never comes back', () => {
  const now = Date.UTC(2026, 10, 17);
  let b = B.emptyBooks();
  B.put(b, 'accts', { id: 'cash', name: '現金', kind: 'cash', open: 0, inTotal: true }, now);
  B.put(b, 'entries', { id: 'e1', d: '2026-11-01', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, now);
  R.tpassReminder(b);
  B.drop(b, 'renew', 'tpass', now);
  b = B.mergeBooks(b, B.unpackBooks(JSON.parse(JSON.stringify(B.packBooks(b)))), now + 200 * 86_400_000);
  assert.equal(R.tpassReminder(b), 0);
  assert.equal(b.renew.tpass.del, 1);
});

// 續購 two days before a TPASS ended put its NT$1,200 on the day the new one
// starts (11-21, proven 11-18): the bank short of it till then, and across a
// month's end in the next month's spending.
test('續購 logs the spend today; the new one still starts the day after this one ends', () => {
  const b = B.emptyBooks();
  B.put(b, 'renew', { id: 'tpass', name: 'TPASS', start: '', n: 30, unit: 'day', roll: false, cat: 'transport', sub: 'transport:tpass', on: true }, T);
  B.put(b, 'entries', { id: 'e', d: '2026-10-22', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  const s = R.standing(b, b.renew.tpass, '2026-11-18');
  assert.deepEqual([s.due, s.left], ['2026-11-20', 2]);
  const x = R.renewSpend(b.renew.tpass, s, '2026-11-18');
  assert.deepEqual(x, { d: '2026-11-18', from: '2026-11-21' });
  B.put(b, 'entries', { id: 'f', d: x.d, from: x.from, k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  assert.equal(R.standing(b, b.renew.tpass, '2026-11-18').due, '2026-12-20');
  // Ended already: it starts today, nothing more to keep.
  assert.deepEqual(R.renewSpend(b.renew.tpass, { due: '2026-11-10', left: -8 }, '2026-11-18'), { d: '2026-11-18', from: '' });
});

// (11-18) 更多's 到期提醒 row said 今天 for a pass that ended days ago (the
// soonest is the one furthest past its day).
test('how soon, in a word: one that ended is 已到期, never 今天', async () => {
  const b = B.emptyBooks();
  B.put(b, 'renew', { id: 'tpass', name: 'TPASS', start: '2026-10-01', n: 30, unit: 'day', roll: false, cat: '', sub: '' }, T);
  const first = R.reminders(b, '2026-11-18')[0];
  assert.equal(first.left, -19);
  assert.deepEqual(R.soonWords(first.left), ['已到期', 'Ended']);
  assert.deepEqual(R.soonWords(0), ['今天', 'Today']);
  assert.deepEqual(R.soonWords(3), ['3 天後', 'in 3 d']);
  assert.deepEqual(R.soonWords(null), ['', '']);
  // 更多's row uses it.
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../public/views/more.mjs', import.meta.url), 'utf8');
  assert.match(src, /W\(\.\.\.soonWords\(next\?\.due \? next\.left : null\)\)/);
  assert.doesNotMatch(src, /dueIn/);
});

