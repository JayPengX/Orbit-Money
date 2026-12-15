// 用說的記帳, code first (Jay 11-10: "if code can read it reliably, no AI"):
// a line like "早餐 45 午餐 120 捷運 30", "昨天 全聯 356、星巴克 150",
// "午餐花了一百二", "120 便當" or "午餐" alone read here, on the phone, for
// nothing. Only a line this can't read whole goes to the AI (the Worker's
// money-say): a sentence it can't take apart, income, a way to pay, a date
// that isn't 今天/昨天/前天, a count (2個, 2 杯, x2), a time (8點), a day
// said after the first words, an amount said loosely (兩百多).
//
//   readSay(text, today) → [{ k, day, store, total, items, cat, pay, invoice }] | null
//   (total 0: no amount said, the person types it, Jay 12-15: "if I didn't
//   give it an amount just leave me to type"; cat as the words say, '' or a
//   category with no sub when they don't: placeBuys fills it from the
//   person's own, the shape the Worker's reads have)
//   placeBuys(buys, books, { today, now }) → each with its category, sub and
//   likeliest ways to pay, from the person's own entries (Jay 12-15: "it
//   can't even select the category for me").
import { guessCat, guessSub, subFromWords, subOf, catOf, guessCats } from './cats.mjs';
import { cluesFor, guessTyped, guessSubIn, guessPay } from './guess.mjs';

