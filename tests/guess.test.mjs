// 記一筆's guesses (lib/guess.mjs): from the person's own entries most like now.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as G from '../public/lib/guess.mjs';

// The books' days and hours are the phone's own (2026-11-06): these run on a phone in Taiwan.
process.env.TZ = 'Asia/Taipei';

// A Taiwan time on a day, as ms.
const at = (d, hm) => Date.parse(`${d}T${hm}:00+08:00`);
const HOME = '24.804,120.968';
const OFFICE = '24.786,121.017';
function books() {
  const b = B.emptyBooks();
  let n = 0;
  const add = (d, hm, cat, sub, amt, a, more = {}) => B.put(b, 'entries', { id: `e${n++}`, d, k: 'out', cat, sub, amt, a, via: '', t: at(d, hm), ...more }, at(d, hm));
  // Weekday mornings: breakfast NT$60 in cash near home; lunch NT$120 on LINE Pay at the office.
  for (const d of ['2026-10-19', '2026-10-20', '2026-10-21', '2026-10-22', '2026-10-23', '2026-10-26', '2026-10-27']) {
    add(d, '07:40', 'food', 'food:breakfast', 60, 'cash', { pl: HOME });
    add(d, '12:15', 'food', 'food:lunch', 120, 'linepay', { pl: OFFICE });
  }
  // Afternoons at the office: bubble tea on LINE Pay.
  for (const d of ['2026-10-20', '2026-10-22', '2026-10-27']) add(d, '15:30', 'drink', 'drink:tea', 55, 'linepay', { pl: OFFICE });
  // Weekend evenings: a movie by credit card.
  for (const d of ['2026-10-18', '2026-10-25']) add(d, '19:00', 'fun', 'fun:movie', 320, 'cc');
  // Once, YouBike near home at 07:50 (the place says it's not breakfast-only there).
  add('2026-10-28', '07:50', 'transport', 'transport:youbike', 10, 'ez', { pl: '24.810,120.990' });
  // Imported and repeated ones say nothing about the hour.
  B.put(b, 'entries', { id: 'inv-AA1', d: '2026-10-27', k: 'out', cat: 'daily', amt: 400, a: 'cc', t: at('2026-10-29', '07:45') }, 0);
  B.put(b, 'entries', { id: 'r-rent-2026-10-01', d: '2026-10-01', k: 'out', cat: 'home', amt: 9000, a: 'bank', t: at('2026-10-01', '07:45') }, 0);
  return b;
}

test('the hour picks the category, its sub and the way to pay', () => {
  const b = books();
  const morning = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '07:35') });
  const g = G.guessWhat(morning);
  assert.equal(g.k, 'out');
  assert.equal(g.cat, 'food');
  assert.equal(g.sub, 'food:breakfast');
  assert.deepEqual(G.guessPay(morning, g)[0], { a: 'cash', via: '', s: G.guessPay(morning, g)[0].s });
  assert.equal(G.guessAmts(morning, g)[0].amt, 60);

  const noon = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '12:05') });
  const n = G.guessWhat(noon);
  assert.equal(n.sub, 'food:lunch');
  assert.equal(G.guessPay(noon, n)[0].a, 'linepay');

  const tea = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '15:20') });
  assert.equal(G.guessWhat(tea).cat, 'drink');
});

test('the kind of day counts: a weekend evening is the movie, a weekday one is not', () => {
  const b = books();
  const sat = G.cluesFor(b, { day: '2026-11-01', at: at('2026-11-01', '19:10') });
  assert.equal(G.guessWhat(sat).cat, 'fun');
  assert.equal(G.guessPay(sat, { k: 'out', cat: 'fun' })[0].a, 'cc');
});

test('where the phone is outweighs the hour alone', () => {
  const b = books();
  // 07:45, but standing where the YouBike was taken.
  const bike = G.cluesFor(b, { day: '2026-10-30', at: at('2026-10-30', '07:45'), pl: '24.8105,120.9905' });
  assert.equal(G.guessWhat(bike).cat, 'food', 'one ride does not beat a week of breakfasts');
  B.put(b, 'entries', { id: 'yb2', d: '2026-10-29', k: 'out', cat: 'transport', sub: 'transport:youbike', amt: 10, a: 'ez', t: at('2026-10-29', '07:52'), pl: '24.810,120.990' }, 0);
  const again = G.cluesFor(b, { day: '2026-10-30', at: at('2026-10-30', '07:45'), pl: '24.810,120.990' });
  const g = G.guessWhat(again);
  assert.equal(g.cat, 'transport');
  assert.equal(g.sub, 'transport:youbike');
  assert.equal(G.guessPay(again, g)[0].a, 'ez');
});

