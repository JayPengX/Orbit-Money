// The categories (lib/cats.mjs): the built-ins with their subs, the person's own
// changes, and that changing them never loses history.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as U from '../public/lib/upgrade.mjs';
import * as C from '../public/lib/cats.mjs';

// The phone in Taiwan unless a test moves it.
process.env.TZ = 'Asia/Taipei';

const T = Date.UTC(2026, 9, 27);
function sample() {
  const b = B.emptyBooks();
  B.put(b, 'entries', { id: 'e1', d: '2026-10-01', k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', a: 'cash' }, T);
  B.put(b, 'entries', { id: 'e2', d: '2026-10-02', k: 'out', amt: 90, cat: 'fun', sub: 'fun:leisure', a: 'cash' }, T);
  B.put(b, 'budgets', { id: 'b-fun', cat: 'fun', amt: 1000 }, T);
  return b;
}

test('the defaults: TPASS under 交通, meals under 餐飲', () => {
  C.useCats({});
  assert.ok(C.subsOf('transport').some(s => s.zh === 'TPASS'));
  assert.deepEqual(C.subsOf('food').map(s => s.zh), ['早餐', '午餐', '晚餐', '飲料', '點心零食', '食材']);
  assert.equal(C.catList('out').length, 15);
  assert.equal(C.subOf('transport:tpass').parent, 'transport');
  assert.equal(C.catOf('nope').id, 'other');
});

test('rename, hide and reorder are the person’s own, the built-in kept', () => {
  const b = sample();
  C.saveCat(b, { id: 'food', zh: '吃飯' }, T);
  C.saveCat(b, { id: 'family', hidden: true }, T);
  const ids = C.catList('out', { all: true }).map(c => c.id);
  const i = ids.indexOf('transport');
  [ids[i - 1], ids[i]] = [ids[i], ids[i - 1]];
  C.orderCats(b, ids, T);
  C.useCats(b.cats);
  const list = C.catList('out').map(c => c.id);
  assert.equal(C.catOf('food').zh, '吃飯');
  assert.ok(!list.includes('family'));
  assert.ok(C.catList('out', { all: true }).some(c => c.id === 'family'));
  assert.deepEqual(list.slice(0, 2), ['transport', 'food']);
  assert.equal(C.catOf('family').zh, '家人');
});

test('a new category and sub, removed while unused', () => {
  const b = sample();
  const c = C.addCat(b, { k: 'out', zh: '咖啡豆' }, T);
  const s = C.addCat(b, { k: 'out', parent: c.id, zh: '淺焙' }, T);
  C.useCats(b.cats);
  assert.equal(C.catList('out').at(-1).id, c.id);
  assert.equal(C.subsOf(c.id)[0].id, s.id);
  assert.ok(C.removeCat(b, c.id, T + 1));
  C.useCats(b.cats);
  assert.ok(!C.catList('out', { all: true }).some(x => x.id === c.id));
  assert.equal(C.subOf(s.id), null);
});

test('one with history can’t just go: merged, its entries move', () => {
  const b = sample();
  assert.equal(C.removeCat(b, 'fun', T), false);
  assert.ok(C.mergeCat(b, 'fun', 'food', T + 1));
  C.useCats(b.cats);
  assert.equal(b.entries.e2.cat, 'food');
  assert.equal(b.entries.e2.sub, 'fun:leisure');
  assert.equal(C.subOf('fun:leisure').parent, 'food');
  assert.ok(b.budgets['b-fun'].del);
  assert.ok(!C.catList('out').some(c => c.id === 'fun'));
  // A sub into its parent: the entry keeps the category, the sub let go.
  assert.ok(C.mergeCat(b, 'transport:tpass', 'transport', T + 2));
  assert.equal(b.entries.e1.cat, 'transport');
  assert.equal(b.entries.e1.sub, '');
});

test('the changes travel with the books', async () => {
  const b = sample();
  C.saveCat(b, { id: 'food', zh: '吃飯' }, T);
  const back = await B.decodeBooks(await B.encodeBooks(b));
  assert.equal(back.cats.food.zh, '吃飯');
  const m = B.mergeBooks(B.emptyBooks(), back);
  assert.equal(m.cats.food.zh, '吃飯');
});

test('a merge undone puts every record back', () => {
  const b = sample();
  const undo = C.catUndo(b);
  C.mergeCat(b, 'fun', 'food', T + 1);
  undo(T + 2);
  C.useCats(b.cats);
  assert.equal(b.entries.e2.cat, 'fun');
  assert.ok(!b.budgets['b-fun'].del);
  assert.equal(C.subOf('fun:leisure').parent, 'fun');
  assert.ok(C.catList('out').some(c => c.id === 'fun'));
});

// (11-18) A 到期提醒 followed the sub that was merged away: no spend under it
// any more, so its start was gone, the days left and its notices with it.
test('a merge keeps a reminder that followed it counting; undone, it follows again', async () => {
  const R = await import('../public/lib/renew.mjs');
  const b = sample();
  B.put(b, 'renew', { id: 'tpass', name: 'TPASS', start: '', n: 30, unit: 'day', roll: false, cat: 'transport', sub: 'transport:tpass', on: true, at: [1, 0] }, T);
  B.put(b, 'renew', { id: 'gym', name: '健身房', start: '2026-10-05', n: 1, unit: 'month', roll: true, cat: 'fun', sub: 'fun:leisure', on: true, at: [1] }, T);
  B.put(b, 'renew', { id: 'allfun', name: '娛樂', start: '2026-09-20', n: 30, unit: 'day', roll: false, cat: 'fun', sub: '', on: true, at: [0] }, T);
  assert.equal(R.standing(b, b.renew.tpass, '2026-10-20').due, '2026-10-30');
  const undo = C.catUndo(b);
  // The TPASS sub into 搭車: the pass still ends on the 30th, and a bus ride doesn't start it over.
  assert.ok(C.mergeCat(b, 'transport:tpass', 'transport:ride', T + 1));
  B.put(b, 'entries', { id: 'bus', d: '2026-10-18', k: 'out', amt: 15, cat: 'transport', sub: 'transport:ride', a: 'cash' }, T + 2);
  assert.equal(R.standing(b, b.renew.tpass, '2026-10-20').due, '2026-10-30');
  assert.deepEqual([b.renew.tpass.start, b.renew.tpass.cat, b.renew.tpass.sub], ['2026-10-01', '', '']);
  // A whole category into another: the one on its sub goes along, the one on all of it stands where it stood.
  assert.ok(C.mergeCat(b, 'fun', 'food', T + 3));
  assert.deepEqual([b.renew.gym.cat, b.renew.gym.sub, b.renew.gym.start], ['food', 'fun:leisure', '2026-10-05']);
  assert.equal(R.linkedSpend(b, b.renew.gym).e.id, 'e2');
  assert.deepEqual([b.renew.allfun.cat, b.renew.allfun.start], ['', '2026-10-02']);
  // Undone: each follows what it did.
  undo(T + 4);
  assert.deepEqual([b.renew.tpass.start, b.renew.tpass.cat, b.renew.tpass.sub], ['', 'transport', 'transport:tpass']);
  assert.deepEqual([b.renew.gym.cat, b.renew.allfun.cat, b.renew.allfun.start], ['fun', 'fun', '2026-09-20']);
});

// (11-18) In English a built-in shows its English name: 好 on the name as it
// stood saved "Food" as the category's name, in 中文 too.
test('a name left as it shows is no rename, in either language', async () => {
  const { readFile } = await import('node:fs/promises');
  const b = sample();
  C.useCats(b.cats);
  assert.equal(C.renameCat(b, C.catOf('food'), 'Food', 'en', T), null);
  assert.equal(C.renameCat(b, C.catOf('food'), '餐飲', 'zh', T), null);
  assert.equal(C.renameCat(b, C.catOf('food'), '', 'en', T), null);
  assert.equal(b.cats.food, undefined);
  assert.ok(C.renameCat(b, C.catOf('food'), 'Meals', 'en', T));
  C.useCats(b.cats);
  assert.deepEqual([C.catName(C.catOf('food'), 'en'), C.catName(C.catOf('food'), 'zh')], ['Meals', 'Meals']);
  assert.equal(C.renameCat(b, C.catOf('food'), 'Meals', 'en', T), null);
  // 分類's two name sheets go through it.
  const src = await readFile(new URL('../public/views/cat-edit.mjs', import.meta.url), 'utf8');
  assert.equal(src.match(/renameCat\(b, c, name, lang\)/g)?.length, 2);
  assert.doesNotMatch(src, /name !== c\.zh/);
});

test('what a pick fills in: nothing until set, a sub’s own over its category’s', () => {
  const b = sample();
  C.useCats(b.cats);
  assert.deepEqual(C.defaultsOf('transport', 'transport:ride'), { pay: null, amt: 0, unit: 0 });
  C.saveCat(b, { id: 'transport', pay: { a: 'bank', via: '' } }, T);
  C.saveCat(b, { id: 'transport:ride', pay: { a: 'card', via: '' }, unit: 5 }, T);
  C.saveCat(b, { id: 'transport:tpass', amt: 1200 }, T);
  C.useCats(b.cats);
  assert.deepEqual(C.defaultsOf('transport', 'transport:ride'), { pay: { a: 'card', via: '' }, unit: 5, amt: 0 });
  assert.deepEqual(C.defaultsOf('transport', 'transport:tpass'), { pay: { a: 'bank', via: '' }, amt: 1200, unit: 0 });
  assert.deepEqual(C.defaultsOf('transport', ''), { pay: { a: 'bank', via: '' }, amt: 0, unit: 0 });
});

test('old 訂閱 and 遊戲 land in 娛樂 (12-12): entries, repeats and the person’s own changes go along; the 退款 category let go', () => {
  const b = sample();
  B.put(b, 'entries', { id: 'g', d: '2026-10-03', k: 'out', amt: 1490, cat: 'fun', sub: 'fun:games', a: 'cash' }, T);
  B.put(b, 'recur', { id: 'n', k: 'out', amt: 390, cat: 'fun', sub: 'fun:subs', a: 'cash', every: 'month', day: 5, from: '2026-10-05' }, T);
  C.saveCat(b, { id: 'fun:subs', zh: '串流', amt: 390 }, T);
  C.saveCat(b, { id: 'refund', hidden: true }, T);
  b.opt = { ...b.opt, cats12: 1 };
  assert.ok(U.upgradeCats(b, T + 1) >= 7);
  // (Then the fifteen, 12-12: games and streaming are 娛樂's, the name typed for it kept.)
  assert.equal(b.entries.g.cat, 'fun');
  assert.equal(b.entries.g.sub, 'fun:games');
  assert.equal(b.recur.n.sub, 'fun:media');
  assert.equal(b.cats['fun:media'].zh, '串流');
  assert.equal(C.subOf('fun:media').zh, '串流');
  assert.equal(b.cats['fun:subs'].del, 1);
  assert.equal(U.upgradeCats(b, T + 2), 0);
  C.useCats({});
});

test('by what it was for (Jay 12-12): Claude is 科技, Cloudflare 工作, Steam 娛樂', () => {
  C.useCats({});
  assert.equal(C.guessCat('Anthropic Claude Pro'), 'tech');
  assert.equal(C.guessSub('work', 'CLOUDFLARE'), 'work:project');
  assert.equal(C.guessSub('fun', 'Steam'), 'fun:games');
  assert.equal(C.guessSub('tech', 'Claude.ai subscription'), 'tech:software');
  assert.equal(C.guessCat('威秀影城'), 'fun');
});

test('a project’s upkeep is 工作 › 專案費用, tools for oneself 科技 › 軟體訂閱 (Jay 10-31, 12-12)', () => {
  C.useCats({});
  for (const w of ['TDX 運輸資料', 'Namecheap domain', 'Vercel Pro', 'GitHub Actions']) assert.equal(C.subFromWords(w), 'work:project', w);
  for (const w of ['iCloud+', 'ChatGPT Plus', 'App Store']) assert.equal(C.subFromWords(w), 'tech:software', w);
  const b = B.emptyBooks();
  B.put(b, 'entries', { id: 'a', d: '2026-10-01', k: 'out', amt: 90, cat: 'digital', sub: 'digital:apps', note: 'Notion' }, 1);
  B.put(b, 'entries', { id: 'g', d: '2026-10-01', k: 'out', amt: 30, cat: 'digital', sub: 'digital:cloud', note: 'Google One' }, 1);
  B.put(b, 'entries', { id: 't', d: '2026-10-01', k: 'out', amt: 300, cat: 'digital', sub: 'digital:cloud', note: 'TDX' }, 1);
  b.opt = { ...b.opt, dig2: 1, cats12: 1 };
  U.upgradeCats(b, 2);
  assert.equal(b.entries.a.sub, 'tech:software');
  assert.equal(b.entries.g.sub, 'tech:software');
  assert.equal(b.entries.t.sub, 'work:project');
});

test('the twelve (Jay 2026-11-01): what was logged under the old set moves once, nothing else changes', () => {
  const b = B.emptyBooks();
  const e = (id, cat, sub, more = {}) => B.put(b, 'entries', { id, d: '2026-10-01', k: 'out', amt: 100, cat, sub, a: 'cash', note: '', ...more }, T);
  e('lu', 'food', 'food:lunch');
  e('bf', 'food', 'food:late', { g: 'food|food:snack|cash||0' });
  e('sn', 'food', 'food:snack');
  e('tea', 'drink', 'drink:tea');
  e('dr', 'drink', '');
  e('yb', 'transport', 'transport:youbike');
  e('hsr', 'transport', 'transport:thsr');
  e('tp', 'transport', 'transport:tpass');
  e('gas', 'car', 'car:fuel');
  e('px', 'daily', 'daily:grocery');
  e('ol', 'shop', 'shop:online', { note: 'Uniqlo' });
  e('ol2', 'shop', 'shop:online', { note: '蝦皮' });
  e('pw', 'bills', '');
  e('mob', 'phone', 'phone:mobile');
  e('mv', 'fun', 'fun:ktv');
  e('tr', 'travel', 'travel:stay');
  e('ins', 'insure', '');
  e('pet', 'pet', '');
  e('den', 'health', 'health:dental');
  B.put(b, 'entries', { id: 'pz', d: '2026-10-01', k: 'in', amt: 200, cat: 'prize', a: 'cash' }, T);
  B.put(b, 'recur', { id: 'r', k: 'out', amt: 499, cat: 'phone', sub: 'phone:net', a: 'cash', every: 'month', day: 5, from: '2026-10-05' }, T);
  B.put(b, 'budgets', { id: 'bf', cat: 'food', amt: 6000 }, T);
  B.put(b, 'budgets', { id: 'bd', cat: 'drink', amt: 1500 }, T);
  B.put(b, 'budgets', { id: 'bc', cat: 'car', amt: 2000 }, T);
  C.saveCat(b, { id: 'transport:youbike', pay: { a: 'easy', via: '' }, unit: 5 }, T);
  C.saveCat(b, { id: 'home', hidden: true, order: 9 }, T);
  const mine = C.addCat(b, { k: 'out', parent: 'drink', zh: '咖啡豆' }, T);
  e('bean', 'drink', mine.id);
  b.opt = { ...b.opt, preset: 'student', picked: 1 };
  U.upgradeCats(b, T + 1);
  C.useBooksCats(b);
  const at = id => `${b.entries[id].cat} ${b.entries[id].sub}`;
  // (宵夜 is 晚餐 now; 早餐, 午餐 and 晚餐 stay themselves.)
  assert.equal(at('bf'), 'food food:dinner');
  assert.equal(at('lu'), 'food food:lunch');
  assert.equal(b.entries.bf.g, 'food|food:drink|cash||0');
  assert.equal(at('sn'), 'food food:drink');
  assert.equal(at('tea'), 'food food:drink');
  assert.equal(at('dr'), 'food food:drink');
  assert.equal(at('yb'), 'transport transport:youbike'); // its own again (2026-11-19)
  assert.equal(at('hsr'), 'transport transport:long');
  assert.equal(at('tp'), 'transport transport:tpass');
  assert.equal(at('gas'), 'transport transport:car');
  assert.equal(at('px'), 'home home:daily');
  assert.equal(at('ol'), 'look look:clothes');
  assert.equal(at('ol2'), 'other ');
  assert.equal(at('pw'), 'home home:bills');
  assert.equal(at('mob'), 'tech tech:telecom');
  assert.equal(at('mv'), 'fun fun:leisure');
  assert.equal(at('tr'), 'travel ');
  assert.equal(at('ins'), 'insure ');
  assert.equal(at('pet'), 'family family:pet');
  assert.equal(at('den'), 'health health:clinic');
  assert.equal(b.entries.pz.cat, 'prize'); // 中獎 stays its own (restored 2026-11-01)
  assert.equal(b.recur.r.sub, 'tech:telecom');
  assert.equal(b.entries.bf.amt, 100);
  // Budgets of two that became one add up; one alone just moves.
  assert.equal(B.live(b.budgets).find(x => x.cat === 'food').amt, 7500);
  assert.equal(B.live(b.budgets).find(x => x.cat === 'transport').amt, 2000);
  assert.equal(B.live(b.budgets).length, 2);
  // YouBike stays its own (2026-11-19): its card and its NT$5 a unit with it.
  assert.deepEqual(C.defaultsOf('transport', 'transport:youbike'), { pay: { a: 'easy', via: '' }, unit: 5, amt: 0 });
  assert.deepEqual(C.defaultsOf('transport', 'transport:ride'), { pay: null, amt: 0, unit: 0 });
  // The person's own sub goes along with its category; their entry too.
  assert.equal(C.subOf(mine.id).parent, 'food');
  assert.equal(at('bean'), `food ${mine.id}`);
  // One set: no preset, nothing of the old hides.
  assert.equal(b.opt.preset, undefined);
  assert.ok(C.catList('out').some(c => c.id === 'home'));
  assert.equal(U.upgradeCats(b, T + 2), 0);
  C.useCats({});
});

test('guesses in the twelve', () => {
  C.useCats({});
  assert.equal(C.guessCat('全聯福利中心'), 'home');
  assert.equal(C.guessSub('home', '全聯福利中心'), 'home:daily');
  assert.equal(C.guessCat('台塑石化 加油站'), 'transport');
  assert.equal(C.guessSub('transport', '台塑石化 加油站'), 'transport:car');
  assert.equal(C.guessSub('transport', '台灣高鐵'), 'transport:long');
  assert.equal(C.guessCat('路易莎咖啡'), 'food');
  assert.equal(C.guessSub('food', '路易莎咖啡'), 'food:drink');
  assert.equal(C.guessSub('food', '', new Date(2026, 9, 1, 12, 30)), 'food:lunch');
  assert.equal(C.guessSub('food', '', new Date(2026, 9, 1, 7, 30)), 'food:breakfast');
  assert.equal(C.guessSub('food', '', new Date(2026, 9, 1, 19, 0)), 'food:dinner');
  assert.equal(C.guessSub('food', '', new Date(2026, 9, 1, 23, 30)), 'food:dinner');
  assert.equal(C.guessCat('中華電信'), 'tech');
  assert.equal(C.guessSub('tech', '中華電信'), 'tech:telecom');
});

test('what the words say, whatever the category: 星巴克 is 飲料點心 from the first entry; never a hidden one', () => {
  C.useCats({});
  assert.equal(C.subFromWords('星巴克 拿鐵'), 'food:drink');
  assert.equal(C.subFromWords('全聯'), 'home:daily');
  assert.equal(C.subFromWords('台灣高鐵'), 'transport:long');
  assert.equal(C.subFromWords('午餐'), '');
  assert.equal(C.subFromWords(''), '');
  const b = sample();
  C.saveCat(b, { id: 'food:drink', hidden: true }, T);
  C.useCats(b.cats);
  assert.equal(C.subFromWords('星巴克'), '');
  C.useCats({});
});

test('three meals again: what the twelve put under 三餐 goes back to the meal it was, nothing else changes', () => {
  C.useCats({});
  const T = Date.UTC(2026, 10, 1, 10);
  // The books before the twelve (the Pass's kept version) and after.
  const old = B.emptyBooks();
  const b = B.emptyBooks();
  const tw = (d, h) => Date.parse(`${d}T${String(h).padStart(2, '0')}:00:00+08:00`);
  const rows = [
    ['b1', 'food:breakfast', '2026-10-20', tw('2026-10-21', 9)],
    ['l1', 'food:lunch', '2026-10-20', tw('2026-10-20', 20)],
    ['d1', 'food:dinner', '2026-10-21', tw('2026-10-21', 8)],
    ['n1', 'food:late', '2026-10-22', tw('2026-10-23', 1)]
  ];
  for (const [id, sub, d, t] of rows) {
    B.put(old, 'entries', { id, d, k: 'out', amt: 100, cat: 'food', sub, a: 'cash', t, g: `food|${sub}|cash||0` }, T - 9e6);
    B.put(b, 'entries', { id, d, k: 'out', amt: 100, cat: 'food', sub: 'food:meals', a: 'cash', t, g: 'food|food:meals|cash||0' }, T);
  }
  // Logged after the twelve: by the hour, on its own day; logged days later: just 餐飲.
  B.put(b, 'entries', { id: 'x1', d: '2026-11-01', k: 'out', amt: 85, cat: 'food', sub: 'food:meals', a: 'cash', t: tw('2026-11-01', 12) }, T);
  B.put(b, 'entries', { id: 'x2', d: '2026-11-01', k: 'out', amt: 70, cat: 'food', sub: 'food:meals', a: 'cash', t: tw('2026-11-01', 18) }, T);
  B.put(b, 'entries', { id: 'x3', d: '2026-10-28', k: 'out', amt: 60, cat: 'food', sub: 'food:meals', a: 'cash', t: tw('2026-11-01', 18) }, T);
  B.put(b, 'entries', { id: 'cof', d: '2026-11-01', k: 'out', amt: 55, cat: 'food', sub: 'food:drink', a: 'cash', t: tw('2026-11-01', 15) }, T);
  B.put(b, 'recur', { id: 'r', k: 'out', amt: 1200, cat: 'food', sub: 'food:meals', a: 'cash', every: 'month', day: 1, from: '2026-10-01' }, T);
  B.put(old, 'recur', { id: 'r', k: 'out', amt: 1200, cat: 'food', sub: 'food:lunch', a: 'cash', every: 'month', day: 1, from: '2026-10-01' }, T - 9e6);
  C.saveCat(b, { id: 'food:meals', pay: { a: 'easy', via: '' } }, T);
  const before = JSON.parse(JSON.stringify(b));
  const sum = x => B.live(x.entries).reduce((s, e) => s + e.amt, 0);
  assert.ok(U.needsMeals(b));
  const r = U.splitMeals(b, old, T + 1);
  const sub = id => b.entries[id].sub;
  assert.deepEqual([sub('b1'), sub('l1'), sub('d1'), sub('n1')], ['food:breakfast', 'food:lunch', 'food:dinner', 'food:dinner']);
  assert.equal(b.entries.b1.g, 'food|food:breakfast|cash||0');
  assert.deepEqual([sub('x1'), sub('x2'), sub('x3'), sub('cof')], ['food:lunch', 'food:dinner', '', 'food:drink']);
  assert.equal(b.recur.r.sub, 'food:lunch');
  assert.deepEqual({ back: r.back, hour: r.hour, plain: r.plain }, { back: 5, hour: 2, plain: 1 });
  // Every record still there with the same amount, day, account and category; totals the same.
  assert.equal(B.live(b.entries).length, B.live(before.entries).length);
  assert.equal(sum(b), sum(before));
  for (const e of B.live(before.entries)) for (const k of ['amt', 'd', 'a', 'cat', 'k', 't']) assert.equal(b.entries[e.id][k], e[k]);
  // 三餐 is gone; its way to pay went to the three meals.
  assert.equal(b.cats['food:meals'].del, 1);
  C.useBooksCats(b);
  assert.deepEqual(C.defaultsOf('food', 'food:lunch').pay, { a: 'easy', via: '' });
  assert.ok(!C.subsOf('food').some(x => x.id === 'food:meals'));
  assert.ok(!U.needsMeals(b));
  // Without the old books (no Pass): by the hour alone.
  const c = B.emptyBooks();
  B.put(c, 'entries', { id: 'y', d: '2026-10-20', k: 'out', amt: 90, cat: 'food', sub: 'food:meals', a: 'cash', t: tw('2026-10-20', 7) }, T);
  U.splitMeals(c, null, T + 1);
  assert.equal(c.entries.y.sub, 'food:breakfast');
  C.useCats({});
});

test('no 聚餐 (Jay 2026-11-03): what was under it goes to its meal, nothing lost', () => {
  const b = B.emptyBooks();
  const tw = (d, hm) => Date.parse(`${d}T${hm}:00+08:00`);
  B.put(b, 'entries', { id: 'l', d: '2026-11-02', k: 'out', amt: 600, cat: 'food', sub: 'food:out', a: 'cash', note: '同學', t: tw('2026-11-02', '12:30'), g: 'food|food:out|cash||0' }, T);
  B.put(b, 'entries', { id: 'n', d: '2026-11-02', k: 'out', amt: 900, cat: 'food', sub: 'food:out', a: 'cash', t: tw('2026-11-02', '19:40') }, T);
  // Written down the next day: the hour says nothing, so 晚餐.
  B.put(b, 'entries', { id: 'x', d: '2026-11-01', k: 'out', amt: 500, cat: 'food', sub: 'food:out', a: 'cash', t: tw('2026-11-02', '09:00') }, T);
  B.put(b, 'cats', { id: 'food:out', pay: { a: 'card1', via: '' } }, T);
  B.put(b, 'cats', { id: 'food:lunch', pay: { a: 'cash', via: '' } }, T);
  U.upgradeCats(b, T + 1);
  const e = id => b.entries[id];
  assert.deepEqual(['l', 'n', 'x'].map(id => e(id).sub), ['food:lunch', 'food:dinner', 'food:dinner']);
  assert.equal(e('l').g, 'food|food:lunch|cash||0');
  assert.deepEqual(['l', 'n', 'x'].map(id => [e(id).amt, e(id).d, e(id).cat]), [[600, '2026-11-02', 'food'], [900, '2026-11-02', 'food'], [500, '2026-11-01', 'food']]);
  assert.equal(e('l').note, '同學');
  assert.ok(b.cats['food:out'].del);
  assert.equal(b.cats['food:lunch'].pay.a, 'cash');
  assert.equal(b.cats['food:dinner'].pay.a, 'card1');
  assert.ok(!C.subsOf('food').some(s => s.id === 'food:out'));
  assert.equal(U.upgradeCats(b, T + 2), 0, 'once moved, nothing more to do');
});

test('a dragged order (分類 grips) is saved as each one’s order, nothing else changed', () => {
  const b = sample();
  C.useCats(b.cats);
  const ids = C.catList('out', { all: true }).map(c => c.id);
  const moved = [ids[2], ...ids.filter(id => id !== ids[2])];
  C.orderCats(b, moved, T);
  C.useCats(b.cats);
  assert.deepEqual(C.catList('out', { all: true }).map(c => c.id), moved);
  const subs = C.subsOf('food', { all: true }).map(s => s.id).reverse();
  C.orderCats(b, subs, T);
  C.useCats(b.cats);
  assert.deepEqual(C.subsOf('food', { all: true }).map(s => s.id), subs);
  assert.equal(C.catOf('transport').zh, '交通', 'only the order changed');
});

test('abroad: a meal is told by the hour where the phone is', () => {
  process.env.TZ = 'America/Los_Angeles';
  try {
    const t = Date.parse('2026-11-06T08:00:00-08:00');
    assert.equal(U.mealOf({ t, d: '2026-11-06' }), 'food:breakfast');
    assert.equal(U.mealOf({ t: Date.parse('2026-11-06T19:00:00-08:00'), d: '2026-11-06' }), 'food:dinner');
  } finally {
    process.env.TZ = 'Asia/Taipei';
  }
});

test('a copy from before an upgrade, brought up to date, never undoes a change or a removal made since on another device', () => {
  const DAY = 86_400_000;
  const old = B.emptyBooks();
  B.put(old, 'entries', { id: 'c1', d: '2026-10-20', k: 'out', amt: 60, cat: 'drink', sub: 'drink:coffee', a: 'cash' }, T);
  B.put(old, 'entries', { id: 'c2', d: '2026-10-21', k: 'out', amt: 70, cat: 'drink', sub: 'drink:coffee', a: 'cash' }, T);
  B.put(old, 'entries', { id: 'rf', d: '2026-10-22', k: 'in', amt: 70, cat: 'refund', a: 'cash' }, T);
  // One phone brought them up to date, then changed one and removed the others.
  const phone = structuredClone(old);
  U.upgradeCats(phone, T + 5 * DAY);
  U.upgradeBooks(phone, T + 5 * DAY);
  B.put(phone, 'entries', { ...phone.entries.c1, amt: 65 }, T + 10 * DAY);
  B.drop(phone, 'entries', 'c2', T + 11 * DAY);
  B.drop(phone, 'entries', 'rf', T + 11 * DAY);
  // Another, its own copy from before, opens later: brought up to date first, then the Pass's copy read.
  const other = structuredClone(old);
  U.upgradeCats(other, T + 20 * DAY);
  U.upgradeBooks(other, T + 20 * DAY);
  const merged = B.mergeBooks(other, phone, T + 20 * DAY);
  assert.equal(merged.entries.c1.amt, 65);
  assert.equal(merged.entries.c1.sub, 'food:drink');
  assert.equal(merged.entries.c2.del, 1);
  assert.equal(merged.entries.rf.del, 1);
  // Over a copy not brought up to date, the one that is wins.
  assert.equal(B.mergeBooks(structuredClone(old), other, T + 20 * DAY).entries.c2.sub, 'food:drink');
  // Two phones bring the same records up to date as the very same records.
  const a = structuredClone(old);
  const b = structuredClone(old);
  U.upgradeCats(a, T + DAY);
  U.upgradeCats(b, T + 9 * DAY);
  assert.deepEqual(a.entries, b.entries);
  C.useCats({});
});

test('YouBike on its own again (Jay 2026-11-19): a 搭車 that says YouBike moves back once, nothing else does', () => {
  const b = B.emptyBooks();
  b.opt = { ...b.opt, cats12: 1, dig2: 1, dig3: 1 };
  const e = (id, note, more = {}) => B.put(b, 'entries', { id, d: '2026-11-10', k: 'out', amt: 10, cat: 'transport', sub: 'transport:ride', a: 'ez', note, ...more }, T);
  e('yb', 'YouBike');
  e('ub', '騎 Ubike 回家');
  e('wx', '', { inv: { seller: '微笑單車股份有限公司' } });
  e('mrt', '捷運');
  e('none', '');
  B.put(b, 'recur', { id: 'r', k: 'out', amt: 10, cat: 'transport', sub: 'transport:ride', a: 'ez', note: 'U-bike', every: 'month', day: 1, from: '2026-11-01' }, T);
  U.upgradeCats(b, T + 1);
  C.useBooksCats(b);
  for (const id of ['yb', 'ub', 'wx']) assert.equal(b.entries[id].sub, 'transport:youbike', id);
  assert.equal(b.recur.r.sub, 'transport:youbike');
  // (Not guessed from an amount: a ride that doesn't say stays 搭車.)
  assert.equal(b.entries.mrt.sub, 'transport:ride');
  assert.equal(b.entries.none.sub, 'transport:ride');
  assert.equal(b.entries.yb.amt, 10);
  assert.equal(b.opt.yb, 1);
  // Once: a later pick of 搭車 stands.
  B.put(b, 'entries', { ...b.entries.yb, sub: 'transport:ride' }, T + 5);
  U.upgradeCats(b, T + 6);
  assert.equal(b.entries.yb.sub, 'transport:ride');
  // It's offered, and the words pick it.
  assert.ok(C.subsOf('transport').some(x => x.id === 'transport:youbike'));
  assert.equal(C.subFromWords('ubike 10'), 'transport:youbike');
  assert.equal(C.guessSub('transport', 'YouBike'), 'transport:youbike');
});
