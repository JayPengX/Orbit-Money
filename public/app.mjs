// Orbit Money: the person's own books. Four tabs: 月曆 (each day's spending
// on a month, the day's entries), 帳戶 (cash, banks, 悠遊卡, e-wallets and
// credit cards, with the cards on them; what's counted in the 總資產),
// 統計 (where it went: by category, by day, against the budgets)
// and 更多 (拍照記帳: any receipt or screenshot into an entry; the categories,
// the repeats, the accounts put away, the books as a file).
//
// This file starts the app, saves and opens tabs; the screens are views/*.mjs,
// the books lib/*.mjs. Nothing here is Orbit's money: the books are the app's
// own payload on the Orbit Pass (`money`), kept on the phone too, merged with
// the Pass's copy before anything is written (the kit's pass-sync.mjs).
import * as kitUI from '#kit/ui.mjs';
import { passSync } from '#kit/pass-sync.mjs';
import * as orbitKit from '#kit/orbit.mjs';
import { orbitSession, tabBar, topActions, installGate, watchUpdates, keepOffline, storedAccount, cachedPayload, schedulePush, setNotifyOn, enablePush } from '#kit/orbit.mjs';
import { decodeBooks, encodeBooks, mergeBooks, runRepeats, upgradeBooks, put } from './lib/books.mjs';
import { state, hooks, lang, W, today, dayLabel } from './shell.mjs';
import { useBooksCats, upgradeCats, needsMeals, splitMeals } from './lib/cats.mjs';
import { reminders, remindTimes, upgradeRenew } from './lib/renew.mjs';
import { renderCal } from './views/calendar.mjs';
import { renderAccts } from './views/accounts.mjs';
import { renderStats } from './views/stats.mjs';
import { renderMore } from './views/more.mjs';
import { openEntry } from './views/entry.mjs';
import { openRecat, recatDue } from './views/recat.mjs';
import './testing.mjs';

document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
const $ = id => document.getElementById(id);
const TABS = ['cal', 'accts', 'stats', 'more'];
const VIEWS = { cal: renderCal, accts: renderAccts, stats: renderStats, more: renderMore };
const TITLES = { cal: W('月曆', 'Calendar'), accts: W('帳戶', 'Accounts'), stats: W('統計', 'Stats'), more: W('更多', 'More') };
const VERSION = document.querySelector('meta[name="build-version"]')?.content || 'dev';

const q = orbitSession('money', { lang });

// ---- Saving -----------------------------------------------------------------------

// What the books looked like when each tab was drawn (render): going back to
// a tab that hasn't changed since shows it as it was, not drawn again (a tab
// switch was 100–180 ms of layout on a phone).
let stamp = 1;
const absorb = theirs => (state.books = mergeBooks(state.books, theirs));
const LOCAL_KEY = 'orbit-money.books.v1';
async function keepLocal() {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ account: storedAccount(), payload: await encodeBooks(state.books) }));
  } catch {}
}
function localCopy() {
  try {
    const kept = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null');
    return kept && kept.account === storedAccount() ? kept.payload : null;
  } catch {
    return null;
  }
}
const pass = passSync(q, {
  decode: decodeBooks,
  encode: () => encodeBooks(state.books),
  apply: theirs => {
    stamp++;
    absorb(theirs);
    keepLocal();
    quietRefresh();
  }
});
let timer = 0;
function sync({ soon = false } = {}) {
  clearTimeout(timer);
  if (soon) return (timer = setTimeout(() => sync(), 1500));
  if (!state.loaded) return Promise.resolve();
  return pass.sync();
}
document.addEventListener('visibilitychange', () => document.visibilityState === 'hidden' && sync());
hooks.changed = () => (stamp++, pass.changed(), keepLocal(), sync({ soon: true }), render(), plan());

