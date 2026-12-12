// Made-up books for a preview (tools/preview.mjs money --payload <file>): a
// few accounts and a month of spending around today. Never real data.
//   node tools/sample-books.mjs [--lang en] [--old] > /tmp/books.txt
// --old: as books stood before the fifteen (12-12), so the app moves them
// and opens 分類更新了 (views/recat.mjs).
import { emptyBooks, put, encodeBooks, autoReload, live } from '../public/lib/books.mjs';
import { useCats } from '../public/lib/cats.mjs';
import { upgradeAll } from '../public/lib/upgrade.mjs';
import { addDays } from '#kit/format.mjs';

// --lang en: the same books in English names (Jay 11-14: an English screenshot shows English).
const EN = process.argv.includes('--lang') && process.argv[process.argv.indexOf('--lang') + 1] === 'en';
const NAMES = {"0050 股利": "0050 dividend", "JCB 卡": "JCB card", "健身房會員": "Gym membership", "全家便利商店": "FamilyMart", "全聯": "PX Mart", "全聯福利中心": "PX Mart", "十月薪水": "October pay", "可頌": "Croissant", "台新 Richart": "Taishin Richart", "吐司": "Toast", "國泰 CUBE 卡": "Cathay CUBE card", "威秀": "Vieshow", "小明": "Ming", "屈臣氏": "Watsons", "御飯糰": "Rice ball", "悠遊卡": "EasyCard", "房租": "Rent", "拿鐵": "Latte", "洗髮精": "Shampoo", "玉山 Debit": "E.SUN Debit", "玉山 薪轉": "E.SUN Salary", "現金": "Cash", "美式咖啡": "Americano", "茶葉蛋": "Tea egg", "薪水": "Pay", "蝦皮": "Shopee", "路易莎": "Louisa", "路易莎咖啡": "Louisa Coffee", "雞蛋": "Eggs", "鮮奶": "Milk", "鼎泰豐": "Din Tai Fung"};
const w = zh => (EN && NAMES[zh]) || zh;
const b = emptyBooks();
const now = Date.now();
const day = new Date(now + 8 * 3_600_000).toISOString().slice(0, 10);
const acct = (id, name, kind, open, more = {}) => put(b, 'accts', { id, name, kind, open, inTotal: true, order: Object.keys(b.accts).length, ...more }, now);
acct('cash', w('現金'), 'cash', 35000);
acct('a1', w('玉山 薪轉'), 'bank', 86000, { brand: 'esun' });
acct('a2', w('悠遊卡'), 'ticket', 350, { brand: 'easycard', reload: { on: true, from: 'a1', amt: 500, below: 100 } });
acct('a3', w('國泰 CUBE 卡'), 'credit', 0, { brand: 'cathay', net: 'visa', pay: 'a1', close: 5, due: 20 });
acct('a4', w('台新 Richart'), 'bank', 120000, { brand: 'taishin', inTotal: false });
acct('a5', 'LINE Pay', 'wallet', 2000, { brand: 'linepay' });
acct('a6', 'LINE Points', 'wallet', 320, { brand: 'linepoints' });
put(b, 'cards', { id: 'c1', acct: 'a1', name: w('玉山 Debit'), last4: '4821', net: 'mastercard' }, now);
put(b, 'cards', { id: 'c2', acct: 'a3', name: 'Apple Pay' }, now);
acct('a7', w('JCB 卡'), 'credit', 0, { net: 'jcb', pay: 'a1' });
const spend = [['food', 120, '', 'food:lunch'], ['food', 65, w('路易莎'), 'food:drink'], ['transport', 30, '', 'transport:ride'], ['food', 180, '', 'food:lunch'], ['home', 420, w('全聯'), 'home:daily'], ['look', 990, 'Uniqlo', 'look:clothes'], ['fun', 320, w('威秀'), 'fun:leisure']];
let n = 0;
for (let i = 0; i < 26; i++) {
  const d = addDays(day, -i);
  for (let j = 0; j < (i % 3) + 1; j++) {
    const [cat, amt, note, sub] = spend[(i + j) % spend.length];
    const a = ['cash', 'a3', 'a2', 'a1'][(i + j) % 4];
    put(b, 'entries', { id: `e${n++}`, d, k: 'out', amt: amt + (sub === 'food:lunch' ? (i % 2) * 14 : (i * 7) % 40), cat, sub, note, a, via: a === 'a1' ? 'c1' : '', to: '', t: now - i * 86_400_000 + j }, now);
  }
}
put(b, 'entries', { id: 'e-sal', d: addDays(day, -20), k: 'in', amt: 52000, cat: 'salary', note: w('十月薪水'), a: 'a1', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'inv-AB12345678', d: addDays(day, -2), k: 'out', amt: 85, cat: 'food', note: w('全家便利商店'), a: 'cash', via: '', to: '', inv: { no: 'AB12345678', day: addDays(day, -2), sid: '16446274', seller: w('全家便利商店'), total: 85, items: [{ name: w('拿鐵'), qty: 1, price: 55 }, { name: w('茶葉蛋'), qty: 1, price: 30 }] }, t: now }, now);
put(b, 'entries', { id: 'e-tpass', d: addDays(day, -27), k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', note: '', a: 'a1', via: 'c1', to: '', t: now }, now);
put(b, 'renew', { id: 'tpass', name: 'TPASS', start: '', n: 30, unit: 'day', roll: false, cat: 'transport', sub: 'transport:tpass', on: true, at: [1, 0] }, now);
put(b, 'renew', { id: 'rm-ai', name: 'Claude Pro', start: addDays(day, -25), n: 1, unit: 'month', roll: true, cat: '', sub: '', on: true, at: [1] }, now);
put(b, 'renew', { id: 'rm-gym', name: w('健身房會員'), start: addDays(day, -300), n: 1, unit: 'year', roll: false, cat: '', sub: '', on: true, at: [7, 1] }, now);
put(b, 'cats', { id: 'transport:ride', pay: { a: 'a2', via: '' } }, now);
put(b, 'budgets', { id: 'b-all', cat: '', amt: 30000 }, now);
put(b, 'budgets', { id: 'b-food', cat: 'food', amt: 6000 }, now);
put(b, 'entries', { id: 'inv-KX20418836', d: addDays(day, -9), k: 'out', amt: 149, cat: 'food', note: '7-ELEVEN', a: 'a3', via: '', to: '', inv: { no: 'KX20418836', day: addDays(day, -9), sid: '', seller: '7-ELEVEN', total: 149, items: [{ name: w('美式咖啡'), qty: 1, price: 45 },{ name: w('御飯糰'), qty: 2, price: 52 }] }, t: now }, now);
put(b, 'entries', { id: 'inv-LM55093127', d: addDays(day, -15), k: 'out', amt: 386, cat: 'food', sub: 'food:grocery', note: w('全聯福利中心'), a: 'a3', via: '', to: '', inv: { no: 'LM55093127', day: addDays(day, -15), sid: '', seller: w('全聯福利中心'), total: 386, items: [{ name: w('鮮奶'), qty: 2, price: 93 },{ name: w('吐司'), qty: 1, price: 45 },{ name: w('雞蛋'), qty: 1, price: 155 }] }, t: now }, now);
put(b, 'entries', { id: 'inv-JQ81120554', d: addDays(day, -62), k: 'out', amt: 130, cat: 'food', sub: 'food:drink', note: w('路易莎咖啡'), a: 'a3', via: '', to: '', inv: { no: 'JQ81120554', day: addDays(day, -62), sid: '', seller: w('路易莎咖啡'), total: 130, items: [{ name: w('拿鐵'), qty: 1, price: 80 },{ name: w('可頌'), qty: 1, price: 50 }] }, t: now }, now);
put(b, 'entries', { id: 'inv-VB30642978', d: addDays(day, -70), k: 'out', amt: 259, cat: 'home', sub: 'home:daily', note: w('屈臣氏'), a: 'a3', via: '', to: '', inv: { no: 'VB30642978', day: addDays(day, -70), sid: '', seller: w('屈臣氏'), total: 259, items: [{ name: w('洗髮精'), qty: 1, price: 259 }] }, t: now }, now);
// Today: a dinner paid for three on the card (one friend paid in cash, one
// not yet), LINE Pay with points, an ATM fee, Claude Pro, a refund.
put(b, 'entries', { id: 'x-bike', d: day, k: 'out', amt: 10, cat: 'transport', sub: 'transport:ride', note: '', a: 'a1', via: '', to: '', t: now + 6 }, now);
put(b, 'entries', { id: 'x-dinner', d: day, k: 'out', amt: 1680, cat: 'food', sub: 'food:out', note: w('鼎泰豐'), a: 'a3', via: '', to: '', t: now + 5 }, now);
put(b, 'entries', { id: 'x-f1', d: day, k: 'back', why: 'friend', who: w('小明'), of: 'x-dinner', amt: 560, a: 'cash', cat: 'food', sub: 'food:out', t: now + 5 }, now);
put(b, 'entries', { id: 'x-f2', d: day, k: 'back', why: 'friend', who: 'Amy', of: 'x-dinner', amt: 560, a: 'cash', wait: 1, cat: 'food', sub: 'food:out', t: now + 5 }, now);
put(b, 'entries', { id: 'x-lp', d: day, k: 'out', amt: 359, cat: 'home', sub: 'home:goods', note: w('蝦皮'), a: 'a5', via: '', to: '', also: [{ a: 'a6', via: '', amt: 59 }], t: now + 4 }, now);
put(b, 'entries', { id: 'x-atm', d: day, k: 'move', amt: 3000, a: 'a1', to: 'cash', fee: 15, t: now + 3 }, now);
put(b, 'entries', { id: 'x-ai', d: addDays(day, -3), k: 'out', amt: 650, cat: 'tech', sub: 'tech:software', note: 'Claude Pro', a: 'a3', via: '', to: '', fee: 10, t: now }, now);
put(b, 'entries', { id: 'x-ref', d: day, k: 'back', why: 'refund', of: 'e5', amt: 200, a: 'cash', cat: 'home', sub: 'home:daily', t: now + 2 }, now);
// The months before (for 統計's trends), a game, a domain and streaming, a
// rent paid by a repeat, last month's pay.
for (let m = 1; m <= 4; m++) {
  const d = addDays(day, -30 * m);
  put(b, 'entries', { id: `h-sal-${m}`, d: addDays(d, -5), k: 'in', amt: 52000, cat: 'salary', note: w('薪水'), a: 'a1', via: '', to: '', t: now }, now);
  put(b, 'entries', { id: `h-food-${m}`, d, k: 'out', amt: 5200 + m * 430, cat: 'food', sub: 'food:lunch', note: '', a: 'cash', via: '', to: '', t: now }, now);
  put(b, 'entries', { id: `h-shop-${m}`, d: addDays(d, 3), k: 'out', amt: 3100 + ((m * 977) % 2400), cat: 'look', sub: 'look:clothes', note: w('蝦皮'), a: 'a3', via: '', to: '', t: now }, now);
  put(b, 'entries', { id: `h-tr-${m}`, d: addDays(d, 1), k: 'out', amt: 1200, cat: 'transport', sub: 'transport:tpass', note: '', a: 'a1', via: 'c1', to: '', t: now }, now);
  put(b, 'entries', { id: `r-rent-${addDays(d, -3)}`, d: addDays(d, -3), k: 'out', amt: 8000, cat: 'home', sub: 'home:rent', note: w('房租'), a: 'a1', via: '', to: '', t: now }, now);
}
put(b, 'entries', { id: `r-rent-${addDays(day, -2)}`, d: addDays(day, -2), k: 'out', amt: 8000, cat: 'home', sub: 'home:rent', note: w('房租'), a: 'a1', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'x-steam', d: addDays(day, -6), k: 'out', amt: 1290, cat: 'fun', sub: 'fun:games', note: 'Steam', a: 'a3', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'x-cf', d: addDays(day, -11), k: 'out', amt: 155, cat: 'work', sub: 'work:project', note: 'Cloudflare', a: 'a3', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'x-nf', d: addDays(day, -12), k: 'out', amt: 390, cat: 'fun', sub: 'fun:media', note: 'Netflix', a: 'a3', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'x-bonus', d: addDays(day, -40), k: 'in', amt: 26000, cat: 'salary', sub: 'salary:bonus', note: w('年終獎金'), a: 'a1', via: '', to: '', t: now }, now);
put(b, 'entries', { id: 'x-div', d: addDays(day, -8), k: 'in', amt: 1860, cat: 'invest', sub: 'invest:dividend', note: w('0050 股利'), a: 'a4', via: '', to: '', t: now }, now);
// The EasyCard tops itself up from the bank, as the app does when a spend sets it off.
for (const e of live(b.entries).filter(e => e.a === 'a2').sort((x, y) => x.d.localeCompare(y.d) || x.t - y.t)) autoReload(b, e, now);
// Before the fifteen (--old): the old places, 蝦皮 under plain 購物, 獎金 its own. Else the
// books as the app leaves them after its upgrades, nothing left to show.
const OLD = { 'home:daily': 'shop:daily', 'food:grocery': 'shop:daily', 'look:clothes': 'shop:style', 'home:goods': 'shop:tech', 'tech:software': 'digital:ai', 'fun:games': 'digital:games', 'work:project': 'digital:cloud', 'fun:media': 'digital:subs' };
if (process.argv.includes('--old')) {
  Object.assign(b.entries['x-bonus'], { cat: 'bonus', sub: '' });
  for (const e of live(b.entries)) if (OLD[e.sub]) Object.assign(e, e.note === w('蝦皮') ? { cat: 'shop', sub: '' } : { cat: OLD[e.sub].split(':')[0], sub: OLD[e.sub] });
  put(b, 'budgets', { id: 'b-shop', cat: 'shop', amt: 4000 }, now);
} else {
  useCats({});
  upgradeAll(b, now);
  b.opt.recat = { ...b.opt.recat, seen: now };
}
process.stdout.write(await encodeBooks(b));
