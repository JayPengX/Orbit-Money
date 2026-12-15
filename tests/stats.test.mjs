// 統計's numbers (lib/stats.mjs): categories with their subs, accounts with
// their ways to pay, fixed against the rest, places, weekdays, months, pace.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as U from '../public/lib/upgrade.mjs';
import * as S from '../public/lib/stats.mjs';
import * as C from '../public/lib/cats.mjs';

const T = Date.UTC(2026, 10, 1);
const parent = id => C.subOf(id)?.parent || '';
function books() {
  C.useCats({});
  const b = B.emptyBooks();
  const e = (id, d, amt, more = {}) => B.put(b, 'entries', { id, d, k: 'out', amt, cat: 'tech', sub: '', a: 'card', via: '', ...more }, T);
  e('g', '2026-11-02', 1290, { sub: 'tech:software', note: 'Steam' });
  e('c', '2026-11-03', 155, { sub: 'tech:telecom', note: 'Cloudflare', fee: 5 });
  e('n', '2026-11-03', 100, { note: 'misc' });
  e('l', '2026-11-04', 300, { cat: 'food', sub: 'food:lunch', a: 'pay', also: [{ a: 'pts', amt: 50 }], note: '全家' });
  e('l2', '2026-11-05', 200, { cat: 'food', sub: 'food:lunch', a: 'cash', via: '', note: '全家 ' });
  e('r-rent-2026-11-01', '2026-11-01', 8000, { cat: 'home', sub: 'home:rent', a: 'bank', via: 'deb' });
  B.put(b, 'entries', { id: 'back', d: '2026-11-06', k: 'back', why: 'friend', of: 'l', amt: 100, a: 'cash' }, T);
  B.put(b, 'entries', { id: 'sal', d: '2026-11-05', k: 'in', amt: 30000, cat: 'salary', a: 'bank' }, T);
  B.put(b, 'entries', { id: 'old', d: '2026-10-10', k: 'out', amt: 500, cat: 'food', sub: 'food:lunch', a: 'cash' }, T);
  return b;
}
const NOV = ['2026-11-01', '2026-11-30'];

test('categories carry their subs, each its own amount; 數位 games and tools apart', () => {
  const cats = S.byCat(books(), 'out', ...NOV, parent);
  const dig = cats.find(c => c.cat === 'tech');
  assert.equal(dig.amt, 1290 + 155 + 100);
  assert.deepEqual(dig.subs, [{ sub: 'tech:software', amt: 1290 }, { sub: 'tech:telecom', amt: 155 }, { sub: '', amt: 100 }]);
  // (A friend's share comes off the lunch; the fee is 稅費's.)
  assert.equal(cats.find(c => c.cat === 'food').amt, 400);
  assert.equal(cats.find(c => c.cat === 'tax').amt, 5);
  assert.equal(cats[0].cat, 'home');
  // (Income is its own view, never in the spending.)
  assert.ok(!cats.some(c => c.cat === 'salary'));
  assert.equal(S.byCat(books(), 'in', ...NOV, parent)[0].amt, 30000);
});

test('accounts: points pay their part, a way to pay is kept apart, money back off the main part', () => {
  const list = S.byAccount(books(), 'out', ...NOV);
  const of = a => list.find(x => x.a === a)?.amt || 0;
  assert.equal(of('pts'), 50);
  assert.equal(of('pay'), 150);
  assert.equal(of('card'), 1290 + 155 + 5 + 100);
  assert.deepEqual(list.find(x => x.a === 'bank').ways, [{ via: 'deb', amt: 8000 }]);
  assert.equal(list.reduce((n, x) => n + x.amt, 0), S.total(books(), 'out', ...NOV));
});

test('the shape: fixed (a repeat), day to day, fees, money back', () => {
  const s = S.shape(books(), ...NOV);
  assert.equal(s.fixed, 8000);
  assert.equal(s.fees, 5);
  assert.equal(s.back, 100);
  assert.equal(s.fixed + s.variable + s.fees, s.total);
});

