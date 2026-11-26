// The categories: spending's and income's, each with its tile (a glyph and
// a colour). Glyphs are the kit's icons where it has one, else this app's own
// on the same 24-unit grid with round 2px strokes.
import { icons as kitIcons } from '#kit/ui.mjs';
import { addDays } from '#kit/format.mjs';
import { put, drop, live, newId, upgradedAt } from './books.mjs';
import { linkedSpend } from './renew.mjs';

const g = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
// This app's glyphs (nothing else in the family draws these).
export const GLYPHS = {
  food: g('<path d="M7 3v8M4.5 3v5a2.5 2.5 0 0 0 5 0V3M7 11v10M17.5 21V3c-2.5 1.5-3.5 4.5-3.5 8h3.5"/>'),
  bag: g('<path d="M5.5 8h13l-1 12.5h-11zM9 8V6.5a3 3 0 0 1 6 0V8"/>'),
  basket: g('<path d="M3.5 10h17l-2 10h-13zM8 10l3-6M16 10l-3-6M9 14v3M15 14v3"/>'),
  bolt: g('<path d="M13 3 5.5 13.5H12L11 21l7.5-10.5H12z"/>'),
  phone: g('<rect x="7" y="2.5" width="10" height="19" rx="2.5"/><path d="M11 18.5h2"/>'),
  health: g('<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><path d="M12 8v8M8 12h8"/>'),
  gift: g('<rect x="4" y="9" width="16" height="11.5" rx="1.5"/><path d="M3 9h18M12 9v11.5M12 9c-1.5-4-6-4-6-1.5S12 9 12 9zM12 9c1.5-4 6-4 6-1.5S12 9 12 9z"/>'),
  plane: g('<path d="M10.5 13.5 3 11l1.5-1.5 7.5 1 4.5-5a2 2 0 0 1 3 3l-5 4.5 1 7.5L14 22l-2.5-7.5L8 18v2.5L6.5 22 5 19l-3-1.5L3.5 16H6z"/>'),
  car: g('<path d="M4 16.5V12l2-5h12l2 5v4.5M4 16.5h16M4 16.5V19h3v-2.5M17 16.5V19h3v-2.5M4 12h16"/><circle cx="7.5" cy="14" r=".5"/><circle cx="16.5" cy="14" r=".5"/>'),
  paw: g('<circle cx="7" cy="9" r="1.8"/><circle cx="17" cy="9" r="1.8"/><circle cx="10" cy="5.5" r="1.8"/><circle cx="14" cy="5.5" r="1.8"/><path d="M12 12c-3 0-5.5 3.5-5.5 6 0 1.5 1.2 2.5 2.7 2.2 1-.2 1.8-.7 2.8-.7s1.8.5 2.8.7c1.5.3 2.7-.7 2.7-2.2 0-2.5-2.5-6-5.5-6z"/>'),
  baby: g('<circle cx="12" cy="12" r="8.5"/><path d="M9 10.5h.01M15 10.5h.01M9.5 15a3.5 3.5 0 0 0 5 0M12 3.5c-1 1.5-.5 3 1 3"/>'),
  receipt: g('<path d="M6 3h12v18l-2-1.5L14 21l-2-1.5L10 21l-2-1.5L6 21zM9 8h6M9 12h6M9 16h3"/>'),
  card: g('<rect x="3" y="5.5" width="18" height="13" rx="2.5"/><path d="M3 10h18M6.5 15h4"/>'),
  repeat: g('<path d="M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3"/>'),
  target: kitIcons.target
};
const icon = name => GLYPHS[name] || kitIcons[name] || kitIcons.grid;