test('a category picked by hand gets its own likeliest sub, way to pay and amounts', () => {
  const b = books();
  const c = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '07:35') });
  assert.equal(G.guessSubIn(c, 'out', 'drink'), 'drink:tea');
  assert.equal(G.guessSubIn(c, 'out', 'pet'), null);
  assert.equal(G.guessPay(c, { k: 'out', cat: 'drink' })[0].a, 'linepay');
  // A category never used: the way the person pays at this hour.
  assert.equal(G.guessPay(c, { k: 'out', cat: 'pet' })[0].a, 'cash');
  assert.deepEqual(G.guessAmts(c, { k: 'out', cat: 'food' }).map(x => x.amt), [60, 120]);
});

test('repeats, automatic top-ups and old entries are no clues; imports carry no hour', () => {
  const b = books();
  B.put(b, 'entries', { id: 'old', d: '2026-01-01', k: 'out', cat: 'pet', amt: 5, a: 'cash', t: at('2026-01-01', '07:40') }, 0);
  B.put(b, 'entries', { id: 'auto', d: '2026-10-28', k: 'in', cat: 'topup', amt: 500, a: 'ez', auto: 'reload', t: at('2026-10-28', '07:40') }, 0);
  const c = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '07:40') });
  const ids = c.map(x => x.e.id);
  assert.ok(!ids.includes('old') && !ids.includes('auto') && !ids.includes('r-rent-2026-10-01'));
  const inv = c.find(x => x.e.id === 'inv-AA1');
  const bf = c.find(x => x.e.id === 'e12');
  assert.ok(inv.w < bf.w);
});

test('nothing logged: what most people log at the hour; income on its own day of the month', () => {
  assert.equal(G.guessWhat([]), null);
  const fresh = G.cluesFor(B.emptyBooks(), { day: '2026-10-29', at: at('2026-10-29', '12:10') });
  assert.deepEqual([G.guessWhat(fresh).cat, G.guessWhat(fresh).sub], ['food', 'food:lunch']);
  assert.equal(G.guessWhat(G.cluesFor(B.emptyBooks(), { day: '2026-10-29', at: at('2026-10-29', '07:20') })).sub, 'food:breakfast');
  const b = books();
  B.put(b, 'entries', { id: 's1', d: '2026-10-05', k: 'in', cat: 'salary', amt: 50000, a: 'bank', t: at('2026-10-05', '09:00') }, 0);
  B.put(b, 'entries', { id: 's2', d: '2026-09-05', k: 'in', cat: 'salary', amt: 50000, a: 'bank', t: at('2026-09-05', '09:00') }, 0);
  // Payday (the 5th): the pay, though most mornings are breakfast.
  const pay = G.cluesFor(b, { day: '2026-11-05', at: at('2026-11-05', '09:00') });
  assert.equal(G.guessWhat(pay).k, 'in');
  assert.equal(G.guessWhat(pay).cat, 'salary');
  // Any other morning: breakfast, and pay only when asked for income.
  const other = G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '09:00') });
  assert.equal(G.guessWhat(other).k, 'out');
  assert.equal(G.guessWhat(other, { k: 'in' }).cat, 'salary');
});

test('a catch-up goes through the day in its order', () => {
  const b = books();
  const add = (id, d, hm, cat, sub) => B.put(b, 'entries', { id, d, k: 'out', cat, sub, amt: 60, a: 'cash', via: '', t: at(d, hm) }, 0);
  // At night, nothing yet for the day, from a person who writes most days down at night: the day's first thing.
  for (const d of ['2026-10-05', '2026-10-06', '2026-10-07', '2026-10-08', '2026-10-09']) add(`n${d}`, d, '22:30', 'food', 'food:breakfast'), add(`m${d}`, d, '22:32', 'food', 'food:lunch');
  assert.equal(G.guessWhat(G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '22:30') })).sub, 'food:breakfast');
  // The morning after, for yesterday, lunch already in: what comes after lunch, not breakfast again.
  add('y1', '2026-10-28', '12:15', 'food', 'food:lunch');
  const g = G.guessWhat(G.cluesFor(b, { day: '2026-10-28', at: null }));
  assert.notEqual(g.sub, 'food:breakfast');
  assert.notEqual(g.sub, 'food:lunch');
});

