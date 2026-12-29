// 工具: everything that isn't the books themselves. The tab's hero is the
// three ways in that fill an entry for you: 拍照記帳 (any receipt, bill or
// screenshot into an entry: views/photo.mjs; Jay 2026-10-31, in place of the
// 發票 tools), 用說的記帳 (Jay 11-10: plain lines, read by the phone itself)
// and 問我的帳 (Jay 11-10: the phone adds up, AI answers). Then the tools as
// tiles, each saying where it stands: the categories, 智慧帶入, 到期提醒, the
// repeats, 調整餘額, 預算 (always here, set or not: Jay 2026-11-21, a row that
// vanished once set confused; 統計 shows it too), the accounts put away
// (when there are any), the books as a file.
import * as kitUI from '#kit/ui.mjs';
import { h, toast, sheet, toggle, tile, segmented, menu, icons as kitIcons } from '#kit/ui.mjs';
import { notifyOn } from '#kit/orbit.mjs';
import { shiftMonth } from '../lib/books.mjs';
import { live } from '../lib/books.mjs';
import { catList, catName, subOf, catOf, glyph, guessCats } from '../lib/cats.mjs';
import { reminders, soonWords, LOG_AT } from '../lib/renew.mjs';
import { guessScore, guessReplay } from '../lib/guess.mjs';
import { openRenewals } from './renew.mjs';
import { state, W, lang, today, acctName, card, allAccounts, saved, hooks } from '../shell.mjs';
import { payOptions, lastPay } from './entry.mjs';
import { payPic } from './pics.mjs';
import { snap } from './photo.mjs';
import { openSay } from './say.mjs';
import { openAsk } from './ask.mjs';
import { openCats } from './cat-edit.mjs';
import { openRepeats, openClosed, repeatsOf } from './accounts.mjs';
import { openBudgets } from './stats.mjs';

// The title's line: how many entries this month (DESIGN §1.2: facts only).
export function toolsLine() {
  const ym = today().slice(0, 7);
  const n = live(state.books.entries).filter(e => e.d?.startsWith(ym)).length;
  return n ? W(`這個月記了 ${n} 筆`, `${n} ${n === 1 ? 'entry' : 'entries'} this month`) : '';
}