// Spending: twelve broad ones, each with two to five broad subs (Jay
// 2026-11-01, "one set for everyone": 統計 is built on them, so a sub is a
// meaningful bucket, never a single shop or line; the old 20 categories and
// 61 subs, and the presets that hid some of them, went; upgradeCats moves
// what was logged under them). The person can still add their own.
const S = (cat, list) => list.map(([key, zh, en]) => ({ id: `${cat}:${key}`, zh, en, parent: cat }));
export const OUT = [
  { id: 'food', zh: '餐飲', en: 'Food', icon: 'food', color: '#ff8d28', subs: S('food', [['breakfast', '早餐', 'Breakfast'], ['lunch', '午餐', 'Lunch'], ['dinner', '晚餐', 'Dinner'], ['drink', '飲料點心', 'Drinks & snacks']]) },
  // (The family's Orbit Transit: TPASS on its own, Jay 2026-10-27; YouBike
  // on its own again, Jay 2026-11-19: priced by the half hour, not a ride.)
  { id: 'transport', zh: '交通', en: 'Transport', icon: 'bus', color: '#0088ff', subs: S('transport', [['tpass', 'TPASS', 'TPASS'], ['ride', '搭車', 'Rides'], ['youbike', 'YouBike', 'YouBike'], ['long', '長途', 'Long trips'], ['car', '汽機車', 'Car & scooter']]) },
  { id: 'shop', zh: '購物', en: 'Shopping', icon: 'bag', color: '#ff2d55', subs: S('shop', [['style', '服飾美妝', 'Clothes & beauty'], ['tech', '3C 家電', 'Tech'], ['daily', '日用品', 'Household']]) },
  { id: 'home', zh: '居住', en: 'Housing', icon: 'home', color: '#6155f5', subs: S('home', [['rent', '房租房貸', 'Rent & mortgage'], ['bills', '水電瓦斯', 'Utilities'], ['net', '電信網路', 'Phone & internet'], ['fix', '管理修繕', 'Upkeep']]) },
  { id: 'fun', zh: '娛樂', en: 'Fun', icon: 'tv', color: '#cb30e0', subs: S('fun', [['leisure', '休閒', 'Going out'], ['travel', '旅遊', 'Travel'], ['sport', '運動', 'Sport']]) },
  // (Jay 2026-10-31: what keeps a project of his running (TDX, the domain,
  // hosting) is 專案維運 and stays under 數位; 工具訂閱 the tools for oneself.)
  { id: 'digital', zh: '數位', en: 'Digital', icon: 'cloud', color: '#5e5ce6', subs: S('digital', [['cloud', '專案維運', 'Project upkeep'], ['ai', '工具訂閱', 'Tools'], ['subs', '影音串流', 'Media'], ['games', '遊戲', 'Games']]) },
  { id: 'health', zh: '醫療', en: 'Health', icon: 'health', color: '#ff383c', subs: S('health', [['clinic', '看診', 'Doctor'], ['meds', '藥品', 'Medicine'], ['insure', '保險', 'Insurance']]) },
  { id: 'learn', zh: '學習', en: 'Learning', icon: 'book', color: '#00c8b3', subs: S('learn', [['books', '書', 'Books'], ['class', '課程', 'Classes']]) },
  { id: 'social', zh: '人情', en: 'Gifts', icon: 'gift', color: '#f59e0b', subs: S('social', [['gift', '禮物', 'Gifts'], ['redenv', '紅包', 'Red envelopes'], ['treat', '請客', 'Treating']]) },
  { id: 'family', zh: '家人', en: 'Family', icon: 'user', color: '#ec4899', subs: S('family', [['parents', '孝親', 'Parents'], ['kids', '育兒', 'Kids'], ['pet', '寵物', 'Pets']]) },
  // (手續費: an entry's own fee is counted here, books.mjs FEE.)
  { id: 'tax', zh: '稅費', en: 'Tax & fees', icon: 'bank', color: '#78716c', subs: S('tax', [['fee', '手續費', 'Fees'], ['tax', '稅金', 'Taxes'], ['fine', '罰單', 'Fines']]) },
  { id: 'other', zh: '其他', en: 'Other', icon: 'grid', color: '#8e8e93', subs: [] }
];
// Income.
export const IN = [
  { id: 'salary', zh: '薪水', en: 'Salary', icon: 'wallet', color: '#16a34a', subs: [] },
  { id: 'bonus', zh: '獎金', en: 'Bonus', icon: 'spark', color: '#eab308', subs: [] },
  { id: 'side', zh: '兼職', en: 'Side work', icon: 'work', color: '#2563eb', subs: [] },
  { id: 'invest', zh: '投資', en: 'Investing', icon: 'chart', color: '#0d9488', subs: S('invest', [['dividend', '股利', 'Dividends'], ['interest', '利息', 'Interest'], ['gain', '買賣', 'Gains']]) },
  { id: 'allowance', zh: '零用錢', en: 'Allowance', icon: 'coin', color: '#65a30d', subs: [] },
  { id: 'redenv', zh: '紅包', en: 'Red envelope', icon: 'gift', color: '#dc2626', subs: [] },
  { id: 'prize', zh: '中獎', en: 'Prize', icon: 'trophy', color: '#f59e0b', subs: [] },
  // (No 退款: money back comes off what it was for, Jay 2026-10-27.)
  { id: 'cashback', zh: '回饋', en: 'Cashback', icon: 'star', color: '#0891b2', subs: S('cashback', [['points', '點數', 'Points'], ['cash', '現金回饋', 'Cash back']]) },
  // A card's 自動加值 paid by nobody in the books (a parent's card): its own, not 其他 (Jay 2026-10-29).
  { id: 'topup', zh: '自動加值', en: 'Auto top-up', icon: 'swap', color: '#0ea5e9', subs: [] },
  { id: 'otherin', zh: '其他', en: 'Other', icon: 'grid', color: '#8e8e93', subs: [] }
];
const BUILT = new Map([...OUT, ...IN].flatMap(c => [[c.id, { ...c, k: IN.includes(c) ? 'in' : 'out', parent: '' }], ...c.subs.map(x => [x.id, { ...x, k: IN.includes(c) ? 'in' : 'out' }])]));
export const MOVE = { id: 'move', zh: '轉帳', en: 'Transfer', icon: 'exchange', color: '#8e8e93' };
export const ADJ = { id: 'adj', zh: '調整餘額', en: 'Balance fix', icon: 'pencil', color: '#8e8e93' };

