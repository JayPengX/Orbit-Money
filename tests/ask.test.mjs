// 問我的帳's facts (lib/ask.mjs): the phone adds up the books; every number
// the AI may say is here, once, lean.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as C from '../public/lib/cats.mjs';
import { booksFacts, askTables, byPay } from '../public/lib/ask.mjs';

test('the facts: tables by id (by category, how it was paid, inside a category, places, against last month, the week, the budget), each number once', () => {
  C.useCats({});
  const b = B.emptyBooks();
  const T = Date.UTC(2026, 10, 1);
  B.put(b, 'accts', { id: 'cash', name: '現金', kind: 'cash' }, T);
  B.put(b, 'accts', { id: 'cc', name: '國泰CUBE', kind: 'credit' }, T);
  B.put(b, 'cards', { id: 'lp', acct: 'cc', name: 'LINE Pay' }, T);
  B.put(b, 'cards', { id: 'v', acct: 'cc', name: '實體卡', last4: '8812' }, T);
  const e = (id, d, amt, more = {}) => B.put(b, 'entries', { id, d, k: 'out', amt, cat: 'food', sub: 'food:lunch', a: 'cash', via: '', note: '', ...more }, T);
  e('a', '2026-11-03', 120, { note: '全家' });
  e('b', '2026-11-04', 95, { note: '全家', a: 'cc', via: 'lp' });
  e('c', '2026-11-09', 1290, { cat: 'fun', sub: 'fun:games', note: 'Steam', a: 'cc', via: 'v', also: [{ a: 'cash', amt: 90 }] });
  e('d', '2026-10-05', 300, { sub: 'food:dinner' });
  e('i', '2026-11-01', 2000, { k: 'in', cat: 'allowance', sub: '' });
  B.put(b, 'budgets', { id: 'all', cat: '', amt: 5000 }, T);
  // (How it was paid: by the card used, a part paid another way under that way.)
  assert.deepEqual(byPay(b, '2026-11-01', '2026-11-10').map(p => [p.label, p.amt, p.n]), [['實體卡 •8812', 1200, 1], ['現金', 210, 2], ['國泰CUBE LINE Pay', 95, 1]]);
  const { tables } = askTables(b, '2026-11-10');
  assert.deepEqual(tables.pay0.rows.map(r => r.amt), [1200, 210, 95]);
  assert.deepEqual(tables.budget.rows.map(r => r.amt), [5000, 1505, 3495]);
  const f = booksFacts(b, '2026-11-10');
  assert.match(f, /^\[cat0\] 11月（到今天）花在哪: 娛樂 1290; 餐飲 215$/m);
  assert.match(f, /^\[pay0\] .*實體卡 •8812 1200 \(1 times\); 現金 210 \(2 times\)/m);
  assert.match(f, /^\[place0\] .*全家 215 \(2 times\)/m);
  assert.match(f, /^\[vs\] .*餐飲 215 \(was 300\)/m);
  assert.match(f, /^\[week\] .*這週 1290; 上週 215/m);
  assert.match(f, /^\[budget\] .*還剩 3495/m);
  assert.ok(f.length < 1500, `lean: ${f.length}`);
  assert.ok(!/\d,\d{3}/.test(f), 'no thousands commas');
});

test('每月回顧: last month in the first week, against the month before; one suggestion with its own number (12-03)', async () => {
  const { reviewMonth, reviewOf, suggestOf } = await import('../public/lib/month.mjs');
  C.useCats({});
  const b = B.emptyBooks();
  const T = Date.UTC(2026, 10, 1);
  const e = (id, d, amt, more = {}) => B.put(b, 'entries', { id, d, k: 'out', amt, cat: 'food', sub: 'food:lunch', a: 'cash', via: '', note: '', ...more }, T);
  e('a', '2026-10-03', 120, { note: '全家' });
  e('b', '2026-10-04', 95, { note: '全家' });
  e('c', '2026-10-09', 1290, { cat: 'fun', sub: 'fun:games' });
  e('d', '2026-09-05', 300);
  e('i', '2026-10-01', 2000, { k: 'in', cat: 'allowance', sub: '' });
  assert.equal(reviewMonth('2026-11-03'), '2026-10');
  assert.equal(reviewMonth('2026-11-08'), null);
  const v = reviewOf(b, '2026-10');
  assert.equal(v.spent, 1505);
  assert.equal(v.before, 300);
  assert.equal(v.top.cat, 'fun');
  assert.equal(v.up.cat, 'fun');
  assert.equal(v.kept, 25);
  assert.equal(v.n, 3);
  assert.equal(v.perDay, 49);
  assert.deepEqual(v.cats.map(c => c.share), [86, 14]);
  assert.equal(v.big.amt, 1290);
  // (What grew, back to the month before: its own number.)
  const s = suggestOf(v);
  assert.match(s.text, /NT\$1,290/);
  // (A place gone to many times: one fewer a week, priced.)
  for (let d = 1; d <= 20; d++) e(`p${d}`, `2026-10-${String(d).padStart(2, '0')}`, 60, { note: '7-ELEVEN' });
  const w = suggestOf(reviewOf(b, '2026-10'));
  assert.match(w.text, /7-ELEVEN 去了 20 次，一次約 NT\$60；每週少去 2 次，一個月約省 NT\$480/);
  assert.equal(reviewOf(b, '2026-08'), null, 'nothing spent: no review');
});

