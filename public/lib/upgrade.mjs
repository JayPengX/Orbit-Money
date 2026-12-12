// Books from before a change in what entries mean, brought up to date: every
// move of the app's categories and records since 2026-10, in one place, loaded
// only for books that need one (lib/cats.mjs needsUpgrade, app.mjs). Each move
// keeps its own mark in books.opt, so nothing is done twice; amounts and days
// are never changed. A record with an old id from a phone still on the old set
// moves the same way when it turns up. When every account has opened since
// the last move (`BOOKS_V`), this file and the check can go.
import { addDays } from '#kit/format.mjs';
import { put, drop, live, upgradedAt, backs, netOf, decodeBooks } from './books.mjs';
import { BUILT, SUB_GUESS, YOUBIKE, BOOKS_V, guessSub, subFromWords, guessCat, findCats, useBooksCats, wordsOf } from './cats.mjs';
import { DEFAULT_AT, okDay } from './renew.mjs';

// Everything at once (app.mjs, before the books are drawn). → how many records changed.
// (Empty books get no marks, nor `v`: merged with old books from the Pass,
// marks from an empty copy would skip their moves, 11-17.)
export function upgradeAll(books, now = Date.now()) {
  if (!['entries', 'recur', 'renew', 'cats', 'budgets'].some(col => live(books[col] || {}).length)) return 0;
  return upgradeBooks(books) + oldTpass(books) + upgradeCats(books, now) + done(books);
}
// Marked brought up to date (`v`), once nothing is left: the meals wait for the Pass.
function done(books) {
  if ((books.opt?.v || 0) >= BOOKS_V || needsMeals(books)) return 0;
  (books.opt ||= {}).v = BOOKS_V;
  return 1;
}

// ---- The TPASS reminder (2026-11) -----------------------------------------------------
// It lived on the category before (days, start, remind on transport:tpass): it
// becomes the first item of the list (one fixed id, as renew.mjs
// tpassReminder makes it for anyone who logged a TPASS), its start still
// following the TPASS logged; turned off there (days 0), it stays removed.
// The settings on the category go: the list holds them now.
export function oldTpass(books) {
  let n = 0;
  books.renew ||= {};
  const mine = books.cats?.['transport:tpass'];
  const had = mine && !mine.del && (mine.days != null || mine.start || mine.remind);
  if (!books.renew.tpass && had) {
    put(books, 'renew', { id: 'tpass', name: 'TPASS', start: okDay(mine.start) ? mine.start : '', n: Number(mine.days) > 0 ? Number(mine.days) : 30, unit: 'day', roll: false, cat: 'transport', sub: 'transport:tpass', on: mine.remind?.on !== false, at: Array.isArray(mine.remind?.at) ? mine.remind.at : DEFAULT_AT }, upgradedAt(mine));
    if (Number(mine.days) === 0) drop(books, 'renew', 'tpass', upgradedAt(mine) + 1);
    n++;
  }
  for (const c of live(books.cats))
    if ('days' in c || 'start' in c || 'remind' in c) {
      const { days, start, remind, ...rest } = c;
      put(books, 'cats', rest, upgradedAt(c));
      n++;
    }
  return n;
}

// ---- Money back and top-ups (2026-10-27, 10-29) --------------------------------------

// 退款 logged as income (its income category went 2026-10-27: money back
// comes off what it was for) becomes money back for the spend it most likely
// was: in the 90 days before it, at least its amount; the same amount, then
// the same account, then the latest first. None: money back on its own day.
// A 自動加值 nobody in the books paid for (an adj, before) becomes income,
// under 自動加值 (Jay 2026-10-29: not 其他), as does a 其他 income that is one:
// the app's own, or logged by hand with 加值 / top up in its note.
// → how many entries changed.
const TOPUP = /加值|儲值|top.?up|reload/i;
export function upgradeBooks(books) {
  let n = 0;
  const all = live(books.entries);
  const back = backs(books);
  for (const e of all.sort((a, b) => a.d.localeCompare(b.d))) {
    if ((e.k === 'adj' && e.auto === 'reload') || (e.k === 'in' && e.cat === 'otherin' && (e.auto === 'reload' || TOPUP.test(e.note || '')))) {
      put(books, 'entries', { ...e, k: 'in', cat: 'topup', sub: '' }, upgradedAt(e));
      n++;
    } else if (e.k === 'in' && e.cat === 'refund') {
      const from = addDays(e.d, -90);
      const score = x => (x.amt === e.amt ? 2 : 0) + (x.a === e.a ? 1 : 0);
      const best = all
        .filter(x => x.k === 'out' && x.d <= e.d && x.d >= from && netOf(x, back) >= e.amt)
        .sort((x, y) => score(y) - score(x) || y.d.localeCompare(x.d))[0];
      put(books, 'entries', { ...e, k: 'back', why: 'refund', of: best?.id || '', cat: best?.cat || 'other', sub: best?.sub || '' }, upgradedAt(e));
      if (best) back.set(best.id, (back.get(best.id) || 0) + e.amt);
      n++;
    }
  }
  for (const r of live(books.recur)) if (r.k === 'in' && r.cat === 'refund') put(books, 'recur', { ...r, cat: 'otherin', sub: '' }, upgradedAt(r)), n++;
  return n;
}

