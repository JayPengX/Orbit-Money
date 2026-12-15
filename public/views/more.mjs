// 更多: everything that isn't the books themselves. First 拍照記帳 (any
// receipt, bill or screenshot into an entry: views/photo.mjs; Jay 2026-10-31,
// in place of the 發票 tools), then the tools as rows: the categories, 智慧帶入,
// 到期提醒, the repeats, 預算 (always here, set or not: Jay 2026-11-21, a row
// that vanished once set confused; 統計 shows it too), the accounts put away (when there are any), the books as a file.
import { h, toast, sheet, toggle, tile, icons as kitIcons } from '#kit/ui.mjs';
import { live } from '../lib/books.mjs';
import { catList, catName, subOf, catOf, glyph, guessCats } from '../lib/cats.mjs';
import { reminders, soonWords } from '../lib/renew.mjs';
import { evenRows } from '../lib/columns.mjs';
import { guessScore, guessReplay } from '../lib/guess.mjs';
import { openRenewals } from './renew.mjs';
import { state, W, lang, today, acctName, card, allAccounts, saved, columnsHere } from '../shell.mjs';
import { snap } from './photo.mjs';
import { openSay } from './say.mjs';
import { openAsk } from './ask.mjs';
import { openCats } from './cat-edit.mjs';
import { openRepeats, openClosed, repeatsOf } from './accounts.mjs';
import { openBudgets } from './stats.mjs';

export function renderMore(box) {
  // 拍照記帳 first, as a row of its own with what it reads (Jay 10-31: the
  // gold button with a caption under it floated; "ugly").
  const snapRow = h('button', { class: 'q-ritem chevron mn-tool mn-snaprow', type: 'button', 'data-ai-tap': '', onclick: () => snap() }, [
    tile(glyph('camera'), 'var(--q-accent)'),
    h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('拍照記帳', 'Add from a photo') }), h('small', { text: W('收據、帳單、截圖，AI 幫你填好', 'AI reads receipts and bills') })])
  ]);
  // 用說的記帳 beside it (Jay 11-10): type or dictate, the phone reads plain lines itself.
  const sayRow = h('button', { class: 'q-ritem chevron mn-tool mn-snaprow', type: 'button', onclick: () => openSay() }, [
    tile(glyph(kitIcons.ai ? 'ai' : 'spark'), '#5856d6'),
    h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('用說的記帳', 'Say what you spent') }), h('small', { text: W('打一句「午餐 120 捷運 30」就記好', 'Type “lunch 120, bus 30” and it’s logged') })])
  ]);
  // 問我的帳 (Jay 11-10): ask about your own books; the phone adds up, AI answers.
  // (data-ai-tap: shown locked with no Orbit AI on the account, a tap says why: kit aiLock.)
  const askRow = h('button', { class: 'q-ritem chevron mn-tool mn-snaprow', type: 'button', 'data-ai-tap': '', onclick: () => openAsk() }, [
    tile(glyph('chat'), '#5856d6'),
    h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('問我的帳', 'Ask my books') }), h('small', { text: W('問「這個月吃飯花多少？」', 'Ask “how much on food?”') })])
  ]);
  // (Wide: every tool a card in one grid, 拍照記帳 the first of them.)
  const wide = columnsHere() > 1;
  const ways = wide ? null : h('section', { class: 'q-section' }, [h('div', { class: 'q-rowcard' }, [snapRow, sayRow, askRow])]);

  const reps = repeatsOf();
  const closed = allAccounts().filter(a => a.closed);
  const budgets = live(state.books.budgets).length;
  const cats = catList('out').length + catList('in').length;
  const next = reminders(state.books, today())[0];
  const score = guessRate(state.books);
  // Each tool: its tile, what it is (or where it stands), and a number when there is one.
  const tool = (icon, color, label, sub, value, onclick) =>
    h('button', { class: 'q-ritem chevron mn-tool', type: 'button', onclick }, [
      tile(icon, color),
      h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: label }), sub ? h('small', { text: sub }) : null]),
      value ? h('span', { class: 'q-ritem-value num', text: value }) : null
    ]);
  const tools = h('section', { class: 'q-section' }, [
    h('div', { class: 'q-section-head q-list-head' }, [h('h2', { text: W('工具', 'Tools') })]),
    h('div', { class: `q-rowcard${wide ? ' mn-tool-grid' : ''}` }, [
      wide ? snapRow : null,
      wide ? sayRow : null,
      wide ? askRow : null,
      tool(glyph('grid'), '#8e8e93', W('分類', 'Categories'), W('改名、排序、加細項', 'Rename and reorder'), W(`${cats} 個`, `${cats}`), () => openCats()),
      // (How often 記一筆's guesses were right, once there are a few.)
      tool(glyph(kitIcons.ai ? 'ai' : 'spark'), '#5856d6', W('智慧帶入', 'Smart fill'), W('先選好分類和付款', 'Your usual picks'), score.of >= 10 ? W(`猜中 ${pct(score.what, score.of)}`, `${pct(score.what, score.of)} right`) : '', () => openGuessing()),
      // (TPASS, subscriptions, memberships: the soonest one.)
      tool(glyph('bell'), '#ff9500', W('到期提醒', 'Reminders'), next?.due ? `${next.r.name} ${Number(next.due.slice(5, 7))}/${Number(next.due.slice(8))}` : W('TPASS、訂閱、會員到期前提醒', 'TPASS, subscriptions, memberships'), W(...soonWords(next?.due ? next.left : null)), () => openRenewals()),
      // (Nothing set: no value at all; examples there read as if set. Jay 2026-10-27.)
      tool(glyph('repeat'), '#30b0c7', W('固定收支', 'Repeats'), W('房租、薪水，到日子自動記', 'Rent, pay: logged on the day'), reps.length ? W(`${reps.length} 個`, `${reps.length}`) : '', () => openRepeats()),
      // (A fix down counted as spending: asked each time, or always, or never: accounts.mjs fixBalance.)
      tool(glyph('pencil'), '#8e8e93', W('調整餘額', 'Balance fix'), W('少掉的錢算不算支出', 'Count money gone as spending'), W(...adjWords(state.books.opt?.adjSpend)), () => openAdjSpend()),
      tool(glyph('target'), '#ff3b30', W('預算', 'Budget'), W('每月上限，統計裡看剩多少', 'A monthly cap, tracked in Stats'), budgets ? W(`${budgets} 個`, `${budgets}`) : '', () => openBudgets()),
      closed.length ? tool(glyph('lock'), '#8e8e93', W('已封存', 'Put away'), W('不用的帳戶', 'Accounts no longer used'), W(`${closed.length} 個`, `${closed.length}`), () => openClosed()) : null,
      tool(glyph('share'), '#0088ff', W('匯出', 'Export'), W('整本帳本存成試算表', 'All your entries'), 'CSV', () => exportCsv())
    ])
  ]);
  // (Wide: as many across as there's room for, every row full and its cards
  // one width: lib/columns.mjs evenRows.)
  if (wide) {
    const grid = tools.querySelector('.mn-tool-grid');
    const { tracks, spans } = evenRows(grid.children.length, columnsHere());
    grid.style.gridTemplateColumns = `repeat(${tracks}, minmax(0, 1fr))`;
    [...grid.children].forEach((c, i) => (c.style.gridColumn = `span ${spans[i]}`));
  }
  box.replaceChildren(...[ways, tools].filter(Boolean));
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

