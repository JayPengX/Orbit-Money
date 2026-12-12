// The fifteen (Jay 2026-12-12, lib/cats.mjs redoCats): what was logged under
// the old set lands where it was for; the person's own are kept apart from
// ours; every default comes back; nothing is lost, and what can't be told is
// listed to pick, never guessed.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as U from '../public/lib/upgrade.mjs';
import * as C from '../public/lib/cats.mjs';

process.env.TZ = 'Asia/Taipei';
const T = Date.UTC(2026, 11, 1);

function oldBooks() {
  C.useCats({});
  const b = B.emptyBooks();
  b.opt = { cats12: 1, picked: 1, yb: 1, dig2: 1, dig3: 1 };
  const e = (id, cat, sub, note = '', more = {}) => B.put(b, 'entries', { id, d: '2026-11-10', k: 'out', amt: 100, cat, sub, note, a: 'cash', ...more }, T);
  e('tdx', 'digital', 'digital:cloud', 'TDX');
  e('gpt', 'digital', 'digital:ai', 'ChatGPT Plus');
  e('nf', 'digital', 'digital:subs', 'Netflix');
  e('nba', 'digital', '', 'NBA League Pass 單場');
  e('dig', 'digital', '', '');
  e('tp', 'shop', 'shop:daily', '衛生紙');
  e('pen', 'shop', 'shop:daily', '文具 筆記本');
  e('uq', 'shop', 'shop:style', 'Uniqlo');
  e('hair', 'shop', 'shop:style', '剪髮');
  e('lip', 'shop', 'shop:style', '屈臣氏');
  e('ip', 'shop', 'shop:tech', 'iPhone 殼');
  e('fr', 'shop', 'shop:tech', '冰箱');
  e('ball', 'shop', '', '籃球');
  e('sp', 'shop', '', '蝦皮');
  e('net', 'home', 'home:net', '中華電信');
  e('htl', 'fun', 'fun:travel', 'Agoda 飯店');
  e('trip', 'fun', 'fun:travel', '');
  e('car', 'health', 'health:insure', '機車險');
  e('cake', 'food', 'food:drink', '蛋糕');
  e('cof', 'food', 'food:drink', '拿鐵');
  e('uber', 'transport', 'transport:ride', 'Uber');
  e('mrt', 'transport', 'transport:ride', '捷運');
  e('lunch', 'food', 'food:lunch', '便當', { g: 'digital|digital:cloud|cash||0' });
  B.put(b, 'entries', { id: 'back', d: '2026-11-11', k: 'back', why: 'refund', of: 'lip', amt: 30, a: 'cash', cat: 'shop', sub: 'shop:style' }, T);
  B.put(b, 'recur', { id: 'r', k: 'out', amt: 300, cat: 'digital', sub: 'digital:cloud', a: 'cash', every: 'month', day: 5, from: '2026-11-05', note: 'Hosting' }, T);
  B.put(b, 'renew', { id: 'rn', name: 'Claude Pro', cat: 'digital', sub: 'digital:ai', n: 1, unit: 'month', on: true }, T);
  B.put(b, 'budgets', { id: 'bs', cat: 'shop', amt: 3000 }, T);
  B.put(b, 'budgets', { id: 'bl', cat: 'look', amt: 1000 }, T);
  // The person's own: a 旅遊 of theirs (ours now), a sub under 購物, one of their own.
  B.put(b, 'cats', { id: 'c-trip', k: 'out', parent: '', zh: '旅行', icon: 'plane', color: '#34c759' }, T);
  B.put(b, 'cats', { id: 'c-lego', k: 'out', parent: 'shop', zh: '樂高' }, T);
  B.put(b, 'cats', { id: 'c-odd', k: 'out', parent: 'shop', zh: '奇怪的東西' }, T);
  B.put(b, 'cats', { id: 'c-mine', k: 'out', parent: '', zh: '女友', icon: 'gift', color: '#ff2d55' }, T);
  e('jp', 'c-trip', '', '大阪');
  e('lg', 'shop', 'c-lego', '');
  e('odd', 'shop', 'c-odd', '');
  // What they set on ours: a name on 專案維運, 健康 hidden, an order, a default deleted.
  C.saveCat(b, { id: 'digital:cloud', zh: 'Orbit 維運', pay: { a: 'card', via: '' } }, T);
  C.saveCat(b, { id: 'health', hidden: true, order: 3 }, T);
  C.saveCat(b, { id: 'family', gone: true }, T);
  return b;
}
const at = (b, id) => `${b.entries[id].cat} ${b.entries[id].sub}`;

