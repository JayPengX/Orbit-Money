// The books (lib/books.mjs): balances, the 總資產, months, budgets, repeats, cards, merging.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';

const T = Date.UTC(2026, 9, 27);
function sample() {
  const b = B.emptyBooks();
  B.put(b, 'accts', { id: 'cash', name: '現金', kind: 'cash', open: 2000, inTotal: true }, T);
  B.put(b, 'accts', { id: 'bank', name: '玉山', kind: 'bank', open: 50000, inTotal: true }, T);
  B.put(b, 'accts', { id: 'cc', name: 'CUBE', kind: 'credit', open: -1000, inTotal: true, pay: 'bank', close: 15, due: 3 }, T);
  B.put(b, 'accts', { id: 'save', name: '定存', kind: 'bank', open: 100000, inTotal: false }, T);
  B.put(b, 'cards', { id: 'deb', acct: 'bank', name: '金融卡' }, T);
  B.put(b, 'entries', { id: 'e1', d: '2026-10-01', k: 'out', amt: 120, cat: 'food', a: 'cash' }, T);
  B.put(b, 'entries', { id: 'e2', d: '2026-10-05', k: 'out', amt: 3000, cat: 'shop', a: 'cc' }, T);
  B.put(b, 'entries', { id: 'e3', d: '2026-10-05', k: 'in', amt: 40000, cat: 'salary', a: 'bank' }, T);
  B.put(b, 'entries', { id: 'e4', d: '2026-10-20', k: 'move', amt: 1000, a: 'bank', to: 'cc' }, T);
  B.put(b, 'entries', { id: 'e5', d: '2026-10-21', k: 'out', amt: 500, cat: 'food', a: 'bank', via: 'deb' }, T);
  B.put(b, 'entries', { id: 'e6', d: '2026-11-02', k: 'out', amt: 80, cat: 'food', a: 'cash' }, T);
  return b;
}

test('balances: opening plus what came in less what went out; a move both sides; up to a day', () => {
  const b = sample();
  assert.deepEqual(B.balances(b), { cash: 1800, bank: 88500, cc: -3000, save: 100000 });
  assert.equal(B.balances(b, '2026-10-31').cash, 1880);
});

test('the 總資產: counted accounts only, a card owing is a debt', () => {
  assert.deepEqual(B.worth(sample()), { assets: 90300, debts: 3000, net: 87300 });
});

test('a month: spent and earned by day and category; moves and balance fixes are neither', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'fix', d: '2026-10-22', k: 'adj', amt: -55, a: 'cash' }, T);
  const t = B.monthTotals(b, '2026-10');
  assert.equal(t.out, 3620);
  assert.equal(t.in, 40000);
  assert.deepEqual(t.cats, [{ cat: 'shop', amt: 3000 }, { cat: 'food', amt: 620 }]);
  assert.deepEqual(B.monthByDay(b, '2026-10')['2026-10-05'], { out: 3000, in: 40000, n: 2 });
  assert.equal(B.adjustBy(b, 'cash', 1700), -45);
});

test('a balance fix down counts as spending when said so, or always (the ones before too); never a fix up or a top-up', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'f1', d: '2026-10-22', k: 'adj', amt: -55, a: 'cash' }, T);
  B.put(b, 'entries', { id: 'f2', d: '2026-10-23', k: 'adj', amt: -200, a: 'cash', spend: true }, T);
  B.put(b, 'entries', { id: 'f3', d: '2026-10-24', k: 'adj', amt: 300, a: 'cash', spend: true }, T);
  B.put(b, 'entries', { id: 'f4', d: '2026-10-24', k: 'adj', amt: -500, a: 'cash', auto: 'reload' }, T);
  let t = B.monthTotals(b, '2026-10');
  assert.equal(t.out, 3620 + 200);
  assert.ok(t.cats.some(c => c.cat === 'adj' && c.amt === 200));
  b.opt = { ...b.opt, adjSpend: 'always' };
  t = B.monthTotals(b, '2026-10');
  assert.equal(t.out, 3620 + 255);
  // (Balances the same whichever: only what's counted as spending changes.)
  assert.equal(B.balances(b).cash, 1800 - 55 - 200 + 300 - 500);
});

test('budgets: spent, left, pace against the days gone, per day left', () => {
  const b = sample();
  B.put(b, 'budgets', { id: 'all', cat: '', amt: 10000 }, T);
  B.put(b, 'budgets', { id: 'f', cat: 'food', amt: 1000 }, T);
  const [all, food] = B.budgetState(b, '2026-10', '2026-10-16');
  assert.equal(all.spent, 3620);
  assert.equal(food.left, 380);
  assert.ok(Math.abs(food.pace - 0.62 / (16 / 31)) < 1e-9);
  assert.equal(food.perDay, Math.floor(380 / 16));
  assert.equal(B.budgetState(b, '2026-09', '2026-10-16')[0].pace, 0);
  // The month's last day: what's left is today's, never NT$0 a day with money left.
  const last = B.budgetState(b, '2026-10', '2026-10-31');
  assert.equal(last.find(x => !x.cat).perDay, 10000 - 3620);
  assert.equal(B.monthLeft(last.find(x => !x.cat), '2026-10', '2026-10-31').daysLeft, 1);
  assert.equal(B.budgetState(b, '2026-09', '2026-10-16')[0].perDay, 0);
});

