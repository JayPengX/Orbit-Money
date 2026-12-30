// What every screen shares: the state, the words, the money format, and the
// hooks app.mjs fills in (save, redraw). Screens (views/*.mjs) draw from here.
import { lang, W } from '#kit/lang.mjs';
import * as fmt from '#kit/format.mjs';
import { money as kitMoney, num, compact, setFormatLocale } from '#kit/format.mjs';
import { emptyBooks, accounts, live } from './lib/books.mjs';
import { brandOf, logoOf } from './lib/brands.mjs';
import * as orbitKit from '#kit/orbit.mjs';
import * as kitUI from '#kit/ui.mjs';

const { h } = kitUI;
export { lang, W };
setFormatLocale(lang);
export const en = lang === 'en';

// The phone's own day (wherever it is; kit localDay).
export const today = () => fmt.localDay(Date.now());
export const state = {
  tab: 'cal',
  books: emptyBooks(),
  loaded: false,
  // 月曆: the month shown and the day picked.
  month: today().slice(0, 7),
  day: today(),
  // 統計: 支出 or 收入 (never netted), week | month | year | custom (its
  // dates in `custom`), and the day it's around.
  kind: 'out',
  range: 'month',
  at: today(),
  custom: null
};

// Filled in by app.mjs: changed() saves soon and redraws.
export const hooks = { changed() {}, render() {} };
export const saved = () => hooks.changed();

// NT$1,234 · −NT$50; plain: 1,234 (a calendar cell); short: 1.2萬.
export const money = (n, opts) => kitMoney(n, 'TWD', opts);
export const plain = n => num(n);
export const short = n => (Math.abs(n) >= 10000 ? compact(n) : num(n));

const WEEK = { zh: ['日', '一', '二', '三', '四', '五', '六'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
export const weekday = day => WEEK[en ? 'en' : 'zh'][new Date(`${day}T12:00:00Z`).getUTCDay()];
// 10月27日 週二 · Tue 27 Oct; with `year`, 2026年10月27日.
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function dayLabel(day, { year = false, week = true } = {}) {
  const [y, m, d] = day.split('-').map(Number);
  if (en) return `${week ? `${weekday(day)} ` : ''}${d} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`;
  return `${year ? `${y}年` : ''}${m}月${d}日${week ? ` 週${weekday(day)}` : ''}`;
}
export const monthLabel = (ym, { year = true } = {}) => {
  const [y, m] = ym.split('-').map(Number);
  return en ? `${MONTHS[m - 1]}${year ? ` ${y}` : ''}` : `${year ? `${y}年` : ''}${m}月`;
};

// Accounts, by kind's order then their own.
export const KINDS = {
  cash: { zh: '現金', en: 'Cash', icon: 'coin', color: '#0e9a3f' },
  bank: { zh: '銀行帳戶', en: 'Bank accounts', icon: 'bank', color: '#1881e1' },
  ticket: { zh: '儲值卡', en: 'Stored-value cards', icon: 'ticket', color: '#058eaf' },
  wallet: { zh: '電子支付', en: 'E-wallets', icon: 'phone', color: '#9f5dcb' },
  credit: { zh: '信用卡', en: 'Credit cards', icon: 'card', color: '#ee7a1f' },
  other: { zh: '其他', en: 'Other', icon: 'wallet', color: '#8e8e93' }
};
export const kindName = k => (en ? KINDS[k]?.en : KINDS[k]?.zh) || k;
export const acct = id => {
  const a = state.books.accts[id];
  return a && !a.del ? a : null;
};
export const acctName = id => acct(id)?.name || W('已刪除的帳戶', 'Removed account');
export const card = id => {
  const c = state.books.cards[id];
  return c && !c.del ? c : null;
};
export const allAccounts = () => accounts(state.books);
// The ones in use (not put away: 封存).
export const openAccounts = () => allAccounts().filter(a => !a.closed);
export const cardsOf = id => live(state.books.cards).filter(c => c.acct === id);
// The logo of an account (its brand's), else ''.
export const logoFor = a => (a?.brand && brandOf(a.brand) ? logoOf(a.brand) : '');

// How an entry was paid: the card's name with its account, or the account's.
export function payLabel(e) {
  if (e.k === 'move') return `${acctName(e.a)} → ${acctName(e.to)}`;
  const c = e.via && card(e.via);
  // (Short, for a row's line: a card with its last digits says which by itself;
  // Apple Pay and the like need the account they're on. A part paid another
  // way after a +: LINE Pay + NT$59, the points' part.)
  const also = e.k === 'out' && Array.isArray(e.also) ? e.also.filter(p => p?.a && p.amt > 0) : [];
  return (c ? (c.last4 ? `${c.name} •${c.last4}` : `${acctName(e.a)} ${c.name}`) : acctName(e.a)) + also.map(p => ` + ${money(p.amt)}`).join('');
}

// ---- Wide screens (Jay 2026-10-31: every screen, either way up) ----
// A tab's sections where the tab puts them, on the kit's board (Jay 2026-12-29:
// cut by height they changed places and left holes), a phone on its side too.
// False on a phone upright: the sections in order.
export function onBoard(box, cols3, cols2, phone, cls = 'mn-board') {
  const fit = orbitKit.screenFit();
  if (!kitUI.board || !fit.wide || !(fit.float || fit.side)) return false;
  let el = box.querySelector(':scope > .q-board');
  if (!el || box.children.length > 1) box.replaceChildren((el = h('div', { class: `q-board ${cls}` })));
  kitUI.board({ phone: phone.filter(Boolean), cols3, cols2 }, el);
  return true;
}
// How many columns a tab's page has room for: 1 on a phone upright, 2 on a
// phone on its side or a tablet, 3 on a computer (the kit's screenFit marks).
export function columnsHere() {
  const fit = orbitKit.screenFit();
  return fit.w3 ? 3 : fit.wide ? 2 : 1;
}