// The person's own changes (books.cats: { id: { id, k, parent, zh, icon,
// color, order, hidden } }): a built-in's id renames, reorders, hides or
// moves it; a new id adds one (a sub when it has a parent). app.mjs hands
// them in before anything is drawn.
let table = BUILT;
export function useCats(cats) {
  table = new Map(BUILT);
  for (const r of Object.values(cats || {})) {
    if (!r || r.del) continue;
    const base = BUILT.get(r.id);
    table.set(r.id, { ...(base || { icon: 'grid', color: '#8e8e93' }), ...r, zh: r.zh || base?.zh || '', en: r.zh || base?.en || '' });
  }
}
export const useBooksCats = books => useCats(books.cats);

// A picked or guessed category if it shows, else the kind's first that does
// (a hidden one isn't offered for a new entry).
export function shownCat(kind, id) {
  const list = catsFor(kind);
  return list.find(c => c.id === id)?.id || list[0]?.id || (kind === 'in' ? 'otherin' : 'other');
}
const ordered = list => list.map((c, i) => ({ c, i })).sort((x, y) => (x.c.order ?? x.i) - (y.c.order ?? y.i)).map(x => x.c);
// A kind's categories (hidden ones too with `all`), each with its subs.
export function catList(kind, { all = false } = {}) {
  const tops = ordered([...table.values()].filter(c => c.k === kind && !c.parent && (all || !c.hidden)));
  return tops.map(c => ({ ...c, subs: subsOf(c.id, { all }) }));
}
export const subsOf = (id, { all = false } = {}) => ordered([...table.values()].filter(x => x.parent === id && (all || !x.hidden)));
// A category by id (a hidden one too: its history still shows it), else 其他.
export const catOf = id => {
  // (A balance fix counted as spending: its own, 調整餘額, never one of the person's: books adjSpends.)
  if (id === 'adj') return ADJ;
  const c = table.get(id);
  return c && !c.parent ? c : table.get(c?.k === 'in' ? 'otherin' : 'other');
};
export const subOf = id => (id && table.get(id)?.parent ? table.get(id) : null);
export const isBuiltIn = id => BUILT.has(id);
// What picking it fills in (Jay 2026-10-27: YouBike always on his 儲值卡, NT$5
// a unit; TPASS always the same price): { pay: { a, via }, amt, unit }, a
// sub's own over its category's; nothing until the person sets it.
export function defaultsOf(cat, sub = '') {
  const c = table.get(cat) || {};
  const x = (sub && table.get(sub)?.parent === cat && table.get(sub)) || {};
  const amtOf = r => (r.unit > 0 ? { unit: r.unit, amt: 0 } : r.amt > 0 ? { amt: r.amt, unit: 0 } : null);
  return { pay: x.pay?.a ? x.pay : c.pay?.a ? c.pay : null, ...(amtOf(x) || amtOf(c) || { amt: 0, unit: 0 }) };
}
export const catsFor = kind => catList(kind === 'in' ? 'in' : 'out');