test('repeats: monthly on the last day when shorter, weekly, yearly; made once, a removed one stays removed', () => {
  const r = { id: 'rent', k: 'out', amt: 15000, cat: 'home', a: 'bank', every: 'month', day: 31, from: '2026-01-15' };
  assert.deepEqual(B.repeatDays(r, '2026-01-01', '2026-03-31'), ['2026-01-31', '2026-02-28', '2026-03-31']);
  assert.deepEqual(B.repeatDays({ every: 'week', day: 1, from: '2026-10-01' }, '2026-10-01', '2026-10-20'), ['2026-10-05', '2026-10-12', '2026-10-19']);
  assert.deepEqual(B.repeatDays({ every: 'year', day: '02-29', from: '2026-01-01' }, '2026-01-01', '2028-12-31'), ['2026-02-28', '2027-02-28', '2028-02-29']);
  const b = sample();
  B.put(b, 'recur', r, T);
  assert.equal(B.runRepeats(b, '2026-03-31', T), 3);
  assert.equal(B.runRepeats(b, '2026-03-31', T), 0);
  B.drop(b, 'entries', 'r-rent-2026-02-28', T);
  assert.equal(B.runRepeats(b, '2026-03-31', T), 0);
  assert.equal(B.nextRepeat(r, '2026-04-02'), '2026-04-30');
});

test("a card's bill: buys between the last two closing days, paid since, due after the close", () => {
  const b = sample();
  const bill = B.cardBill(b, b.accts.cc, '2026-10-27');
  assert.deepEqual(bill, { closed: '2026-10-15', opened: '2026-09-16', bill: 3000, paid: 1000, left: 2000, due: '2026-11-03' });
  assert.equal(B.cardBill(b, { ...b.accts.cc, close: 0 }, '2026-10-27'), null);
  // Due later in the month it closes: that month (closes the 5th, due the 20th).
  assert.equal(B.cardBill(b, { ...b.accts.cc, close: 5, due: 20 }, '2026-11-12').due, '2026-11-20');
  assert.equal(B.cardBill(b, { ...b.accts.cc, close: 5, due: 5 }, '2026-11-12').due, '2026-12-05');
  // A close on the 31st in a short month, due the 10th: the next month.
  assert.equal(B.cardBill(b, { ...b.accts.cc, close: 31, due: 10 }, '2026-12-05').due, '2026-12-10');
  assert.equal(B.cardBill(b, { ...b.accts.cc, close: 31, due: 10 }, '2026-12-05').closed, '2026-11-30');
});

test('removing an account takes its cards, repeats and entries, and unlinks a card paid from it', () => {
  const b = sample();
  B.dropAccount(b, 'bank', T + 1);
  assert.equal(B.live(b.cards).length, 0);
  assert.deepEqual(B.live(b.entries).map(e => e.id).sort(), ['e1', 'e2', 'e6']);
  assert.equal(b.accts.cc.pay, '');
});

test('merging: each record the one changed last, removals win when newer, old removals let go; settings the newer', async () => {
  const a = sample();
  const c = structuredClone(a);
  B.put(a, 'entries', { ...a.entries.e1, amt: 150 }, T + 5);
  B.drop(c, 'entries', 'e1', T + 9);
  B.put(c, 'entries', { id: 'n', d: '2026-10-27', k: 'out', amt: 1, a: 'cash' }, T + 3);
  a.st = 5;
  a.opt = { start: 'mon' };
  c.st = 3;
  const m = B.mergeBooks(a, c, T + 10);
  assert.equal(m.entries.e1.del, 1);
  assert.ok(m.entries.n);
  assert.deepEqual(m.opt, { start: 'mon' });
  const later = B.mergeBooks(m, B.emptyBooks(), T + 10 + B.KEEP_GONE_MS + 1);
  assert.equal(later.entries.e1, undefined);
  const back = await B.decodeBooks(await B.encodeBooks(m));
  assert.deepEqual(back.entries, m.entries);
  assert.equal(await B.decodeBooks('z3:abc'), null);
  assert.equal(await B.decodeBooks('m1:!!!'), null);
});

test('封存: out of use, its entries and balance kept, its repeats stop; back again', () => {
  const b = sample();
  B.put(b, 'recur', { id: 'r1', k: 'out', amt: 300, cat: 'home', a: 'cc', every: 'month', day: 1, from: '2026-10-01' }, T);
  B.closeAccount(b, 'cc', true, T + 1);
  assert.ok(!B.isOpen(b.accts.cc));
  assert.equal(B.balances(b).cc, -3000);
  assert.ok(b.recur.r1.del);
  B.closeAccount(b, 'cc', false, T + 2);
  assert.ok(B.isOpen(b.accts.cc));
});

test('轉移: an account onto another keeps every total; moves between the two drop', () => {
  const b = sample();
  B.put(b, 'accts', { id: 'bank2', name: '新帳戶', kind: 'bank', open: 0, inTotal: true }, T);
  const before = B.worth(b);
  B.moveAccount(b, 'bank', 'bank2', T + 1);
  assert.ok(b.accts.bank.del);
  assert.equal(B.balances(b).bank2, 88500);
  assert.deepEqual(B.worth(b), before);
  assert.equal(b.entries.e5.a, 'bank2');
  assert.equal(b.cards.deb.acct, 'bank2');
  assert.equal(b.accts.cc.pay, 'bank2');
  assert.deepEqual(B.historyOf(b, 'bank'), { entries: 0, recur: 0, cards: 0 });
});

test('a way to pay replaced or let go: its entries follow, never lost', () => {
  const b = sample();
  B.put(b, 'cards', { id: 'deb2', acct: 'bank', name: '新金融卡' }, T);
  B.moveCard(b, 'deb', 'deb2', T + 1);
  assert.equal(b.entries.e5.via, 'deb2');
  assert.ok(b.cards.deb.del);
  B.moveCard(b, 'deb2', '', T + 2);
  assert.equal(b.entries.e5.via, '');
  assert.equal(b.entries.e5.a, 'bank');
});

test('removed with its history, then 復原 puts every record back', () => {
  const b = sample();
  const snap = B.snapshot(b, B.accountParts(b, 'bank'));
  B.dropAccount(b, 'bank', T + 1);
  assert.ok(b.entries.e3.del && b.accts.bank.del);
  B.restore(b, snap, T + 2);
  assert.deepEqual(B.balances(b), { cash: 1800, bank: 88500, cc: -3000, save: 100000 });
  assert.equal(b.accts.cc.pay, 'bank');
});

