// 問我的帳 (Jay 11-10, the family's AI): the app adds up the person's own
// entries into tables, each with an id (three months by category, by how it
// was paid, the top categories by their subs, income, places, the largest,
// against last month, this week and last, the budget); the AI (money-ask)
// only picks the tables that answer and writes one short line, every number
// one of theirs. The app draws those tables from its own numbers as rows
// and bars, never the AI's paragraph (Jay 11-10: "the response should never
// be a plain text"). Each number whole NT$, no commas. Nothing here is sent
// until the person asks.
import { addDays } from '#kit/format.mjs';
import { shiftMonth, monthDays, live, lines, alsoOf } from './books.mjs';
import { byCat, changes, places, largest, total, daysIn, months as statMonths } from './stats.mjs';
import { catOf, subOf, catName, catList } from './cats.mjs';

const nameOf = (id, lang) => {
  const c = subOf(id) || catOf(id);
  return c ? catName(c, lang) : id;
};
// Monday of a day's week.
const mondayOf = day => addDays(day, -((new Date(`${day}T12:00:00Z`).getUTCDay() + 6) % 7));

// How a spend was paid, by the card used (its name and last digits) or the
// account: [{ key, label, amt, n }], largest first. A part paid another way
// (also: LINE Points, a gift card) counts under that way.
export function byPay(books, from, to, lang = 'zh') {
  const by = new Map();
  const nameOf_ = (a, via) => {
    const c = via && books.cards?.[via];
    const acct = books.accts?.[a];
    const an = acct && !acct.del ? acct.name || '' : '';
    if (c && !c.del) return c.last4 ? `${c.name} •${c.last4}` : `${an} ${c.name}`.trim();
    return an || (lang === 'en' ? 'Removed account' : '已刪除的帳戶');
  };
  const add = (a, via, amt, id) => {
    const k = `${a}|${via || ''}`;
    const x = by.get(k) || by.set(k, { key: k, label: nameOf_(a, via), amt: 0, ids: new Set() }).get(k);
    x.amt += amt;
    x.ids.add(id);
  };
  for (const l of lines(books, from, to)) {
    if (l.k !== 'out' || l.amt <= 0) continue;
    const e = l.e;
    if (l.fee || e.k !== 'out') {
      add(e.a, e.via, l.amt, e.id);
      continue;
    }
    const parts = alsoOf(e);
    let rest = l.amt;
    for (const p of parts) {
      const amt = Math.min(rest, p.amt);
      if (amt > 0) add(p.a, p.via, amt, e.id);
      rest -= amt;
    }
    if (rest > 0) add(e.a, e.via, rest, e.id);
  }
  return [...by.values()].map(({ ids, ...x }) => ({ ...x, n: ids.size })).sort((a, b) => b.amt - a.amt);
}

const W_ = (lang, zh, en) => (lang === 'en' ? en : zh);
const monthName = (m, lang) => (lang === 'en' ? new Date(`${m}-15T12:00:00Z`).toLocaleString('en-US', { month: 'short', timeZone: 'UTC' }) : `${Number(m.slice(5))}月`);
const md = d => `${Number(d.slice(5, 7))}/${Number(d.slice(8))}`;