export function renderTools(box) {
  const ai = glyph(kitIcons.ai ? 'ai' : 'spark');
  // Each way in: a big tile on Money's card (the kit's heroWays), its mark on gold (money.css),
  // a word or two of what it takes where the tile has room. (ai: shown locked with no Orbit AI on
  // the account, a tap says why: kit aiLock. 用說的 needs none.) An older kit, for its first
  // week: the same as rows.
  const items = [
    { icon: glyph('camera'), name: W('拍照記帳', 'Photo'), line: W('收據、帳單、截圖', 'Receipts, bills'), ai: true, data: { way: 'snap' }, onTap: () => snap() },
    { icon: ai, name: W('用說的', 'Say it'), line: W('「午餐 120」', '“lunch 120”'), data: { way: 'say' }, onTap: () => openSay() },
    { icon: glyph('chat'), name: W('問我的帳', 'Ask'), line: W('「吃飯花多少？」', '“Food this month?”'), ai: true, data: { way: 'ask' }, onTap: () => openAsk() }
  ];
  const label = W('記帳的三種方式', 'Three ways to log');
  const ways =
    kitUI.heroWays?.(items, { label, cls: 'mn-ways' }) ||
    (() => {
      const grid = kitUI.tileGrid(items, { cls: 'mn-ways' });
      items.forEach((it, i) => it.ai && grid.children[i]?.setAttribute('data-ai-tap', ''));
      return grid;
    })();

  const reps = repeatsOf();
  const closed = allAccounts().filter(a => a.closed);
  const budgets = live(state.books.budgets).length;
  const cats = catList('out').length + catList('in').length;
  const next = reminders(state.books, today())[0];
  const score = guessRate(state.books);
  // (Nothing set says so: an example there read as if it were set, Jay 2026-10-27.)
  const none = W('尚未設定', 'None yet');
  const tools = [
    { data: { tool: 'cats' }, icon: glyph('grid'), color: '#34c759', name: W('分類', 'Categories'), line: W(`${cats} 個`, `${cats}`), onTap: () => openCats() },
    // (How often 記一筆's guesses were right, once there are a few.)
    { data: { tool: 'guess' }, icon: ai, color: '#5856d6', name: W('智慧帶入', 'Smart fill'), line: score.of >= 10 ? W(`猜中 ${pct(score.what, score.of)}`, `${pct(score.what, score.of)} right`) : W('先選好分類和付款', 'Your usual picks'), onTap: () => openGuessing() },
    // (TPASS, subscriptions, memberships: the soonest one.)
    { data: { tool: 'renew' }, icon: glyph('bell'), color: '#ff9500', name: W('到期提醒', 'Reminders'), line: next?.due ? `${next.r.name} ${W(...soonWords(next.left))}` : none, onTap: () => openRenewals() },
    { data: { tool: 'repeats' }, icon: glyph('repeat'), color: '#30b0c7', name: W('固定收支', 'Repeats'), line: reps.length ? W(`${reps.length} 個`, `${reps.length}`) : none, onTap: () => openRepeats() },
    // (Jay 12-28 "a lot of one option settings": the daily reminder and what a fix down is, as choices: openSettings.)
    { data: { tool: 'settings' }, icon: glyph('sliders'), color: '#8e8e93', name: W('設定', 'Settings'), line: settingsLine(), onTap: () => openSettings() },
    { data: { tool: 'budget' }, icon: glyph('target'), color: '#ff3b30', name: W('預算', 'Budget'), line: budgets ? W(`${budgets} 個`, `${budgets}`) : none, onTap: () => openBudgets() },
    closed.length ? { data: { tool: 'closed' }, icon: glyph('lock'), color: '#636366', name: W('已封存', 'Put away'), line: W(`${closed.length} 個帳戶`, `${closed.length} accounts`), onTap: () => openClosed() } : null,
    { data: { tool: 'export' }, icon: glyph('share'), color: '#0088ff', name: W('匯出', 'Export'), line: W('選期間，存成 CSV', 'Pick dates, as CSV'), onTap: () => openExport() }
  ].filter(Boolean);
  // (The kit's tiles: two across on a phone, three or four with room. An older
  // kit, for its first week: the same tools as rows.)
  const grid =
    kitUI.tileGrid?.(tools, { cls: 'mn-tools' }) ||
    h('div', { class: 'q-rowcard' }, tools.map(t => h('button', { class: 'q-ritem chevron', type: 'button', onclick: t.onTap }, [tile(t.icon, t.color), h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: t.name }), h('small', { text: t.line })])])));
  box.replaceChildren(ways, h('section', { class: 'q-section' }, [h('div', { class: 'q-section-head' }, [h('h2', { text: W('帳本', 'Your books') })]), grid]));
}

const pct = (n, of) => `${Math.round((n / of) * 100)}%`;
// How often 記一筆's guesses are right: the last 50 guessed the way it guesses
// now, and until there are 10 of those, the same guesses replayed on what's
// been logged (so a change to the guessing shows at once). Kept for the books as they are.
let rated = { key: '', r: null };
function guessRate(b) {
  const key = `${b.st}|${Object.keys(b.entries).length}`;
  if (rated.key === key) return rated.r;
  const kept = guessScore(b);
  const replayed = kept.of < 10 ? guessReplay(b, guessCats) : null;
  rated = { key, r: replayed?.of >= 10 ? { ...replayed, replayed: true } : kept };
  return rated.r;
}

// Saved at once: the books' options, synced like the rest.
const setOpt = patch => {
  const b = state.books;
  b.opt = { ...b.opt, ...patch };
  b.st = Math.round(Date.now() / 1000);
  saved();
};
// A titled group of choices in a sheet: its name, the control, a line under it.
const group = (title, control, note = null) => h('section', { class: 'mn-set' }, [h('h3', { class: 'mn-set-title', text: title }), control, note]);

// The tile's line: the daily reminder, on or off.
function settingsLine() {
  const at = state.books.opt?.logAt;
  return at ? W(`每天 ${at} 提醒記帳`, `Reminder at ${at}`) : W('記帳提醒：關', 'Reminder: off');
}