test('a category’s usual amounts and way to pay, from its own history', () => {
  const b = B.emptyBooks();
  const add = (id, d, amt, a, sub = 'food:breakfast') => B.put(b, 'entries', { id, d, k: 'out', amt, cat: 'food', sub, a }, T);
  add('a', '2026-10-20', 34, 'cash');
  add('b', '2026-10-21', 34, 'cash');
  add('c', '2026-10-22', 55, 'cash');
  add('d', '2026-10-23', 55, 'card');
  add('e', '2026-10-24', 34, 'cash');
  add('f', '2026-10-25', 120, 'cash', 'food:lunch');
  add('g', '2026-01-01', 99, 'cash');
  add('h', '2026-01-02', 99, 'cash');
  const u = B.usualFor(b, { k: 'out', cat: 'food', sub: 'food:breakfast' }, '2026-10-27');
  assert.deepEqual(u.amts, [{ amt: 34, n: 3 }, { amt: 55, n: 2 }]);
  assert.deepEqual(u.pay, { a: 'cash', via: '', n: 4 });
  assert.equal(u.of, 5);
  assert.equal(B.usualFor(b, { k: 'out', cat: 'food' }, '2026-10-27').of, 6);
});

test('自動加值: a spend that sets it off brings the reload in from the card behind it', () => {
  const b = sample();
  B.put(b, 'accts', { id: 'ez', name: '悠遊卡', kind: 'ticket', open: 120, inTotal: true, reload: { on: true, from: 'cc', amt: 500, below: 100 } }, T);
  const spend = (id, amt) => B.autoReload(b, B.put(b, 'entries', { id, d: '2026-10-25', k: 'out', amt, cat: 'transport', a: 'ez' }, T), T);
  assert.equal(spend('r1', 15), 0);
  assert.equal(B.balances(b)['ez'], 105);
  assert.equal(spend('r1b', 30), 0);
  // Under NT$100 when it's tapped: NT$500 in, then the fare.
  assert.equal(spend('r2', 30), 500);
  assert.equal(B.balances(b)['ez'], 545);
  assert.equal(b.entries['r2-r'].a, 'cc');
  assert.equal(b.entries['r2-r'].for, 'r2');
  // Changed so it no longer does (paid in cash): its reload goes.
  B.put(b, 'entries', { ...b.entries.r2, a: 'cash' }, T + 1);
  assert.equal(B.autoReload(b, b.entries.r2, T + 1), 0);
  assert.ok(b.entries['r2-r'].del);
  // Short by more than one reload: as many as it takes.
  assert.equal(spend('r3', 1200), 1500);
  assert.ok(B.balances(b)['ez'] >= 0);
  // Off: nothing.
  B.put(b, 'accts', { ...b.accts.ez, reload: { ...b.accts.ez.reload, on: false } }, T);
  assert.equal(spend('r4', 5000), 0);
});

test('自動加值 with nothing behind it (a parent’s card): the card’s balance goes up as income, nobody else’s', () => {
  const b = sample();
  B.put(b, 'accts', { id: 'ez', name: '悠遊卡', kind: 'ticket', open: 50, inTotal: true, reload: { on: true, from: '', amt: 500, below: 100 } }, T);
  const before = B.balances(b);
  const t0 = B.totals(b, '2026-10-01', '2026-10-31');
  const e = B.put(b, 'entries', { id: 'm1', d: '2026-10-25', k: 'out', amt: 15, cat: 'transport', a: 'ez' }, T);
  assert.equal(B.autoReload(b, e, T), 500);
  assert.equal(b.entries['m1-r'].k, 'in');
  assert.equal(b.entries['m1-r'].cat, 'topup');
  const after = B.balances(b);
  assert.equal(after.ez, 535);
  assert.equal(after.cc, before.cc);
  const t1 = B.totals(b, '2026-10-01', '2026-10-31');
  assert.equal(t1.in, t0.in + 500);
  assert.equal(t1.out, t0.out + 15);
});

test('a 退款, whole or part, comes off its spend (not income), on the spend’s day; the money lands where it went back to', () => {
  const b = sample();
  const t0 = B.totals(b, '2026-10-01', '2026-10-31');
  const bal0 = B.balances(b);
  // NT$3,000 on the card on 10-05; NT$1,000 of it back on the card on 11-02.
  B.put(b, 'entries', { id: 'r1', d: '2026-11-02', k: 'back', why: 'refund', of: 'e2', amt: 1000, a: 'cc', cat: 'shop' }, T);
  const t1 = B.totals(b, '2026-10-01', '2026-10-31');
  assert.equal(t1.out, t0.out - 1000);
  assert.equal(t1.in, t0.in);
  assert.equal(t1.cats.find(c => c.cat === 'shop').amt, 2000);
  assert.equal(B.totals(b, '2026-11-01', '2026-11-30').in, 0);
  assert.equal(B.balances(b).cc, bal0.cc + 1000);
  assert.equal(B.monthByDay(b, '2026-10')['2026-10-05'].out, 2000);
  // All of it back: the spend is 0, never below.
  B.put(b, 'entries', { id: 'r2', d: '2026-11-03', k: 'back', why: 'refund', of: 'e2', amt: 2500, a: 'cc' }, T);
  assert.equal(B.totals(b, '2026-10-01', '2026-10-31').cats.find(c => c.cat === 'shop'), undefined);
  assert.equal(B.netOf(b.entries.e2, B.backs(b)), 0);
});