test('each old place lands where the money was for; words split what needs splitting', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  const want = {
    tdx: 'work work:project', gpt: 'tech tech:software', nf: 'fun fun:media', nba: 'fun fun:media', tp: 'home home:daily', pen: 'learn learn:supplies',
    uq: 'look look:clothes', hair: 'look look:hair', lip: 'look look:beauty', ip: 'tech tech:device', fr: 'home home:goods', ball: 'fun fun:sport',
    net: 'tech tech:telecom', htl: 'travel travel:stay', trip: 'travel ', car: 'insure insure:property', cake: 'food food:snack', cof: 'food food:drink',
    uber: 'transport transport:taxi', mrt: 'transport transport:ride', lunch: 'food food:lunch'
  };
  for (const [id, to] of Object.entries(want)) assert.equal(at(b, id), to, id);
  // (Amounts and days untouched.)
  assert.ok(B.live(b.entries).every(e => e.amt === 100 || e.id === 'back'));
  // Nothing says: 其他, listed to pick.
  assert.equal(at(b, 'dig'), 'other ');
  assert.equal(at(b, 'sp'), 'other ');
  assert.deepEqual(b.opt.recat.loose.sort(), ['dig', 'sp']);
  // Money back follows its spend; a repeat, a reminder and what was guessed move too.
  assert.equal(at(b, 'back'), 'look look:beauty');
  assert.equal(`${b.recur.r.cat} ${b.recur.r.sub}`, 'work work:project');
  assert.equal(`${b.renew.rn.cat} ${b.renew.rn.sub}`, 'tech tech:software');
  assert.equal(b.entries.lunch.g, 'work|work:project|cash||0');
});

test('what moved is kept by where it came from, for the sheet on the first open', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  const g = b.opt.recat.groups.find(x => x.fromId === 'digital:cloud');
  assert.deepEqual(g.from, ['數位 › 專案維運', 'Digital › Project upkeep']);
  assert.equal(g.to, 'work:project');
  assert.deepEqual(g.e, ['tdx']);
  assert.deepEqual(g.r, ['r']);
  assert.equal(b.opt.recat.seen, 0);
  // (One of theirs merged into ours says so.)
  assert.deepEqual(b.opt.recat.groups.find(x => x.fromId === 'c-trip').from, ['你的「旅行」', 'Your “旅行”']);
});

test('the person’s own: one that is ours now merges, a sub whose category went finds a home, the rest stay theirs', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  C.useBooksCats(b);
  assert.equal(at(b, 'jp'), 'travel ');
  assert.equal(b.cats['c-trip'].del, 1);
  // 樂高 is a hobby (its name, by 找's words); a name nothing knows becomes a category of its own.
  assert.equal(C.subOf('c-lego').parent, 'fun');
  assert.equal(at(b, 'lg'), 'fun c-lego');
  assert.equal(C.catOf('c-odd').id, 'c-odd');
  assert.equal(at(b, 'odd'), 'c-odd ');
  assert.equal(C.catOf('c-mine').mine, true);
  assert.equal(C.catOf('food').mine, false);
});

test('every default is back and in our order; a name or a way to pay set on a changed one goes where it went', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  C.useBooksCats(b);
  const ids = C.catList('out').map(c => c.id);
  assert.deepEqual(ids.slice(0, 15), C.OUT.map(c => c.id));
  assert.ok(ids.includes('health') && ids.includes('family'));
  assert.equal(C.subOf('work:project').zh, 'Orbit 維運');
  assert.deepEqual(C.subOf('work:project').orig, { zh: '專案費用', en: 'Project costs' });
  assert.deepEqual(C.defaultsOf('work', 'work:project').pay, { a: 'card', via: '' });
  assert.equal(b.cats['digital:cloud'].del, 1);
});

test('a budget on what’s gone goes where most of it went, added to one already there', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  const list = B.live(b.budgets);
  assert.equal(list.length, 1);
  assert.equal(list[0].cat, 'look');
  assert.equal(list[0].amt, 4000);
});

