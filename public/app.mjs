// Orbit Money: the person's own books. Four tabs: 月曆 (each day's spending
// on a month, the day's entries), 帳戶 (cash, banks, 悠遊卡, e-wallets and
// credit cards, with the cards on them; what's counted in the 總資產),
// 統計 (where it went: by category, by day, against the budgets; 問我的帳 on
// top) and 工具 (拍照記帳, 用說的記帳 and 問我的帳 as its hero; the categories,
// the repeats, the accounts put away, the books as a file).
//
// This file starts the app, saves and opens tabs; the screens are views/*.mjs,
// the books lib/*.mjs. Nothing here is Orbit's money: the books are the app's
// own payload on the Orbit Pass (`money`), kept on the phone too, merged with
// the Pass's copy before anything is written (the kit's pass-sync.mjs).
import * as kitUI from '#kit/ui.mjs';
import { passSync } from '#kit/pass-sync.mjs';
import * as orbitKit from '#kit/orbit.mjs';
import { deviceCopy } from '#kit/device-copy.mjs';
import { orbitSession, tabBar, topActions, installGate, watchUpdates, keepOffline, storedAccount, cachedPayload, schedulePush, setNotifyOn, enablePush } from '#kit/orbit.mjs';
import { decodeBooks, encodeBooks, mergeBooks, runRepeats, put } from './lib/books.mjs';
import { state, hooks, lang, W, today, dayLabel } from './shell.mjs';
import { useBooksCats, needsUpgrade } from './lib/cats.mjs';
import { reminders, remindTimes, tpassReminder, logTimes } from './lib/renew.mjs';
import { renderCal } from './views/calendar.mjs';
import { renderAccts, accountsLine } from './views/accounts.mjs';
import { renderStats, statsLine } from './views/stats.mjs';
import { renderTools, toolsLine } from './views/tools.mjs';
import { openEntry } from './views/entry.mjs';
import { openRecat, recatDue } from './views/recat.mjs';
import './testing.mjs';

document.documentElement.lang = lang === 'en' ? 'en' : 'zh-Hant';
const $ = id => document.getElementById(id);
const TABS = ['cal', 'accts', 'stats', 'tools'];
const VIEWS = { cal: renderCal, accts: renderAccts, stats: renderStats, tools: renderTools };
const TITLES = { cal: W('月曆', 'Calendar'), accts: W('帳戶', 'Accounts'), stats: W('統計', 'Stats'), tools: W('工具', 'Tools') };
// Each title's one line of facts (月曆 has none: its hero heads the page).
const LINES = { accts: accountsLine, stats: statsLine, tools: toolsLine };
const VERSION = document.querySelector('meta[name="build-version"]')?.content || 'dev';

const q = orbitSession('money', { lang });

// ---- Saving -----------------------------------------------------------------------

// What the books looked like when each tab was drawn (render): going back to
// a tab that hasn't changed since shows it as it was, not drawn again (a tab
// switch was 100–180 ms of layout on a phone).
let stamp = 1;
const absorb = theirs => (state.books = mergeBooks(state.books, theirs));
const local = deviceCopy('orbit-money.books.v1', storedAccount);
const keepLocal = () => local.keep(() => encodeBooks(state.books));
const localCopy = local.read;
const pass = passSync(q, {
  decode: decodeBooks,
  encode: () => encodeBooks(state.books),
  apply: theirs => {
    stamp++;
    absorb(theirs);
    keepLocal();
    quietRefresh();
    // (A copy from a phone still on an old set: its records moved too.)
    upgrade().then(moved => moved && hooks.changed());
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
// reminder at the times it's set to (工具 › 到期提醒, lib/renew.mjs remindTimes).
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
  // 每天提醒記帳 (工具 › 設定, kind 'log'): none the day something's been logged, planned again at every change.
  const log = logTimes(state.books, today(), state.books.opt?.logAt, now).map(({ day, at }) => ({
    at,
    title: W('今天記帳了嗎？', 'Logged today?'),
    body: W('今天還沒記任何一筆，趁還記得記下來。', 'Nothing logged today yet. Add it while you remember.'),
    tag: `log:${day}`,
    kind: 'log',
    hash: 'cal'
  }));
  schedulePush(q, [...items, ...log].filter(x => x.at > now));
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
  if (tpassReminder(b)) changed = true;
  return changed;
}
// Books from before a change in what entries mean, brought up to date: the
// moves load only for them (lib/upgrade.mjs). Offline before it was ever
// loaded: tried again on the next opening or copy, nothing changed meanwhile.
async function upgrade() {
  if (!needsUpgrade(state.books)) return false;
  try {
    const { upgradeAll } = await import('./lib/upgrade.mjs');
    if (!upgradeAll(state.books)) return false;
    useBooksCats(state.books);
    return true;
  } catch {
    return false;
  }
}
// 早餐, 午餐 and 晚餐 apart again: read from a Pass copy from before the twelve (lib/upgrade.mjs mealsBack).
async function mealsBack() {
  if (!needsUpgrade(state.books)) return;
  try {
    const { mealsBack: back } = await import('./lib/upgrade.mjs');
    if (await back(state.books, { q, signedIn: Boolean(storedAccount()) })) hooks.changed();
  } catch {}
}

// ---- Drawing ----------------------------------------------------------------------

function render({ ifChanged = false } = {}) {
  const box = $(`panel-${state.tab}`);
  if (!box) return;
  if (ifChanged && box.dataset.drawn === String(stamp)) return;
  box.dataset.drawn = String(stamp);
  useBooksCats(state.books);
  VIEWS[state.tab](box);
  if (state.tab === TABS[0]) return;
  const title = kitUI.navTitle(TITLES[state.tab], { line: LINES[state.tab]?.() || '' });
  if (state.tab === 'stats') title.classList.add('q-slim');
  box.prepend(title);
}
const TAB_ICONS = { cal: 'calendar', accts: 'wallet', stats: 'chart', tools: 'grid' };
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
    await upgrade();
    settle();
    show();
  }
  const first = await starting;
  await pass.first(first, { local: Boolean(mine) });
  for (const item of first?.inbox || []) absorb(await decodeBooks(item.payload));
  const moved = await upgrade();
  if (settle() || moved || first?.inbox?.length) pass.changed();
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

if (!gated) boot();

// The address: a tab (#stats).
function openFromHash(start = false) {
  const hash = decodeURIComponent(location.hash.slice(1));
  const tab = TABS.includes(hash) ? hash : start ? 'cal' : null;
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
  const key = `${fit.w3}${fit.wide}${fit.side}`;
  if (key === fitNow) return;
  fitNow = key;
  stamp++;
  if (state.loaded) render();
});

keepOffline();