test('不計入: categories left out are left out of every figure, money back with them', () => {
  const b = { ...books(), skip: new Set(['home', 'food']) };
  assert.equal(S.total(b, 'out', ...NOV), 1290 + 155 + 100 + 5);
  assert.deepEqual(S.byCat(b, 'out', ...NOV, parent).map(c => c.cat), ['tech', 'tax']);
  const s = S.shape(b, ...NOV);
  assert.equal(s.fixed, 0);
  assert.equal(s.back, 0);
  assert.equal(S.byAccount(b, 'out', ...NOV).reduce((n, x) => n + x.amt, 0), S.total(b, 'out', ...NOV));
  // (Income keeps its own; the books themselves are untouched.)
  assert.equal(S.total(b, 'in', ...NOV), 30000);
  assert.equal(S.total(books(), 'out', ...NOV), 8000 + 400 + 1290 + 155 + 100 + 5);
});

test('不計入 down to a sub: one sub, or the entries with none, and shares count the rest', () => {
  const b = { ...books(), skip: new Set(['tech:software', 'tech/-']) };
  const dig = S.byCat(b, 'out', ...NOV, parent).find(c => c.cat === 'tech');
  assert.deepEqual(dig.subs, [{ sub: 'tech:telecom', amt: 155 }]);
  assert.equal(S.total(b, 'out', ...NOV), 8000 + 400 + 155 + 5);
  // (A friend's share goes with its lunch when lunch is off.)
  assert.equal(S.shape({ ...books(), skip: new Set(['food:lunch']) }, ...NOV).back, 0);
});

test('changes against the period before, largest first, new ones too', () => {
  const ch = S.changes(books(), 'out', { from: NOV[0], to: NOV[1] }, { from: '2026-10-01', to: '2026-10-31' });
  assert.equal(ch[0].cat, 'home');
  const food = ch.find(x => x.cat === 'food');
  assert.deepEqual([food.before, food.amt, food.diff], [500, 400, -100]);
});

test('places: a store seen twice, spelled a little differently, is one', () => {
  const p = S.places(books(), 'out', ...NOV);
  assert.equal(p.length, 1);
  assert.equal(p[0].n, 2);
  assert.equal(p[0].amt, 400);
});

test('largest, weekdays, months, pace, the share kept', () => {
  const b = books();
  assert.deepEqual(S.largest(b, 'out', ...NOV, 2).map(l => l.e.id), ['r-rent-2026-11-01', 'g']);
  const wd = S.weekdays(b, '2026-11-01', '2026-11-07', '2026-11-30');
  assert.equal(wd[6].amt, 8000); // 11-01 is a Sunday
  assert.equal(wd[6].avg, 8000);
  const m = S.months(b, '2026-11', 2);
  assert.deepEqual(m.map(x => x.ym), ['2026-10', '2026-11']);
  assert.equal(m[0].out, 500);
  assert.equal(m[1].in, 30000);
  assert.equal(S.months(b, '2026-11', 2, { cat: 'food', sub: 'food:lunch', kind: 'out' })[1].out, 400);
  // (Rent once, the rest at its pace over 30 days.)
  const day = S.total(b, 'out', '2026-11-01', '2026-11-10') - 8000;
  assert.equal(S.pace(b, '2026-11', '2026-11-10'), Math.round(8000 + (day / 10) * 30));
  assert.equal(S.pace(b, '2026-11', '2026-11-02'), null);
  assert.equal(S.pace(b, '2026-10', '2026-11-10'), null);
  assert.equal(S.kept(1000, 250), 0.75);
  assert.equal(S.kept(0, 250), null);
  assert.equal(S.firstDay(b), '2026-10-10');
});

test('數位 is gone (Jay 12-12): what was under it lands by what it was for, once; a choice made after stands', () => {
  C.useCats({});
  const b = B.emptyBooks();
  B.put(b, 'entries', { id: 'i', d: '2026-11-01', k: 'out', amt: 30, cat: 'digital', sub: 'digital:subs', note: 'iCloud+' }, T);
  B.put(b, 'entries', { id: 'n', d: '2026-11-01', k: 'out', amt: 390, cat: 'digital', sub: 'digital:subs', note: 'Netflix' }, T);
  B.put(b, 'entries', { id: 's', d: '2026-11-01', k: 'out', amt: 990, cat: 'digital', sub: '', note: 'Steam 夏季特賣' }, T);
  B.put(b, 'entries', { id: 'x', d: '2026-11-01', k: 'out', amt: 99, cat: 'digital', sub: '', note: '' }, T);
  assert.ok(U.upgradeCats(b, T + 1) >= 3);
  assert.equal(b.entries.i.sub, 'tech:software');
  assert.equal(b.entries.n.sub, 'fun:media');
  assert.equal(b.entries.s.sub, 'fun:games');
  // (Nothing says what it was: 其他, and listed to pick.)
  assert.equal(b.entries.x.cat, 'other');
  assert.deepEqual(b.opt.recat.loose, ['x']);
  B.put(b, 'entries', { ...b.entries.i, cat: 'fun', sub: 'fun:media' }, T + 2);
  assert.equal(U.upgradeCats(b, T + 3), 0);
  assert.equal(b.entries.i.sub, 'fun:media');
});