test('once: a second open changes nothing; a pick made after stands; one logged on an old phone still moves', () => {
  const b = oldBooks();
  U.upgradeCats(b, T + 1);
  assert.equal(U.upgradeCats(b, T + 2), 0);
  B.put(b, 'entries', { ...b.entries.cof, sub: 'food:snack' }, T + 3);
  B.put(b, 'entries', { ...b.entries.cake, sub: 'food:drink' }, T + 3);
  B.put(b, 'entries', { id: 'late', d: '2026-12-02', k: 'out', amt: 50, cat: 'digital', sub: 'digital:subs', note: '', a: 'cash' }, T + 3);
  assert.equal(U.upgradeCats(b, T + 4), 1);
  assert.equal(at(b, 'cof'), 'food food:snack');
  assert.equal(at(b, 'cake'), 'food food:drink');
  assert.equal(at(b, 'late'), 'fun fun:media');
  assert.ok(b.opt.recat.groups.find(x => x.fromId === 'digital:subs').e.includes('late'));
});

test('ours can be deleted now (gone, off every list) and brought back', () => {
  C.useCats({});
  const b = B.emptyBooks();
  b.opt = { cats15: 1 };
  assert.equal(C.removeCat(b, 'insure'), true);
  C.useBooksCats(b);
  assert.ok(!C.catList('out', { all: true }).some(c => c.id === 'insure'));
  assert.deepEqual(C.goneDefaults().map(c => c.id), ['insure']);
  C.backDefaults(b);
  C.useBooksCats(b);
  assert.ok(C.catList('out').some(c => c.id === 'insure'));
  // (With history it must be merged first.)
  B.put(b, 'entries', { id: 'x', d: '2026-12-01', k: 'out', amt: 9, cat: 'insure', sub: '', a: 'cash' }, T);
  assert.equal(C.removeCat(b, 'insure'), false);
  C.useCats({});
});

test('找: a word finds where it goes, by its name or what goes in it', () => {
  C.useCats({});
  const top = w => C.findCats(w)[0];
  assert.deepEqual(top('籃球'), { cat: 'fun', sub: 'fun:sport' });
  assert.deepEqual(top('單場轉播'), { cat: 'fun', sub: 'fun:media' });
  assert.deepEqual(top('剪髮'), { cat: 'look', sub: 'look:hair' });
  assert.deepEqual(top('網域'), { cat: 'work', sub: 'work:project' });
  assert.deepEqual(top('衛生紙'), { cat: 'home', sub: 'home:daily' });
  assert.deepEqual(top('旅遊'), { cat: 'travel', sub: '' });
  assert.deepEqual(C.findCats('獎學金', 'in')[0], { cat: 'grant', sub: 'grant:scholar' });
  assert.deepEqual(C.findCats('年終', 'in')[0], { cat: 'salary', sub: 'salary:bonus' });
  assert.deepEqual(C.findCats(''), []);
});

test('every sub of ours says what goes in it, in both languages', () => {
  C.useCats({});
  for (const c of C.OUT) for (const x of c.subs) assert.ok(x.hint && x.hintEn, x.id);
});

// 分類更新了 (views/recat.mjs): shown on the first open after the move, not to
// books with nothing moved, not again once looked at on either phone; 分類
// offers it a month, or while anything waits to be picked.
test('the sheet of what moved: when it shows, and looked at once on either phone', async () => {
  const { recatDue, recatOpen } = await import('../public/views/recat.mjs');
  const fresh = B.emptyBooks();
  C.useCats({});
  U.upgradeCats(fresh, T);
  assert.equal(recatDue(fresh), false, 'a new phone: nothing moved, nothing shown');
  assert.equal(recatOpen(fresh), false);
  const b = oldBooks();
  U.upgradeCats(b, T);
  assert.equal(recatDue(b), true);
  const seenHere = { ...b, opt: { ...b.opt, recat: { ...b.opt.recat, seen: T + 5 } } };
  assert.equal(recatDue(seenHere), false);
  assert.equal(recatOpen(seenHere), true, 'still waiting to be picked: 分類 offers it');
  const other = { ...b, st: (b.st || 0) + 9, opt: { ...b.opt, recat: { ...b.opt.recat, seen: 0 } } };
  assert.equal(B.mergeBooks(seenHere, other).opt.recat.seen, T + 5, 'seen on one phone, seen on both');
  const done = { ...seenHere, entries: Object.fromEntries(Object.entries(b.entries).map(([id, e]) => [id, b.opt.recat.loose.includes(id) ? { ...e, cat: 'fun', sub: 'fun:sport' } : e])), opt: { ...seenHere.opt, recat: { ...seenHere.opt.recat, at: Date.now() - 40 * 86_400_000 } } };
  assert.equal(recatOpen(done), false, 'all picked, a month on: gone from 分類');
});