test('a friend’s share: comes off the spend at once; their cash moves a balance only once handed over', () => {
  const b = sample();
  const bal0 = B.balances(b);
  B.put(b, 'entries', { id: 'd1', d: '2026-10-10', k: 'out', amt: 900, cat: 'food', sub: 'food:out', a: 'cc' }, T);
  B.put(b, 'entries', { id: 'f1', d: '2026-10-10', k: 'back', why: 'friend', who: '小明', of: 'd1', amt: 300, a: 'cash', wait: 1 }, T);
  B.put(b, 'entries', { id: 'f2', d: '2026-10-10', k: 'back', why: 'friend', who: '阿華', of: 'd1', amt: 300, a: 'cash' }, T);
  const t = B.totals(b, '2026-10-01', '2026-10-31');
  assert.equal(t.cats.find(c => c.cat === 'food').amt, 120 + 500 + 300);
  const bal = B.balances(b);
  assert.equal(bal.cc, bal0.cc - 900);
  assert.equal(bal.cash, bal0.cash + 300);
  assert.deepEqual(B.owed(b).map(x => [x.e.who, x.of.id]), [['小明', 'd1']]);
  B.put(b, 'entries', { ...b.entries.f1, wait: 0, d: '2026-10-12' }, T + 1);
  assert.equal(B.balances(b).cash, bal0.cash + 600);
  assert.equal(B.owed(b).length, 0);
});

test('paid two ways (LINE Pay and LINE Points): each pays its part, the spend is the whole', () => {
  const b = sample();
  B.put(b, 'accts', { id: 'lp', name: 'LINE Pay', kind: 'wallet', open: 1000, inTotal: true }, T);
  B.put(b, 'accts', { id: 'pts', name: 'LINE Points', kind: 'wallet', open: 200, inTotal: true }, T);
  const t0 = B.totals(b, '2026-10-01', '2026-10-31').out;
  B.put(b, 'entries', { id: 'x', d: '2026-10-12', k: 'out', amt: 350, cat: 'shop', a: 'lp', also: [{ a: 'pts', amt: 50 }] }, T);
  const bal = B.balances(b);
  assert.equal(bal.lp, 700);
  assert.equal(bal.pts, 150);
  assert.equal(B.totals(b, '2026-10-01', '2026-10-31').out, t0 + 350);
  // Never more than the spend.
  B.put(b, 'entries', { id: 'y', d: '2026-10-12', k: 'out', amt: 40, cat: 'shop', a: 'lp', also: [{ a: 'pts', amt: 90 }] }, T);
  assert.equal(B.balances(b).pts, 110);
  assert.equal(B.balances(b).lp, 700);
  // The points account moved over (轉移) takes its part with it.
  B.put(b, 'accts', { id: 'pts2', name: 'LINE Points 新', kind: 'wallet', open: 0, inTotal: true }, T);
  B.moveAccount(b, 'pts', 'pts2', T + 1);
  assert.equal(B.balances(b).pts2, 110);
  assert.equal(B.historyOf(b, 'pts2').entries, 2);
});

test('a fee (ATM, 境外交易) is spending under 稅費 › 手續費, paid from the same account; on a transfer only the fee is spending', () => {
  const b = sample();
  const bal0 = B.balances(b);
  const t0 = B.totals(b, '2026-10-01', '2026-10-31');
  B.put(b, 'entries', { id: 'atm', d: '2026-10-11', k: 'move', amt: 2000, a: 'bank', to: 'cash', fee: 15 }, T);
  B.put(b, 'entries', { id: 'fx', d: '2026-10-11', k: 'out', amt: 600, cat: 'fun', a: 'cc', fee: 9 }, T);
  const bal = B.balances(b);
  assert.equal(bal.bank, bal0.bank - 2015);
  assert.equal(bal.cash, bal0.cash + 2000);
  assert.equal(bal.cc, bal0.cc - 609);
  const t = B.totals(b, '2026-10-01', '2026-10-31');
  assert.equal(t.out, t0.out + 600 + 24);
  assert.equal(t.cats.find(c => c.cat === 'tax').amt, 24);
  assert.equal(B.lines(b, '2026-10-11', '2026-10-11').filter(l => l.fee).every(l => l.sub === 'tax:fee'), true);
  // The card's bill has the fee in it.
  assert.equal(B.cardBill(b, b.accts.cc, '2026-10-20').bill, 3000 + 609);
});

test('older books brought up: 退款 income becomes money back for its likeliest spend; a 自動加值 from nobody becomes income; twice does nothing', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'old1', d: '2026-10-08', k: 'in', amt: 500, cat: 'refund', a: 'bank' }, T);
  B.put(b, 'entries', { id: 'old2', d: '2026-10-09', k: 'in', amt: 99999, cat: 'refund', a: 'cash' }, T);
  B.put(b, 'entries', { id: 'rl', d: '2026-10-09', k: 'adj', amt: 500, cat: '', a: 'cash', auto: 'reload', for: 'e1' }, T);
  const bal0 = B.balances(b);
  assert.equal(B.upgradeBooks(b, T + 1), 3);
  // (500 back: only e2's 3,000 is big enough before it.)
  assert.equal(b.entries.old1.k, 'back');
  assert.equal(b.entries.old1.of, 'e2');
  assert.equal(b.entries.old2.of, '');
  assert.equal(b.entries.rl.k, 'in');
  assert.deepEqual(B.balances(b), bal0);
  const t = B.totals(b, '2026-10-01', '2026-10-31');
  assert.equal(t.in, 40000 + 500);
  assert.equal(t.cats.find(c => c.cat === 'shop').amt, 2500);
  assert.equal(B.upgradeBooks(b, T + 2), 0);
});