// 設定 (Jay 12-28: "a lot of one option settings, look at other apps, make it
// better"). Each was a sheet with one switch; now the choices people expect
// from a budgeting app (MOZE, CWMoney, Money Manager), each with every
// option in view:
// - 每天提醒記帳: off or a time; none the day anything's been logged (app.mjs plan, lib/renew.mjs logTimes).
// - 餘額調低時 (Jay 11-26): asked each time, always spending, or only the balance (accounts.mjs fixBalance).
function openSettings() {
  const b = state.books;
  const logNote = h('p', { class: 'mn-hint' });
  const paintLog = at => (logNote.textContent = at ? W(`每天 ${at} 沒記帳才提醒；當天記過就不吵你。`, `At ${at}, only on a day nothing's been logged.`) : W('不提醒。', 'No reminder.'));
  const log = segmented([{ id: '', label: W('關', 'Off') }, ...LOG_AT.map(t => ({ id: t, label: t }))], {
    value: LOG_AT.includes(b.opt?.logAt) ? b.opt.logAt : '',
    label: W('每天提醒記帳', 'Daily reminder'),
    onChange: async at => {
      setOpt({ logAt: at });
      paintLog(at);
      // (Notices not allowed on this phone yet: asked now, from the choice.)
      if (at && !notifyOn() && !(await hooks.notices?.())) toast(W('手機沒有允許通知，提醒不會跳出來', 'Notices aren’t allowed on this phone'), { tone: 'bad' });
    }
  });
  paintLog(b.opt?.logAt || '');
  const adjNote = h('p', { class: 'mn-hint' });
  const paintAdj = v => (adjNote.textContent = v === 'always' ? W('調低的差額算進當月支出，分類「調整餘額」，以前的調整也一起算。', 'The gap counts as that month’s spending, as 「Balance fix」, earlier fixes too.') : v === 'never' ? W('只改帳戶餘額，不算支出，也不再問。', 'Only the balance changes; never spending, never asked.') : W('每次餘額調低時，問你這筆要不要算支出。', 'Asked each time a balance is fixed lower.'));
  const m = b.opt?.adjSpend;
  const adj = segmented([{ id: 'ask', label: W('每次問', 'Ask') }, { id: 'always', label: W('算支出', 'Spending') }, { id: 'never', label: W('只改餘額', 'Balance') }], {
    value: m === 'always' || m === 'never' ? m : 'ask',
    label: W('餘額調低時', 'When a balance is fixed lower'),
    onChange: v => (setOpt({ adjSpend: v }), paintAdj(v))
  });
  paintAdj(m);
  sheet({
    title: W('設定', 'Settings'),
    cls: 'mn-set-sheet',
    body: [
      group(W('每天提醒記帳', 'Daily reminder'), log, logNote),
      group(W('餘額調低時', 'When a balance is fixed lower'), adj, h('div', {}, [adjNote, h('p', { class: 'mn-hint', text: W('餘額比帳本少，多半是忘了記的花費。調高的差額不算收入。', 'A balance lower than the books is usually spending you didn’t log. A fix up is never income.') })]))
    ]
  });
}