test('趨勢: month by month and year by year, each with its categories, 不計入 too', () => {
  const m = S.trendOf(books(), 'out', '2026-10-01', '2026-11-30');
  assert.deepEqual(m.map(x => x.key), ['2026-10', '2026-11']);
  assert.equal(m[0].amt, 500);
  assert.equal(m[1].amt, S.total(books(), 'out', ...NOV));
  assert.equal(m[1].cats.get('home'), 8000);
  const y = S.trendOf({ ...books(), skip: new Set(['home']) }, 'out', '2025-01-01', '2026-12-31', 'year');
  assert.deepEqual(y.map(x => [x.key, x.amt]), [['2025', 0], ['2026', 500 + S.total(books(), 'out', ...NOV) - 8000]]);
});

test('periods: weeks start on Monday, months and years by their key', () => {
  assert.equal(S.periodKey('week', '2026-11-01'), '2026-10-26');
  assert.equal(S.periodKey('week', '2026-11-02'), '2026-11-02');
  assert.deepEqual(S.periodKeys('week', '2026-11-01', '2026-11-10'), ['2026-10-26', '2026-11-02', '2026-11-09']);
  const w = S.trendOf(books(), 'out', '2026-10-26', '2026-11-08', 'week', l => l.cat === 'food');
  assert.deepEqual(w.map(x => x.amt), [0, 400]);
});

// 統計's 日 scale (2026-11-03): a day is its own period.
test('periodKey and periodKeys by the day', () => {
  assert.equal(S.periodKey('day', '2026-11-03'), '2026-11-03');
  assert.deepEqual(S.periodKeys('day', '2026-10-30', '2026-11-02'), ['2026-10-30', '2026-10-31', '2026-11-01', '2026-11-02']);
  assert.deepEqual(S.periodKeys('week', '2026-11-03', '2026-11-10'), ['2026-11-02', '2026-11-09']);
});

// A tap on the card (a month, a step, a scale) redraws through the app, which
// draws the tab's title too: drawn by the view alone, the title went and the
// page rose under the finger (Jay 2026-11-03).
test('統計 redraws through the app, keeping its title', async () => {
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../public/views/stats.mjs', import.meta.url), 'utf8');
  assert.match(src, /const redraw = \(\) => hooks\.render\(\);/);
  assert.doesNotMatch(src.replace(/export function renderStats\(box\)/, ''), /renderStats\(box\)/);
});

// Jay 12-12: mid-month 統計 compared half of December with all of November
// ("my budget drop a lot but it's the middle of the month"), and wanted each
// category against the last few months, honest when only a few are logged or
// one was logged from late.
function usualBooks() {
  C.useCats({});
  const b = B.emptyBooks();
  const e = (id, d, amt, cat = 'fun', sub = '') => B.put(b, 'entries', { id, d, k: 'out', amt, cat, sub, a: 'cash' }, T);
  e('aug', '2026-08-20', 9000); // the books start on Aug 20: August is not a whole month
  e('sep1', '2026-09-05', 1000);
  e('sep2', '2026-09-25', 2000); // September's big trip
  e('oct1', '2026-10-03', 300);
  e('oct2', '2026-10-20', 200);
  e('nov1', '2026-11-10', 400);
  e('nov2', '2026-11-28', 300);
  e('trip', '2026-10-15', 5000, 'shop'); // once in three months: not usual
  e('dec1', '2026-12-04', 600);
  return b;
}