test('older books brought up: a 自動加值 already under 其他 moves to its own 自動加值 income, hand-logged ones too; others stay', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'a1', d: '2026-10-09', k: 'in', amt: 500, cat: 'otherin', sub: '', a: 'cash', auto: 'reload', for: 'e1' }, T);
  B.put(b, 'entries', { id: 'a2', d: '2026-10-10', k: 'in', amt: 500, cat: 'otherin', a: 'cash', note: '悠遊卡自動加值' }, T);
  B.put(b, 'entries', { id: 'a3', d: '2026-10-11', k: 'in', amt: 200, cat: 'otherin', a: 'cash', note: '撿到錢' }, T);
  B.put(b, 'entries', { id: 'a4', d: '2026-10-12', k: 'in', amt: 500, cat: 'redenv', a: 'cash', auto: 'reload' }, T);
  const bal0 = B.balances(b);
  assert.equal(B.upgradeBooks(b, T + 1), 2);
  assert.deepEqual(['a1', 'a2', 'a3', 'a4'].map(id => b.entries[id].cat), ['topup', 'topup', 'otherin', 'redenv']);
  assert.deepEqual(B.balances(b), bal0);
  assert.equal(B.totals(b, '2026-10-01', '2026-10-31').incCats.find(c => c.cat === 'topup')?.amt, 1000);
  assert.equal(B.upgradeBooks(b, T + 2), 0);
});

test('a picture of something logged by hand is that entry (same kind and amount, within a day), never added twice', () => {
  const b = B.emptyBooks();
  // (Jay 2026-10-31: a NT$68 全家 typed in, then its receipt read.)
  B.put(b, 'entries', { id: 'fm', d: '2026-10-30', k: 'out', amt: 68, cat: 'food', note: '', a: 'cash', t: 1 }, 1);
  B.put(b, 'entries', { id: 'e2', d: '2026-11-04', k: 'out', amt: 240, cat: 'move', a: 'cash', t: 2 }, 1);
  B.put(b, 'entries', { id: 'e3', d: '2026-11-03', k: 'out', amt: 85, cat: 'food', a: 'cash', inv: { no: 'AA00000009', seller: '全家', items: [] }, t: 3 }, 1);
  B.put(b, 'entries', { id: 'pay', d: '2026-11-05', k: 'in', amt: 85, cat: 'salary', a: 'cash', t: 4 }, 1);
  const buy = (o) => ({ k: 'out', store: '', no: '', ...o });
  assert.equal(B.sameAs(b, buy({ day: '2026-10-30', total: 68, store: '全家便利商店' }))?.id, 'fm');
  // (A day late or early still is; two days isn't.)
  assert.equal(B.sameAs(b, buy({ day: '2026-10-31', total: 68 }))?.id, 'fm');
  assert.equal(B.sameAs(b, buy({ day: '2026-11-01', total: 68 })), null);
  // (Another amount, another kind: not it.)
  assert.equal(B.sameAs(b, buy({ day: '2026-10-30', total: 69 })), null);
  assert.equal(B.sameAs(b, buy({ day: '2026-11-05', total: 85 })), null);
  // (Already carrying another invoice: not it; the same invoice: always it.)
  assert.equal(B.sameAs(b, buy({ day: '2026-11-03', total: 85, no: 'AA00000001' })), null);
  assert.equal(B.sameAs(b, buy({ day: '2026-11-03', total: 85, no: 'AA00000009' }))?.id, 'e3');
  // (The same receipt read again, no number: the store says it's the one.)
  assert.equal(B.sameAs(b, buy({ day: '2026-11-03', total: 85, store: '全家' }))?.id, 'e3');
  assert.equal(B.sameAs(b, buy({ day: '2026-11-03', total: 85, store: '星巴克' })), null);
  // A list: each match taken once; a second 68 that day is new.
  const m = B.matchBuys(b, [buy({ day: '2026-10-30', total: 68 }), buy({ day: '2026-10-30', total: 68 }), buy({ day: '2026-11-04', total: 240 })]);
  assert.deepEqual(m.map(x => x.e?.id || null), ['fm', null, 'e2']);
});

test('the same amount twice near the day: its own day first, then the store named', () => {
  const b = B.emptyBooks();
  B.put(b, 'entries', { id: 'a', d: '2026-10-29', k: 'out', amt: 50, note: '7-11', a: 'cash', t: 1 }, 1);
  B.put(b, 'entries', { id: 'b', d: '2026-10-30', k: 'out', amt: 50, note: '', a: 'cash', t: 2 }, 1);
  B.put(b, 'entries', { id: 'c', d: '2026-10-31', k: 'out', amt: 50, note: '全家', a: 'cash', t: 3 }, 1);
  assert.equal(B.sameAs(b, { k: 'out', day: '2026-10-30', total: 50, store: '全家' })?.id, 'b');
  B.drop(b, 'entries', 'b', 5);
  assert.equal(B.sameAs(b, { k: 'out', day: '2026-10-30', total: 50, store: '全家' })?.id, 'c');
  assert.equal(B.sameAs(b, { k: 'out', day: '2026-10-30', total: 50, store: '7-ELEVEN 7-11' })?.id, 'a');
});

test("月曆's card with a budget, this month: the big number is what's left (or how far over), a day's worth and the days to go; none otherwise", () => {
  const b = sample();
  B.put(b, 'budgets', { id: 'all', cat: '', amt: 10000 }, T);
  const all = B.budgetState(b, '2026-10', '2026-10-16').find(x => !x.cat);
  const l = B.monthLeft(all, '2026-10', '2026-10-16');
  assert.deepEqual([l.over, l.big, l.daysLeft, l.perDay], [false, 10000 - 3620, 16, Math.floor((10000 - 3620) / 16)]);
  assert.ok(Math.abs(l.spent - 0.362) < 1e-9 && Math.abs(l.month - 16 / 31) < 1e-9);
  // Over: how far over, said so.
  const o = sample();
  B.put(o, 'budgets', { id: 'all', cat: '', amt: 3000 }, T);
  const ol = B.monthLeft(B.budgetState(o, '2026-10', '2026-10-16').find(x => !x.cat), '2026-10', '2026-10-16');
  assert.deepEqual([ol.over, ol.big], [true, 620]);
  // Another month, or no budget: the card says what was spent.
  assert.equal(B.monthLeft(all, '2026-09', '2026-10-16'), null);
  assert.equal(B.monthLeft(undefined, '2026-10', '2026-10-16'), null);
});