// 智慧帶入 (Jay 2026-10-30): what 記一筆 guesses from, how often it's been
// right lately, and whether it may use where the phone is (off until turned
// on: the browser asks once; a place is kept to about 100 m, in the books only).
function openGuessing() {
  const b = state.books;
  // (Few live guesses yet: the same guesses replayed on what's been logged, so there's a number from day one.)
  const r = guessRate(b);
  const geo = toggle({
    checked: Boolean(b.opt?.geo),
    label: W('用所在位置', 'Use where I am'),
    onChange: on => {
      b.opt = { ...b.opt, geo: on ? 1 : 0 };
      b.st = Math.round(Date.now() / 1000);
      saved();
      // (Asked now, so the question comes from the switch, not later in 記一筆.)
      const refused = () => toast(W('手機沒有允許位置，可在設定裡打開', 'Location isn’t allowed on this phone'), { tone: 'bad' });
      // (測試工具: as if the phone refused, testing.mjs.)
      if (on && globalThis.ORBIT_TEST?.flags?.moneyGeoDenied) refused();
      else if (on) navigator.geolocation?.getCurrentPosition(() => {}, refused, { maximumAge: 300_000, timeout: 15_000 });
    }
  });
  const row = (label, n) => h('div', { class: 'q-ritem mn-row' }, [h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: label })]), h('span', { class: 'q-ritem-value num', text: `${n} / ${r.of}` })]);
  // 付款方式 (Jay 12-28, other apps' 預設帳戶): guessed from habit, the last one used, or always one.
  const fixedRow = h('button', { class: 'q-ritem chevron mn-row mn-fixed-pay', type: 'button', onclick: () => pickFixed(fixedRow) });
  const fixedCard = h('div', { class: 'q-rowcard' }, [fixedRow]);
  const paintFixed = () => {
    const p = b.opt?.payFixed && payOptions({ all: true }).find(o => o.a === b.opt.payFixed.a && o.via === (b.opt.payFixed.via || ''));
    fixedCard.hidden = b.opt?.payMode !== 'fixed';
    fixedRow.replaceChildren(p ? payPic(p.a, p.via, 28) : h('span'), h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: p ? p.label : W('選一個付款方式', 'Pick a way to pay') })]));
  };
  const pickFixed = anchor => menu(anchor, payOptions().map(o => ({ label: o.label, lead: payPic(o.a, o.via, 28), icon: o.a === b.opt?.payFixed?.a && o.via === (b.opt?.payFixed?.via || '') ? '✓' : '', onClick: () => (setOpt({ payFixed: { a: o.a, via: o.via } }), paintFixed()) })));
  const payNote = h('p', { class: 'mn-hint' });
  const paintPay = v => (payNote.textContent = v === 'last' ? W('每次帶入上一筆用的付款方式。', 'The way the last entry was paid.') : v === 'fixed' ? W('每次都帶入這個；分類自己設的付款方式還是優先。', 'Always this one; a category’s own way to pay still comes first.') : W('照你這個時間、這種東西常用的付款方式猜。', 'Guessed from how you usually pay for it at this time.'));
  const payMode = ['last', 'fixed'].includes(b.opt?.payMode) ? b.opt.payMode : 'guess';
  const pays = segmented([{ id: 'guess', label: W('照習慣猜', 'Guess') }, { id: 'last', label: W('上次用的', 'Last used') }, { id: 'fixed', label: W('固定一個', 'Always one') }], {
    value: payMode,
    label: W('付款方式', 'Way to pay'),
    onChange: v => {
      // (固定一個 with none picked yet: the one used last, changeable under it.)
      setOpt({ payMode: v, ...(v === 'fixed' && !b.opt?.payFixed ? { payFixed: (({ a, via }) => ({ a, via }))(lastPay() || { a: 'cash', via: '' }) } : {}) });
      paintPay(v);
      paintFixed();
    }
  });
  paintPay(payMode);
  paintFixed();
  const usualSw = toggle({ checked: b.opt?.usual !== 0, label: W('常用金額', 'Usual amounts'), onChange: on => setOpt({ usual: on ? 1 : 0 }) });
  sheet({
    title: W('智慧帶入', 'Smart fill'),
    cls: 'mn-guess-sheet mn-set-sheet',
    body: [
      h('p', { class: 'mn-hint', text: W('記一筆時先幫你選好分類、細項和付款方式，照你常在這個時間、這種日子、這個地方記的。', 'Category, sub and way to pay picked for you in 記一筆, from what you usually log at this time, day and place.') }),
      group(W('付款方式', 'Way to pay'), pays, h('div', { class: 'mn-set-under' }, [fixedCard, payNote])),
      h('section', { class: 'mn-set' }, [
        h('div', { class: 'mn-switch-row' }, [h('span', {}, [h('b', { text: W('常用金額', 'Usual amounts') }), h('small', { text: W('金額下面列出這類常記的金額，點一下就填', 'The amounts you often log for it, a tap fills one') })]), usualSw]),
        h('div', { class: 'mn-switch-row' }, [h('span', {}, [h('b', { text: W('用所在位置', 'Use where I am') }), h('small', { text: W('只記到約 100 公尺，存在你自己的帳本裡', 'Kept to about 100 m, only in your own books') })]), geo])
      ]),
      r.of >= 1 ? h('div', { class: 'q-section-head q-list-head' }, [h('h2', { text: r.replayed ? W(`用你記過的 ${r.of} 筆重猜`, `Replayed on your last ${r.of}`) : W(`最近 ${r.of} 筆猜中`, `Right in the last ${r.of}`) })]) : null,
      r.of >= 1 ? h('div', { class: 'q-rowcard' }, [row(W('分類', 'Category'), r.what), row(W('付款方式', 'Way to pay'), r.pay), row(W('金額', 'Amount'), r.amt), ...(r.chips != null ? [row(W('金額在常用裡', 'Amount in Usual'), r.chips)] : [])]) : null
    ]
  });
}