// ---- Older books brought up to date ---------------------------------------------------
// 訂閱 and 遊戲 moved from 娛樂 to 數位 (2026-10-27): their entries, repeats and
// the person's changes to them go along. The 退款 income category is gone
// (books.mjs upgradeBooks turns its entries into money back): a change to it
// is let go. 訂閱 became 影音串流 (2026-10-28): one under it that was storage
// (iCloud, Google One) moves to 工具訂閱 (was 雲端・網域), and one logged under 數位 with no
// sub gets the one its words say; once (books.opt.dig2), so a later choice of
// the person's stands. → how many records changed.
// 2026-10-31: 軟體 went into 工具訂閱 (digital:ai), and storage logged under
// 雲端網域 (now 專案維運) moves to 工具訂閱 too (once, books.opt.dig3).
// (Not 娛樂's 遊戲 any more: it is 娛樂's own again in the fifteen, 12-12.)
const MOVED = { 'fun:subs': 'digital:subs', 'digital:apps': 'digital:ai' };
const STORAGE = /icloud|google one|dropbox|onedrive|雲端硬碟/i;
export function upgradeCats(books, now = Date.now()) {
  let n = 0;
  const split = !books.opt?.dig2;
  const broad = !books.opt?.dig3;
  for (const col of ['entries', 'recur'])
    for (const e of live(books[col])) {
      const words = `${e.note || ''} ${e.inv?.seller || ''} ${(e.inv?.items || []).map(x => x.name).join(' ')}`;
      if (MOVED[e.sub]) put(books, col, { ...e, cat: 'digital', sub: MOVED[e.sub] }, upgradedAt(e)), n++;
      else if (broad && e.sub === 'digital:cloud' && STORAGE.test(words)) put(books, col, { ...e, sub: 'digital:ai' }, upgradedAt(e)), n++;
      else if (!split) continue;
      else if (e.sub === 'digital:subs' && STORAGE.test(words)) put(books, col, { ...e, sub: 'digital:ai' }, upgradedAt(e)), n++;
      else if (e.cat === 'digital' && !e.sub) {
        const sub = guessSub('digital', words);
        if (sub) put(books, col, { ...e, sub }, upgradedAt(e)), n++;
      }
    }
  for (const [from, to] of Object.entries(MOVED)) {
    const mine = books.cats?.[from];
    if (!mine || mine.del) continue;
    const { id, parent, k, u, ...rest } = mine;
    // (軟體's own name or look doesn't carry onto 工具訂閱.)
    if (from !== 'digital:apps') put(books, 'cats', { ...(books.cats[to] && !books.cats[to].del ? books.cats[to] : {}), ...rest, id: to }, upgradedAt(mine, books.cats[to]));
    drop(books, 'cats', from, now);
    n++;
  }
  n += broadCats(books, now);
  n += outMeals(books, now);
  n += bikesBack(books);
  n += redoCats(books, now);
  if (books.cats?.refund && !books.cats.refund.del) drop(books, 'cats', 'refund', now), n++;
  if (split) (books.opt ||= {}).dig2 = 1, n++;
  if (broad) (books.opt ||= {}).dig3 = 1, n++;
  if (n) useBooksCats(books);
  return n;
}