test("月曆's card draws monthLeft's number as its focal one, and the page carries the look (no switch)", async () => {
  const { readFileSync } = await import('node:fs');
  const read = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  assert.match(read('views/calendar.mjs'), /const hero = leftCard\(t, budget, ym, now\) \|\|/);
  assert.match(read('views/calendar.mjs'), /class: `q-focus-value q-fit\$\{l\.over \? ' over' : ''\}`, text: money\(l\.big\)/);
  assert.match(read('index.html'), /<html [^>]*data-look="native"/);
  assert.ok(read('index.html').indexOf('href="./money.css"') < read('index.html').indexOf('href="./look.css"'));
  assert.doesNotMatch(read('app.mjs'), /orbit\.look/);
});

test('a repeat moved to another day never makes a second one in a period it already has (kept or removed)', () => {
  const b = B.emptyBooks();
  B.put(b, 'accts', { id: 'cash', name: '現金', kind: 'cash', open: 0, inTotal: true }, T);
  B.put(b, 'recur', { id: 'rent', k: 'out', amt: 8000, cat: 'home', a: 'cash', every: 'month', day: 5, from: '2026-01-05' }, T);
  B.put(b, 'recur', { id: 'rent-2', k: 'out', amt: 100, cat: 'home', a: 'cash', every: 'month', day: 20, from: '2026-10-20' }, T);
  assert.equal(B.runRepeats(b, '2026-11-12', T), 11 + 1);
  B.drop(b, 'entries', 'r-rent-2026-03-05', T + 1);
  B.put(b, 'recur', { ...b.recur.rent, day: 1 }, T + 2);
  // Only December is new to it; March, removed by hand, stays removed (rent-2, its id
  // starting like rent's, is its own: its 11-20 comes now).
  assert.equal(B.runRepeats(b, '2026-11-12', T + 3), 0);
  assert.equal(B.runRepeats(b, '2026-12-01', T + 3), 2);
  assert.equal(B.live(b.entries).filter(e => e.rec === 'rent').length, 11);
  // Started earlier: the months before fill.
  B.put(b, 'recur', { ...b.recur.rent, from: '2025-11-01' }, T + 4);
  assert.equal(B.runRepeats(b, '2026-12-01', T + 5), 2);
  // Weekly moved from Monday to Friday: no second in a week it has.
  B.put(b, 'recur', { id: 'w', k: 'out', amt: 50, cat: 'food', a: 'cash', every: 'week', day: 1, from: '2026-11-02' }, T);
  assert.equal(B.runRepeats(b, '2026-11-12', T), 2);
  B.put(b, 'recur', { ...b.recur.w, day: 5 }, T + 1);
  assert.equal(B.runRepeats(b, '2026-11-12', T + 2), 0);
});