// 匯出 (Jay 12-28: it was the whole book, no choice): which dates and which
// kind, how many entries that is, then the file.
function openExport() {
  const t = today();
  const ym = t.slice(0, 7);
  const last = shiftMonth(ym, -1);
  const RANGES = [
    { id: 'month', label: W('這個月', 'This month'), from: `${ym}-01`, to: t },
    { id: 'last', label: W('上個月', 'Last month'), from: `${last}-01`, to: `${last}-31` },
    { id: 'year', label: W('今年', 'This year'), from: `${t.slice(0, 4)}-01-01`, to: t },
    { id: 'all', label: W('全部', 'All'), from: '', to: '' }
  ];
  const KINDS_ = [
    { id: 'all', label: W('全部', 'All') },
    { id: 'out', label: W('支出', 'Spending') },
    { id: 'in', label: W('收入', 'Income') }
  ];
  let range = 'all';
  let kind = 'all';
  const go = h('button', { class: 'q-btn primary block mn-export-go', type: 'button', onclick: () => (exportCsv(pick()), s.close()) });
  const pick = () => {
    const r = RANGES.find(x => x.id === range);
    return live(state.books.entries).filter(e => (!r.from || e.d >= r.from) && (!r.to || e.d <= r.to) && (kind === 'all' || e.k === kind || (kind === 'out' && e.k === 'back')));
  };
  const paint = () => {
    const n = pick().length;
    go.textContent = n ? W(`匯出 ${n} 筆`, `Export ${n}`) : W('這段期間沒有紀錄', 'Nothing in these dates');
    go.disabled = !n;
  };
  const s = sheet({
    title: W('匯出', 'Export'),
    cls: 'mn-set-sheet',
    body: [
      group(W('期間', 'Dates'), segmented(RANGES, { value: range, label: W('期間', 'Dates'), onChange: v => ((range = v), paint()) })),
      group(W('種類', 'Kind'), segmented(KINDS_, { value: kind, label: W('種類', 'Kind'), onChange: v => ((kind = v), paint()) }), h('p', { class: 'mn-hint', text: W('存成 CSV，Numbers、Excel、Google 試算表都能開。', 'A CSV file: opens in Numbers, Excel or Google Sheets.') }))
    ],
    foot: h('div', { class: 'q-sheet-foot' }, [go])
  });
  paint();
}

// The books as a spreadsheet: every entry, oldest first (shared on a phone, saved elsewhere).
async function exportCsv(list = live(state.books.entries)) {
  const KIND = { out: W('支出', 'Spend'), in: W('收入', 'Income'), move: W('轉帳', 'Transfer'), adj: W('調整餘額', 'Balance fix'), back: W('退款', 'Refund') };
  const kindOf = e => (e.k === 'back' && e.why === 'friend' ? W(`${e.who || '朋友'}分攤`, `${e.who || 'Friend'}’s share`) : KIND[e.k] || e.k);
  // (Another way a spend was paid: 「LINE Points 50」.)
  const also = e => (Array.isArray(e.also) ? e.also.map(p => `${acctName(p.a)} ${p.amt}`).join(' ') : '');
  // (A cell of words that starts like a formula, a note 「=…」 or 「-5折」 or a
  // store's name from a photo, is kept as words: Excel and Numbers would run
  // it. Line breaks of either kind are quoted.)
  const q = v => {
    let s = String(v ?? '');
    if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = list
    .slice()
    .sort((a, b) => a.d.localeCompare(b.d) || (a.t || 0) - (b.t || 0))
    .map(e => [e.d, kindOf(e), e.k === 'out' || e.k === 'in' || e.k === 'back' ? catName(catOf(e.cat), lang) : '', subOf(e.sub) ? catName(subOf(e.sub), lang) : '', e.k === 'out' ? -e.amt : e.amt, e.k === 'back' && e.wait ? W('還沒給', 'Not yet') : acctName(e.a), e.k === 'move' ? acctName(e.to) : card(e.via)?.name || '', e.fee ? -e.fee : '', also(e), e.note || '', e.inv?.no || '']);
  const head = W('日期,種類,分類,細項,金額,帳戶,轉入／付款方式,手續費,另付,備註,發票號碼', 'Date,Kind,Category,Sub,Amount,Account,To / paid with,Fee,Also paid with,Note,Invoice');
  const text = `﻿${[head, ...rows.map(r => r.map(q).join(','))].join('\n')}\n`;
  const name = `orbit-money-${today()}.csv`;
  const file = new File([text], name, { type: 'text/csv' });
  try {
    if (navigator.canShare?.({ files: [file] })) return await navigator.share({ files: [file], title: name });
  } catch (e) {
    if (e?.name === 'AbortError') return;
  }
  const a = h('a', { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  toast(W(`匯出 ${rows.length} 筆`, `${rows.length} entries exported`));
}