test('guessNew: a first entry ever is the meal of the hour', () => {
  const g = G.guessNew(G.cluesFor(B.emptyBooks(), { day: '2026-10-29', at: at('2026-10-29', '18:40') }), { first: () => 'food' });
  assert.deepEqual([g.k, g.cat, g.sub], ['out', 'food', 'food:dinner']);
});

test('a first week: what most people log at the hour, told apart by the amount typed', () => {
  const g = (day, hm, amt = 0) => G.guessWhat(G.cluesFor(B.emptyBooks(), { day, at: at(day, hm), amt })).sub;
  // A Wednesday at 8: breakfast, unless it's a bus fare.
  assert.equal(g('2026-11-04', '08:00'), 'food:breakfast');
  assert.equal(g('2026-11-04', '08:00', 60), 'food:breakfast');
  assert.equal(g('2026-11-04', '08:00', 25), 'transport:ride');
  // Noon is lunch (no 聚餐 of its own, Jay 2026-11-03); NT$10,000 in the morning, the rent.
  assert.equal(g('2026-11-04', '12:20', 110), 'food:lunch');
  assert.notEqual(g('2026-11-04', '12:20', 600), 'food:out');
  assert.equal(g('2026-11-04', '10:00', 10000), 'home:rent');
  assert.equal(g('2026-11-04', '15:30'), 'food:drink');
});

test('what most people do gives way to the person\'s own within days: their noon is the gym', () => {
  const b = B.emptyBooks();
  const gym = d => B.put(b, 'entries', { id: `g${d}`, d, k: 'out', cat: 'fun', sub: 'fun:sport', amt: 150, a: 'cash', via: '', t: at(d, '12:10') }, at(d, '12:10'));
  const noon = () => G.guessWhat(G.cluesFor(b, { day: '2026-10-30', at: at('2026-10-30', '12:10') })).sub;
  gym('2026-10-26');
  assert.equal(noon(), 'food:lunch', 'once is no habit');
  for (const d of ['2026-10-27', '2026-10-28', '2026-10-29']) gym(d);
  assert.equal(noon(), 'fun:sport');
});

test('a note typed: the person\'s own entries with notes like it decide, else what the words say of a store', () => {
  assert.deepEqual([...G.wordsIn('阿姨便當 Big Mac')].sort(), ['big', 'mac', '便當', '姨便', '阿姨'].sort());
  assert.ok(G.wordsAlike(G.wordsIn('雞腿便當'), G.wordsIn('排骨便當')) > 0);
  assert.equal(G.wordsAlike(G.wordsIn('全家'), G.wordsIn('房租')), 0);
  const b = B.emptyBooks();
  let n = 0;
  const add = (d, hm, cat, sub, amt, note) => B.put(b, 'entries', { id: `w${n++}`, d, k: 'out', cat, sub, amt, a: 'cash', via: '', note, t: at(d, hm) }, at(d, hm));
  // Lunch at noon most days; at 全家 this person buys cat food, not a meal.
  for (const d of ['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29']) add(d, '12:10', 'food', 'food:lunch', 100, '阿姨便當');
  for (const d of ['2026-10-24', '2026-10-27']) add(d, '12:30', 'family', 'family:pet', 100, '全家 貓罐頭');
  const typed = (words, said = null) => G.guessTyped(G.cluesFor(b, { day: '2026-10-30', at: at('2026-10-30', '12:15'), amt: 100, words }), { k: 'out', said });
  assert.equal(typed('').sub, 'food:lunch', 'no note: the hour and the amount');
  assert.equal(typed('全家').sub, 'family:pet', 'their own 全家 is their pet');
  assert.equal(typed('排骨便當').sub, 'food:lunch', 'half the words alike is enough');
  // None of theirs alike: what the words say of a store comes first.
  const tea = { cat: 'food', sub: 'food:drink' };
  assert.equal(typed('五十嵐', tea), tea);
  // One of theirs against a store's words: once is no habit; twice is.
  assert.equal(typed('全家 貓罐頭', tea).sub, 'family:pet');
  B.drop(b, 'entries', 'w4', at('2026-10-30', '12:00'));
  assert.equal(typed('全家 貓罐頭', tea), tea);
});

test('places: kept to about 100 m, and how far apart', () => {
  assert.equal(G.cellOf(24.80437, 120.96812), '24.804,120.968');
  assert.equal(G.cellOf(NaN, 1), '');
  assert.ok(Math.abs(G.placeGap('25.000,121.000', '25.001,121.000') - 111) < 2);
  assert.equal(G.placeGap('', HOME), Infinity);
  assert.ok(G.placeGap(HOME, OFFICE) > 4000);
});

