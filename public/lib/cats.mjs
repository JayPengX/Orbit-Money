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

// Spending (Jay 2026-12-12, the big redo): fifteen, each by what the money
// was FOR, never by the form it took or where it was bought ("digital",
// "shopping" and "3C" were forms: an NBA app's match pass was both 數位 and
// 娛樂, a basketball both 購物 and 運動). Each sub has a line of what goes in
// it (`hint`: shown under it in 分類, searched by 記一筆's 找, told to the
// AI that reads photos and sentences), so one place is plainly right. Where
// two could seem to fit, the line settles it: a screen at home is 影音, going
// out is 休閒; made for a sport is 運動, everyday wear is 服飾鞋包; washing
// and cleaning are 日用品, how you look is 美妝保養; everything on an
// overnight trip is 旅遊; for a project or side work is 工作, for yourself 科技.
// The person can still add, rename, hide or delete their own (and ours).
const S = (cat, list) => list.map(([key, zh, en, hz, he]) => ({ id: `${cat}:${key}`, zh, en, hint: hz || '', hintEn: he || '', parent: cat }));
export const OUT = [
  { id: 'food', zh: '餐飲', en: 'Food', icon: 'food', color: '#ff8d28', subs: S('food', [
    ['breakfast', '早餐', 'Breakfast', '早餐店、早午餐', 'Breakfast, brunch'],
    ['lunch', '午餐', 'Lunch', '便當、自助餐、午間外送', 'Lunch boxes, buffets'],
    ['dinner', '晚餐', 'Dinner', '晚餐、宵夜、聚餐', 'Dinner, late-night food'],
    ['drink', '飲料', 'Drinks', '咖啡、手搖飲、瓶裝飲料、酒', 'Coffee, bubble tea, bottled drinks'],
    ['snack', '點心零食', 'Snacks', '甜點、蛋糕、麵包、零食、冰品', 'Desserts, bakery, snacks, ice cream'],
    ['grocery', '食材', 'Groceries', '買菜、生鮮、蔬果、肉、自己煮的', 'Fresh food, vegetables, meat to cook']
  ]) },
  // (TPASS on its own, Jay 2026-10-27; YouBike on its own, 11-19.)
  { id: 'transport', zh: '交通', en: 'Transport', icon: 'bus', color: '#0088ff', subs: S('transport', [
    ['tpass', 'TPASS', 'TPASS', 'TPASS、定期票、月票', 'TPASS, monthly passes'],
    ['ride', '捷運公車', 'Metro & bus', '捷運、公車、輕軌、渡輪', 'Metro, bus, light rail, ferry'],
    ['taxi', '計程車', 'Taxi', '計程車、Uber、yoxi、大車隊', 'Taxi, Uber, yoxi'],
    ['youbike', 'YouBike', 'YouBike', 'YouBike、WeMo、GoShare', 'YouBike, shared scooters'],
    ['long', '長途', 'Long trips', '高鐵、台鐵、客運', 'High-speed rail, trains, coaches'],
    ['car', '汽機車', 'Car & scooter', '加油、充電、停車、ETC、保養', 'Fuel, charging, parking, tolls, servicing']
  ]) },
  { id: 'home', zh: '居住', en: 'Home', icon: 'home', color: '#6155f5', subs: S('home', [
    ['rent', '房租房貸', 'Rent & mortgage', '房租、房貸、押金', 'Rent, mortgage, deposit'],
    ['bills', '水電瓦斯', 'Utilities', '電費、水費、瓦斯費', 'Power, water, gas'],
    ['daily', '日用品', 'Household', '衛生紙、清潔用品、洗髮精、牙膏、雨傘', 'Tissues, cleaning, toiletries, umbrellas'],
    ['goods', '家具家電', 'Furniture & appliances', '家具、寢具、廚具、收納、冰箱、吹風機', 'Furniture, bedding, kitchenware, appliances'],
    ['fix', '居家服務', 'Home services', '管理費、修繕、搬家、洗衣、打掃', 'Building fees, repairs, moving, laundry']
  ]) },
  { id: 'look', zh: '服飾美容', en: 'Clothes & beauty', icon: 'bag', color: '#ff2d55', subs: S('look', [
    ['clothes', '服飾鞋包', 'Clothes & shoes', '衣服、鞋子、包包、飾品', 'Clothes, shoes, bags, accessories'],
    ['beauty', '美妝保養', 'Beauty', '化妝品、保養品、香水', 'Make-up, skincare, perfume'],
    ['hair', '美髮美容', 'Hair & salon', '剪髮、染髮、美甲、美睫、按摩', 'Haircuts, nails, lashes, massage']
  ]) },
  { id: 'tech', zh: '科技', en: 'Tech', icon: 'phone', color: '#5e5ce6', subs: S('tech', [
    ['device', '3C 設備', 'Devices', '手機、電腦、平板、耳機、配件、維修', 'Phones, computers, earbuds, accessories, repairs'],
    ['telecom', '電信網路', 'Phone & internet', '手機月租、家裡網路、預付卡', 'Phone plans, home internet'],
    ['software', '軟體訂閱', 'Software', 'iCloud、AI 方案、App、雲端空間', 'iCloud, AI plans, apps, cloud storage']
  ]) },
  { id: 'fun', zh: '娛樂', en: 'Fun', icon: 'tv', color: '#cb30e0', subs: S('fun', [
    ['media', '影音', 'Watching & music', 'Netflix、Spotify、YouTube、單場轉播、線上看', 'Streaming, match passes, music'],
    ['games', '遊戲', 'Games', 'Steam、Switch、手遊儲值、點數卡', 'Games, in-game top-ups'],
    ['leisure', '休閒', 'Going out', '電影院、演唱會、球賽門票、KTV、展覽、酒吧', 'Cinema, concerts, game tickets, KTV, bars'],
    ['sport', '運動', 'Sport', '健身房、球場、球、球鞋、運動用品、報名費', 'Gym, courts, balls, sports gear, race fees'],
    ['hobby', '嗜好', 'Hobbies', '模型、攝影、樂器、收藏、手作', 'Models, photography, instruments, collecting']
  ]) },
  { id: 'travel', zh: '旅遊', en: 'Travel', icon: 'plane', color: '#34c759', subs: S('travel', [
    ['stay', '住宿', 'Stays', '飯店、民宿、Airbnb', 'Hotels, B&Bs, Airbnb'],
    ['go', '交通', 'Getting there', '機票、旅途車票、租車', 'Flights, trip tickets, car hire'],
    ['eat', '吃喝', 'Food', '旅途中的吃喝', 'Eating and drinking on the trip'],
    ['play', '玩樂購物', 'Fun & shopping', '門票、行程、伴手禮、紀念品', 'Tickets, tours, souvenirs']
  ]) },
  { id: 'health', zh: '健康', en: 'Health', icon: 'health', color: '#ff383c', subs: S('health', [
    ['clinic', '看診', 'Doctor', '掛號、看醫生、牙醫、住院', 'Doctor, dentist, hospital'],
    ['meds', '藥品', 'Medicine', '藥局、成藥、處方藥', 'Pharmacy, medicine'],
    ['care', '保健', 'Wellbeing', '保健食品、眼鏡、隱形眼鏡、健康檢查', 'Supplements, glasses, contacts, check-ups']
  ]) },
  { id: 'insure', zh: '保險', en: 'Insurance', icon: 'shield', color: '#64748b', subs: S('insure', [
    ['life', '人身', 'Life & health', '壽險、醫療險、意外險', 'Life, health, accident'],
    ['property', '產險車險', 'Car & property', '汽機車險、房屋險、旅平險', 'Car, scooter, home, travel']
  ]) },
  { id: 'learn', zh: '學習', en: 'Learning', icon: 'book', color: '#00c8b3', subs: S('learn', [
    ['fees', '學費', 'Tuition', '學費、註冊費、學雜費', 'Tuition, school fees'],
    ['class', '課程考試', 'Classes & exams', '補習、課程、線上課、考試報名、證照', 'Cram school, courses, exam fees'],
    ['books', '書籍', 'Books', '書、電子書、雜誌、漫畫', 'Books, e-books, magazines, comics'],
    ['supplies', '文具', 'Stationery', '文具、筆記本、影印', 'Stationery, notebooks, printing']
  ]) },
  // (Jay 2026-10-31: what keeps a project of his running (TDX, the domain,
  // hosting); 12-12: one for everyone, 專案費用 under 工作.)
  { id: 'work', zh: '工作', en: 'Work', icon: 'work', color: '#ac7f5e', subs: S('work', [
    ['project', '專案費用', 'Project costs', '網域、主機、API、外包、上架費', 'Domains, hosting, APIs, contractors'],
    ['tools', '工作用品', 'Work gear', '工作器材、辦公用品、名片', 'Work equipment, office supplies']
  ]) },
  { id: 'social', zh: '人情', en: 'Gifts', icon: 'gift', color: '#f59e0b', subs: S('social', [
    ['gift', '禮物', 'Gifts', '送人的禮物、生日禮', 'Presents for others'],
    ['redenv', '紅包禮金', 'Red envelopes', '紅包、禮金、白包', 'Red envelopes, wedding gifts'],
    ['treat', '請客', 'Treating', '請朋友吃喝', 'Paying for others'],
    ['donate', '捐款', 'Donations', '捐款、募資贊助', 'Donations, crowdfunding']
  ]) },
  { id: 'family', zh: '家人', en: 'Family', icon: 'user', color: '#ec4899', subs: S('family', [
    ['parents', '孝親', 'Parents', '給爸媽的錢、孝親費', 'Money for parents'],
    ['kids', '育兒', 'Kids', '尿布、奶粉、小孩用品、托育', 'Nappies, formula, childcare'],
    ['pet', '寵物', 'Pets', '飼料、寵物用品、動物醫院', 'Pet food, supplies, vet']
  ]) },
  // (手續費: an entry's own fee is counted here, books.mjs FEE.)
  { id: 'tax', zh: '稅費', en: 'Tax & fees', icon: 'bank', color: '#78716c', subs: S('tax', [
    ['fee', '手續費', 'Fees', '轉帳、提款、刷卡手續費、年費', 'Transfer, ATM, card fees'],
    ['tax', '稅金規費', 'Taxes', '所得稅、牌照稅、規費', 'Income tax, licence tax, government fees'],
    ['fine', '罰單', 'Fines', '交通罰單、罰款', 'Traffic tickets, fines'],
    ['interest', '利息', 'Interest', '卡費循環利息、貸款利息', 'Card and loan interest']
  ]) },
  { id: 'other', zh: '其他', en: 'Other', icon: 'grid', color: '#8e8e93', subs: [] }
];
// Income (Jay 2026-12-12, "earning categorizing remake as well"): by where
// the money came from, each with what goes in it. Work you're employed for is
// 薪水 (its 獎金 one of its own now); work you take on yourself 兼職接案; money
// from family 家人給的; what your money earns 理財; what's given for a day 紅包禮金;
// what a government, a school or an insurer pays 補助; money back off spending
// is never income (it comes off what it was for, 10-27).
export const IN = [
  { id: 'salary', zh: '薪水', en: 'Pay', icon: 'wallet', color: '#16a34a', subs: S('salary', [
    ['pay', '月薪', 'Salary', '每月薪水、時薪月結', 'Monthly salary, wages'],
    ['bonus', '獎金', 'Bonuses', '年終、三節、績效、分紅', 'Year-end, festival, performance bonuses'],
    ['extra', '加班加給', 'Overtime', '加班費、全勤、伙食費、交通補助', 'Overtime, meal and travel allowances']
  ]) },
  { id: 'side', zh: '兼職接案', en: 'Side work', icon: 'work', color: '#2563eb', subs: S('side', [
    ['shift', '打工', 'Shifts', '打工、排班、時薪', 'Part-time shifts'],
    ['gig', '接案', 'Freelance', '接案、外包、設計、翻譯', 'Freelance and contract work'],
    ['tutor', '家教', 'Tutoring', '家教、教課', 'Tutoring, teaching'],
    ['create', '創作', 'Creating', 'YouTube、業配、稿費、版稅、分潤', 'YouTube, sponsorships, royalties']
  ]) },
  { id: 'allowance', zh: '家人給的', en: 'From family', icon: 'coin', color: '#65a30d', subs: S('allowance', [
    ['pocket', '零用錢', 'Pocket', '零用錢', 'Pocket money'],
    ['living', '生活費', 'Living', '生活費、房租補貼', 'Living costs, rent help'],
    ['help', '資助', 'Help', '學費資助、急用、大筆的', 'Tuition help, emergencies']
  ]) },
  { id: 'invest', zh: '理財', en: 'Investing', icon: 'chart', color: '#0d9488', subs: S('invest', [
    ['dividend', '股利', 'Dividends', '股利、配息、ETF', 'Dividends, ETF payouts'],
    ['interest', '利息', 'Interest', '存款利息、定存', 'Savings and deposit interest'],
    ['gain', '買賣價差', 'Gains', '賣股票、基金贖回、加密貨幣', 'Selling shares, funds, crypto'],
    ['rent', '租金', 'Rent', '出租房子、車位', 'Renting out a room, a parking space']
  ]) },
  { id: 'redenv', zh: '紅包禮金', en: 'Gift money', icon: 'gift', color: '#dc2626', subs: S('redenv', [
    ['new', '過年紅包', 'New Year', '過年紅包、壓歲錢', 'Lunar New Year red envelopes'],
    ['gift', '禮金', 'Gifts', '生日、結婚、滿月紅包', 'Birthday, wedding gift money']
  ]) },
  { id: 'grant', zh: '補助', en: 'Grants', icon: 'shield', color: '#7c3aed', subs: S('grant', [
    ['gov', '政府補助', 'Subsidy', '普發現金、育兒津貼、租金補貼', 'Cash handouts, child and rent subsidies'],
    ['scholar', '獎學金', 'Study aid', '獎學金、助學金', 'Scholarships, bursaries'],
    ['tax', '退稅', 'Tax back', '所得稅退稅', 'Income tax refunds'],
    ['claim', '保險理賠', 'Insurance', '理賠、保險金', 'Insurance payouts'],
    ['pension', '年金', 'Pensions', '退休金、勞保年金、國民年金', 'Retirement pensions']
  ]) },
  { id: 'cashback', zh: '回饋', en: 'Cashback', icon: 'star', color: '#0891b2', subs: S('cashback', [
    ['points', '點數', 'Points', 'LINE Points、信用卡點數', 'LINE Points, card points'],
    ['cash', '現金回饋', 'Cash back', '刷卡現金回饋、回饋金', 'Card cash back']
  ]) },
  { id: 'prize', zh: '中獎', en: 'Prizes', icon: 'trophy', color: '#f59e0b', subs: S('prize', [
    ['invoice', '發票中獎', 'Receipts', '統一發票', 'Uniform invoice lottery'],
    ['lucky', '抽獎彩券', 'Draws', '抽獎、尾牙、樂透、刮刮樂', 'Raffles, lottery, scratch cards']
  ]) },
  { id: 'resell', zh: '二手轉賣', en: 'Sold', icon: 'swap', color: '#ea580c', subs: [], hint: '二手拍賣、轉賣', hintEn: 'Selling used things' },
  // A card's 自動加值 paid by nobody in the books (a parent's card): its own, not 其他 (Jay 2026-10-29).
  { id: 'topup', zh: '自動加值', en: 'Auto top-up', icon: 'swap', color: '#0ea5e9', subs: [], hint: '卡片自己加值、別人的卡付的', hintEn: 'A card topped up by someone else' },
  { id: 'otherin', zh: '其他', en: 'Other', icon: 'grid', color: '#8e8e93', subs: [] }
];
const BUILT = new Map([...OUT, ...IN].flatMap(c => [[c.id, { ...c, k: IN.includes(c) ? 'in' : 'out', parent: '', mine: false }], ...c.subs.map(x => [x.id, { ...x, k: IN.includes(c) ? 'in' : 'out', mine: false }])]));
export const MOVE = { id: 'move', zh: '轉帳', en: 'Transfer', icon: 'exchange', color: '#8e8e93' };
export const ADJ = { id: 'adj', zh: '調整餘額', en: 'Balance fix', icon: 'pencil', color: '#8e8e93' };