// ---- Changing them ------------------------------------------------------------------
// (Each a change to the books; the caller saves. Nothing with history is ever
// just deleted: it's merged into another, or hidden.)

// How many entries and repeats use a category or a sub.
export const usesOf = (books, id) => [...live(books.entries), ...live(books.recur)].filter(e => e.cat === id || e.sub === id).length;
const mineOf = (books, id) => (books.cats?.[id] && !books.cats[id].del ? books.cats[id] : {});
export const saveCat = (books, rec, now = Date.now()) => put(books, 'cats', { ...mineOf(books, rec.id), ...rec }, now);
// A name typed for one: the name it shows now is no change (null). (In English
// a built-in shows its English name, and 好 on it as it stood saved "Food" as
// its name in 中文 too, 11-18.)
export const renameCat = (books, c, name, lang, now = Date.now()) => (name && name !== catName(c, lang) ? saveCat(books, { id: c.id, zh: name }, now) : null);
// A new one (a sub under `parent`), last in its list.
export function addCat(books, { k, parent = '', zh, icon = 'grid', color = '#8e8e93' }, now = Date.now()) {
  useBooksCats(books);
  const sibs = parent ? subsOf(parent, { all: true }) : catList(k, { all: true });
  return saveCat(books, { id: `c-${newId(now)}`, k, parent, zh, icon, color, order: sibs.length }, now);
}
// Siblings put in the order given (ids: a category's subs, or one kind's
// categories, as the person dragged them; kit reorder). Only `order` changes.
export function orderCats(books, ids, now = Date.now()) {
  useBooksCats(books);
  ids.forEach((id, n) => table.get(id) && table.get(id).order !== n && saveCat(books, { id, order: n }, now));
  return true;
}
// `from` folded into `into`: its entries, repeats and subs move there, its
// budget goes; then it's gone (a built-in hidden). A sub into its own parent
// is the sub let go (its entries just the category).
// A 到期提醒 that followed it keeps counting from where it stood, following
// nothing now (the person's to link again). (It was left on what no spend is
// under any more: its start gone, the days left and its notices with it,
// 11-18. Following what that merged into, any spend there would start it
// over: a TPASS at every bus ride.) One on a sub that moves with its category
// goes with it.
export function mergeCat(books, from, into, now = Date.now()) {
  useBooksCats(books);
  const a = table.get(from);
  const b = table.get(into);
  if (!a || !b || from === into) return false;
  const top = b.parent || b.id;
  for (const r of live(books.renew)) {
    if (!a.parent && r.cat === from && r.sub) put(books, 'renew', { ...r, cat: top }, now);
    else if (a.parent ? r.sub === from : r.cat === from) put(books, 'renew', { ...r, start: [r.start, linkedSpend(books, r)?.start].filter(Boolean).sort().pop() || '', cat: '', sub: '' }, now);
  }
  for (const col of ['entries', 'recur'])
    for (const e of live(books[col])) {
      if (a.parent ? e.sub === from : e.cat === from) put(books, col, { ...e, cat: top, sub: a.parent ? (b.parent ? into : '') : e.sub || '' }, now);
    }
  if (!a.parent) {
    for (const s of subsOf(from, { all: true })) saveCat(books, { id: s.id, parent: into, k: b.k }, now);
    for (const x of live(books.budgets)) if (x.cat === from) drop(books, 'budgets', x.id, now);
  }
  removeCat(books, from, now);
  return true;
}
// Every record a change to the categories can touch, as it is now: the
// function puts them back (one a change made, removed).
export function catUndo(books) {
  const cols = ['entries', 'recur', 'budgets', 'cats', 'renew'];
  const keep = Object.fromEntries(cols.map(c => [c, { ...(books[c] || {}) }]));
  return (now = Date.now()) => {
    for (const c of cols)
      for (const [id, r] of Object.entries(books[c] || {})) {
        const was = keep[c][id];
        if (was === r) continue;
        if (was && !was.del) put(books, c, { ...was }, now);
        else drop(books, c, id, now);
      }
  };
}
// Choices for a category's look.
export const CAT_ICONS = ['food', 'cup', 'bus', 'car', 'bag', 'basket', 'home', 'bolt', 'phone', 'tv', 'health', 'book', 'gift', 'plane', 'paw', 'baby', 'user', 'shield', 'bank', 'wallet', 'coin', 'spark', 'chart', 'work', 'trophy', 'swap', 'grid'];
export const CAT_COLORS = ['#ff8d28', '#ff383c', '#ff2d55', '#cb30e0', '#6155f5', '#0088ff', '#00c3d0', '#34c759', '#e3a008', '#ac7f5e', '#64748b', '#8e8e93'];