test('how often the guesses were right', () => {
  const b = B.emptyBooks();
  B.put(b, 'entries', { id: 'a', d: '2026-10-29', k: 'out', cat: 'food', sub: 'food:lunch', amt: 120, a: 'cash', via: '', t: 3, g: G.guessStamp({ cat: 'food', sub: 'food:lunch', a: 'cash', amt: 120 }) }, 0);
  B.put(b, 'entries', { id: 'b', d: '2026-10-29', k: 'out', cat: 'drink', sub: '', amt: 55, a: 'cash', via: '', t: 2, g: G.guessStamp({ cat: 'food', sub: 'food:snack', a: 'cash', amt: 60 }) }, 0);
  B.put(b, 'entries', { id: 'c', d: '2026-10-29', k: 'out', cat: 'drink', amt: 55, a: 'cash', t: 1 }, 0);
  // (One guessed the old way: not counted, the count is of the guesses made now.)
  B.put(b, 'entries', { id: 'd', d: '2026-10-29', k: 'out', cat: 'drink', amt: 55, a: 'cash', t: 4, g: 'food|food:lunch|cash||0' }, 0);
  assert.deepEqual(G.guessScore(b), { of: 2, what: 1, pay: 2, amt: 1 });
});

test('what was logged today counts: a second lunch is rare, and what usually comes next comes first', () => {
  const b = books();
  const add = (id, d, hm, cat, sub, amt, a) => B.put(b, 'entries', { id, d, k: 'out', cat, sub, amt, a, via: '', t: at(d, hm) }, 0);
  // Lunch already logged at 12:05: at 12:20 the guess isn't lunch again.
  add('l', '2026-10-29', '12:05', 'food', 'food:lunch', 120, 'linepay');
  const g = G.guessWhat(G.cluesFor(b, { day: '2026-10-29', at: at('2026-10-29', '12:40') }));
  assert.notEqual(g.sub, 'food:lunch');
  // A catch-up at night: breakfast just logged, so the next is what follows it (lunch), not the evening's movie.
  add('b', '2026-10-30', '22:00', 'food', 'food:breakfast', 60, 'cash');
  const next = G.guessWhat(G.cluesFor(b, { day: '2026-10-30', at: at('2026-10-30', '22:02') }));
  assert.equal(next.sub, 'food:lunch');
});

test('guessReplay guesses each entry again from what came before it', () => {
  const r = G.guessReplay(books());
  assert.ok(r.of > 10);
  assert.ok(r.what / r.of > 0.5, JSON.stringify(r));
  assert.ok(r.chips >= r.amt);
});

test('a transfer: the accounts the person usually moves between, and that pair’s usual amounts', () => {
  const b = B.emptyBooks();
  const mv = (id, d, a, to, amt, more = {}) => B.put(b, 'entries', { id, d, k: 'move', a, to, amt, t: at(d, '09:00'), ...more }, 0);
  mv('m1', '2026-10-01', 'bank', 'ez', 500);
  mv('m2', '2026-10-10', 'bank', 'ez', 500);
  mv('m3', '2026-10-20', 'bank', 'cash', 3000);
  mv('m4', '2026-10-21', 'bank', 'ez', 300);
  // (The card topping itself up isn't the person's own.)
  mv('m5', '2026-10-22', 'cc', 'ez', 500, { auto: 'reload' }), mv('m6', '2026-10-23', 'cc', 'ez', 500, { auto: 'reload' });
  const g = G.guessMove(b, { day: '2026-10-29' });
  assert.deepEqual([g[0].a, g[0].to], ['bank', 'ez']);
  assert.deepEqual(g[0].amts, [500]);
  assert.deepEqual([g[1].a, g[1].to, g[1].amts.length], ['bank', 'cash', 0]);
  assert.deepEqual(G.guessMove(B.emptyBooks(), { day: '2026-10-29' }), []);
});