// (11-18) An amount from 1,900 to 2,099 was taken for a year and left bare.
test('the AI’s line: figures as the app writes money, a year only where it reads as one', async () => {
  const { commas } = await import('../public/lib/ask.mjs');
  assert.equal(commas('這個月餐飲花了 2050 元，比上個月多 1980。'), '這個月餐飲花了 2,050 元，比上個月多 1,980。');
  assert.equal(commas('Food took 2050 of the 12169 spent.'), 'Food took 2,050 of the 12,169 spent.');
  assert.equal(commas('Decathlon 2050, Income 1999, Market 2000'), 'Decathlon 2,050, Income 1,999, Market 2,000');
  assert.equal(commas('從 2026 年 11 月 1 日開始記，到今天花了 2026。'), '從 2026 年 11 月 1 日開始記，到今天花了 2,026。');
  for (const t of ['帳本從 2026-11-01 開始', '2026/11/1 起', 'Since Nov 1, 2026 you logged 12 entries', 'In 2026 so far', 'November 2026 was lighter', '花了 300 元'])
    assert.equal(commas(t), t, t);
  // The place the AI's words are shown uses it (月回顧's line is the phone's own since 12-03).
  const { readFile } = await import('node:fs/promises');
  for (const f of ['ask.mjs']) {
    const src = await readFile(new URL(`../public/views/${f}`, import.meta.url), 'utf8');
    assert.match(src, /commas\(/, f);
    assert.doesNotMatch(src, /\(19\|20\)/, f);
  }
});


// Jay 12-28 ("still fucking stupid"): asked whether this month's income beat
// last month's, it said last month had none. The facts never held last
// month's income; now every month shown has its income, by month and by category.
const bookOf = () => {
  C.useCats({});
  const b = B.emptyBooks();
  const T = Date.UTC(2026, 9, 1);
  B.put(b, 'accts', { id: 'cash', name: '現金', kind: 'cash' }, T);
  const e = (id, d, amt, more = {}) => B.put(b, 'entries', { id, d, k: 'out', amt, cat: 'food', sub: 'food:lunch', a: 'cash', via: '', note: '', ...more }, T);
  e('a', '2026-10-03', 120, { note: '示範便利店' });
  e('b', '2026-11-04', 95, { note: '示範便利店 飯糰' });
  e('c', '2026-12-09', 65, { note: '示範便利店' });
  e('d', '2026-12-10', 1290, { cat: 'fun', sub: 'fun:games', note: '示範遊戲商店' });
  e('i1', '2026-10-01', 8000, { k: 'in', cat: 'family', sub: '' });
  e('i2', '2026-11-01', 9000, { k: 'in', cat: 'family', sub: '' });
  e('i3', '2026-12-01', 10500, { k: 'in', cat: 'family', sub: '' });
  e('i4', '2026-12-20', 1000, { k: 'in', cat: 'gift', sub: '' });
  return b;
};

test('問我的帳: last month’s income is in the facts (by month, by category, the same stretch), and what’s left each month', () => {
  const b = bookOf();
  const f = booksFacts(b, '2026-12-28', { q: '這個月收入比上個月多嗎' });
  assert.match(f, /^Months in the book: 12月（到今天） spent 1355, income 11500; 11月 spent 95, income 9000; 10月 spent 120, income 8000$/m);
  assert.match(f, /^\[incm\] 每月收入: 12月（到今天） 11500; 11月 9000; 10月 8000$/m);
  assert.match(f, /^\[inc1\] 11月收入: .* 9000$/m);
  assert.match(f, /^\[vsin\] 收入比上個月同期（到 11\/28）: 收入 11500 \(was 9000\)/m);
  assert.match(f, /^\[net\] .*12月（到今天） 10145; 11月 8905; 10月 7880$/m);
  // (A question with no store in it says so, so the AI never makes one up.)
  assert.match(f, /^No note or store in the books matches/m);
});

test('問我的帳: a store the question names is looked up in the books, month by month; the question’s own words never match', () => {
  const b = bookOf();
  const { tables, words } = askTables(b, '2026-12-28', { q: '我在示範便利店一共花多少？' });
  assert.deepEqual(words, ['示範便利店']);
  assert.deepEqual(tables.find0.rows.map(r => [r.label, r.amt, r.n]), [['12月（到今天）', 65, 1], ['11月', 95, 1], ['10月', 120, 1]]);
  assert.deepEqual(tables.findlist0.rows.map(r => r.amt), [65, 95, 120]);
  assert.deepEqual(askTables(b, '2026-12-28', { q: '這個月花多少' }).words, []);
});

test('問我的帳: a category the question names gets its months; over the limit whole tables go, least telling first, never half a line', () => {
  const b = bookOf();
  const { tables } = askTables(b, '2026-12-28', { q: '餐飲比平常多嗎' });
  assert.deepEqual(tables['trend.food'].rows.map(r => r.amt), [65, 95, 120]);
  const full = booksFacts(b, '2026-12-28', { q: '餐飲比平常多嗎' });
  const small = booksFacts(b, '2026-12-28', { q: '餐飲比平常多嗎', max: 700 });
  assert.ok(small.length <= 700, `kept under: ${small.length}`);
  for (const l of small.split('\n')) assert.ok(full.split('\n').includes(l), `a whole line: ${l}`);
  assert.match(small, /^\[trend\.food\]/m, 'what the question names stays');
  assert.match(small, /^\[cat0\]/m, 'this month stays');
});