// The person's own changes (books.cats: { id: { id, k, parent, zh, icon,
// color, order, hidden } }): a built-in's id renames, reorders, hides or
// moves it; a new id adds one (a sub when it has a parent). app.mjs hands
// them in before anything is drawn.
let table = BUILT;
// Each carries `mine` (the person made it: 自訂) or not (ours: 預設), and a
// default renamed keeps its own name as `orig` (Jay 2026-12-12: which is whose
// must always be plain). `gone`: a default the person deleted (off every list;
// 分類 offers them back).
export function useCats(cats) {
  table = new Map(BUILT);
  for (const r of Object.values(cats || {})) {
    if (!r || r.del) continue;
    const base = BUILT.get(r.id);
    const renamed = Boolean(base && r.zh && r.zh !== base.zh && r.zh !== base.en);
    table.set(r.id, { ...(base || { icon: 'grid', color: '#8e8e93' }), ...r, mine: !base, zh: r.zh || base?.zh || '', en: r.zh || base?.en || '', orig: renamed ? { zh: base.zh, en: base.en } : null });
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
  const tops = ordered([...table.values()].filter(c => c.k === kind && !c.parent && !c.gone && (all || !c.hidden)));
  return tops.map(c => ({ ...c, subs: subsOf(c.id, { all }) }));
}
export const subsOf = (id, { all = false } = {}) => ordered([...table.values()].filter(x => x.parent === id && !x.gone && (all || !x.hidden)));
// The defaults the person deleted, to offer back.
export const goneDefaults = () => [...table.values()].filter(c => c.gone && BUILT.has(c.id));
export const backDefaults = (books, now = Date.now()) => goneDefaults().forEach(c => saveCat(books, { id: c.id, gone: false, hidden: false }, now));
// What goes in one, in the app's language ('' none: the person's own).
export const hintOf = (c, lang) => (lang === 'en' ? c?.hintEn || '' : c?.hint || '');

// 找 (Jay 2026-12-12: "I often struggle to find a category fitting"): the
// subs (and subless categories) whose name or what-goes-in-it holds the
// words, then the ones the word rules point to. [{ cat, sub }], best first.
export function findCats(text, kind = 'out') {
  const q = String(text || '').trim().toLowerCase();
  if (!q) return [];
  const out = [];
  const add = (cat, sub) => !out.some(x => x.cat === cat && x.sub === sub) && out.push({ cat, sub });
  const has = s => String(s || '').toLowerCase().includes(q);
  const words = c => [c.zh, c.en, ...(c.hint || '').split('、'), ...(c.hintEn || '').split(', ')];
  for (const c of catList(kind)) {
    if (has(c.zh) || has(c.en)) add(c.id, '');
    for (const x of c.subs) if (words(x).some(has)) add(c.id, x.id);
    if (!c.subs.length && words(c).some(has)) add(c.id, '');
  }
  const sub = subFromWords(text, kind);
  if (sub) add(table.get(sub).parent, sub);
  const cat = kind === 'out' && guessCat(text);
  if (cat) add(cat, '');
  return out.slice(0, 8);
}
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

// Gone when nothing uses it (a default kept as `gone`, so 分類 can offer it
// back, Jay 2026-12-12); false when it has history.
export function removeCat(books, id, now = Date.now()) {
  if (usesOf(books, id)) return false;
  if (isBuiltIn(id)) {
    saveCat(books, { id, gone: true }, now);
    useBooksCats(books);
    for (const s of subsOf(id, { all: true })) if (!isBuiltIn(s.id)) removeCat(books, s.id, now);
  }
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
  ['transport', /tpass|定期票|月票|u-?bike|微笑單車|wemo|goshare|捷運|高鐵|台鐵|臺鐵|鐵路|客運|公車|悠遊卡|一卡通|uber|計程車|台灣大車隊|yoxi|加油|中油|台塑石化|全國加油|停車|輪胎|機車行|保養|遠通電收/i],
  ['travel', /飯店|酒店|旅館|旅行社|民宿|航空|機場|booking|agoda|airbnb|機票|klook|kkday/i],
  ['insure', /保險|保費|人壽|產險/],
  ['health', /藥局|藥房|醫院|診所|牙醫|醫療|大樹藥|丁丁藥|眼鏡|保健/],
  ['tech', /中華電信|台灣大哥大|遠傳|台灣之星|亞太電信|電信|寬頻|燦坤|全國電子|順發|apple store|小米|光華|icloud|google one|anthropic|claude|openai|chatgpt|gemini|notion|adobe|microsoft 365|dropbox|app store|google play|apple\.com\/bill/i],
  ['home', /台灣電力|台電|自來水|瓦斯|天然氣|房租|租金|管理費|房貸|ikea|宜得利|特力屋|hola|全聯|家樂福|大潤發|好市多|costco|愛買|美聯社|頂好|超市|小北百貨|生活用品|洗衣/i],
  ['look', /屈臣氏|康是美|寶雅|日藥本舖|uniqlo|zara|h&m|\bgu\b|net服飾|服飾|美妝|化妝|保養品|剪髮|髮廊|美髮|美甲|美睫/i],
  ['learn', /書店|誠品|博客來|金石堂|補習|學費|文具|文化用品/],
  ['work', /cloudflare|github|aws|google cloud|vercel|netlify|digitalocean|godaddy|namecheap|porkbun|網域|域名|主機|hosting|tdx/i],
  ['fun', /netflix|spotify|youtube|disney\+|kkbox|friday|動畫瘋|league pass|steam|playstation|nintendo|xbox|epic games|mycard|影城|威秀|秀泰|電影|ktv|錢櫃|好樂迪|遊樂|演唱會|kktix|拓元|健身|運動中心|球場|迪卡儂|decathlon/i],
  ['family', /寵物|動物醫院|毛孩|孝親/],
  ['social', /捐款|紅包|禮金/],
  ['food', /便利商店|統一超商|7-?eleven|全家|萊爾富|ok超商|ok便利|麥當勞|肯德基|摩斯|漢堡|餐|麵|飯|食|小吃|便當|鍋|燒肉|壽司|拉麵|早午餐|吃/i]
];
export function guessCat(text) {
  const s = String(text || '');
  for (const [id, re] of GUESS) if (re.test(s) && !table.get(id)?.hidden) return id;
  return '';
}
// (Ubike, U-bike and YouBike all; shared scooters with them.)
const YOUBIKE = /u-?bike|微笑單車|wemo|goshare/i;
// The finer kind too, where the words say it ('' when not, or when the person
// hid it). (A store that sells many kinds, 蝦皮 or momo, says nothing: what the
// money was for decides, Jay 2026-12-12.)
const SUB_GUESS = [
  ['food:snack', /甜點|蛋糕|麵包|零食|餅乾|冰淇淋|雪花冰|豆花|鬆餅|甜甜圈/],
  ['food:drink', /咖啡|星巴克|路易莎|cama|coffee|starbucks|louisa|50嵐|清心|迷客夏|可不可|茶湯會|麻古|鮮茶|手搖|飲料|奶茶|啤酒/i],
  ['food:grocery', /買菜|菜市場|傳統市場|生鮮|蔬菜|水果|豬肉|雞肉|牛肉|雞蛋|食材/],
  ['transport:tpass', /tpass|定期票|月票/i],
  ['transport:long', /高鐵|台鐵|臺鐵|客運|國光|統聯|和欣/],
  ['transport:car', /加油|中油|台塑石化|充電(?!器)|停車|輪胎|機車行|保養|遠通電收|\betc\b/i],
  ['transport:youbike', YOUBIKE],
  ['transport:taxi', /uber|計程車|大車隊|55688|yoxi|小黃/i],
  ['transport:ride', /捷運|公車|輕軌|渡輪/],
  ['travel:stay', /飯店|酒店|旅館|民宿|booking|agoda|airbnb|hotel/i],
  ['travel:go', /航空|機場|機票|租車|airline/i],
  ['travel:play', /旅行社|klook|kkday|伴手禮|紀念品/i],
  ['insure:property', /車險|機車險|產險|房屋險|火險|旅平險/],
  ['insure:life', /壽險|醫療險|意外險|人壽/],
  ['health:meds', /藥局|藥房|大樹藥|丁丁藥/],
  ['health:care', /保健|維他命|益生菌|眼鏡|隱形眼鏡|健檢|健康檢查/],
  ['health:clinic', /醫院|診所|牙醫|掛號/],
  ['look:hair', /剪髮|染髮|燙髮|髮廊|美髮|美甲|美睫|按摩|spa/i],
  ['look:beauty', /屈臣氏|康是美|日藥本舖|美妝|化妝|保養品|香水|面膜|乳液/],
  ['home:goods', /ikea|宜得利|特力屋|hola|家具|寢具|床墊|廚具|收納|冰箱|洗衣機|吹風機|電鍋|吸塵器|dyson|冷氣/i],
  ['home:daily', /全聯|家樂福|大潤發|好市多|costco|愛買|美聯社|頂好|超市|寶雅|小北百貨|生活用品|衛生紙|洗髮|牙膏|沐浴|清潔/i],
  ['home:rent', /房租|租金|房貸|押金/],
  ['home:fix', /管理費|修繕|水電行|搬家|洗衣|打掃/],
  ['home:bills', /台灣電力|台電|電費|自來水|水費|瓦斯|天然氣/],
  ['tech:telecom', /中華電信|台灣大哥大|遠傳|台灣之星|亞太電信|電信|寬頻|月租|預付卡/],
  ['tech:software', /anthropic|claude|openai|chatgpt|gemini|perplexity|midjourney|notion|adobe|microsoft 365|office 365|icloud|google one|dropbox|onedrive|雲端硬碟|app store|google play|apple\.com\/bill/i],
  ['tech:device', /3c|燦坤|全國電子|順發|apple store|小米|光華|手機|筆電|耳機|充電器|平板/i],
  ['work:project', /cloudflare|github|aws|google cloud|gcp|azure|vercel|netlify|render\.com|fly\.io|heroku|digitalocean|linode|godaddy|namecheap|gandi|porkbun|網域|域名|domain|主機|hosting|tdx|\bapi\b/i],
  ['fun:media', /netflix|spotify|youtube|disney|apple music|apple tv|kkbox|friday|catchplay|hbo|動畫瘋|愛奇藝|iqiyi|league pass|轉播|單場/i],
  ['fun:games', /steam|playstation|nintendo|switch|xbox|epic games|遊戲|點數卡|mycard|gash|手遊儲值|遊戲儲值/i],
  ['fun:sport', /健身|運動中心|游泳|球場|\bgym\b|迪卡儂|decathlon|籃球|羽球|網球|排球|足球|球鞋|跑鞋|路跑|馬拉松/i],
  ['fun:leisure', /ktv|錢櫃|好樂迪|影城|威秀|秀泰|電影|展覽|演唱會|kktix|拓元|年代售票|門票|酒吧|樂園/i],
  ['look:clothes', /uniqlo|zara|h&m|\bgu\b|net服飾|服飾|衣服|褲|外套|鞋|包包/i],
  ['fun:hobby', /模型|樂高|lego|攝影|相機|樂器|吉他|公仔|扭蛋|手作/i],
  ['learn:fees', /學費|註冊費|學雜費/],
  ['learn:class', /補習|課程|線上課|考試|報名|證照|多益|toeic|ielts|托福/i],
  ['learn:books', /書店|誠品|博客來|金石堂|電子書|漫畫|雜誌/],
  ['learn:supplies', /文具|文化用品|筆記本|影印/],
  ['social:donate', /捐款|捐贈|募資|贊助/],
  ['social:redenv', /紅包|禮金|白包/],
  ['social:gift', /禮物|生日禮/],
  ['family:pet', /寵物|動物醫院|毛孩|飼料|貓砂/],
  ['family:kids', /尿布|奶粉|托育|保母/],
  ['family:parents', /孝親/],
  ['tax:interest', /循環利息|利息/],
  ['tax:fine', /罰單|罰款|罰鍰/],
  ['tax:tax', /所得稅|牌照稅|燃料稅|地價稅|房屋稅|規費/],
  ['tax:fee', /手續費|年費/],
  // Income.
  ['salary:bonus', /年終|獎金|三節|績效|分紅|bonus/i],
  ['salary:extra', /加班|全勤|伙食費|交通補助|職務加給/],
  ['salary:pay', /薪水|薪資|月薪|工資|salary|payroll/i],
  ['side:tutor', /家教/],
  ['side:create', /youtube|業配|稿費|版稅|分潤|抖音|podcast|patreon|斗內/i],
  ['side:gig', /接案|外包|設計費|翻譯費|freelance/i],
  ['side:shift', /打工|排班|時薪|兼職/],
  ['allowance:pocket', /零用錢/],
  ['allowance:living', /生活費/],
  ['allowance:help', /資助/],
  ['invest:dividend', /股利|股息|配息|除息|dividend/i],
  ['invest:interest', /利息|定存|活存|interest/i],
  ['invest:rent', /租金|房租收入|出租|車位/],
  ['invest:gain', /賣股|價差|贖回|加密貨幣|crypto/i],
  ['redenv:new', /過年|壓歲|新年|春節/],
  ['redenv:gift', /禮金|生日紅包|結婚|滿月/],
  ['grant:scholar', /獎學金|助學金/],
  ['grant:tax', /退稅/],
  ['grant:claim', /理賠|保險金/],
  ['grant:pension', /年金|退休金|勞退/],
  ['grant:gov', /普發|補助|補貼|津貼|振興|消費券|紓困/],
  ['cashback:cash', /現金回饋|刷卡金|回饋金|cash ?back/i],
  ['cashback:points', /點數|points/i],
  ['prize:invoice', /發票/],
  ['prize:lucky', /抽獎|樂透|彩券|刮刮樂|尾牙|威力彩/]
];
// A meal by the hour it's eaten (a new entry for today under 餐飲): the
// afternoon's is 飲料點心; late at night is 晚餐 (no 宵夜 of its own: three
// meals, Jay 2026-11-01).
const MEAL = h => (h < 4 ? 'dinner' : h < 10.5 ? 'breakfast' : h < 14.5 ? 'lunch' : h < 17 ? 'drink' : 'dinner');
// What the words say it is, whatever the category (a store, a brand: 星巴克 is
// 飲料點心 from the first entry; 年終 is 薪水 › 獎金): a sub id of the kind, '' when
// they don't say or it's hidden.
export function subFromWords(text = '', kind = 'out') {
  const s = String(text || '');
  if (!s.trim()) return '';
  for (const [id, re] of SUB_GUESS) {
    const x = re.test(s) && table.get(id);
    if (x && x.k === kind && !x.hidden && !table.get(x.parent)?.hidden) return id;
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

// ---- The fifteen (2026-12-12) -----------------------------------------------------------
// Jay: "categorizing is the backbone of the statistics": the set is by what
// the money was for (OUT above). What was logged under a category or sub that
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
export const wordsOf = e => `${e.note || ''} ${e.name || ''} ${e.inv?.seller || ''} ${(e.inv?.items || []).map(x => x.name).join(' ')}`;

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