// (11-18) 轉帳 opened from an account's page: that account is one of the two.
// The person's usual pair took its place (郵局's page opened 台新 → 悠遊卡), and
// a credit card's page never had the card in it.
test('a transfer opened from an account has that account in it', async () => {
  const accts = [
    { id: 'cash', kind: 'cash' },
    { id: 'taishin', kind: 'bank' },
    { id: 'post', kind: 'bank' },
    { id: 'cc', kind: 'credit', pay: 'post' },
    { id: 'cc2', kind: 'credit' },
    { id: 'ez', kind: 'ticket' },
    { id: 'ez2', kind: 'ticket', reload: { on: true, from: 'post' } },
    { id: 'line', kind: 'wallet' }
  ];
  const moves = [
    { a: 'taishin', to: 'ez', s: 3, amts: [500] },
    { a: 'taishin', to: 'post', s: 2, amts: [] },
    { a: 'gone', to: 'line', s: 1, amts: [] }
  ];
  const pair = (from, m = moves, now = {}) => G.movePair(m, accts, { from, ...now });
  // Not from an account's page: the usual pair, as before.
  assert.deepEqual(pair(''), { a: 'taishin', to: 'ez' });
  // From one: the usual pair it's in, whichever side it's on.
  assert.deepEqual(pair('post'), { a: 'taishin', to: 'post' });
  assert.deepEqual(pair('ez'), { a: 'taishin', to: 'ez' });
  // In no usual pair (an account put away isn't one): out of it…
  assert.deepEqual(pair('line'), { a: 'line', to: 'cash' });
  assert.deepEqual(pair('cash'), { a: 'cash', to: 'taishin' });
  // …or into it: a credit card from the account that pays it (else a bank), a 儲值卡 from the one that reloads it.
  assert.deepEqual(pair('cc'), { a: 'post', to: 'cc' });
  assert.deepEqual(pair('cc2'), { a: 'taishin', to: 'cc2' });
  assert.deepEqual(pair('ez2'), { a: 'post', to: 'ez2' });
  // No transfers yet and no page: from what the sheet has (never a credit card), to another account.
  assert.deepEqual(pair('', [], { a: 'line' }), { a: 'line', to: 'cash' });
  assert.deepEqual(pair('', [], { a: 'cc' }), { a: 'taishin', to: 'cash' });
  assert.deepEqual(G.movePair([], [{ id: 'cash', kind: 'cash' }], { a: 'cash' }), { a: 'cash', to: '' });
  // (An account put away, its page's 轉帳: no usual pair with it, as with none given.)
  assert.deepEqual(pair('gone'), { a: 'taishin', to: 'ez' });
  // The sheet hands the page's account on.
  const { readFile } = await import('node:fs/promises');
  const src = await readFile(new URL('../public/views/entry.mjs', import.meta.url), 'utf8');
  assert.match(src, /movePair\(moves, openAccounts\(\), \{ from, /);
});

// Outside Taiwan (2026-11-06): the hour and the day are the phone's own, never Taiwan's.
test('abroad: the hour and the day are where the phone is', () => {
  const was = process.env.TZ;
  process.env.TZ = 'America/Los_Angeles';
  try {
    const t = Date.parse('2026-11-06T20:00:00-08:00');
    assert.equal(G.hourOf(t), 20);
  } finally {
    process.env.TZ = was;
  }
});

test('a small amount typed is the person\'s fee: one paid with a transfer counts, and one near their fees, not only the same', () => {
  const b = B.emptyBooks();
  let n = 0;
  const put = (d, hm, e) => B.put(b, 'entries', { id: `e${n++}`, d, via: '', t: at(d, hm), ...e }, at(d, hm));
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11'];
  for (const d of days) {
    put(d, '12:10', { k: 'out', cat: 'food', sub: 'food:lunch', amt: 95, a: 'cash' });
    put(d, '15:20', { k: 'out', cat: 'food', sub: 'food:drink', amt: 55, a: 'linepay' });
    put(d, '18:40', { k: 'out', cat: 'food', sub: 'food:dinner', amt: 120, a: 'cash' });
  }
  // The fees: an ATM's NT$15 on a withdrawal, a transfer's NT$10, and a spend's NT$30 fee.
  put('2026-12-02', '15:00', { k: 'move', a: 'bank', to: 'cash', amt: 2000, fee: 15 });
  put('2026-12-05', '15:10', { k: 'move', a: 'bank', to: 'bank2', amt: 5000, fee: 10 });
  put('2026-12-09', '15:05', { k: 'out', cat: 'tech', sub: 'tech:device', amt: 3990, a: 'cc', fee: 30 });
  const typed = amt => G.guessTyped(G.cluesFor(b, { day: '2026-12-14', at: at('2026-12-14', '15:15'), amt }), { k: 'out' });
  for (const amt of [15, 10, 12, 20]) assert.deepEqual([amt, typed(amt).cat, typed(amt).sub], [amt, 'tax', 'tax:fee']);
  // An amount like the person's drink is still the drink at the drink's hour.
  assert.equal(typed(55).sub, 'food:drink');
});