// Gone when nothing uses it (a built-in only ever hidden); false when it has history.
export function removeCat(books, id, now = Date.now()) {
  if (usesOf(books, id)) return false;
  if (isBuiltIn(id)) saveCat(books, { id, hidden: true }, now);
  else {
    useBooksCats(books);
    for (const s of subsOf(id, { all: true })) removeCat(books, s.id, now);
    drop(books, 'cats', id, now);
  }
  return true;
}
export const catName = (c, lang) => (lang === 'en' ? c.en || c.zh : c.zh);
export const glyph = icon;
// An entry's look: its category, or a transfer's, or a fix's.
export const lookOf = e => (e.k === 'move' ? MOVE : e.k === 'adj' ? ADJ : catOf(e.cat));

// A spending category from a store's name or an item (an imported 載具
// invoice): '' when nothing fits, for the caller's own default.
const GUESS = [
  ['food', /咖啡|星巴克|路易莎|cama|85度C|清心|50嵐|迷客夏|可不可|茶湯會|麻古|鮮茶|手搖|飲料|coffee|starbucks|louisa/i],
  ['transport', /tpass|定期票|月票|u-?bike|微笑單車|捷運|高鐵|台鐵|臺鐵|鐵路|客運|公車|悠遊卡|一卡通|uber|計程車|台灣大車隊|加油|中油|台塑石化|全國加油|停車|輪胎|機車行|保養|遠通電收/i],
  ['shop', /全聯|家樂福|大潤發|好市多|costco|愛買|美聯社|頂好|超市|寶雅|屈臣氏|康是美|小北百貨|日藥本舖|文具|文化用品/i],
  ['health', /藥局|藥房|醫院|診所|牙醫|醫療|大樹藥|丁丁藥|保險|人壽|產險/i],
  ['home', /中華電信|台灣大哥大|遠傳|台灣之星|亞太電信|電信|台灣電力|台電|自來水|瓦斯|天然氣|房租|租金|管理費|房貸/i],
  ['learn', /書店|誠品|博客來|金石堂|補習/i],
  ['digital', /cloudflare|anthropic|claude|openai|chatgpt|gemini|github|google one|icloud|netflix|spotify|youtube premium|disney\+|kkbox|app store|apple\.com\/bill|google play|steam|playstation|nintendo|xbox|epic games|網域|tdx/i],
  ['fun', /影城|威秀|秀泰|電影|ktv|錢櫃|好樂迪|遊樂|飯店|酒店|旅館|旅行社|民宿|航空|機場|booking|agoda|airbnb|健身|運動中心/i],
  ['family', /寵物|動物醫院|毛孩|孝親/i],
  ['shop', /momo|蝦皮|shopee|pchome|uniqlo|zara|h&m|無印良品|百貨|新光三越|遠東|sogo|3c|燦坤|全國電子|順發|apple|小米/i],
  ['food', /便利商店|統一超商|7-?eleven|全家|萊爾富|ok超商|ok便利|麥當勞|肯德基|摩斯|漢堡|餐|麵|飯|食|小吃|便當|鍋|燒肉|壽司|拉麵|早午餐|吃/i]
];
export function guessCat(text) {
  const s = String(text || '');
  for (const [id, re] of GUESS) if (re.test(s) && !table.get(id)?.hidden) return id;
  return '';
}
// (Ubike, U-bike and YouBike all.)
const YOUBIKE = /u-?bike|微笑單車/i;
// The finer kind too, where the words say it ('' when not, or when the person hid it).
const SUB_GUESS = [
  ['food:drink', /咖啡|星巴克|路易莎|cama|coffee|starbucks|louisa|50嵐|清心|迷客夏|可不可|茶湯會|麻古|鮮茶|手搖|飲料|甜點|蛋糕|麵包/i],
  ['transport:tpass', /tpass|定期票|月票/i],
  ['transport:long', /高鐵|台鐵|臺鐵|客運|國光|統聯|和欣/],
  ['transport:car', /加油|中油|台塑石化|停車|輪胎|機車行|保養|遠通電收|\betc\b/i],
  ['transport:youbike', YOUBIKE],
  ['transport:ride', /捷運|公車|uber|計程車|大車隊|55688|yoxi/i],
  ['shop:daily', /全聯|家樂福|大潤發|好市多|costco|愛買|美聯社|頂好|超市|寶雅|小北百貨|文具|文化用品|生活用品/i],
  ['shop:style', /uniqlo|zara|h&m|\bgu\b|net服飾|服飾|美妝|化妝|屈臣氏|康是美|日藥本舖/i],
  ['shop:tech', /3c|燦坤|全國電子|順發|apple store|小米|光華/i],
  ['digital:cloud', /cloudflare|github|aws|google cloud|gcp|azure|vercel|netlify|render\.com|fly\.io|heroku|digitalocean|linode|godaddy|namecheap|gandi|porkbun|網域|域名|domain|主機|hosting|tdx|\bapi\b/i],
  ['digital:ai', /anthropic|claude|openai|chatgpt|gemini|perplexity|midjourney|notion|adobe|microsoft 365|office 365|icloud|google one|dropbox|onedrive|雲端硬碟|app store|google play|apple\.com\/bill/i],
  ['digital:games', /steam|playstation|nintendo|xbox|epic games|遊戲|點數卡|mycard|gash/i],
  ['digital:subs', /netflix|spotify|youtube|disney|apple music|apple tv|kkbox|friday|catchplay|hbo|動畫瘋|愛奇藝|iqiyi/i],
  ['fun:leisure', /ktv|錢櫃|好樂迪|影城|威秀|秀泰|電影|展覽|演唱會|kktix|拓元|年代售票/i],
  ['fun:travel', /飯店|酒店|旅館|旅行社|民宿|航空|機場|booking|agoda|airbnb|機票/i],
  ['fun:sport', /健身|運動中心|游泳|球場|\bgym\b/i],
  ['home:rent', /房租|租金|房貸/],
  ['home:fix', /管理費|修繕|水電行/],
  ['home:bills', /台灣電力|台電|自來水|瓦斯|天然氣/],
  ['home:net', /中華電信|台灣大哥大|遠傳|台灣之星|亞太電信|電信|寬頻/],
  ['health:meds', /藥局|藥房|大樹藥|丁丁藥/],
  ['health:clinic', /醫院|診所|牙醫/],
  ['health:insure', /保險|保費|人壽|產險/],
  ['learn:books', /書店|誠品|博客來|金石堂/],
  ['learn:class', /補習|課程|學費/],
  ['family:pet', /寵物|動物醫院|毛孩/],
  ['family:parents', /孝親/]
];
// A meal by the hour it's eaten (a new entry for today under 餐飲): the
// afternoon's is 飲料點心; late at night is 晚餐 (no 宵夜 of its own: three
// meals, Jay 2026-11-01).
const MEAL = h => (h < 4 ? 'dinner' : h < 10.5 ? 'breakfast' : h < 14.5 ? 'lunch' : h < 17 ? 'drink' : 'dinner');
// What the words say it is, whatever the category (a store, a brand: 星巴克 is
// 飲料點心 from the first entry): a spend's sub id, '' when they don't say or it's hidden.
export function subFromWords(text = '') {
  const s = String(text || '');
  if (!s.trim()) return '';
  for (const [id, re] of SUB_GUESS) {
    const x = re.test(s) && table.get(id);
    if (x && !x.hidden && !table.get(x.parent)?.hidden) return id;
  }
  return '';
}
export function guessSub(cat, text = '', at = null) {
  const s = String(text || '');
  const hit = SUB_GUESS.find(([id, re]) => id.startsWith(`${cat}:`) && re.test(s))?.[0] || (cat === 'food' && at ? `food:${MEAL(at.getHours() + at.getMinutes() / 60)}` : '');
  const x = hit && table.get(hit);
  return x && !x.hidden && x.parent === cat ? hit : '';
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
const MOVED = { 'fun:subs': 'digital:subs', 'fun:games': 'digital:games', 'digital:apps': 'digital:ai' };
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

// What lib/guess.mjs guessNew needs of the set: whether a category shows,
// the kind's first, and the meal by the hour for one with no history.
export const guessCats = {
  shown: (k, id) => Boolean(id) && catsFor(k).some(c => c.id === id),
  first: k => shownCat(k),
  mealSub: (cat, at) => guessSub(cat, '', at == null ? null : new Date(at))
};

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