// 到期提醒 as phone notices (kind 'renew', its switch in the Pass sheet): each
// reminder at the times it's set to (更多 › 到期提醒, lib/renew.mjs remindTimes).
function plan() {
  const now = Date.now();
  const items = reminders(state.books, today())
    .filter(x => x.left != null && x.left >= 0)
    .flatMap(x => {
      const { r, due } = x;
      const day = dayLabel(due, { week: false });
      return remindTimes(r, x).map(({ n, at }) => ({
        at,
        title: r.roll ? W(n ? `${r.name} ${n === 1 ? '明天' : `${n} 天後`}續訂` : `${r.name} 今天續訂`, n ? `${r.name} renews in ${n} day${n === 1 ? '' : 's'}` : `${r.name} renews today`) : W(n ? `${r.name} ${n === 1 ? '明天' : `${n} 天後`}到期` : `${r.name} 今天到期`, n ? `${r.name} ends in ${n} day${n === 1 ? '' : 's'}` : `${r.name} ends today`),
        body: r.roll ? W(`${day}會自動扣款。`, `Charged on ${day}.`) : W(n ? `${day}是最後一天，記得續。` : '今天是最後一天。', n ? `${day} is its last day.` : 'Today is its last day.'),
        tag: `renew:${r.id}:${due}:${n}`,
        kind: 'renew',
        hash: 'cal'
      }));
    });
  schedulePush(q, items.filter(x => x.at > now));
}
// Notices turned on from the app (月曆's 提醒我): this phone asked, the pass's switch on.
hooks.notices = async () => {
  if (!('Notification' in globalThis) || globalThis.ORBIT_TEST?.flags?.moneyNoticeDenied) return false;
  const p = await Notification.requestPermission().catch(() => 'denied');
  if (p !== 'granted') return false;
  setNotifyOn(true, q);
  await enablePush(q, true);
  plan();
  return true;
};
hooks.render = () => render();

// The first account every book has: cash (one fixed id, so two new phones
// don't each make one), and the repeats due by today.
function settle() {
  const b = state.books;
  let changed = false;
  if (!b.accts.cash) {
    put(b, 'accts', { id: 'cash', name: W('現金', 'Cash'), kind: 'cash', open: 0, inTotal: true, order: 0 }, 1);
    changed = true;
  }
  if (runRepeats(b, today())) changed = true;
  // (Books from before a change in what entries mean, brought up to date.)
  if (upgradeBooks(b) + upgradeCats(b) + upgradeRenew(b)) changed = true;
  return changed;
}

// ---- Drawing ----------------------------------------------------------------------

function render({ ifChanged = false } = {}) {
  const box = $(`panel-${state.tab}`);
  if (!box) return;
  if (ifChanged && box.dataset.drawn === String(stamp)) return;
  box.dataset.drawn = String(stamp);
  useBooksCats(state.books);
  VIEWS[state.tab](box);
  if (state.tab !== TABS[0]) box.prepend(kitUI.navTitle(TITLES[state.tab]));
}
const TAB_ICONS = { cal: 'calendar', accts: 'wallet', stats: 'chart', more: 'grid' };
const tabNav = tabBar({
  tabs: TABS.map(id => ({ id, label: TITLES[id], icon: TAB_ICONS[id] })),
  onSelect: tab => showTab(tab),
  hash: id => `#${id}`,
  // 記一筆: the app's one main thing, its own button beside the tabs, on every tab.
  action: { icon: kitUI.icons.plus, label: W('記一筆', 'Add an entry'), onTap: () => {
    newDay();
    useBooksCats(state.books);
    openEntry({ day: state.tab === 'cal' ? state.day : today() });
  } }
});
function showTab(tab) {
  state.tab = tab;
  tabNav.select(tab);
  render({ ifChanged: true });
}
// A redraw put off under an open sheet or a field (a Pass copy, a new day) is
// done once the last sheet closes or the field is left, saved or not.
let behind = false;
const quietRefresh = () => {
  if (document.querySelector('dialog.q-sheet[open]') || document.activeElement?.tagName === 'INPUT') return void (behind = true);
  behind = false;
  if (state.loaded) render();
};
document.addEventListener('close', () => behind && setTimeout(quietRefresh, 450), true);
document.addEventListener('focusout', () => behind && setTimeout(quietRefresh, 0), true);

window.__fxStarted = true;
const gated = installGate('money', lang);
watchUpdates({ current: VERSION, key: 'orbitMoney', cachePrefix: 'orbit-money-' });
topActions(q);