const narrow = s => s.normalize('NFKC');
const addDays = (day, n) => new Date(Date.parse(`${day}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const DAYS = [
  [/^(今天|今日)/, 0],
  [/^(昨天|昨日)/, -1],
  [/^前天/, -2]
];
// Meals by their words (早上麥當勞 is breakfast): the sub under 餐飲.
const MEALS = [
  [/早餐|早上|早午餐/, 'food:breakfast'],
  [/午餐|中餐|中午/, 'food:lunch'],
  [/晚餐|晚上|宵夜|消夜/, 'food:dinner']
];
// Anything that needs judgment goes to the AI: income, a way to pay, a refund, a split.
const HARD = /薪水|薪資|零用錢|收到|收入|紅包|獎金|退款|退費|轉帳|借|還我|還給|分攤|平分|每人|一人|付的|刷卡|刷了|刷台|用.{0,8}付|pay|現金|悠遊|信用卡|一卡通|街口|全支付|[月號日]|週|禮拜|星期|上個|下個/i;

// A count is no amount (便當 2個 200 was read as 便當 NT$2 and 個 NT$200, 停車
// 2小時 80 as 停車 NT$2), nor is a time (早上 8點 早餐 45), and a day said later
// is no store (早餐 45 昨天 晚餐 100 put 昨天 晚餐 under today): the AI's, 11-18.
// Words that are only a measure word, or begin with one after a small number.
const ALONE = /^(?:個|杯|瓶|份|件|張|顆|罐|盒|支|雙|隻|碗|包|條|片|本|串|袋|組|台|臺|輛|套|粒|根|把|箱|打|桶|斤|趟|次|站|晚|天|人|位|樓|折|小時|鐘頭|分鐘|公斤|公里|公升|人份|[x×*]|乘)$/i;
const COUNT = /^(?:個|杯|瓶|份|件|張|顆|罐|盒|支|雙|隻|碗|小時|鐘頭|分鐘|公斤|公里|公升|人份)/;
const CLOCK = /\d ?點(?!心)/;
// An amount said loosely is asked back by the AI, never guessed (兩百多, 幾百塊).
const LOOSE = /[\d十百千萬]多|幾[十百千萬塊]|左右|大概|差不多/;
const DAY_WORD = /今天|今日|昨天|昨日|前天|明天|明日|後天/;

// Numbers said in words, as digits: 三百五 350, 一千二 1200, 兩萬三 23000,
// 一百零五 105, 十五 15; 1萬2 12000, 1.2k 1200. Only an amount: one with
// 塊/元 after it, or two characters or more standing alone (五十嵐 and 一蘭
// stay names, 小七 a store).
const ZH_D = { 零: 0, 〇: 0, 一: 1, 二: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 };
const ZH_U = { 十: 10, 百: 100, 千: 1000 };
export function zhNumber(run) {
  let total = 0;
  let sec = 0;
  let num = 0;
  let unit = 0;
  for (const ch of run) {
    if (ch in ZH_D) num = ZH_D[ch];
    else if (ch in ZH_U) (sec += (num || (ch === '十' ? 1 : 0)) * ZH_U[ch]), (num = 0), (unit = ZH_U[ch]);
    else if (ch === '萬') (total += (sec + num) * 10000), (sec = 0), (num = 0), (unit = 10000);
  }
  // (三百五: a last digit right after a unit is the next one down, 50; 一百零五's is 5.)
  const last = [...run].at(-1);
  const before = [...run].at(-2);
  if (last in ZH_D && last !== '零' && (before in ZH_U || before === '萬') && unit >= 100) num *= unit / 10;
  return total + sec + num;
}
const ZH_RUN = /[零〇一二兩三四五六七八九十百千萬]+(?=\s*(?:塊錢|塊|元|圓|块)|(?=$|[\s,，、;；]))/g;
const UNIT = /\s*(?:塊錢|塊|元|圓|块)/;
function digits(s) {
  return s
    .replace(/(\d+(?:\.\d+)?)\s*萬\s*(\d)?(?!\d)/g, (_, n, d) => String(Math.round(Number(n) * 10000 + (Number(d) || 0) * 1000)))
    .replace(/(\d+(?:\.\d+)?)\s*k\b/gi, (_, n) => String(Math.round(Number(n) * 1000)))
    .replace(ZH_RUN, (run, at, all) => ([...run].length >= 2 || UNIT.test(all.slice(at + run.length, at + run.length + 3)) ? ` ${zhNumber(run)}` : run));
}

// The words of a pair as a store: 跟同學吃火鍋 is 火鍋, 搭計程車 計程車, 我午餐吃了 午餐.
const store = words => {
  const w = words
    .replace(/^(?:我們?|今天)/, '')
    .replace(/^(?:跟|和|與|陪|請)[^\s]{1,6}?(?:吃|喝|去|看|買)/, '')
    .replace(/^(?:吃了?|喝了?|買了?|搭了?|坐了?|去)/, '')
    .replace(/(?:吃了|喝了|買了|花了|了)$/, '')
    .trim();
  return w || words;
};

export function readSay(text, today) {
  let s = narrow(String(text || '')).replace(/\s+/g, ' ').trim();
  if (!s || s.length > 200 || HARD.test(s) || LOOSE.test(s)) return null;
  let day = today;
  for (const [re, n] of DAYS)
    if (re.test(s)) {
      day = addDays(today, n);
      s = s.replace(re, '').trim();
    }
  if (DAY_WORD.test(s) || CLOCK.test(s)) return null;
  s = digits(s)
    // (花了 120, 共 60, 付了 35: only the amount.)
    .replace(/(?:花了|花|付了|總共|一共|共)\s*(?=\$?\s*\d)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // (The amount first: 120 便當.)
  const first = s.match(/^\$?\s*(\d{1,7})\s*(?:塊錢|塊|元|圓)?\s*(?:的\s*)?([^\d]{1,16})$/);
  if (first) s = `${first[2].trim()} ${first[1]}`;
  // (An amount alone: what it is from the amount, the person's NT$15 their fee.)
  const alone = s.match(/^\$?\s*(\d{1,7})\s*(?:塊錢|塊|元|圓)?$/);
  if (alone) return Number(alone[1]) > 0 ? [buy(day, '', Number(alone[1]), '')].map(({ meal, ...b }) => b) : null;
  // No amount at all: one thing, its amount the person's to type.
  if (!/\d/.test(s)) {
    if (s.length > 20 || !/[\p{L}]/u.test(s)) return null;
    return [buy(day, s, 0, '')].map(({ meal, ...b }) => b);
  }
  // Each "words amount" pair, nothing else left over but separators.
  const PAIR = /([^\d,，、;；+$]{1,16}?)\s*\$?\s*(\d{1,7}(?:\.\d+)?)\s*(?:塊錢|元|塊|圓)?/g;
  const out = [];
  let meal = '';
  let last = 0;
  let end = 0;
  for (const m of s.matchAll(PAIR)) {
    const words = m[1].trim();
    const amt = Math.round(Number(m[2]));
    if (!(amt > 0) || !words) return null;
    if (ALONE.test(words) || (last && last <= 20 && COUNT.test(words))) return null;
    last = amt;
    end = m.index + m[0].length;
    const b = buy(day, words, amt, meal);
    meal = b.meal;
    out.push(b);
  }
  // (A last thing with no amount, 午餐 120 晚餐: its amount the person's to
  // type. Left over anywhere else, words that aren't a pair, the AI's.)
  const tail = s.slice(end).replace(/^[\s,，、;；+和跟還有及]+/, '').trim();
  if (out.length && tail && tail.length <= 16 && !/\d/.test(tail) && !ALONE.test(tail) && !COUNT.test(tail) && !/[吃喝好的了啊吧呢喔耶]$/.test(tail)) {
    out.push(buy(day, tail, 0, meal));
    s = s.slice(0, end);
  }
  const rest = s.replace(PAIR, '').replace(/[\s,，、;；+和跟還有及]/g, '');
  if (!out.length || rest) return null;
  return out.map(({ meal, ...b }) => b);
}
// One read: its store, and its category as its words say (a meal by its own
// words, else the meal said before it: 早上麥當勞 89 薯餅 35; a drink stays a drink).
function buy(day, words, total, meal) {
  const hit = MEALS.find(([re]) => re.test(words));
  const name = store(words.replace(/^(早餐|午餐|中餐|晚餐|宵夜|消夜|早上|中午|晚上|早午餐)\s*(?=\S)/, '').trim() || words);
  let cat = guessCat(words);
  if (!cat && hit) cat = 'food';
  const sub = (cat ? guessSub(cat, words) : '') || (cat === 'food' ? (hit ? hit[1] : meal) : '');
  return { k: 'out', day, store: name, total, items: [], cat: sub || cat, pay: '', invoice: '', meal: hit ? hit[1] : meal };
}

// What each read is, as 記一筆 would guess it (lib/guess.mjs, the same
// clues): a sub the words said stays; a category with no sub gets the one
// the person usually has for it then (便當 at noon, their 午餐); nothing said
// gets what the person's own say, their notes like it first (their 阿姨 is
// their 午餐), then what the words say of a store, then the amount and the
// hour. Each with the ways the person pays for it, likeliest first.
export function placeBuys(buys, books, { today, now = Date.now(), shown = guessCats.shown } = {}) {
  return buys.map(b => {
    const k = b.k === 'in' ? 'in' : 'out';
    const at = b.day === today ? now : null;
    const clues = cluesFor(books, { day: b.day, at, pl: '', amt: b.total || 0, words: b.store || '' });
    const x = subOf(b.cat);
    let cat = x && shown(k, x.parent) ? x.parent : b.cat && catOf(b.cat)?.id === b.cat && shown(k, b.cat) ? b.cat : '';
    let sub = x && cat ? x.id : '';
    if (!cat) {
      const hit = subFromWords(b.store || '', k);
      const said = hit && shown(k, subOf(hit)?.parent) ? { cat: subOf(hit).parent, sub: hit } : null;
      const t = guessTyped(clues, { k, said });
      if (t && shown(k, t.cat)) (cat = t.cat), (sub = subOf(t.sub)?.parent === t.cat ? t.sub : '');
      else cat = guessCats.first(k);
    }
    if (!sub) {
      const usual = guessSubIn(clues, k, cat);
      sub = (usual && subOf(usual)?.parent === cat && usual) || guessSub(cat, b.store || '', at == null ? null : new Date(at)) || '';
    }
    return { ...b, k, cat, sub, pays: guessPay(clues, { k, cat, sub }) };
  });
}