test('a running period meets the same days of the one before, never all of it', () => {
  const b = usualBooks();
  const dec = { from: '2026-12-01', to: '2026-12-31' };
  const nov = { from: '2026-11-01', to: '2026-11-30' };
  assert.deepEqual(S.sameSoFar(b, dec, nov, '2026-12-12'), { from: '2026-11-01', to: '2026-11-12', part: true });
  // (Done: all of it. March's 30th meets February's last day, not March's.)
  assert.deepEqual(S.sameSoFar(b, dec, nov, '2027-01-05'), { from: '2026-11-01', to: '2026-11-30', part: false });
  assert.equal(S.sameSoFar(b, { from: '2027-03-01', to: '2027-03-31' }, { from: '2027-02-01', to: '2027-02-28' }, '2027-03-30').to, '2027-02-28');
  // (A month the books start late in is no measure: nothing to compare with.)
  assert.equal(S.sameSoFar(b, { from: '2026-09-01', to: '2026-09-30' }, { from: '2026-08-01', to: '2026-08-31' }, '2026-10-01'), null);
});

test('usual is the middle of the whole months before, by the same day too', () => {
  const u = S.usual(usualBooks(), '2026-12', '2026-12-12');
  // (August, logged from the 20th, is left out; the median, not the mean, so
  // September's trip doesn't make every month look cheap.)
  assert.deepEqual(u.months, ['2026-11', '2026-10', '2026-09']);
  assert.equal(u.cats.get('fun').amt, 700);
  assert.equal(u.cats.get('fun').soFar, 400); // (by the 12th: 1000, 300, 400)
  // (A one-off in one month of three is not usual.)
  assert.equal(u.cats.get('shop').amt, 0);
  assert.equal(u.amt, 3000);
  // (A finished month's usual is whole months; one whole month is just that month.)
  assert.equal(S.usual(usualBooks(), '2026-10', '2026-12-12').amt, 3000);
  assert.deepEqual(S.usual(usualBooks(), '2026-10', '2026-12-12').months, ['2026-09']);
  assert.equal(S.usual(usualBooks(), '2026-09', '2026-12-12'), null);
});

test('against usual: ahead of where usual is by today, over the whole, or about the same', () => {
  const u = { amt: 1000, soFar: 400 };
  assert.equal(S.againstUsual(700, u, true).say, 'more');
  assert.equal(S.againstUsual(700, u, true).mark, 0.4);
  assert.equal(S.againstUsual(1200, u, true).say, 'over');
  assert.equal(S.againstUsual(420, u, true).say, 'same');
  assert.equal(S.againstUsual(950, u, true).say, 'near');
  assert.equal(S.againstUsual(950, { amt: 1000, soFar: 900 }, true).say, 'same');
  assert.equal(S.againstUsual(100, u, true).say, 'less');
  assert.equal(S.againstUsual(900, u, false).say, 'same');
  assert.equal(S.againstUsual(300, { amt: 0, soFar: 0 }, true).say, 'none');
});

// Jay 12-15 (交通 NT$288, 平常 393, said 比平常多 243): TPASS on the 1st this month, last month's on
// the 20th. A category paid once or twice a month is judged against the whole month, never by the
// day; one not paid yet is 'later'; and the number shown is the one compared with.
test('against usual: a once-a-month payment against the whole month, the number shown the one compared', () => {
  C.useCats({});
  const b = B.emptyBooks();
  const e = (id, d, amt, cat) => B.put(b, 'entries', { id, d, k: 'out', amt, cat, sub: '', a: 'card', via: '' }, T);
  e('t11', '2026-11-20', 393, 'transport');
  e('s11', '2026-11-25', 204, 'study');
  for (let i = 1; i <= 28; i++) e(`f${i}`, `2026-11-${String(i).padStart(2, '0')}`, 300, 'food');
  e('t12', '2026-12-01', 288, 'transport');
  B.put(b, 'entries', { id: 'start', d: '2026-10-31', k: 'out', amt: 1, cat: 'food', sub: '', a: 'card', via: '' }, T);
  const u = S.usual(b, '2026-12', '2026-12-15');
  const tpass = S.againstUsual(288, u.cats.get('transport'), true);
  assert.equal(tpass.by, false);
  assert.equal(tpass.ref, 393);
  assert.equal(tpass.say, 'less');
  assert.equal(tpass.mark, null);
  assert.equal(S.againstUsual(0, u.cats.get('study'), true).say, 'later');
  // (Day by day spending is still by the day: 15 lunches by the 15th.)
  const food = S.againstUsual(4500, u.cats.get('food'), true);
  assert.equal(food.by, true);
  assert.equal(food.ref, 4500);
  assert.equal(food.say, 'same');
  // (A month over: the whole month for everything.)
  assert.equal(S.againstUsual(288, u.cats.get('transport'), false).by, false);
});