// ---- The twelve (2026-11-01) ------------------------------------------------------------
// Jay picked one broad set for everyone: what was logged under the old 20
// categories and 61 subs moves into the twelve, once (books.opt.cats12), in
// the books themselves; amounts, days and notes stay as they were. Entries,
// repeats, reminders and money back move; budgets of two that became one add
// up; a sub the person made goes along with its category; the presets' hides
// and orders on the built-ins are let go (one set, all of it shown).
const OLD_TOP = { drink: 'food', daily: 'shop', bills: 'home', phone: 'home', car: 'transport', travel: 'fun', insure: 'health', pet: 'family', kids: 'family' };
// An old top logged with no sub lands on this sub.
const OLD_TOP_SUB = { drink: 'food:drink', daily: 'shop:daily', bills: 'home:bills', phone: 'home:net', car: 'transport:car', travel: 'fun:travel', insure: 'health:insure', pet: 'family:pet', kids: 'family:kids' };
// Old built-in subs: the new one ('' = just the category; 網購 by what the words say).
const OLD_SUB = {
  // (早餐, 午餐 and 晚餐 stay: they're three subs again, Jay 2026-11-01.)
  'food:late': 'food:dinner', 'food:snack': 'food:drink',
  'drink:coffee': 'food:drink', 'drink:tea': 'food:drink',
  'transport:mrt': 'transport:ride', 'transport:bus': 'transport:ride', 'transport:taxi': 'transport:ride',
  'transport:thsr': 'transport:long', 'transport:tra': 'transport:long', 'transport:coach': 'transport:long',
  'car:fuel': 'transport:car', 'car:park': 'transport:car', 'car:toll': 'transport:car', 'car:service': 'transport:car',
  'shop:clothes': 'shop:style', 'shop:beauty': 'shop:style', 'shop:online': '',
  'daily:grocery': 'shop:daily', 'daily:supplies': 'shop:daily', 'daily:stationery': 'shop:daily',
  'home:loan': 'home:rent', 'home:fee': 'home:fix',
  'bills:power': 'home:bills', 'bills:water': 'home:bills', 'bills:gas': 'home:bills',
  'phone:mobile': 'home:net', 'phone:net': 'home:net',
  'fun:movie': 'fun:leisure', 'fun:show': 'fun:leisure', 'fun:ktv': 'fun:leisure',
  'travel:stay': 'fun:travel', 'travel:ticket': 'fun:travel', 'travel:tour': 'fun:travel',
  'health:dental': 'health:clinic'
};
// Where one record's cat and sub go: null when they stay.
export function movedCat(r, words = '') {
  const cat = r.cat || '';
  const sub = r.sub || '';
  if (sub in OLD_SUB) {
    let to = OLD_SUB[sub];
    const top = sub.split(':')[0];
    if (!to) {
      const hit = SUB_GUESS.find(([id, re]) => id.startsWith('shop:') && re.test(words));
      to = hit ? hit[0] : '';
    }
    return { cat: to ? to.split(':')[0] : OLD_TOP[top] || top, sub: to };
  }
  if (!OLD_TOP[cat]) return null;
  // (A sub of the person's own goes along under the new category.)
  if (sub && !sub.startsWith(`${cat}:`)) return { cat: OLD_TOP[cat], sub };
  return { cat: OLD_TOP[cat], sub: OLD_TOP_SUB[cat] || '' };
}
function broadCats(books, now) {
  if (books.opt?.cats12) return 0;
  let n = 0;
  const wordsOf = e => `${e.note || ''} ${e.name || ''} ${e.inv?.seller || ''} ${(e.inv?.items || []).map(x => x.name).join(' ')}`;
  for (const col of ['entries', 'recur', 'renew'])
    for (const e of live(books[col] || {})) {
      const to = movedCat(e, wordsOf(e));
      // (What 記一筆 had guessed moves the same way, so 智慧帶入's count holds.)
      const [gc, gs, ...gr] = typeof e.g === 'string' ? e.g.split('|') : [];
      const gt = gc != null && movedCat({ cat: gc, sub: gs }, wordsOf(e));
      if (!to && !gt) continue;
      put(books, col, { ...e, ...(to || {}), ...(gt ? { g: [gt.cat, gt.sub, ...gr].join('|') } : {}) }, upgradedAt(e));
      n++;
    }
  // Budgets: one per category, two that became one add up.
  const kept = {};
  for (const x of live(books.budgets || {})) {
    if (!x.cat || !OLD_TOP[x.cat]) continue;
    const to = OLD_TOP[x.cat];
    const there = kept[to] || live(books.budgets).find(y => y.cat === to && y.id !== x.id && !y.del);
    if (there) (kept[to] = put(books, 'budgets', { ...there, amt: (Number(there.amt) || 0) + (Number(x.amt) || 0) }, upgradedAt(there, x))), drop(books, 'budgets', x.id, now);
    else kept[to] = put(books, 'budgets', { ...x, cat: to }, upgradedAt(x));
    n++;
  }
  for (const r of Object.values(books.cats || {})) {
    if (!r || r.del) continue;
    // The person's own: a sub of a category that's gone goes with it.
    const was = r.id in OLD_TOP || r.id in OLD_SUB;
    if (!BUILT.has(r.id) && !was) {
      if (r.parent && OLD_TOP[r.parent]) put(books, 'cats', { ...r, parent: OLD_TOP[r.parent] }, upgradedAt(r)), n++;
      continue;
    }
    if (was) {
      // An old built-in: its way to pay goes to where its entries went (not a
      // per-unit price: YouBike's NT$5 isn't every ride's), then it's let go.
      const to = OLD_SUB[r.id] || OLD_TOP_SUB[r.id] || '';
      const there = to && books.cats[to] && !books.cats[to].del ? books.cats[to] : null;
      if (to && r.pay?.a && !there?.pay?.a) put(books, 'cats', { ...(there || {}), id: to, pay: r.pay }, upgradedAt(r, there));
      drop(books, 'cats', r.id, now);
      n++;
      continue;
    }
    if (r.hidden || r.order != null) {
      const { hidden, order, ...rest } = r;
      put(books, 'cats', rest, upgradedAt(r));
      n++;
    }
  }
  const { preset, ...opt } = books.opt || {};
  books.opt = { ...opt, cats12: 1, picked: 1 };
  return n + 1;
}