async function boot() {
  const starting = q.start();
  const mine = await decodeBooks(localCopy() || cachedPayload('money'));
  const show = () => {
    if (!state.loaded) {
      state.loaded = true;
      openFromHash(true);
    } else (stamp++, render());
    kitUI.ready(Promise.resolve());
  };
  if (mine) {
    absorb(mine);
    settle();
    show();
  }
  const first = await starting;
  await pass.first(first, { local: Boolean(mine) });
  for (const item of first?.inbox || []) absorb(await decodeBooks(item.payload));
  if (settle() || first?.inbox?.length) pass.changed();
  keepLocal();
  show();
  // (The first open after the fifteen: what moved, to look over; views/recat.mjs.)
  if (recatDue(state.books)) openRecat(() => render());
  pass.watch();
  plan();
  await sync();
  for (const item of first?.inbox || []) q.dropInbox(item.id).catch(() => {});
  mealsBack();
}

// 早餐, 午餐 and 晚餐 apart again (Jay 2026-11-01, lib/cats.mjs splitMeals):
// what the twelve put under 三餐 goes back to the meal it was logged under,
// read from the books as they stood before the twelve (the Pass keeps past
// versions 30 days). Offline or the Pass not answering: tried again on the
// next opening, nothing changed meanwhile.
const TWELVE_AT = Date.parse('2026-11-01T06:00:00Z');
async function mealsBack() {
  if (!needsMeals(state.books)) return;
  let past = null;
  if (storedAccount()) {
    try {
      const list = await q.past();
      // (No list: the Pass didn't answer as it should; next time, not by the hour.)
      if (!Array.isArray(list?.versions)) return;
      const { versions } = list;
      // The versions since the twelve went out, oldest first: the last one
      // without it is the books just before; else the newest from before.
      const since = versions.filter(v => v.at >= TWELVE_AT).reverse().slice(0, 12);
      for (const v of since) {
        const got = await q.past(v.updated);
        if (typeof got?.payload !== 'string') return;
        const old = await decodeBooks(got.payload);
        if (!old) continue;
        if (old.opt?.cats12) break;
        past = old;
      }
      const before = !past && versions.find(v => v.at < TWELVE_AT);
      if (before) {
        const got = await q.past(before.updated);
        if (typeof got?.payload !== 'string') return;
        past = await decodeBooks(got.payload);
      }
    } catch {
      return;
    }
  }
  if (!needsMeals(state.books)) return;
  if (splitMeals(state.books, past).n) hooks.changed();
}
if (!gated) boot();

// The address: a tab (#stats).
function openFromHash(start = false) {
  const hash = decodeURIComponent(location.hash.slice(1));
  // (#inv: the old 發票 tab's address, now 更多.)
  const tab = TABS.includes(hash) ? hash : hash === 'inv' ? 'more' : start ? 'cal' : null;
  if (tab) showTab(tab);
}
window.addEventListener('hashchange', () => state.loaded && openFromHash());
// A new day while the app stays open: today's repeats, and today moves on.
// (Looked at too the moment the app is back on the screen, and before 記一筆
// opens: a phone asleep overnight runs no timer, and the next morning's
// breakfast, logged within the minute, went under yesterday, 11-18.)
let lastDay = today();
function newDay() {
  if (today() === lastDay) return;
  if (state.day === lastDay) state.day = today();
  if (state.month === lastDay.slice(0, 7)) state.month = today().slice(0, 7);
  // (統計 on today's period moves on with it: on the 1st it still showed last month.)
  if (state.at === lastDay) state.at = today();
  lastDay = today();
  stamp++;
  if (!state.loaded) return;
  if (settle()) hooks.changed();
  else quietRefresh();
}
setInterval(newDay, 60_000);
document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && newDay());
globalThis.addEventListener('pageshow', newDay);
globalThis.addEventListener('focus', newDay);

// A turn of the phone or a window resized: the page laid out again for the
// columns it has room for now (shell.mjs columns, flow).
let fitNow = '';
orbitKit.onScreen(fit => {
  const key = `${fit.w3}${fit.wide}${globalThis.innerHeight > 600}`;
  if (key === fitNow) return;
  fitNow = key;
  stamp++;
  if (state.loaded) render();
});

keepOffline();