// Words in the question that are the person's own notes or stores (「全家」,
// 「Steam」): each found in at least one entry, the longest first, never one
// inside another, at most two. A question's own words (花、多少、這個月…)
// are never a note's, so they don't match on their own.
const ASK_WORDS = /這個月|上個月|上上個月|這週|上週|今天|昨天|今年|去年|多少|花了|花在|收入|支出|比較|多嗎|少嗎|幾次|最多|最少|平均|每天|總共|一共|預算|還剩|分類|付款|怎麼付|哪裡|什麼|為什麼|是不是|有沒有|可以|應該|我的|我在|你|嗎|呢|吧|的/g;
export function askWords(books, q, from) {
  const text = String(q || '').replace(ASK_WORDS, ' ');
  const notes = [];
  for (const e of live(books.entries)) if (e.d >= from && (e.k === 'out' || e.k === 'in')) notes.push(`${e.note || ''} ${e.inv?.seller || ''} ${(e.inv?.items || []).map(i => i.name).join(' ')}`.toLowerCase());
  const found = new Set();
  for (const run of text.toLowerCase().match(/[\p{L}\p{N}][\p{L}\p{N}'&.-]*/gu) || []) {
    const cjk = /\p{Script=Han}/u.test(run);
    for (let len = Math.min(run.length, 12); len >= (cjk ? 2 : 3); len--)
      for (let i = 0; i + len <= run.length; i++) {
        const w = run.slice(i, i + len);
        if (/^\d+$/.test(w) || [...found].some(f => f.includes(w))) continue;
        if (notes.some(n => n.includes(w))) found.add(w);
      }
  }
  return [...found].sort((a, b) => b.length - a.length).slice(0, 2);
}

// Categories (or subs) the question names by name: their ids.
function askCats(q, lang) {
  const text = String(q || '');
  const out = [];
  for (const kind of ['out', 'in'])
    for (const c of catList(kind)) {
      for (const s of c.subs || []) if (text.includes(catName(s, lang))) out.push(s.id);
      if (text.includes(catName(c, lang))) out.push(c.id);
    }
  return [...new Set(out)].slice(0, 3);
}

// The tables the answer is drawn from: { id: { title, rows: [{ label, amt, n?, was? }], k } }.
// Jay 12-28 ("still fucking stupid": asked whether this month's income beat
// last month's, it said last month had none; it had, the facts just never
// held last month's income): six months of spending and income side by
// side, each month by category, what's left each month, each big category
// month by month, the daily average, and whatever the question names (a
// store, a note, a category) looked up in the books themselves. `k`: how
// much it matters, so the facts drop whole tables, least first, never cut
// one in half.
export function askTables(books, today, { lang = 'zh', months = 6, q = '' } = {}) {
  const t = {};
  const put = (id, title, rows, k = 5) => rows.length && (t[id] = { title, rows, k });
  const ym = today.slice(0, 7);
  const first = live(books.entries).reduce((m, e) => (e.d && (!m || e.d < m) ? e.d : m), '');
  const spent = [];
  const ranges = [];
  for (let i = 0; i < months; i++) {
    const m = shiftMonth(ym, -i);
    const from = `${m}-01`;
    const to = i ? `${m}-${String(monthDays(m)).padStart(2, '0')}` : today;
    if (first && to < first) break;
    ranges.push({ m, from, to, i });
    const mn = monthName(m, lang) + (i ? '' : W_(lang, '（到今天）', ' (so far)'));
    const out = total(books, 'out', from, to);
    const got = total(books, 'in', from, to);
    spent.push({ label: mn, amt: out, got, m });
    const cats = byCat(books, 'out', from, to, id => subOf(id)?.parent || '').slice(0, 8);
    put(`cat${i}`, W_(lang, `${mn}花在哪`, `${mn} by category`), cats.map(c => ({ label: nameOf(c.cat, lang), amt: c.amt, id: c.cat })), i === 0 ? 10 : i === 1 ? 8 : 4);
    put(`inc${i}`, W_(lang, `${mn}收入`, `${mn} income`), byCat(books, 'in', from, to).slice(0, 6).map(c => ({ label: nameOf(c.cat, lang), amt: c.amt, id: c.cat })), i === 0 ? 9 : i === 1 ? 8 : 3);
    if (i < 3) put(`pay${i}`, W_(lang, `${mn}怎麼付的`, `${mn} how it was paid`), byPay(books, from, to, lang).slice(0, 8).map(p => ({ label: p.label, amt: p.amt, n: p.n, pay: p.key })), i === 0 ? 7 : 3);
    if (i < 2)
      for (const c of cats.slice(0, 3)) {
        const subs = c.subs.filter(x => x.sub).slice(0, 6);
        if (subs.length >= 2) put(`sub${i}.${c.cat}`, W_(lang, `${mn}${nameOf(c.cat, lang)}裡`, `${mn} inside ${nameOf(c.cat, lang)}`), subs.map(x => ({ label: nameOf(x.sub, lang), amt: x.amt, id: x.sub })), i === 0 ? 6 : 3);
      }
    if (i < 2) {
      put(`place${i}`, W_(lang, `${mn}常去的地方`, `${mn} places`), places(books, 'out', from, to, 6).map(p => ({ label: p.name.slice(0, 16), amt: p.amt, n: p.n, pic: 'pin' })), i === 0 ? 6 : 2);
      put(`big${i}`, W_(lang, `${mn}最大筆`, `${mn} largest`), largest(books, 'out', from, to, 4).map(l => ({ label: `${md(l.d)} ${(l.e.note || nameOf(l.cat, lang)).slice(0, 16)}`, amt: l.amt, id: l.e.sub || l.cat })), i === 0 ? 6 : 3);
    }
  }
  // Month by month: spent, earned, left (earned less spent). Never netted in
  // 統計 (a high income would hide high spending), but asked here outright.
  if (spent.length > 1) {
    put('months', W_(lang, '每月支出', 'Spent by month'), spent.map(x => ({ label: x.label, amt: x.amt, pic: 'calendar' })), 9);
    put('incm', W_(lang, '每月收入', 'Income by month'), spent.map(x => ({ label: x.label, amt: x.got, pic: 'calendar' })), 9);
    put('net', W_(lang, '每月結餘（收入減支出）', 'Left each month (income less spending)'), spent.map(x => ({ label: x.label, amt: x.got - x.amt, pic: 'wallet' })), 7);
  }
  // This month against last month to the same day of the month (a fair
  // comparison partway through), category by category; income the same.
  const day = Number(today.slice(8, 10));
  const last = shiftMonth(ym, -1);
  const lastTo = `${last}-${String(Math.min(day, monthDays(last))).padStart(2, '0')}`;
  const same = W_(lang, `（到 ${md(lastTo)}）`, ` (to ${md(lastTo)})`);
  if (!first || lastTo >= first) {
    put('vs', W_(lang, `支出比上個月同期${same}`, `Spending against last month to the same day`), changes(books, 'out', { from: `${ym}-01`, to: today }, { from: `${last}-01`, to: lastTo }).slice(0, 6).map(c => ({ label: nameOf(c.cat, lang), amt: c.amt, was: c.before, id: c.cat })), 8);
    put('vsin', W_(lang, `收入比上個月同期${same}`, `Income against last month to the same day`), [{ label: W_(lang, '收入', 'Income'), amt: total(books, 'in', `${ym}-01`, today), was: total(books, 'in', `${last}-01`, lastTo), pic: 'calendar' }, ...changes(books, 'in', { from: `${ym}-01`, to: today }, { from: `${last}-01`, to: lastTo }).slice(0, 4).map(c => ({ label: nameOf(c.cat, lang), amt: c.amt, was: c.before, id: c.cat }))], 7);
  }
  // A day's spending on average: this month so far, and each whole month before.
  const avg = ranges.slice(0, 3).map(r => {
    const from = first && r.from < first ? first : r.from;
    return { label: monthName(r.m, lang) + (r.i ? '' : W_(lang, '（到今天）', ' (so far)')), amt: Math.round(total(books, 'out', from, r.to) / Math.max(1, daysIn(from, r.to, today))), pic: 'calendar' };
  });
  if (avg.length) put('avg', W_(lang, '平均每天花', 'Spent a day on average'), avg, 5);
  const mon = mondayOf(today);
  put('week', W_(lang, '這週和上週', 'This week and last'), [
    { label: W_(lang, '這週', 'This week'), amt: total(books, 'out', mon, today), pic: 'calendar' },
    { label: W_(lang, '上週', 'Last week'), amt: total(books, 'out', addDays(mon, -7), addDays(mon, -1)), pic: 'calendar' }
  ], 6);
  const b = live(books.budgets).find(x => !x.cat);
  if (b) {
    const used = total(books, 'out', `${ym}-01`, today);
    put('budget', W_(lang, '這個月的預算', 'This month’s budget'), [
      { label: W_(lang, '預算', 'Budget'), amt: Number(b.amt), pic: 'target' },
      { label: W_(lang, '已花', 'Spent'), amt: used, pic: 'card' },
      { label: W_(lang, '還剩', 'Left'), amt: Number(b.amt) - used, pic: 'wallet' }
    ], 8);
  }
  // Each big category month by month (the ones of the last three months),
  // and any the question names.
  const oldest = ranges.at(-1)?.m || ym;
  const n = ranges.length || 1;
  const trend = (id, k) => {
    if (t[`trend.${id.replace(/:/g, '-')}`]) return;
    const sub = subOf(id);
    const cat = sub ? sub.parent : id;
    const list = statMonths(books, ym, n, { cat, sub: sub ? id : '' }).reverse();
    const kind = catOf(cat)?.k === 'in' ? 'in' : 'out';
    const rows = list.map(x => ({ label: monthName(x.ym, lang) + (x.ym === ym ? W_(lang, '（到今天）', ' (so far)') : ''), amt: x[kind], pic: 'calendar' }));
    if (rows.some(r => r.amt)) put(`trend.${id.replace(/:/g, '-')}`, W_(lang, `${nameOf(id, lang)}每月`, `${nameOf(id, lang)} by month`), rows, k);
  };
  const named = askCats(q, lang);
  for (const id of named) trend(id, 9);
  if (n > 1) for (const c of byCat(books, 'out', `${shiftMonth(ym, -2)}-01`, today).slice(0, 5)) trend(c.cat, 4);
  // A store or a note the question names, looked up across every month shown.
  askWords(books, q, `${oldest}-01`).forEach((w, j) => {
    const hits = lines(books, `${oldest}-01`, today).filter(l => !l.fee && `${l.e.note || ''} ${l.e.inv?.seller || ''} ${(l.e.inv?.items || []).map(i => i.name).join(' ')}`.toLowerCase().includes(w));
    if (!hits.length) return;
    const rows = ranges.map(r => {
      const xs = hits.filter(l => l.d >= r.from && l.d <= r.to && l.k === 'out');
      return { label: monthName(r.m, lang) + (r.i ? '' : W_(lang, '（到今天）', ' (so far)')), amt: xs.reduce((s, l) => s + l.amt, 0), n: new Set(xs.map(l => l.e.id)).size, pic: 'pin' };
    });
    if (rows.some(r => r.amt)) put(`find${j}`, W_(lang, `「${w}」每月花的`, `“${w}” by month`), rows, 10);
    const got = hits.filter(l => l.k === 'in');
    if (got.length) put(`findin${j}`, W_(lang, `「${w}」的收入`, `“${w}” income`), got.slice(-6).reverse().map(l => ({ label: `${md(l.d)} ${(l.e.note || nameOf(l.cat, lang)).slice(0, 16)}`, amt: l.amt, id: l.e.sub || l.cat })), 9);
    const big = hits.filter(l => l.k === 'out').sort((a, c) => c.d.localeCompare(a.d)).slice(0, 6);
    if (big.length) put(`findlist${j}`, W_(lang, `「${w}」最近幾筆`, `“${w}” latest`), big.map(l => ({ label: `${md(l.d)} ${(l.e.note || l.e.inv?.seller || nameOf(l.cat, lang)).slice(0, 16)}`, amt: l.amt, id: l.e.sub || l.cat })), 8);
  });
  return { tables: t, spent, first, words: askWords(books, q, `${oldest}-01`), named };
}

// The facts the AI is told: the tables by id, each number once. Over the
// limit, whole tables go, the least telling first (it was cut mid-line at
// 4,800, which lost the budget and the week whenever the books were full).
export const FACTS_MAX = 8800;
export function booksFacts(books, today, { lang = 'zh', months = 6, q = '', max = FACTS_MAX } = {}) {
  const { tables, spent, first, words } = askTables(books, today, { lang, months, q });
  const head = [`Today: ${today}. Amounts are NT$.`];
  if (first) head.push(`Book starts: ${first}. Months before it have no entries.`);
  if (spent.length) head.push(`Months in the book: ${spent.map(x => `${x.label} spent ${x.amt}, income ${x.got}`).join('; ')}`);
  if (q && !words.length) head.push('No note or store in the books matches words in the question.');
  const line = (id, x) => `[${id}] ${x.title}: ${x.rows.map(r => `${r.label} ${r.amt}${r.n ? ` (${r.n} times)` : ''}${r.was != null ? ` (was ${r.was})` : ''}`).join('; ')}`;
  const ids = Object.keys(tables);
  const keep = new Set(ids);
  let size = head.join('\n').length + ids.reduce((s, id) => s + line(id, tables[id]).length + 1, 0);
  for (const id of [...ids].sort((a, b) => tables[a].k - tables[b].k || ids.indexOf(b) - ids.indexOf(a))) {
    if (size <= max) break;
    keep.delete(id);
    size -= line(id, tables[id]).length + 1;
  }
  return [...head, ...ids.filter(id => keep.has(id)).map(id => line(id, tables[id]))].join('\n');
}

// The AI's line with its figures as the app writes money (12169 → 12,169). A
// year stays a year, but only where it reads as one: 2026 年, 2026-11,
// 2026/11, Nov 1, 2026, in 2026. (Any four digits from 1900 to 2099 were taken
// for a year: 餐飲花了 2050 stayed 2050 beside NT$2,050 in the rows under it, 11-18.)
const YEAR_NEXT = /^\s?(?:年|[-/.]\d)/;
const YEAR_PREV = /(?:\b(?:in|since|during|year|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?,?)\s+(?:\d{1,2}(?:st|nd|rd|th)?,?\s+)?|\d[-/.])$/i;
export const commas = t =>
  String(t ?? '').replace(/\d{4,}/g, (n, i, all) => (/^(19|20)\d\d$/.test(n) && (YEAR_NEXT.test(all.slice(i + n.length)) || YEAR_PREV.test(all.slice(0, i))) ? n : Number(n).toLocaleString('en-US')));