// ---- Three meals again (2026-11-01) -----------------------------------------------------
// The twelve put 早餐, 午餐, 晚餐 and 宵夜 into one 三餐; Jay wants them apart
// again (統計 by meal). What sat under 三餐 goes back to the meal it was
// logged under, read from the books as they stood before the twelve (`past`:
// those books, the Pass's kept version, app.mjs); 宵夜 to 晚餐. One logged
// after the twelve (or not in `past`) by the hour it was logged, when that
// was on its own day; else just 餐飲. 三餐 itself goes. Amounts, days, notes
// and everything else stay as they were. No flag: whatever is still under
// 三餐 (a phone that was away) goes the same way when it turns up.
const OLD_MEAL = { 'food:breakfast': 'food:breakfast', 'food:lunch': 'food:lunch', 'food:dinner': 'food:dinner', 'food:late': 'food:dinner' };
// By the phone's own clock, wherever it is (as the books' days are: lib/guess.mjs).
const dayAt = t => {
  const x = new Date(t);
  return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
const hourAt = t => {
  const x = new Date(t);
  return x.getHours() + x.getMinutes() / 60;
};
const BY_HOUR = h => (h < 4 ? 'dinner' : h < 10.5 ? 'breakfast' : h < 15 ? 'lunch' : 'dinner');
// The meal one record goes back to ('' when it can't be told).
export function mealOf(r, was = '') {
  if (OLD_MEAL[was]) return OLD_MEAL[was];
  if (r.t && r.d && dayAt(r.t) === r.d) return `food:${BY_HOUR(hourAt(r.t))}`;
  return '';
}
const MEAL_COLS = ['entries', 'recur', 'renew'];
const gSub = r => (typeof r.g === 'string' ? r.g.split('|')[1] : '');
// Whether the books still have something under 三餐.
export function needsMeals(books) {
  return MEAL_COLS.some(col => live(books[col] || {}).some(e => e.sub === 'food:meals' || gSub(e) === 'food:meals')) || Boolean(books.cats?.['food:meals'] && !books.cats['food:meals'].del);
}
// → { n: records changed, back: put back from `past`, hour: by the hour, plain: left as just 餐飲 }.
export function splitMeals(books, past = null, now = Date.now()) {
  const out = { n: 0, back: 0, hour: 0, plain: 0 };
  for (const col of MEAL_COLS)
    for (const e of live(books[col] || {})) {
      const old = past?.[col]?.[e.id];
      const next = { ...e };
      if (e.sub === 'food:meals') {
        next.sub = mealOf(e, old?.sub);
        out[OLD_MEAL[old?.sub] ? 'back' : next.sub ? 'hour' : 'plain']++;
      }
      if (gSub(e) === 'food:meals') {
        const parts = e.g.split('|');
        parts[1] = mealOf(e, gSub(old || {})) || next.sub || '';
        next.g = parts.join('|');
      }
      if (next.sub === e.sub && next.g === e.g) continue;
      put(books, col, next, upgradedAt(e));
      out.n++;
    }
  // 三餐's own settings: a way to pay goes to each meal that has none; then it goes.
  const mine = books.cats?.['food:meals'];
  if (mine && !mine.del) {
    if (mine.pay?.a)
      for (const id of ['food:breakfast', 'food:lunch', 'food:dinner']) {
        const there = books.cats[id] && !books.cats[id].del ? books.cats[id] : null;
        if (!there?.pay?.a) put(books, 'cats', { ...(there || {}), id, pay: mine.pay }, upgradedAt(mine, there));
      }
    drop(books, 'cats', 'food:meals', now);
    out.n++;
  }
  useBooksCats(books);
  return out;
}

// ---- No 聚餐 (2026-11-03) ---------------------------------------------------------------
// Jay: 聚餐 was a useless sub (a meal out is still a breakfast, lunch or
// dinner, and 統計 counts meals). What sat under it goes to the meal by the
// hour it was logged, when that was on its own day; else 晚餐 (when most
// meals out are). Its own settings: a way to pay goes to each meal that has
// none; then it goes. Amounts, days, notes and everything else stay. No flag:
// whatever still turns up under it (a phone that was away) goes the same way.
function outMeals(books, now) {
  let n = 0;
  const to = e => mealOf(e) || 'food:dinner';
  for (const col of MEAL_COLS)
    for (const e of live(books[col] || {})) {
      const next = { ...e };
      if (e.sub === 'food:out') next.sub = to(e);
      if (gSub(e) === 'food:out') {
        const parts = e.g.split('|');
        parts[1] = to(e);
        next.g = parts.join('|');
      }
      if (next.sub === e.sub && next.g === e.g) continue;
      put(books, col, next, upgradedAt(e));
      n++;
    }
  const mine = books.cats?.['food:out'];
  if (mine && !mine.del) {
    if (mine.pay?.a)
      for (const id of ['food:breakfast', 'food:lunch', 'food:dinner']) {
        const there = books.cats[id] && !books.cats[id].del ? books.cats[id] : null;
        if (!there?.pay?.a) put(books, 'cats', { ...(there || {}), id, pay: mine.pay }, upgradedAt(mine, there));
      }
    drop(books, 'cats', 'food:out', now);
    n++;
  }
  return n;
}

// ---- YouBike on its own again (2026-11-19) ----------------------------------------------
// Jay: YouBike isn't a ride like the others (NT$5 a half hour, on the 儲值卡),
// so it's 交通's own sub again. What sat under 搭車 since the twelve and says
// YouBike in its note, store or name moves back, once (books.opt.yb); a ride
// that doesn't say is left under 搭車 (never guessed from its amount). Amounts,
// days and everything else stay.
function bikesBack(books) {
  if (books.opt?.yb) return 0;
  let n = 0;
  const words = e => `${e.note || ''} ${e.name || ''} ${e.inv?.seller || ''}`;
  for (const col of MEAL_COLS)
    for (const e of live(books[col] || {})) {
      if (e.sub !== 'transport:ride' || !YOUBIKE.test(words(e))) continue;
      put(books, col, { ...e, sub: 'transport:youbike' }, upgradedAt(e));
      n++;
    }
  (books.opt ||= {}).yb = 1;
  return n + 1;
}

// ---- The fifteen (2026-12-12) -----------------------------------------------------------
// Jay: "categorizing is the backbone of the statistics": the set is by what
// the money was for (lib/cats.mjs OUT). What was logged under a category or sub that
// changed moves to the new one, by its words where a split needs them, in the
// books themselves (amounts, days, notes untouched); one whose old place says
// nothing honest (just 購物 or 數位, no sub, no words) goes to 其他 and is
// listed as 待分類 for the person to pick. What moved is kept (books.opt.recat)
// for the sheet on the first open (views/recat.mjs): each group with where it
// went, each changeable. Once (books.opt.cats15): the person's own categories
// that are now ours merge into them, a sub of theirs under a category that's
// gone finds a new home, and every default hidden or deleted comes back. The
// moves of records have no flag: one logged on a phone still on the old set
// moves the same way when it turns up.
const REDO = {
  'shop:daily': ['home:daily', ['learn:supplies', 'food:grocery']],
  'shop:style': ['look:clothes', ['look:hair', 'look:beauty']],
  'shop:tech': ['tech:device', ['home:goods']],
  'home:net': ['tech:telecom'],
  'fun:travel': ['travel', ['travel:stay', 'travel:go', 'travel:play']],
  'digital:cloud': ['work:project'],
  'digital:ai': ['tech:software'],
  'digital:subs': ['fun:media'],
  'digital:games': ['fun:games'],
  'health:insure': ['insure', ['insure:property', 'insure:life']],
  'food:drink': ['food:drink', ['food:snack']],
  'transport:ride': ['transport:ride', ['transport:taxi', 'transport:youbike']],
  // (Income, 12-12: 獎金 is 薪水's own now.)
  bonus: ['salary:bonus']
};
const OLD_NAMES = {
  shop: ['購物', 'Shopping'], digital: ['數位', 'Digital'], 'shop:daily': ['購物 › 日用品', 'Shopping › Household'], 'shop:style': ['購物 › 服飾美妝', 'Shopping › Clothes & beauty'], 'shop:tech': ['購物 › 3C 家電', 'Shopping › Tech'],
  'home:net': ['居住 › 電信網路', 'Housing › Phone & internet'], 'fun:travel': ['娛樂 › 旅遊', 'Fun › Travel'], 'digital:cloud': ['數位 › 專案維運', 'Digital › Project upkeep'], 'digital:ai': ['數位 › 工具訂閱', 'Digital › Tools'],
  'digital:subs': ['數位 › 影音串流', 'Digital › Media'], 'digital:games': ['數位 › 遊戲', 'Digital › Games'], 'health:insure': ['醫療 › 保險', 'Health › Insurance'], 'food:drink': ['餐飲 › 飲料點心', 'Food › Drinks & snacks'], 'transport:ride': ['交通 › 搭車', 'Transport › Rides'],
  bonus: ['獎金', 'Bonus']
};
const GONE_TOPS = new Set(['shop', 'digital']);
const split = to => (to.includes(':') ? { cat: to.split(':')[0], sub: to } : { cat: to, sub: '' });
const ruleOf = id => SUB_GUESS.find(([x]) => x === id)?.[1];

// Where one record's cat and sub go now: null when they stay; `loose` when
// nothing says (then 其他). `mine`: where the person's own subs went (id → to).
// (A split that keeps its id, 飲料 or 捷運公車, splits only the first time:
// after that the person's own pick stands.)
// `firstIn`: the income one's first time (books.opt.in16): an income logged
// at a category's top gets the sub its words say (年終 under 薪水 is 獎金).
export function placeNow(r, words = '', mine = {}, first = true, firstIn = first) {
  const cat = r.cat || '';
  const sub = r.sub || '';
  const same = x => x.cat === cat && x.sub === sub;
  const key = sub || cat;
  if (REDO[key] && (first || !BUILT.has(key))) {
    const [to, alts = []] = REDO[key];
    const next = split(alts.find(id => ruleOf(id)?.test(words)) || to);
    return same(next) ? null : { ...next, from: key };
  }
  if (sub && mine[sub]) return same(mine[sub]) ? null : { ...mine[sub], from: sub };
  if (mine[cat] && !sub) return same(mine[cat]) ? null : { ...mine[cat], from: cat };
  if (firstIn && r.k === 'in' && !sub && BUILT.get(cat)?.k === 'in') {
    const hit = guessSub(cat, words);
    return hit ? { cat, sub: hit, from: cat } : null;
  }
  if (!GONE_TOPS.has(cat)) return null;
  const hit = subFromWords(words);
  if (hit) return { ...split(hit), from: cat };
  const top = guessCat(words);
  if (top) return { cat: top, sub: '', from: cat };
  return { cat: r.k === 'in' ? 'otherin' : 'other', sub: '', from: cat, loose: true };
}

// The person's own categories against ours: a name that is one of ours (its
// name, or a word of what goes in it) is that one. → { id: { cat, sub } }.
const norm = s => String(s || '').replace(/\s+/g, '').toLowerCase();
const ALSO_IN = { 薪資: 'salary', 工資: 'salary', 年終: 'salary:bonus', 年終獎金: 'salary:bonus', 加班費: 'salary:extra', 兼職: 'side', 外包: 'side:gig', 稿費: 'side:create', 業配: 'side:create', 零用金: 'allowance:pocket', 家人: 'allowance', 投資: 'invest', 股息: 'invest:dividend', 配息: 'invest:dividend', 定存: 'invest:interest', 房租收入: 'invest:rent', 紅包: 'redenv', 壓歲錢: 'redenv:new', 補貼: 'grant:gov', 理賠: 'grant:claim', 退休金: 'grant:pension', 發票: 'prize:invoice', 彩券: 'prize:lucky', 樂透: 'prize:lucky', 點數回饋: 'cashback:points', 刷卡回饋: 'cashback:cash' };
const ALSO = { 旅行: 'travel', 出遊: 'travel', 醫療: 'health', 看病: 'health:clinic', 購物: '', 數位: '', 稅: 'tax:tax', 訂閱: 'tech:software', 串流: 'fun:media', 健身: 'fun:sport', 美容: 'look:hair', 美髮: 'look:hair', 保養: 'look:beauty', 衣服: 'look:clothes', 服飾: 'look:clothes', '3c': 'tech:device', 電話費: 'tech:telecom', 網路費: 'tech:telecom', 點心: 'food:snack', 零食: 'food:snack', 菜錢: 'food:grocery', 宵夜: 'food:dinner', 專案: 'work:project', 交際: 'social:treat', 罰款: 'tax:fine' };
export function sameAsOurs(name, k = 'out') {
  const n = norm(name);
  if (!n) return null;
  const also = k === 'in' ? ALSO_IN : ALSO;
  if (n in also) return also[n] ? split(also[n]) : null;
  for (const c of BUILT.values()) {
    if (c.k !== k) continue;
    const words = [c.zh, c.en, ...(c.hint || '').split('、'), ...(c.hintEn || '').split(', ')].map(norm);
    if (norm(c.zh) === n || norm(c.en) === n) return c.parent ? { cat: c.parent, sub: c.id } : { cat: c.id, sub: '' };
    if (c.parent && words.includes(n)) return { cat: c.parent, sub: c.id };
  }
  return null;
}

export function redoCats(books, now = Date.now()) {
  let n = 0;
  // (Spending's first time, cats15; income's, in16: each kind's own once.)
  const first = !books.opt?.cats15;
  const firstIn = !books.opt?.in16;
  const kindOf = r => BUILT.get(r.id)?.k || (r.id === 'bonus' || r.parent === 'bonus' || BUILT.get(r.parent)?.k === 'in' || r.k === 'in' ? 'in' : 'out');
  const once = r => (kindOf(r) === 'in' ? firstIn : first);
  const rec = books.opt?.recat || { at: now, groups: [], loose: [], seen: 0 };
  const groups = new Map(rec.groups.map(g => [`${g.fromId}>${g.to}`, g]));
  const builtName = id => BUILT.get(id) && [BUILT.get(id).zh, BUILT.get(id).en];
  let inMoved = 0;
  const note = (from, to, col, id, name) => {
    const key = `${from}>${to}`;
    const g = groups.get(key) || groups.set(key, { fromId: from, from: name || OLD_NAMES[from] || builtName(from) || [from, from], to, e: [], r: [], at: now }).get(key);
    const list = g[col === 'recur' ? 'r' : 'e'];
    if (!list.includes(id)) list.push(id);
  };
  // The person's own (once): mine[id] = where its entries go.
  const mine = firstIn ? { bonus: split(REDO.bonus[0]) } : {};
  const names = Object.fromEntries(Object.values(books.cats || {}).filter(r => r && !r.del && !BUILT.has(r.id)).map(r => [r.id, [`你的「${r.zh}」`, `Your “${r.zh}”`]]));
  // (After the first time, a sub of theirs is wherever it now stands: one
  // logged on a phone still on the old set follows it.)
  for (const r of Object.values(books.cats || {})) if (r && !r.del && !BUILT.has(r.id) && r.parent && !once(r)) mine[r.id] = { cat: r.parent, sub: r.id };
  for (const r of Object.values(books.cats || {})) {
      if (!r || r.del || BUILT.has(r.id) || OLD_NAMES[r.id] || !once(r)) continue;
      const k = r.k === 'in' ? 'in' : 'out';
      const same = sameAsOurs(r.zh, k);
      if (same) {
        // (Theirs is ours now: its entries there, its fill-in kept where ours has none.)
        mine[r.id] = same;
        const ours = books.cats[same.sub || same.cat];
        if (r.pay?.a && !ours?.pay?.a) put(books, 'cats', { ...(ours && !ours.del ? ours : {}), id: same.sub || same.cat, pay: r.pay, amt: r.amt || 0, unit: r.unit || 0 }, upgradedAt(r, ours));
        drop(books, 'cats', r.id, now);
        n++;
        continue;
      }
      if (r.parent && (GONE_TOPS.has(r.parent) || mine[r.parent])) {
        // (A sub of theirs whose category went: the category its name fits, else one of its own.)
        const to = mine[r.parent]?.cat || findCats(r.zh, k)[0]?.cat;
        put(books, 'cats', to ? { ...r, parent: to } : { ...r, parent: '', icon: r.icon || 'grid', color: r.color || '#8e8e93' }, upgradedAt(r));
        mine[r.id] = { cat: to || r.id, sub: to ? r.id : '' };
        n++;
      }
    }
  // A sub of theirs under a category of theirs that merged into ours goes under ours.
  for (const r of Object.values(books.cats || {}))
      if (r && !r.del && r.parent && mine[r.parent] && !mine[r.id] && once(r)) {
        put(books, 'cats', { ...r, parent: mine[r.parent].cat }, upgradedAt(r));
        mine[r.id] = { cat: mine[r.parent].cat, sub: r.id };
        n++;
      }
  // Every record.
  const loose = new Set(rec.loose);
  for (const col of ['entries', 'recur', 'renew'])
    for (const e of live(books[col] || {})) {
      if (e.k === 'back' && e.of) continue;
      const to = (e.k === 'out' || e.k === 'in' || col !== 'entries') && placeNow(e, wordsOf(e), mine, first, firstIn);
      const [gc, gs, ...gr] = typeof e.g === 'string' ? e.g.split('|') : [];
      const gt = gc != null && placeNow({ cat: gc, sub: gs, k: e.k }, wordsOf(e), mine, first, firstIn);
      if (to && e.k === 'in') inMoved++;
      if (!to && !gt) continue;
      const next = { ...e };
      if (to) {
        Object.assign(next, col === 'renew' && to.loose ? { cat: '', sub: '' } : { cat: to.cat, sub: to.sub });
        if (col !== 'renew') {
          if (to.loose) loose.add(e.id);
          else {
            note(to.from, to.sub || to.cat, col, e.id, OLD_NAMES[to.from] ? null : names[to.from] || builtName(to.from) || null);
          }
        }
      }
      if (gt) next.g = [gt.loose ? '' : gt.cat, gt.loose ? '' : gt.sub, ...gr].join('|');
      put(books, col, next, upgradedAt(e));
      n++;
    }
  // Money back follows what it came off.
  for (const e of live(books.entries))
    if (e.k === 'back' && e.of && books.entries[e.of] && !books.entries[e.of].del) {
      const p = books.entries[e.of];
      if ((e.cat || '') !== (p.cat || '') || (e.sub || '') !== (p.sub || '')) put(books, 'entries', { ...e, cat: p.cat || '', sub: p.sub || '' }, upgradedAt(e)), n++;
    }
  if (first) {
    // Budgets on what's gone: where most of that money went.
    for (const x of live(books.budgets || {})) {
      const from = GONE_TOPS.has(x.cat) ? x.cat : mine[x.cat] && !mine[x.cat].sub ? x.cat : null;
      if (!from) continue;
      const sums = {};
      for (const g of groups.values()) if (g.fromId === from || g.fromId.startsWith(`${from}:`)) for (const id of g.e) sums[split(g.to).cat] = (sums[split(g.to).cat] || 0) + (Number(books.entries[id]?.amt) || 0);
      const to = mine[from]?.cat || Object.entries(sums).sort((a, b) => b[1] - a[1])[0]?.[0];
      const there = to && live(books.budgets).find(y => y.cat === to && y.id !== x.id);
      if (there) put(books, 'budgets', { ...there, amt: (Number(there.amt) || 0) + (Number(x.amt) || 0) }, upgradedAt(there, x)), drop(books, 'budgets', x.id, now);
      else if (to) put(books, 'budgets', { ...x, cat: to }, upgradedAt(x));
      else drop(books, 'budgets', x.id, now);
      rec.budgets = [...(rec.budgets || []), { from, to: to || '', amt: Number(x.amt) || 0 }];
      n++;
    }
  }
  {
    // Ours: what the person set on one that changed goes where it went (a
    // name of theirs too: they named that thing); every default back, in our order.
    for (const r of Object.values(books.cats || {})) {
      if (!r || r.del || !once(r)) continue;
      if (OLD_NAMES[r.id] || REDO[r.id]) {
        const to = REDO[r.id] ? REDO[r.id][0] : '';
        const there = to && to !== r.id && books.cats[to] && !books.cats[to].del ? books.cats[to] : null;
        if (to && to !== r.id) {
          const carry = { ...(r.pay?.a && !there?.pay?.a ? { pay: r.pay } : {}), ...(r.zh && !there?.zh && r.zh !== BUILT.get(r.id)?.zh ? { zh: r.zh } : {}), ...((r.amt || r.unit) && !there?.amt && !there?.unit ? { amt: r.amt || 0, unit: r.unit || 0 } : {}) };
          if (Object.keys(carry).length) put(books, 'cats', { ...(there || {}), id: to, ...carry }, upgradedAt(r, there));
          drop(books, 'cats', r.id, now);
          n++;
          continue;
        }
        if (!REDO[r.id]) {
          drop(books, 'cats', r.id, now);
          n++;
          continue;
        }
      }
      if (r.hidden || r.gone || r.order != null) {
        const { hidden, gone, order, ...rest } = r;
        put(books, 'cats', rest, upgradedAt(r));
        n++;
      }
    }
  }
  if (first || firstIn || groups.size !== rec.groups.length || loose.size !== rec.loose.length || n) {
    const keep = { ...rec, groups: [...groups.values()], loose: [...loose] };
    // (Income moved on books that saw the first update: shown again, from now.)
    if (firstIn && inMoved && rec.seen) Object.assign(keep, { at: now, seen: 0 });
    if (first || keep.groups.length || keep.loose.length) (books.opt ||= {}).recat = keep;
  }
  if (first) (books.opt ||= {}).cats15 = 1;
  if (firstIn) (books.opt ||= {}).in16 = 1;
  if (n || first || firstIn) useBooksCats(books);
  return n + (first || firstIn ? 1 : 0);
}

// 早餐, 午餐 and 晚餐 apart again (Jay 2026-11-01, splitMeals above):
// what the twelve put under 三餐 goes back to the meal it was logged under,
// read from the books as they stood before the twelve (the Pass keeps past
// versions 30 days). Offline or the Pass not answering: tried again on the
// next opening, nothing changed meanwhile.
const TWELVE_AT = Date.parse('2026-11-01T06:00:00Z');
// (`q`: the Pass; `signedIn`: whether there is one.) → how many records changed.
export async function mealsBack(books, { q, signedIn }) {
  if (!needsMeals(books)) return 0;
  let past = null;
  if (signedIn) {
    try {
      const list = await q.past();
      // (No list: the Pass didn't answer as it should; next time, not by the hour.)
      if (!Array.isArray(list?.versions)) return 0;
      const { versions } = list;
      // The versions since the twelve went out, oldest first: the last one
      // without it is the books just before; else the newest from before.
      const since = versions.filter(v => v.at >= TWELVE_AT).reverse().slice(0, 12);
      for (const v of since) {
        const got = await q.past(v.updated);
        if (typeof got?.payload !== 'string') return 0;
        const old = await decodeBooks(got.payload);
        if (!old) continue;
        if (old.opt?.cats12) break;
        past = old;
      }
      const before = !past && versions.find(v => v.at < TWELVE_AT);
      if (before) {
        const got = await q.past(before.updated);
        if (typeof got?.payload !== 'string') return 0;
        past = await decodeBooks(got.payload);
      }
    } catch {
      return 0;
    }
  }
  if (!needsMeals(books)) return 0;
  return splitMeals(books, past).n + done(books);
}
