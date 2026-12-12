// Income redone (Jay 2026-12-12, lib/cats.mjs IN, redoCats' in16): by where the
// money came from, each with its subs; 獎金 is 薪水's own; what an income's
// words say gets its sub once; the person's own that are ours merge into ours;
// every default comes back; the spending side is left as the person left it.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as U from '../public/lib/upgrade.mjs';
import * as C from '../public/lib/cats.mjs';
import { recatDue } from '../public/views/recat.mjs';

process.env.TZ = 'Asia/Taipei';
const T = Date.UTC(2026, 11, 1);
const NOW = Date.UTC(2026, 11, 12);

// Books that went through the spending update (cats15) and saw its sheet.
function books() {
  C.useCats({});
  const b = B.emptyBooks();
  b.opt = { cats12: 1, picked: 1, yb: 1, dig2: 1, dig3: 1, cats15: 1, recat: { at: T, groups: [{ fromId: 'shop:daily', from: ['購物 › 日用品', 'Shopping › Household'], to: 'home:daily', e: ['old'], r: [] }], loose: [], seen: T + 1 } };
  const e = (id, cat, note = '', more = {}) => B.put(b, 'entries', { id, d: '2026-11-10', k: 'in', amt: 1000, cat, sub: '', note, a: 'cash', ...more }, T);
  B.put(b, 'entries', { id: 'old', d: '2026-11-01', k: 'out', amt: 50, cat: 'home', sub: 'home:daily', a: 'cash' }, T);
  e('bon', 'bonus', '');
  e('ye', 'salary', '年終');
  e('pay', 'salary', '十月薪水');
  e('bare', 'salary', '');
  e('tut', 'side', '家教 國中數學');
  e('cash', 'allowance', '媽給的零用錢');
  e('div', 'invest', '0050 配息');
  e('inv', 'prize', '發票中獎 200');
  e('mine', 'c-work', '超商打工');
  e('loose', 'otherin', '撿到錢');
  B.put(b, 'cats', { id: 'c-work', k: 'in', parent: '', zh: '打工', icon: 'work', color: '#2563eb' }, T);
  B.put(b, 'cats', { id: 'prize', hidden: true }, T);
  // (After the spending update the person hid 保險 themselves: it stays hidden.)
  B.put(b, 'cats', { id: 'insure', hidden: true }, T + 5);
  return b;
}

test('the income set: every category says what goes in it, 獎金 is under 薪水, words find the income sub', () => {
  C.useCats({});
  const ins = C.catList('in');
  assert.deepEqual(ins.map(c => c.id), ['salary', 'side', 'allowance', 'invest', 'redenv', 'grant', 'cashback', 'prize', 'resell', 'topup', 'otherin']);
  for (const c of ins) for (const x of c.subs) assert.ok(x.hint && x.hintEn, x.id);
  assert.equal(C.subOf('salary:bonus').parent, 'salary');
  assert.equal(C.subFromWords('定存利息', 'in'), 'invest:interest');
  assert.equal(C.subFromWords('卡費循環利息'), 'tax:interest');
  assert.equal(C.subFromWords('年終獎金'), '', 'a spend is never told it is pay');
  assert.equal(C.subFromWords('過年紅包', 'in'), 'redenv:new');
  assert.equal(C.subFromWords('過年紅包'), 'social:redenv');
});

test('what was logged moves by its words, once; the person\'s own 打工 is ours now; the sheet shows again', () => {
  const b = books();
  assert.ok(U.redoCats(b, NOW) > 0);
  const at = id => `${b.entries[id].cat}|${b.entries[id].sub}`;
  assert.equal(at('bon'), 'salary|salary:bonus');
  assert.equal(at('ye'), 'salary|salary:bonus');
  assert.equal(at('pay'), 'salary|salary:pay');
  assert.equal(at('bare'), 'salary|', 'nothing said: it stays where it was, never guessed');
  assert.equal(at('tut'), 'side|side:tutor');
  assert.equal(at('cash'), 'allowance|allowance:pocket');
  assert.equal(at('div'), 'invest|invest:dividend');
  assert.equal(at('inv'), 'prize|prize:invoice');
  assert.equal(at('mine'), 'side|side:shift');
  assert.equal(at('loose'), 'otherin|');
  assert.ok(b.cats['c-work'].del, 'their 打工 merged into ours');
  assert.ok(!b.cats.prize?.hidden, 'a hidden default comes back');
  assert.ok(b.cats.insure.hidden, 'the spending side is as the person left it');
  assert.equal(b.entries.old.cat, 'home');
  // Amounts and days untouched.
  assert.deepEqual(['bon', 'ye', 'mine'].map(id => [b.entries[id].amt, b.entries[id].d]), [[1000, '2026-11-10'], [1000, '2026-11-10'], [1000, '2026-11-10']]);
  // The sheet: what moved, the first update's groups still there.
  const g = Object.fromEntries(b.opt.recat.groups.map(x => [`${x.fromId}>${x.to}`, x]));
  assert.deepEqual(g['bonus>salary:bonus'].e, ['bon']);
  assert.deepEqual(g['bonus>salary:bonus'].from, ['獎金', 'Bonus']);
  assert.deepEqual(g['salary>salary:bonus'].from, ['薪水', 'Pay']);
  assert.deepEqual(g['c-work>side:shift'].from, ['你的「打工」', 'Your “打工”']);
  assert.ok(g['shop:daily>home:daily']);
  assert.equal(b.opt.recat.seen, 0);
  assert.ok(recatDue(b));
  assert.equal(b.opt.in16, 1);
  // Once: after it, a pick of the person's stands.
  B.put(b, 'entries', { ...b.entries.ye, sub: '' }, NOW + 1);
  assert.equal(U.redoCats(b, NOW + 2), 0);
  assert.equal(b.entries.ye.sub, '');
});

test('a 獎金 from a phone still on the old set moves when it turns up; a phone that saw it, saw it', () => {
  const b = books();
  U.redoCats(b, NOW);
  B.put(b, 'entries', { id: 'late', d: '2026-11-20', k: 'in', amt: 3000, cat: 'bonus', sub: '', a: 'cash' }, NOW + 1);
  U.redoCats(b, NOW + 2);
  assert.equal(b.entries.late.sub, 'salary:bonus');
  // Seen on the first update only, on the other phone: this round still shows.
  const other = books();
  assert.equal(B.mergeBooks(other, b).opt.recat.seen, 0);
  const seen = structuredClone(b);
  seen.opt.recat.seen = NOW + 3;
  assert.equal(B.mergeBooks(seen, b).opt.recat.seen, NOW + 3);
});