// A repeat's name guesses its category as it's typed: a repaint on the name's blur took
// the tap that blurred it (收入, 每週 tapped and lost). A reminder that follows a spend
// keeps its own start: the spend's day is told as the spend's (從 11/12 記的那筆).
test('the repeat sheet never repaints the field being left; a reminder tells a spend’s day', async () => {
  const { readFileSync } = await import('node:fs');
  const read = f => readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
  const acc = read('views/accounts.mjs');
  assert.doesNotMatch(acc, /noteIn\.addEventListener\('change'/);
  assert.match(acc, /rest\.replaceChildren\(/);
  const rn = read('views/renew.mjs');
  assert.doesNotMatch(rn, /f\.start = st\(\)\.start/);
  assert.match(rn, /from: f\.start/);
});

// What's typed or pasted is whole NT$ (Jay's books: a 「12,345.00」 pasted from the bank
// into 調整餘額 was 1,234,500; a 分攤 「33.5」 typed on a computer was 335).
test('ntOf: whole NT$ from what was typed or pasted', () => {
  assert.equal(B.ntOf('12,345.00'), 12345);
  assert.equal(B.ntOf('NT$ 1,234.50'), 1235);
  assert.equal(B.ntOf('33.5'), 34);
  assert.equal(B.ntOf('-500'), 500);
  // (11-17) The app's own minus and full-width digits as pasted.
  assert.equal(B.ntOf('−NT$500', { neg: true }), -500);
  assert.equal(B.ntOf('－１，２００', { neg: true }), -1200);
  assert.equal(B.ntOf('１２０元'), 120);
  assert.equal(B.ntOf('-1,500.4', { neg: true }), -1500);
  assert.equal(B.ntOf('12-3', { neg: true }), 123);
  assert.equal(B.ntOf(''), 0);
  assert.equal(B.ntOf('-', { neg: true }), 0);
  assert.equal(B.ntOf('abc'), 0);
  assert.equal(B.ntOf(undefined), 0);
  assert.equal(B.ntOf(0.4), 0);
  assert.equal(Object.is(B.ntOf('-0.2', { neg: true }), -0), false);
});

test('a redraw put off under an open sheet is done when the sheet closes, saved or not', async () => {
  const { readFileSync } = await import('node:fs');
  const app = readFileSync(new URL('../public/app.mjs', import.meta.url), 'utf8');
  assert.match(app, /return void \(behind = true\)/);
  assert.match(app, /addEventListener\('close', \(\) => behind && setTimeout\(quietRefresh/);
  assert.match(app, /addEventListener\('focusout', \(\) => behind && setTimeout\(quietRefresh/);
});

// 統計's card: a change that rounds to 0% (a little less, or the same) said ▲0%.
test('統計’s card says 持平 when the change rounds to 0%, never ▲0%', async () => {
  const { readFileSync } = await import('node:fs');
  const st = readFileSync(new URL('../public/views/stats.mjs', import.meta.url), 'utf8');
  assert.doesNotMatch(st, /diff >= 0 \? '▲'/);
  assert.match(st, /diff \? `\$\{diff > 0 \? '▲' : '▼'\}/);
});

// Jay 2026-11-12: deleting or editing an earlier 悠遊卡 spend runs every later spend
// on the card again in order, so a reload one of them relied on is redone (it was
// left as it was, and the card went to −NT$410).
test('自動加值: an earlier spend deleted or changed, every later one is run again in order', () => {
  const b = sample();
  B.put(b, 'accts', { id: 'ez', name: '悠遊卡', kind: 'ticket', open: 50, inTotal: true, reload: { on: true, from: 'cc', amt: 500, below: 100 } }, T);
  const save = (rec, was = null) => { const e = B.put(b, 'entries', { k: 'out', cat: 'transport', a: 'ez', ...rec }, T); return B.replayReloads(b, [...B.touches(e), ...(was ? B.touches(was) : [])], was && was.d < e.d ? was.d : e.d, T)[e.id] || 0; };
  const del = id => { const was = b.entries[id]; B.drop(b, 'entries', id, T); for (const r of B.live(b.entries)) if (r.for === id) B.drop(b, 'entries', r.id, T); B.replayReloads(b, B.touches(was), was.d, T); };
  assert.equal(save({ id: 's1', d: '2026-11-01', amt: 10, t: 1 }), 500);
  assert.equal(save({ id: 's2', d: '2026-11-02', amt: 440, t: 2 }), 0);
  assert.equal(save({ id: 's3', d: '2026-11-03', amt: 20, t: 3 }), 0);
  assert.equal(B.balances(b).ez, 80);
  // The first deleted: its reload goes, and s2 (now tapped at NT$50) brings one in.
  del('s1');
  assert.equal(B.balances(b).ez, 90);
  assert.equal(b.entries['s2-r'].amt, 500);
  assert.ok(B.live(b.entries).every(e => e.for !== 's1'));
  // Never below zero on any day, whatever order the edits came in.
  const low = () => Math.min(...['2026-11-01', '2026-11-02', '2026-11-03', '2026-11-04'].map(d => B.balances(b, d).ez));
  assert.ok(low() >= 0);
  // s2 changed to NT$40: its reload stays (still under NT$100 when tapped), s3's not needed.
  save({ ...b.entries.s2, amt: 40 }, b.entries.s2);
  assert.equal(B.balances(b).ez, 490);
  // A spend logged later for an earlier day (backdated): what follows it is redone.
  save({ id: 's0', d: '2026-10-31', amt: 600, t: 4 });
  assert.ok(low() >= 0 && B.balances(b, '2026-10-31').ez >= 0);
  // A spend moved off the card: its reload goes with it.
  const s0 = b.entries.s0;
  save({ ...s0, a: 'cash' }, s0);
  assert.ok(!B.live(b.entries).some(e => e.for === 's0'));
  assert.ok(low() >= 0);
  // The sums stay whole: what went in equals the reloads kept.
  const reloads = B.live(b.entries).filter(e => e.auto === 'reload').reduce((n, e) => n + e.amt, 0);
  const spent = B.live(b.entries).filter(e => e.k === 'out' && e.a === 'ez').reduce((n, e) => n + e.amt, 0);
  assert.equal(B.balances(b).ez, 50 + reloads - spent);
});

// A device whose own copy is from before the 1st makes the 1st's rent as it opens,
// before it reads the Pass's copy: it never wins over the rent changed or removed
// on another device since, and two devices make the very same record.
test("a repeat's entry made late on another device never undoes an edit or a removal made since", () => {
  const base = B.emptyBooks();
  B.put(base, 'accts', { id: 'cash', name: '現金', kind: 'cash', open: 0, inTotal: true }, T);
  B.put(base, 'recur', { id: 'rent', k: 'out', amt: 10000, cat: 'home', a: 'cash', every: 'month', day: 1, from: '2026-10-01' }, T);
  B.runRepeats(base, '2026-10-30', T + 1);
  const id = 'r-rent-2026-11-01';
  const phone = structuredClone(base);
  B.runRepeats(phone, '2026-11-01', T + 10);
  B.put(phone, 'entries', { ...phone.entries[id], amt: 9500 }, T + 20);
  const ipad = structuredClone(base);
  B.runRepeats(ipad, '2026-11-05', T + 30);
  assert.equal(B.mergeBooks(ipad, phone, T + 40).entries[id].amt, 9500);
  const gone = structuredClone(base);
  B.runRepeats(gone, '2026-11-01', T + 10);
  B.drop(gone, 'entries', id, T + 20);
  assert.equal(B.mergeBooks(ipad, gone, T + 40).entries[id].del, 1);
  // Made on both: the same record, so the two copies agree (nothing to write back and forth).
  const other = structuredClone(base);
  B.runRepeats(other, '2026-11-03', T + 50);
  assert.deepEqual(other.entries[id], ipad.entries[id]);
});

// (11-17) A repeat's entry removed by hand stays removed after its removal
// would be let go (120 days): its mark is all that stops it being made again.
test('a repeat entry removed by hand never comes back, however long ago', () => {
  const now = Date.UTC(2026, 10, 17);
  let b = B.emptyBooks();
  B.put(b, 'accts', { id: 'bank', name: '玉山', kind: 'bank', open: 50000, inTotal: true }, now);
  B.put(b, 'recur', { id: 'rent', k: 'out', amt: 12000, cat: 'home', a: 'bank', every: 'month', day: 1, from: '2026-11-01' }, now);
  B.runRepeats(b, '2026-11-17', now);
  B.drop(b, 'entries', 'r-rent-2026-11-01', now);
  B.put(b, 'entries', { id: 'x1', d: '2026-11-02', k: 'out', amt: 50, cat: 'food', a: 'bank' }, now);
  B.drop(b, 'entries', 'x1', now);
  const later = now + 200 * 86_400_000;
  b = B.mergeBooks(b, B.unpackBooks(JSON.parse(JSON.stringify(B.packBooks(b)))), later);
  B.runRepeats(b, '2027-06-05', later);
  assert.equal(b.entries['r-rent-2026-11-01'].del, 1);
  assert.equal(b.entries['r-rent-2026-12-01'].amt, 12000);
  // Any other removal is still let go.
  assert.equal(b.entries.x1, undefined);
});

// (11-17) 轉移 of the account a 悠遊卡 reloads from: the card reloads from the new one.
test('轉移: a card that reloaded from the old account reloads from the new one', () => {
  const b = B.emptyBooks();
  B.put(b, 'accts', { id: 'old', name: '舊', kind: 'bank', open: 10000, inTotal: true }, T);
  B.put(b, 'accts', { id: 'new', name: '新', kind: 'bank', open: 10000, inTotal: true }, T);
  B.put(b, 'accts', { id: 'ez', name: '悠遊卡', kind: 'ticket', open: 50, inTotal: true, reload: { on: true, from: 'old', amt: 500, below: 100 } }, T);
  B.put(b, 'entries', { id: 'o1', d: '2026-10-10', k: 'out', amt: 30, cat: 'food', a: 'old' }, T);
  B.moveAccount(b, 'old', 'new', T);
  assert.equal(b.accts.ez.reload.from, 'new');
  const s = B.put(b, 'entries', { id: 's1', d: '2026-10-17', k: 'out', amt: 40, cat: 'transport', a: 'ez', t: T }, T);
  assert.equal(B.autoReload(b, s, T), 500);
  assert.equal(b.entries['s1-r'].k, 'move');
  assert.deepEqual(B.balances(b), { new: 19470, ez: 510 });
  // Its own account the one it moves to: nobody in the books pays it then.
  const c = B.emptyBooks();
  B.put(c, 'accts', { id: 'a', name: 'a', kind: 'ticket', open: 0, inTotal: true }, T);
  B.put(c, 'accts', { id: 'b', name: 'b', kind: 'ticket', open: 0, inTotal: true, reload: { on: true, from: 'a', amt: 500, below: 100 } }, T);
  B.moveAccount(c, 'a', 'b', T);
  assert.equal(c.accts.b.reload.from, '');
});

// (11-17) A spend edited down under what came back for it can't be saved.
test('overBy: a spend never less than its refunds and shares', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'r1', d: '2026-10-06', k: 'back', why: 'refund', of: 'e2', amt: 800, a: 'cc', cat: 'shop' }, T);
  B.put(b, 'entries', { id: 'f1', d: '2026-10-06', k: 'back', why: 'friend', of: 'e2', amt: 1000, a: 'cash', cat: 'shop' }, T);
  assert.equal(B.overBy(b, 'e2', 3000, { shares: 1000 }), -1200);
  assert.equal(B.overBy(b, 'e2', 500), 300);
  assert.equal(B.overBy(b, 'e2', 1200, { shares: 500 }), 100);
  // A new one: only what's being set.
  assert.equal(B.overBy(b, undefined, 100, { shares: 100 }), 0);
});

// (11-18) A part paid another way (points) is how a spend was paid, not money
// back for it: counted with the refunds and shares, a spend paid partly with
// points and refunded in full could never be changed again (not even its
// note), and one split with a friend was refused with nothing over.
test('overBy: the part paid another way is no money back', () => {
  const b = sample();
  // NT$500, NT$300 of it in points, all of it refunded: still the person's to edit.
  B.put(b, 'entries', { id: 'p1', d: '2026-10-07', k: 'out', amt: 500, cat: 'shop', a: 'cc', also: [{ a: 'cash', amt: 300 }] }, T);
  B.put(b, 'entries', { id: 'p1r', d: '2026-10-08', k: 'back', why: 'refund', of: 'p1', amt: 500, a: 'cc', cat: 'shop' }, T);
  assert.equal(B.overBy(b, 'p1', 500, { shares: 0, also: 300 }), 0);
  // NT$1,000 dinner, NT$600 in points, a friend owes 500: nothing over.
  assert.ok(B.overBy(b, undefined, 1000, { shares: 500, also: 600 }) <= 0);
  // The other part alone can't be more than the spend.
  assert.equal(B.alsoOver(1000, 600), false);
  assert.equal(B.alsoOver(1000, 1000), false);
  assert.equal(B.alsoOver(1000, 1001), true);
  assert.equal(B.alsoOver(1000, 0), false);
});

// (11-17) An upgrade's mark set on one device survives a copy with a later
// entry from another: the upgrade never runs twice over what changed since.
test('merging keeps a setting only the older copy has', async () => {
  const { upgradeCats } = await import('../public/lib/cats.mjs');
  const lap = B.emptyBooks();
  lap.st = 100;
  upgradeCats(lap, T);
  B.put(lap, 'cats', { id: 'learn', hidden: 1, order: 3 }, T + 1000);
  lap.opt.asked = { 'food:breakfast|amt': 1 };
  const phone = B.emptyBooks();
  B.put(phone, 'entries', { id: 'p1', d: '2026-10-27', k: 'out', amt: 50, cat: 'food', a: 'cash' }, T + 2000);
  phone.st = 200;
  phone.opt = { geo: 1, asked: { 'food:lunch|pay': 1 } };
  const m = B.mergeBooks(lap, phone, T + 3000);
  assert.equal(m.opt.cats12, 1);
  assert.equal(m.opt.dig3, 1);
  assert.equal(m.opt.geo, 1);
  assert.deepEqual(m.opt.asked, { 'food:breakfast|amt': 1, 'food:lunch|pay': 1 });
  assert.equal(upgradeCats(m, T + 4000), 0);
  assert.equal(m.cats.learn.hidden, 1);
  // The newer copy's own value still wins.
  assert.equal(B.mergeBooks({ ...B.emptyBooks(), st: 1, opt: { geo: 1 } }, { ...B.emptyBooks(), st: 2, opt: { geo: 0 } }).opt.geo, 0);
});