const adjWords = m => (m === 'always' ? ['一律算', 'Always'] : m === 'never' ? ['不算', 'Never'] : ['每次問', 'Ask']);
// 調整餘額 (Jay 11-26): on, every fix that lowers a balance is spending (the ones made before too);
// off, asked each time again (a 不要再問 picked as 只調整餘額 undone too).
function openAdjSpend() {
  const b = state.books;
  const m = b.opt?.adjSpend;
  const set = v => {
    b.opt = { ...b.opt, adjSpend: v };
    b.st = Math.round(Date.now() / 1000);
    saved();
    note.textContent = words(v);
  };
  const words = v => (v === 'always' ? W('包括以前的調整，這個月和每個月的支出都已算進去。', 'Fixes made before count too, in this month’s spending and every month’s.') : v === 'never' ? W('不會再問，調整只改餘額。打開就一律算。', 'Not asked again; a fix only changes the balance. Turn on to always count.') : W('每次餘額調低時會問你要不要算。', 'Asked each time a balance is fixed lower.'));
  const sw = toggle({ checked: m === 'always', label: W('一律算進支出', 'Always count as spending'), onChange: on => set(on ? 'always' : 'ask') });
  const note = h('p', { class: 'mn-hint', text: words(m) });
  sheet({
    title: W('調整餘額', 'Balance fix'),
    body: [
      h('p', { class: 'mn-hint', text: W('餘額比帳本少，多半是忘了記的花費。算進支出，月支出才會準；分類是「調整餘額」。', 'A balance lower than the books is usually spending you didn’t log. Counted, the month’s spending stays right, as 「Balance fix」.') }),
      h('div', { class: 'mn-switch-row' }, [h('span', {}, [h('b', { text: W('一律算進支出', 'Always count as spending') }), h('small', { text: W('只算調低的，調高的不算收入', 'Only fixes down; a fix up is never income') })]), sw]),
      note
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
  sheet({
    title: W('智慧帶入', 'Smart fill'),
    cls: 'mn-guess-sheet',
    body: [
      h('p', { class: 'mn-hint', text: W('照你常在這個時間、這種日子、這個地方記的，先選好。', 'Picked from what you usually log at this time, day and place.') }),

      h('div', { class: 'mn-switch-row' }, [h('span', {}, [h('b', { text: W('用所在位置', 'Use where I am') }), h('small', { text: W('只記到約 100 公尺，存在你自己的帳本裡', 'Kept to about 100 m, only in your own books') })]), geo]),
      r.of >= 1 ? h('div', { class: 'q-section-head q-list-head' }, [h('h2', { text: r.replayed ? W(`用你記過的 ${r.of} 筆重猜`, `Replayed on your last ${r.of}`) : W(`最近 ${r.of} 筆猜中`, `Right in the last ${r.of}`) })]) : null,
      r.of >= 1 ? h('div', { class: 'q-rowcard' }, [row(W('分類', 'Category'), r.what), row(W('付款方式', 'Way to pay'), r.pay), row(W('金額', 'Amount'), r.amt), ...(r.chips != null ? [row(W('金額在常用裡', 'Amount in Usual'), r.chips)] : [])]) : null
    ]
  });
}

// The books as a spreadsheet: every entry, oldest first (shared on a phone, saved elsewhere).
async function exportCsv() {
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
  const rows = live(state.books.entries)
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
