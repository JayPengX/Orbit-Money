// 統計: where the money went, and where it came from, as two views that are
// never netted (Jay 2026-10-27: a high income would hide high spending), on
// one page (Jay 2026-10-30): the scale (週 月 年 自訂) on top, the card with
// the period picked and its periods as bars to tap, then that period's
// categories (each opens with its own bars on the scale), what changed, the
// budget, what paid, each day, the largest, places, weekdays and the makeup.
// 篩選 leaves categories or subs out of every figure.
import { h, icons, tile, pickSeg, sheet, toast, menu, empty, toggle } from '#kit/ui.mjs';
import { addDays } from '#kit/format.mjs';
import { lines, budgetState, monthDays, shiftMonth, put, drop, live, ntOf } from '../lib/books.mjs';
import { catList, catOf, catName, subOf, glyph } from '../lib/cats.mjs';
import { byCat, byAccount, shape, largest, places, sameplace, placeOf, daysIn, weekdays, pace, months, kept, firstDay, total, trendOf, periodKey, sameSoFar, usual, againstUsual, loggedFrom } from '../lib/stats.mjs';
import { state, hooks, W, en, lang, money, plain, short, monthLabel, dayLabel, today, saved, acct, acctName, card, onBoard } from '../shell.mjs';
import { entryRow, openEntry } from './entry.mjs';
import { acctTile } from './pics.mjs';
import { openAsk } from './ask.mjs';

const span = (from, to) => Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000) + 1;

// The period around state.at: { from, to, label, step(n) → its `at`, unit ('day' | 'month'), prevName }.
export function periodOf(range, at, custom = state.custom) {
  if (range === 'day') {
    const year = at.slice(0, 4) !== today().slice(0, 4);
    return { from: at, to: at, label: dayLabel(at, { year }), step: n => addDays(at, n), unit: 'day', prevName: W('前一天', 'The day before') };
  }
  if (range === 'week') {
    const wd = (new Date(`${at}T12:00:00Z`).getUTCDay() + 6) % 7;
    const from = addDays(at, -wd);
    const to = addDays(from, 6);
    return { from, to, label: `${dayLabel(from, { week: false })} – ${dayLabel(to, { week: false })}`, step: n => addDays(at, 7 * n), unit: 'day', prevName: W('上週', 'Last week') };
  }
  if (range === 'year') {
    const y = at.slice(0, 4);
    return { from: `${y}-01-01`, to: `${y}-12-31`, label: en ? y : `${y}年`, step: n => `${Number(y) + n}${at.slice(4)}`.replace(/-02-29$/, '-02-28'), unit: 'month', prevName: W('去年', 'Last year') };
  }
  if (range === 'custom' && custom?.from && custom?.to) {
    // (Any dates: the step moves the whole span; `at` is its first day.)
    const len = span(custom.from, custom.to);
    const from = at >= custom.from && at <= custom.to ? custom.from : at;
    const to = addDays(from, len - 1);
    const sameYear = from.slice(0, 4) === to.slice(0, 4) && from.slice(0, 4) === today().slice(0, 4);
    return { from, to, label: `${dayLabel(from, { week: false, year: !sameYear })} – ${dayLabel(to, { week: false, year: !sameYear })}`, step: n => addDays(from, len * n), unit: len > 62 ? 'month' : 'day', prevName: W('前一段', 'Before'), custom: len };
  }
  const ym = at.slice(0, 7);
  return { from: `${ym}-01`, to: `${ym}-${String(monthDays(ym)).padStart(2, '0')}`, label: monthLabel(ym), step: n => `${shiftMonth(ym, n)}-01`, unit: 'day', prevName: W('上月', 'Last month') };
}

// 篩選 (Jay 2026-10-30: "toggle certain things off and build the chart and
// number without them… it also should work down to sub type"): the
// categories and subs turned off, for this visit only. Every figure on the
// page is counted from B(), the books without them. A sub is left out by its
// id, a category's entries with none by `<cat>/-`.
const skip = new Set();
const B = () => (skip.size ? { ...state.books, skip } : state.books);
const offKey = s => s.sub || `${s.cat}/-`;

// ---- The page --------------------------------------------------------------------------
const SCALES = ['day', 'week', 'month', 'year'];
const counted = (kind, p) => new Set(lines(B(), p.from, p.to).filter(l => l.k === kind && !l.fee && l.amt > 0).map(l => l.e.id)).size;
// The title's line: how many entries the period has (DESIGN §1.2: facts only).
export function statsLine() {
  if (![...SCALES, 'custom'].includes(state.range) || (state.range === 'custom' && !state.custom)) return '';
  const kind = state.kind === 'in' ? 'in' : 'out';
  const n = counted(kind, periodOf(state.range, state.at));
  if (!n) return '';
  return kind === 'in' ? W(`${n} 筆收入`, n === 1 ? '1 income' : `${n} incomes`) : W(`${n} 筆支出`, n === 1 ? '1 spend' : `${n} spends`);
}
// A new scale keeps the moment: today when the period picked holds it, else
// the period's first day.
function setScale(r, redraw) {
  const now = today();
  const was = periodOf(state.range, state.at);
  state.at = was.from <= now && now <= was.to ? now : was.from > now ? now : was.from;
  state.range = r;
  state.barEnd = null;
  redraw();
}
// One page that reads top down (Jay 2026-10-30: the five kinds felt "weird
// and forced"; good money apps do it this way): the scale (週 月 年 自訂) is
// the main control; the card shows the period picked, its total and how it
// compares, and the periods before it as bars: a tap on one picks it (swipe
// back for older ones). Everything under the card is that period: its
// categories (a tap opens one, with its own bars on the same scale), what
// changed, the budget, what paid, each day, and the habits. 支出 and 收入 are
// two views, never netted; 篩選 leaves categories or subs out of all of it.
export function renderStats(box) {
  const now = today();
  const kind = state.kind === 'in' ? 'in' : 'out';
  if (![...SCALES, 'custom'].includes(state.range) || (state.range === 'custom' && !state.custom)) state.range = 'month';
  const p = periodOf(state.range, state.at);
  const prev = periodOf(state.range, p.step(-1));
  // (Through the app, which draws the tab's title too: drawn here alone, a tap on
  // a month left the page without its 統計 and everything rose under the
  // finger, Jay 2026-11-03 "clicking months the UI jump".)
  const redraw = () => hooks.render();

  // (Two rows with room, Jay 2026-11-03 "super dense": what's counted and the
  // filter, then the scale on a row of its own, its four parts even. 自訂 is
  // in the period's own menu on the card; while it's on, no part is lit.)
  const kinds = pickSeg(
    [
      ['out', W('支出', 'Out')],
      ['in', W('收入', 'In')]
    ],
    kind,
    k => ((state.kind = k), redraw()),
    { cls: 'mn-kind', label: W('支出或收入', 'Spending or income') }
  );
  const filter = h('button', { class: `mn-filter${skip.size ? ' on' : ''}`, type: 'button', 'aria-label': skip.size ? W(`篩選：不含 ${skip.size} 項`, `Filter: ${skip.size} off`) : W('篩選分類', 'Filter categories'), onclick: () => openFilter(kind, p, redraw) }, [
    h('i', { html: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 7h16M7 12h10M10 17h4"/></svg>' }),
    skip.size ? h('b', { class: 'num', text: String(skip.size) }) : null
  ]);
  const scale = pickSeg(
    [
      ['day', W('日', 'Day')],
      ['week', W('週', 'Week')],
      ['month', W('月', 'Month')],
      ['year', W('年', 'Year')]
    ],
    state.range,
    r => setScale(r, redraw),
    { cls: `mn-range${state.range === 'custom' ? ' free' : ''}`, label: W('期間', 'Period') }
  );
  const bar = h('div', { class: 'mn-toolbar' }, [h('div', { class: 'mn-toolbar-top' }, [kinds, filter]), scale]);

  // 問我的帳 on top (12-22): a tap opens it, its bar on the keys (views/ask.mjs).
  // (The kit's AI button made a field; data-ai-tap: locked without Orbit AI, a tap says why.)
  const askGo = h('button', { class: 'q-ai-tap block field', type: 'button', 'data-ai-tap': '', onclick: () => openAsk() }, [
    h('span', { class: 'q-ai-mark', 'aria-hidden': 'true', html: icons.ai || icons.spark }),
    h('span', { text: W('問我的帳：吃飯花多少？', 'Ask your books…') })
  ]);
  const ask = h('div', { class: 'q-slim-rest' }, [askGo]);
  const amt = total(B(), kind, p.from, p.to);
  const parts = [bar, hero(kind, p, prev, amt, now, redraw)];
  // (Wide: the controls and the period head the first column; the rest,
  // 分類 first, run on into the next ones in the phone's order, the columns
  // as even as that allows: 分類 kept under the period made the first column
  // twice the others, Jay's iPad 2026-11-11.)
  const done = (cols3, cols2) => {
    // (A phone on its side: 問我的帳 in the title's row, the board under it.)
    if (document.documentElement.classList.contains('q-side')) {
      const under = h('div', { class: 'mn-st' });
      box.replaceChildren(ask, under);
      if (onBoard(under, cols3, cols2, parts, 'mn-st')) return;
    }
    if (onBoard(box, [[ask, ...cols3[0]], ...cols3.slice(1)], [[ask, ...cols2[0]], ...cols2.slice(1)], [ask, ...parts], 'mn-st')) return;
    const st = h('div', { class: 'mn-st' });
    box.replaceChildren(ask, st);
    st.replaceChildren(...parts.filter(Boolean));
  };
  if (!amt) {
    parts.push(empty({ icon: 'chart', title: kind === 'in' ? W('這段時間沒有收入', 'No income') : W('這段時間沒有支出', 'Nothing spent'), body: skip.size ? W('有些分類被篩掉了', 'Some categories are filtered out') : '' }));
    if (kind === 'out' && state.range === 'month') parts.push(budgetCard(p.from.slice(0, 7), now, redraw));
    return done([parts.slice(0, 2), parts.slice(2)], [parts.slice(0, 2), parts.slice(2)]);
  }
  // (Then the quick facts, the categories with how each moved, and the rest;
  // what changed most is on each category's own line now.)
  const lead = [...parts, catSection(kind, p, amt, prev, now)];
  const [days, pay, big] = [dayCard(kind, p, now), payCard(kind, p, amt), bigCard(kind, p)];
  if (kind === 'out') {
    const month = state.range === 'month';
    const [usual, budget, spots, week, shape] = [month && usualCard(p, now), month && budgetCard(p.from.slice(0, 7), now, redraw), placeCard(kind, p), daysIn(p.from, p.to, now) >= 14 && weekCard(p, now), shapeCard(p)];
    parts.splice(0, 2, ...[...lead, usual, budget, days, pay, spots, big, week, shape].filter(Boolean));
    return done([lead, [usual, budget, days, shape], [pay, spots, big, week]], [[...lead, shape], [usual, budget, days, pay, spots, big, week]]);
  }
  const both = inOutCard(p, now);
  parts.splice(0, 2, ...[...lead, days, pay, both, big].filter(Boolean));
  done([lead, [days, both], [pay, big]], [lead, [days, pay, both, big]]);
}

// The quick facts beside the donut: [label, value, tap] — the biggest
// category, what went up most, the largest one, how many and their average,
// the place paid most often (only what there is).
function factsOf(kind, p, amt, cats, was) {
  const n = counted(kind, p);
  const [big] = largest(B(), kind, p.from, p.to, 1);
  const [spot] = places(B(), kind, p.from, p.to, 1);
  const top = cats[0];
  const mover = was ? cats.map(c => ({ c, d: c.amt - (was[c.cat] || 0) })).sort((x, y) => y.d - x.d)[0] : null;
  const nm = id => catName(catOf(id), lang);
  return [
    top && cats.length > 1 ? [W('最多', 'Most'), `${nm(top.cat)} ${pct(top.amt, amt)}`] : null,
    mover && mover.d > 0 ? [W('漲最多', 'Up most'), `${nm(mover.c.cat)} +${short(mover.d)}`] : null,
    big ? [W('最大一筆', 'Largest'), `${money(big.amt)} ${placeOf(big.e) || nm(big.e.cat)}`, () => openEntry({ entry: big.e })] : null,
    n ? [W('筆數', 'Count'), W(`${n} 筆`, `${n}`)] : null,
    spot ? [W('最常去', 'Most often'), W(`${spot.name} ${spot.n} 次`, `${spot.name} ${spot.n}×`), () => openPlace(kind, spot.name, p)] : null
  ].filter(Boolean).slice(0, 4);
}

// 自訂期間: any two days, from and to (to never before from). Each is a row
// whose day is our own text, centred, with the phone's own date picker laid
// unseen over it (Jay 2026-11-03: iPhone drew a date field's text high in a
// box too big). Opened from the period's menu; closed without 看這段, nothing
// changes.
function openCustom(redraw) {
  const now = today();
  const p = periodOf(state.range, state.at);
  const c = state.range === 'custom' && state.custom?.from ? { ...state.custom } : { from: p.from, to: p.to > now ? now : p.to };
  const days = h('small', { class: 'mn-dates-note num' });
  const note = () => {
    const [a, b] = c.from <= c.to ? [c.from, c.to] : [c.to, c.from];
    days.textContent = W(`共 ${span(a, b)} 天`, `${span(a, b)} days`);
  };
  const field = (label, key) => {
    const shown = h('span', { class: 'mn-date-val num' });
    const input = h('input', { class: 'mn-date-in', type: 'date', value: c[key], max: now, 'aria-label': label });
    const paint = () => (shown.textContent = dayLabel(c[key], { year: c[key].slice(0, 4) !== now.slice(0, 4) }));
    const take = () => {
      if (!input.value) return;
      c[key] = input.value;
      paint();
      note();
    };
    input.addEventListener('input', take);
    input.addEventListener('change', take);
    // (A computer's browser opens its picker only from its own icon: asked here.)
    input.addEventListener('click', () => {
      try {
        input.showPicker?.();
      } catch {}
    });
    paint();
    return h('label', { class: 'q-ritem mn-dayrow' }, [h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: label })]), h('span', { class: 'mn-date-box' }, [shown, input])]);
  };
  note();
  const s = sheet({
    title: W('自訂期間', 'Custom period'),
    body: [h('div', { class: 'q-rowcard mn-dates' }, [field(W('從', 'From'), 'from'), field(W('到', 'To'), 'to')]), days],
    foot: h('div', { class: 'q-sheet-foot' }, [
      h('button', {
        class: 'q-btn primary block',
        type: 'button',
        text: W('看這段', 'Show'),
        onclick: () => {
          const [from, to] = c.from <= c.to ? [c.from, c.to] : [c.to, c.from];
          state.custom = { from, to };
          state.range = 'custom';
          state.at = from;
          state.barEnd = null;
          s.close();
          redraw();
        }
      })
    ])
  });
}

// The period's menu (its name on the card): the scale's latest periods to
// jump to, the one shown ticked, and 自訂期間 for any two days.
function pickPeriod(anchor, p, now, redraw) {
  const r = state.range === 'custom' ? 'month' : state.range;
  const first = firstDay(state.books) || now;
  const list = [];
  for (let at = now; list.length < (r === 'day' ? 7 : 8); ) {
    const q = periodOf(r, at);
    list.push(q);
    if (q.from <= first) break;
    at = addDays(q.from, -1);
  }
  menu(anchor, [
    ...list.map((q, i) => ({
      label: q.label,
      icon: state.range === r && q.from === p.from ? '✓' : '',
      onClick: () => {
        state.range = r;
        state.at = i === 0 ? now : q.from;
        state.barEnd = null;
        redraw();
      }
    })),
    'divider',
    { label: W('自訂期間…', 'Custom period…'), icon: state.range === 'custom' ? '✓' : '', onClick: () => openCustom(redraw) }
  ]);
}

// The scale's periods for the card's bars: a week of days, else twelve
// (fewer when the books are newer, but six at least), ending now. They stay
// put while one is picked or stepped to inside them; a step past either end
// turns the page: back, the one picked is the newest of the older bars; on,
// the oldest of the newer ones. { unit, from, to, start, end, older, newer }.
const UNIT = { day: 'day', week: 'week', month: 'month', year: 'year' };
const SIZE = { day: 7, week: 12, month: 12, year: 12 };
const keyStart = (unit, k) => (unit === 'year' ? `${k}-01-01` : unit === 'month' ? `${k}-01` : k);
const keyStep = (unit, k, n) => (unit === 'year' ? String(Number(k) + n) : unit === 'month' ? shiftMonth(k, n) : addDays(k, (unit === 'week' ? 7 : 1) * n));
function windowOf(range, p, now) {
  const unit = UNIT[range] || 'month';
  const n = SIZE[unit];
  const nowKey = periodKey(unit, now);
  const firstKey = periodKey(unit, firstDay(state.books) || now);
  const on = periodKey(unit, p.from);
  let end = periodKey(unit, state.barEnd && state.barEnd < now ? state.barEnd : now);
  if (on > end) end = keyStep(unit, on, n - 1) > nowKey ? nowKey : keyStep(unit, on, n - 1);
  else if (on <= keyStep(unit, end, -n)) end = on;
  let start = keyStep(unit, end, 1 - n);
  const least = keyStep(unit, end, 1 - Math.min(n, unit === 'day' ? 7 : 6));
  if (start < firstKey) start = firstKey < least ? firstKey : least;
  const to = keyStep(unit, end, 1) > nowKey ? now : addDays(keyStart(unit, keyStep(unit, end, 1)), -1);
  return { unit, from: keyStart(unit, start), to, start, end, older: firstKey < start, newer: end < nowKey };
}

// A period that counts toward an average: over, and logged from its start
// (the month the books began late in would pull it down, Jay 2026-12-12).
const wholePeriod = (unit, key, cur, now) => key < cur && keyStart(unit, key) <= now && loggedFrom(state.books, keyStart(unit, key)) && (unit !== 'day' || key >= firstDay(state.books));

// The card (Jay 2026-11-03: "super densed", the 平均 tag on the figures, a
// tap on a month moved things): rows with room, each always there and the
// same height, so a pick or a step changes words and bars, never the card.
// The period's name (its menu) with ‹ › beside it; the total; two figures,
// even, a dash where there's none; the bars of the periods, the picked one
// lit, the finished ones' average a dashed line named under the bars.
function hero(kind, p, prev, amt, now, redraw) {
  const b = B();
  // (While the period runs, against the same days of the one before: half of
  // December met all of November and looked like a drop, Jay 2026-12-12.)
  const cmp = sameSoFar(state.books, p, prev, now);
  const before = cmp ? total(b, kind, cmp.from, cmp.to) : 0;
  const gone = daysIn(p.from, p.to, now);
  const start = firstDay(state.books);
  const vs = cmp?.part ? W(`比${p.prevName}同期`, `vs ${p.prevName.toLowerCase()} so far`) : W(`比${p.prevName}`, `vs ${p.prevName.toLowerCase()}`);
  let one = fig(vs, '—');
  if (before) {
    const diff = Math.round(((amt - before) / before) * 100);
    one = fig(vs, diff ? `${diff > 0 ? '▲' : '▼'}${Math.abs(diff)}%` : W('持平', 'Same'));
  } else if (cmp && amt) one = fig(vs, W('新', 'New'));
  let two = null;
  if (kind === 'out') {
    // (A running month's heading first; else a day's average.)
    const end = state.range === 'month' ? pace(b, p.from.slice(0, 7), now) : null;
    if (end != null && end !== amt) two = fig(W('照這速度月底', 'By month end'), money(end));
    else if (gone > 1) two = fig(W('平均每天', 'A day'), money(Math.round(amt / gone)));
  } else {
    const k = kept(amt, total(b, 'out', p.from, p.to));
    if (k != null) two = fig(W('存下', 'Kept'), k >= 0 ? `${Math.round(k * 100)}%` : W('花超過', 'Over'), k >= 0 ? 'in' : '');
  }
  if (!two) {
    const n = new Set(lines(b, p.from, p.to).filter(l => l.k === kind && !l.fee && l.amt > 0).map(l => l.e.id)).size;
    two = fig(W('筆數', 'Entries'), W(`${n} 筆`, String(n)));
  }
  const next = periodOf(state.range, p.step(1));
  const back = periodOf(state.range, p.step(-1));
  const go = n => {
    const q = n < 0 ? back : next;
    if (n > 0 ? q.from > now : q.to < (start || now)) return;
    state.at = q.from <= now && now <= q.to && state.range !== 'custom' ? now : q.from;
    redraw();
  };
  const step = (n, ok, label) => h('button', { class: `mn-step${n < 0 ? ' back' : ''}`, type: 'button', 'aria-label': label, disabled: ok ? null : true, html: icons.chevron, onclick: () => go(n) });
  const head = h('div', { class: 'mn-hero-head' }, [
    h('button', { class: 'mn-month mn-hero-pick', type: 'button', 'aria-haspopup': 'menu', onclick: e => pickPeriod(e.currentTarget, p, now, redraw) }, [h('span', { class: 'q-fit', text: p.label }), h('i', { html: icons.chevron })]),
    h('span', { class: 'mn-cal-steps' }, [step(-1, back.to >= (start || now), W('更早', 'Earlier')), step(1, next.from <= now, W('較近', 'Later'))])
  ]);
  return h('section', { class: 'q-focus mn-focus mn-hero' }, [
    head,
    h('div', { class: 'mn-hero-main' }, [h('span', { class: 'q-focus-label', text: kind === 'in' ? W('收入', 'Income') : W('支出', 'Spent') }), h('b', { class: 'q-focus-value q-fit num', text: money(amt) })]),
    h('div', { class: 'q-focus-figs mn-hero-figs' }, [one, two]),
    state.range === 'custom' ? null : periodBars(kind, p, now, redraw, go)
  ]);
}

// The periods as bars in the card, the newest at the right; a tap picks one,
// a swipe across them steps as ‹ and › do.
const MONTHS3 = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function periodBars(kind, p, now, redraw, go) {
  const w = windowOf(state.range, p, now);
  // (Books of one period compare with nothing: no chart, Jay 2026-10-31. Asked
  // of the books, not of the bars in view, so it never comes and goes on a step.)
  if (periodKey(w.unit, firstDay(state.books) || now) >= periodKey(w.unit, now)) return null;
  state.barEnd = keyStart(w.unit, w.end);
  const list = trendOf(B(), kind, w.from, w.to, w.unit);
  const cur = periodKey(w.unit, now);
  const on = periodKey(w.unit, p.from);
  const done = list.filter(x => wholePeriod(w.unit, x.key, cur, now));
  const avg = done.length > 1 ? done.reduce((n, x) => n + x.amt, 0) / done.length : 0;
  // (A running month's bar shows, faint above it, where this pace ends it.)
  const end = w.unit === 'month' ? pace(B(), cur, now) : null;
  const max = Math.max(1, end || 0, ...list.map(x => x.amt));
  const md = k => `${Number(k.slice(5, 7))}/${Number(k.slice(8))}`;
  // (Days by their number, the month only on the first bar and a 1st: seven
  // dates fit at 320.)
  const tick = (k, i) => (w.unit === 'year' ? k : w.unit === 'month' ? (en ? MONTHS3[Number(k.slice(5)) - 1] : `${Number(k.slice(5))}月`) : w.unit === 'day' && i && k.slice(8) !== '01' ? String(Number(k.slice(8))) : md(k));
  const say = x => `${w.unit === 'year' ? (en ? x.key : `${x.key}年`) : w.unit === 'month' ? monthLabel(x.key) : w.unit === 'day' ? dayLabel(x.key) : W(`${dayLabel(x.key, { week: false })}那週`, `Week of ${dayLabel(x.key, { week: false })}`)} · ${money(x.amt)}`;
  // (Every label when they fit; else every other month, every third week.)
  const every = list.length <= 7 ? 1 : w.unit === 'week' ? 3 : w.unit === 'month' ? 2 : 1;
  const cols = list.map((x, i) =>
    h('button', { class: `mn-pbar${x.key === on ? ' on' : ''}${x.key === cur ? ' now' : ''}`, type: 'button', 'aria-label': say(x), 'aria-pressed': String(x.key === on), onclick: () => {
      if (x.key === on) return;
      state.at = x.key === cur ? now : keyStart(w.unit, x.key);
      redraw();
    } }, [h('span', { class: 'mn-pbar-col' }, [x.key === cur && end > x.amt ? h('i', { class: 'mn-pbar-ahead', style: `height:${(((end - x.amt) / max) * 100).toFixed(1)}%` }) : null, h('i', { style: `height:${x.amt > 0 ? Math.max(4, (x.amt / max) * 100) : 0}%` })]), h('small', { class: 'num', text: (list.length - 1 - i) % every ? '' : tick(x.key, i) })])
  );
  const row = h('div', { class: 'mn-pbars', style: `--n:${list.length}` }, [...cols, avg ? h('span', { class: 'mn-pbar-avg', style: `bottom:calc(20px + (100% - 20px) * ${(avg / max).toFixed(3)})` }) : null]);
  let x0 = null;
  row.addEventListener('touchstart', e => (x0 = e.touches[0].clientX), { passive: true });
  row.addEventListener('touchend', e => {
    const dx = x0 == null ? 0 : e.changedTouches[0].clientX - x0;
    x0 = null;
    if (Math.abs(dx) > 50) go(dx > 0 ? -1 : 1);
  });
  const per = { day: W('每天', 'a day'), week: W('每週', 'a week'), month: W('每月', 'a month'), year: W('每年', 'a year') }[w.unit];
  const key = h('div', { class: 'mn-chart-key' }, avg ? [h('i'), h('small', { class: 'num', text: W(`${per}平均 ${money(Math.round(avg))}`, `${money(Math.round(avg))} ${per} on average`) })] : []);
  return h('div', { class: 'mn-chart' }, [row, key]);
}

// 篩選: every category of the card's span and its subs, each with a switch;
// the page behind recounts at once. A category off greys its subs.
function openFilter(kind, p, redraw) {
  const now = today();
  const w = state.range === 'custom' ? p : windowOf(state.range, p, now);
  const cats = byCat(state.books, kind, w.from, state.range === 'custom' ? p.to : now, id => subOf(id)?.parent || '');
  if (!cats.length) return toast(W('這段時間沒有可篩的分類', 'Nothing to filter here'));
  const groups = cats.map(c => {
    const look = catOf(c.cat);
    const g = h('div', { class: `mn-filter-group${skip.has(c.cat) ? ' off' : ''}` });
    const row = (name, key, icon, sub = false) =>
      h('div', { class: `q-ritem mn-row${sub ? ' mn-skip-sub' : ''}` }, [
        icon,
        h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: name })]),
        toggle({ checked: !skip.has(key), label: name, onChange: on => (on ? skip.delete(key) : skip.add(key), sub || g.classList.toggle('off', !on), redraw()) })
      ]);
    g.append(row(catName(look, lang), c.cat, tile(glyph(look.icon), look.color)));
    if (c.subs.length > 1) c.subs.forEach((x, i, all) => g.append(row(x.sub ? catName(subOf(x.sub), lang) : W('未分細項', 'Other'), offKey({ cat: c.cat, sub: x.sub }), h('i', { class: 'mn-subdot', style: `background:${tint(look.color, i, all.length)}` }), true)));
    return g;
  });
  const s = sheet({
    title: W('篩選', 'Filter'),
    subtitle: W('關掉的不算進任何數字和圖', 'What is off is left out of every figure'),
    detent: 'large',
    lead: skip.size ? h('button', { class: 'q-btn tinted small mn-filter-all', type: 'button', text: W('全部計入', 'Count all'), onclick: () => (skip.clear(), redraw(), s.close()) }) : null,
    body: [h('div', { class: 'q-rowcard mn-filter-list' }, groups)]
  });
}

const fig = (label, value, cls = '') => h('div', null, [h('small', { text: label }), h('b', { class: `num ${cls}`.trim(), text: value })]);
const head = (title, note = '') => h('div', { class: 'q-section-head' }, [h('h2', { text: title }), note ? h('span', { class: 'mn-sec-note', text: note }) : null]);
const section = (title, body, note = '') => h('section', { class: 'q-section' }, [head(title, note), body]);
const pct = (n, of) => (!of ? '' : n > 0 && n / of < 0.005 ? '<1%' : `${Math.round((n / of) * 100)}%`);
const share = (n, of, color = '') => h('span', { class: 'mn-share' }, [h('i', { style: `width:${of ? Math.max(2, Math.min(100, (n / of) * 100)) : 0}%${color ? `;background:${color}` : ''}` })]);
// A sub under its category (a way to pay under its account): one quiet line,
// its dot in the category's colour, the amount and its share of the whole.
const subRow = (name, amt, whole, color, onclick) =>
  h('button', { class: 'q-ritem chevron mn-row mn-subrow', type: 'button', onclick }, [
    color ? h('i', { class: 'mn-subdot', style: `background:${color}` }) : null,
    h('span', { class: 'mn-subname', text: name }),
    h('b', { class: 'num', text: money(amt) }),
    h('small', { class: 'num', text: pct(amt, whole) })
  ]);
const val = (amt, note) => h('span', { class: 'mn-catval' }, [h('b', { class: 'num', text: money(amt) }), note ? h('small', { class: 'num', text: note }) : null]);

// ---- Donuts --------------------------------------------------------------------------

// A sub's shade of its category's colour: the first the colour itself, each
// next one lighter (in the dark, nearer the card), so a ring of subs reads as
// one family and its rows' dots match.
const tint = (color, i, n) => (i && n > 1 ? `color-mix(in srgb, ${color} ${Math.round(100 - (i / (n - 1)) * 55)}%, var(--q-surface))` : color);

// A donut: rings of parts ({ k, amt, color }; an outer ring's part may carry
// `of`, the inner part it belongs to), a small gap between parts. A tap on a
// part (or on `pick(k)` from outside) names it in the middle and dims the
// rest; a tap again, or on the middle, goes back to the whole. `say(k)` is
// what the middle says: { name, amt, note } (k null = the whole).
function donut(rings, say, { size = 140, onpick = null } = {}) {
  const C = 50;
  const wrap = h('div', { class: 'mn-donut', style: `--d:${size}px` });
  const mid = h('button', { class: 'mn-donut-mid', type: 'button' });
  let picked = null;
  const svg = [`<svg viewBox="0 0 ${C * 2} ${C * 2}" aria-hidden="true"><g transform="rotate(-90 ${C} ${C})">`];
  for (const ring of rings) {
    const whole = ring.parts.reduce((n, x) => n + x.amt, 0);
    if (!whole) continue;
    const len = 2 * Math.PI * ring.r;
    const gap = ring.parts.filter(x => x.amt > 0).length > 1 ? Math.min(1.2, len / 200) : 0;
    let at = 0;
    for (const x of ring.parts) {
      const seg = (x.amt / whole) * len;
      const draw = Math.max(0.6, seg - gap);
      if (x.amt > 0) svg.push(`<circle cx="${C}" cy="${C}" r="${ring.r}" fill="none" stroke-width="${ring.w}" data-k="${x.of ?? x.k}" stroke-dasharray="${draw.toFixed(2)} ${(len - draw).toFixed(2)}" stroke-dashoffset="${(-at - (seg > gap ? gap / 2 : 0)).toFixed(2)}" style="stroke:${x.color}"></circle>`);
      at += seg;
    }
  }
  svg.push('</g></svg>');
  const art = h('div', { class: 'mn-donut-art', html: svg.join('') });
  const paint = () => {
    const t = say(picked);
    mid.replaceChildren(h('small', { text: t.name }), h('b', { class: `num${t.amt.length > 9 ? ' long' : ''}`, text: t.amt }), t.note ? h('span', { class: 'num', text: t.note }) : '');
    mid.setAttribute('aria-label', [t.name, t.amt, t.note].filter(Boolean).join(' '));
    wrap.classList.toggle('picked', picked != null);
    for (const el of art.querySelectorAll('circle')) el.classList.toggle('on', el.dataset.k === picked);
  };
  const pick = k => {
    picked = k == null || k === picked ? null : String(k);
    paint();
    onpick?.(picked);
  };
  art.addEventListener('click', e => {
    const k = e.target.closest?.('circle')?.dataset.k;
    if (k != null) pick(k);
  });
  mid.addEventListener('click', () => pick(null));
  wrap.append(art, mid);
  paint();
  wrap.pick = pick;
  return wrap;
}

// ---- Bars ----------------------------------------------------------------------------

// Bars, one series (the app's colour on the bar that's now or picked) or two
// side by side (income and spending); a tap names a bar's amount.
// (`vals`: each bar's amount over it, a few bars only; `line`: a dashed line
// at that amount, `top` saying what it is; `color`: the bars in it, the lit one full.)
function bars(buckets, { now = '', top = '', two = false, cls = '', lead = null, vals = false, line = 0, color = '' } = {}) {
  const max = Math.max(1, line, ...buckets.flatMap(x => (two ? [x.a, x.b] : [x.a])));
  const cap = h('small', { class: `mn-trend-cap num${line ? ' dash' : ''}`, text: top });
  const many = buckets.length > 12;
  const height = v => `height:${v > 0 ? Math.max(3, (v / max) * 100) : 0}%`;
  const row = h(
    'div',
    { class: `mn-bars${many ? ' many' : ''}${two ? ' two' : ''}`, style: `--n:${buckets.length}` },
    buckets.map((x, i) =>
      h(
        'button',
        {
          class: `mn-bar-c${x.key === now ? ' now' : ''}`,
          type: 'button',
          'aria-label': x.say,
          onclick: e => {
            row.querySelector('.picked')?.classList.remove('picked');
            e.currentTarget.classList.add('picked');
            cap.textContent = x.say;
            cap.classList.remove('dash');
          }
        },
        [
          two ? h('span', { class: 'mn-bar-two' }, [h('i', { class: 'a', style: height(x.a) }), h('i', { class: 'b', style: height(x.b) })]) : h('i', { style: height(x.a) }, vals && x.a > 0 ? [h('b', { class: 'num', text: short(x.a) })] : []),
          h('span', { text: !many || i === 0 || (i + 1) % 5 === 0 ? x.label : '' })
        ]
      )
    )
  );
  if (line) row.append(h('i', { class: 'mn-bars-line', style: `bottom:calc(14px + (100% - 14px) * ${(line / max).toFixed(3)})` }));
  return h('div', { class: `mn-trend ${cls}${vals ? ' vals' : ''}`.trim(), style: color ? `--mn-bar:${color}` : null }, [lead, row, top ? cap : null]);
}
const monthKeys = (from, to) => {
  const out = [];
  for (let ym = from.slice(0, 7); ym <= to.slice(0, 7); ym = shiftMonth(ym, 1)) out.push(ym);
  return out;
};
const monthTick = ym => (en ? 'JFMAMJJASOND'[Number(ym.slice(5)) - 1] : String(Number(ym.slice(5))));

// Inside the period: each day (each month of a year or a long span).
function dayCard(kind, p, now) {
  const byMonth = p.unit === 'month';
  const keys = byMonth ? monthKeys(p.from, p.to) : [];
  if (!byMonth) for (let d = p.from; d <= p.to; d = addDays(d, 1)) keys.push(d);
  const sum = Object.fromEntries(keys.map(k => [k, 0]));
  for (const l of lines(B(), p.from, p.to)) if (l.k === kind) sum[byMonth ? l.d.slice(0, 7) : l.d] += l.amt;
  const top = Math.max(0, ...Object.values(sum));
  // (A chart of mostly empty days says nothing: five with something at least, Jay 2026-10-31.)
  if (keys.length < 2 || Object.values(sum).filter(v => v > 0).length < 5) return null;
  return section(
    byMonth ? W('每個月', 'Each month') : W('每一天', 'Each day'),
    bars(
      keys.map(k => ({ key: k, a: sum[k], label: byMonth ? monthTick(k) : String(Number(k.slice(8))), say: `${byMonth ? monthLabel(k, { year: false }) : dayLabel(k)} · ${money(sum[k])}` })),
      { cls: 'short', now: byMonth ? now.slice(0, 7) : now, top: top ? W(`${byMonth ? '單月' : '單日'}最高 ${money(top)} · 點長條看金額`, `Top ${money(top)} · tap a bar`) : '' }
    )
  );
}

// ---- By category ---------------------------------------------------------------------

// Every category, its subs under it, each with its share of the whole (Jay
// 2026-10-27: "types under categories and their percentage of total"). On top
// a donut (Jay 2026-10-30: the bars only show the trend, the split wants a
// pie): categories inside, their subs in their shades around them, the
// biggest named beside it; a tap on a slice or a name says its amount.
// A category's line: its tile, name and share bar, the amount and share.
// (`before`: the same in the period before, for how it moved; null: no period before.)
const catRow = (look, amt, whole, onclick, before = null) => {
  const moved = before == null ? null : before ? Math.round(((amt - before) / before) * 100) : W('新', 'New');
  return h('button', { class: 'q-ritem chevron mn-row mn-catrow', type: 'button', onclick }, [
    tile(glyph(look.icon), look.color),
    h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: catName(look, lang) }), share(amt, whole, look.color)]),
    h('span', { class: 'mn-catval' }, [
      h('b', { class: 'num', text: money(amt) }),
      h('small', { class: 'num' }, [
        pct(amt, whole),
        moved == null || moved === 0 ? null : h('span', { class: `mn-diff ${typeof moved === 'number' ? (moved > 0 ? 'up' : 'down') : ''}`, text: typeof moved === 'number' ? ` ${moved > 0 ? '▲' : '▼'}${Math.abs(moved)}%` : ` ${moved}` })
      ])
    ])
  ]);
};
// The categories opened to their subs, kept while the app is open.
const unfolded = new Set();
function catSection(kind, p, whole, prev = null, now = today()) {
  const cats = byCat(B(), kind, p.from, p.to, id => subOf(id)?.parent || '');
  const subs = c => (c.subs.length > 1 ? c.subs : []);
  // (How each moved: against the period before, when the books reach back to it.)
  // (The same days of it while this one runs, as the card's figure.)
  const cmp = prev && sameSoFar(state.books, p, prev, now);
  const was = cmp ? Object.fromEntries(byCat(B(), kind, cmp.from, cmp.to).map(c => [c.cat, c.amt])) : null;
  // (The donut kept beside it, Jay 2026-10-31: categories inside, their subs
  // in their shades around them; a tap on a slice names it in the middle.)
  const outer = [];
  for (const c of cats) {
    const col = catOf(c.cat).color;
    const list = subs(c);
    if (list.length) list.forEach((x, i) => outer.push({ k: `${c.cat}/${x.sub}`, of: c.cat, amt: x.amt, color: tint(col, i, list.length) }));
    else outer.push({ k: c.cat, of: c.cat, amt: c.amt, color: col });
  }
  const label = kind === 'in' ? W('收入', 'Income') : W('支出', 'Spending');
  const ring = donut(
    [
      { r: 37, w: 11, parts: cats.map(c => ({ k: c.cat, amt: c.amt, color: catOf(c.cat).color })) },
      { r: 46.5, w: 5, parts: outer }
    ],
    k => {
      const c = k && cats.find(x => x.cat === k);
      return c ? { name: catName(catOf(c.cat), lang), amt: short(c.amt), note: pct(c.amt, whole) } : { name: label, amt: short(whole), note: '' };
    },
    { size: 96 }
  );
  // Beside it the quick facts, one per line (Jay 2026-10-31: the bar
  // beside the donut said it twice and left a hole).
  const facts = factsOf(kind, p, whole, cats, was);
  const head = h('div', { class: 'mn-cathead2' }, [
    ring,
    h('div', { class: 'mn-cathead-side' }, facts.map(([k, v, tap]) => h(tap ? 'button' : 'div', { class: 'mn-cathead-line', ...(tap ? { type: 'button', onclick: tap } : {}) }, [h('small', { text: k }), h('b', { class: 'q-fit', text: v })])))
  ]);
  const rows = [];
  for (const c of cats) {
    const look = catOf(c.cat);
    const list = subs(c);
    const open = () => openCat(kind, c.cat, '', p);
    if (!list.length) {
      rows.push(catRow(look, c.amt, whole, open, was ? was[c.cat] || 0 : null));
      continue;
    }
    // (Subs folded until the category is tapped, Jay 2026-10-31: "collapse
    // the subcategory default to show more info"; the last line opens it all.)
    const box = h('div', { class: 'mn-catsubs', hidden: !unfolded.has(c.cat) });
    box.append(
      ...list.map((s, i, all) => subRow(s.sub ? catName(subOf(s.sub), lang) : W('未分細項', 'Other'), s.amt, whole, tint(look.color, i, all.length), () => openCat(kind, c.cat, s.sub || '-', p))),
      h('button', { class: 'q-ritem chevron mn-row mn-subrow mn-catall', type: 'button', onclick: open }, [h('span', { class: 'mn-subname', text: W(`${catName(look, lang)}的明細`, `All of ${catName(look, lang)}`) })])
    );
    const row = catRow(look, c.amt, whole, () => {
      const on = box.hidden;
      box.hidden = !on;
      row.setAttribute('aria-expanded', String(on));
      on ? unfolded.add(c.cat) : unfolded.delete(c.cat);
    }, was ? was[c.cat] || 0 : null);
    row.classList.add('mn-catfold');
    row.setAttribute('aria-expanded', String(!box.hidden));
    rows.push(row, box);
  }
  const note = was ? (cmp.part ? W(`▲▼ 比${p.prevName}同期`, `▲▼ vs same days`) : W(`▲▼ 比${p.prevName}`, `▲▼ vs ${p.prevName.toLowerCase()}`)) : '';
  return section(kind === 'in' ? W('收入分類', 'By category') : W('分類', 'By category'), h('div', { class: 'q-rowcard mn-cats-card' }, [head, ...rows]), note);
}

// ---- By account ----------------------------------------------------------------------

// Each account, each way to pay on it under it when there's more than one.
function payCard(kind, p, whole) {
  const list = byAccount(B(), kind, p.from, p.to);
  if (!list.length) return null;
  const rows = [];
  for (const x of list) {
    const a = acct(x.a);
    const open = () => openPay(kind, x.a, null, p);
    const line = onclick =>
      h('button', { class: 'q-ritem chevron mn-row mn-catrow', type: 'button', onclick }, [
        acctTile(a || { kind: 'other' }, 28),
        h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: x.a ? acctName(x.a) : W('沒有帳戶', 'No account') }), share(x.amt, whole)]),
        val(x.amt, pct(x.amt, whole))
      ]);
    if (x.ways.length < 2) {
      rows.push(line(open));
      continue;
    }
    // (Its ways to pay folded under it until tapped, as a category's subs, Jay 2026-10-31.)
    const key = `pay:${x.a}`;
    const box = h('div', { class: 'mn-catsubs', hidden: !unfolded.has(key) });
    box.append(
      ...x.ways.map(w => subRow(w.via ? card(w.via)?.name || W('已刪除', 'Removed') : W('帳戶扣款', 'Direct'), w.amt, whole, '', () => openPay(kind, x.a, w.via, p))),
      h('button', { class: 'q-ritem chevron mn-row mn-subrow mn-catall', type: 'button', onclick: open }, [h('span', { class: 'mn-subname', text: W(`${x.a ? acctName(x.a) : ''}的明細`, `All of ${x.a ? acctName(x.a) : ''}`) })])
    );
    const row = line(() => {
      const on = box.hidden;
      box.hidden = !on;
      row.setAttribute('aria-expanded', String(on));
      on ? unfolded.add(key) : unfolded.delete(key);
    });
    row.classList.add('mn-catfold');
    row.setAttribute('aria-expanded', String(!box.hidden));
    rows.push(row, box);
  }
  return section(kind === 'in' ? W('入帳帳戶', 'Into') : W('付款方式', 'Paid with'), h('div', { class: 'q-rowcard' }, rows));
}

// ---- The spending's shape --------------------------------------------------------------

// Fixed (固定收支) against the rest, the fees, and what came back.
function shapeCard(p) {
  const s = shape(B(), p.from, p.to);
  if (!s.fixed && !s.fees && !s.back && !s.owed) return null;
  const cells = [
    ['fixed', W('固定', 'Fixed'), money(s.fixed), pct(s.fixed, s.total)],
    ['var', W('變動', 'Day to day'), money(s.variable), pct(s.variable, s.total)],
    s.fees ? ['fee', W('手續費', 'Fees'), money(s.fees), pct(s.fees, s.total)] : null,
    s.back || s.owed ? ['', W('退回・分攤', 'Money back'), money(s.back), s.owed ? W(`待收 ${money(s.owed)}`, `${money(s.owed)} owed`) : ''] : null
  ].filter(Boolean);
  // (A small donut: fixed, day to day and fees, each its share; a tap names one.)
  const names = { fixed: W('固定', 'Fixed'), var: W('變動', 'Day to day'), fee: W('手續費', 'Fees') };
  const amts = { fixed: s.fixed, var: s.variable, fee: s.fees };
  const ring = donut(
    [{ r: 41, w: 10, parts: ['fixed', 'var', 'fee'].map(k => ({ k, amt: amts[k], color: `var(--mn-${k})` })) }],
    k => (k ? { name: names[k], amt: money(amts[k]), note: pct(amts[k], s.total) } : { name: W('支出', 'Spending'), amt: money(s.total), note: '' }),
    { size: 112 }
  );
  return section(
    W('支出組成', 'Spending makeup'),
    h('div', { class: 'mn-shape' }, [
      ring,
      h(
        'div',
        { class: 'mn-shape-grid' },
        cells.map(([dot, label, v, note]) => h('div', null, [h('small', null, [dot ? h('i', { class: dot }) : null, label]), h('b', { class: 'num', text: v }), note ? h('span', { class: 'num', text: note }) : null]))
      )
    ])
  );
}

// The largest single ones.
function bigCard(kind, p) {
  const list = largest(B(), kind, p.from, p.to);
  if (list.length < 2) return null;
  return section(kind === 'in' ? W('最大筆收入', 'Largest') : W('最大筆支出', 'Largest spends'), h('div', { class: 'q-rowcard' }, list.map(l => entryRow(l.e, { line: l, inCat: true }))));
}

// The places paid most (a store seen twice or more).
function placeCard(kind, p) {
  const list = places(B(), kind, p.from, p.to);
  if (!list.length) return null;
  return section(
    W('常去的店', 'Places'),
    h(
      'div',
      { class: 'q-rowcard' },
      list.map(x => {
        const e = B().entries[x.ids[0]];
        const look = catOf(e?.cat);
        return h('button', { class: 'q-ritem chevron mn-row', type: 'button', onclick: () => openPlace(kind, x.name, p) }, [
          tile(glyph(look.icon), look.color),
          h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: x.name }), h('small', { class: 'num', text: W(`平均 ${plain(Math.round(x.amt / x.n))}`, `${plain(Math.round(x.amt / x.n))} each`) })]),
          val(x.amt, W(`${x.n} 次`, `${x.n}×`))
        ]);
      })
    )
  );
}

// Which weekdays cost most (the average of each over the days of it gone).
function weekCard(p, now) {
  const list = weekdays(B(), p.from, p.to, now);
  const names = en ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['一', '二', '三', '四', '五', '六', '日'];
  const topAt = list.reduce((m, x) => (x.avg > list[m].avg ? x.wd : m), 0);
  // (Only once most weekdays have something: else it's mostly empty, Jay 2026-10-31.)
  if (!list[topAt].avg || list.filter(x => x.avg > 0).length < 5) return null;
  return section(
    W('星期幾花最多', 'By weekday'),
    bars(
      list.map(x => ({ key: x.wd, a: x.avg, label: names[x.wd], say: W(`週${names[x.wd]} 平均 ${money(x.avg)}`, `${names[x.wd]} · ${money(x.avg)} on average`) })),
      { now: topAt, top: W(`週${names[topAt]}平均最多，${money(list[topAt].avg)}`, `${names[topAt]} costs most: ${money(list[topAt].avg)} on average`), cls: 'short' }
    )
  );
}

// The last six months' spending, this one lit, with their average.
function inOutCard(p, now, n = 6) {
  const ym = p.to.slice(0, 7) > now.slice(0, 7) ? now.slice(0, 7) : p.to.slice(0, 7);
  const start = firstDay(B()).slice(0, 7);
  const list = months(B(), ym, n).filter(x => !start || x.ym >= start);
  if (!list.length) return null;
  const inc = list.reduce((n, x) => n + x.in, 0);
  const out = list.reduce((n, x) => n + x.out, 0);
  const k = kept(inc, out);
  return section(
    W('收入與支出', 'Income and spending'),
    bars(
      list.map(x => ({ key: x.ym, a: x.in, b: x.out, label: monthTick(x.ym), say: W(`${monthLabel(x.ym)} 收入 ${short(x.in)} · 支出 ${short(x.out)}`, `${monthLabel(x.ym)} in ${short(x.in)} · out ${short(x.out)}`) })),
      {
        now: ym,
        two: true,
        cls: 'short',
        lead: h('div', { class: 'mn-legend' }, [h('span', null, [h('i', { class: 'a' }), W('收入', 'Income')]), h('span', null, [h('i', { class: 'b' }), W('支出', 'Spending')])]),
        top: k != null ? (k >= 0 ? W(`這幾個月存下 ${Math.round(k * 100)}%`, `${Math.round(k * 100)}% kept over these months`) : W(`這幾個月花超過收入 ${money(out - inc)}`, `${money(out - inc)} more spent than earned`)) : ''
      }
    )
  );
}

// ---- Drilling down -------------------------------------------------------------------

const newest = (a, b) => b.d.localeCompare(a.d) || (b.e.t || 0) - (a.e.t || 0);

// A category's (or one sub's: `sub`, '-' for none) entries: its last twelve
// months as bars, its subs (each its share, tapped to show only its own;
// tapped again for all), then the entries.
function openCat(kind, cat, sub, p) {
  const c = catOf(cat);
  const subKey = l => (subOf(l.sub)?.parent === cat ? l.sub : '');
  const mine = lines(B(), p.from, p.to).filter(l => l.k === kind && l.cat === cat);
  const list = mine.sort(newest);
  const whole = mine.reduce((n, l) => n + l.amt, 0);
  const by = new Map();
  for (const l of mine) by.set(subKey(l), (by.get(subKey(l)) || 0) + l.amt);
  let only = sub ? (sub === '-' ? '' : sub) : null;
  const rows = h('div', { class: 'q-rowcard' });
  const paint = () => rows.replaceChildren(...list.filter(l => only === null || subKey(l) === only).map(l => entryRow(l.e, { day: true, inCat: true, line: l })));
  const parts = [...by].sort((a, b) => b[1] - a[1]);
  const color = k => tint(c.color, parts.findIndex(x => x[0] === k), parts.length);
  // (Its subs as a donut too; a tap on a slice shows only that sub's entries.)
  let showSum = () => {};
  const setOnly = k => {
    only = k;
    showSum();
    for (const el of split.children) el.setAttribute('aria-pressed', String(only !== null && el.dataset.k === only));
    paint();
  };
  const ring =
    parts.length > 1
      ? donut(
          [{ r: 40, w: 12, parts: parts.map(([k, amt]) => ({ k, amt, color: color(k) })) }],
          k => (k != null ? { name: k ? catName(subOf(k), lang) : W('未分細項', 'Other'), amt: money(by.get(k) || 0), note: pct(by.get(k) || 0, whole) } : { name: catName(c, lang), amt: money(whole), note: W(`${parts.length} 項`, `${parts.length} kinds`) }),
          { size: 150, onpick: k => setOnly(k) }
        )
      : null;
  const split =
    parts.length > 1
      ? h(
          'div',
          { class: 'q-rowcard mn-subsplit' },
          parts.map(([k, amt]) =>
            h(
              'button',
              {
                class: 'q-ritem mn-row mn-catrow',
                type: 'button',
                'data-k': k,
                'aria-pressed': String(only === k),
                onclick: () => ring.pick(k)
              },
              [h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: k ? catName(subOf(k), lang) : W('未分細項', 'Other') }), share(amt, whole, color(k))]), val(amt, pct(amt, whole))]
            )
          )
        )
      : null;
  // On top one card (Jay 12-15, the grey bars with no numbers: "that UI is
  // ugly shit"): the amount, beside it what usual is, the same words and
  // number as 跟平常比 (a month), how many entries; under it its own bars
  // in its colour, each with its amount, from when the books start, the
  // period picked lit and a line at usual (or the average of whole periods).
  const now = today();
  const w = state.range === 'custom' ? null : windowOf(state.range, p, now);
  const shownOf = () => (only === null ? whole : by.get(only) || 0);
  const countOf = () => (only === null ? list.length : list.filter(l => subKey(l) === only).length);
  const sumWords = () => {
    const n = countOf();
    return W(`${n} 筆`, `${n} ${n === 1 ? 'entry' : 'entries'}`) + (n > 1 ? W(` · 每筆約 ${plain(Math.round(shownOf() / n))}`, ` · about ${plain(Math.round(shownOf() / n))} each`) : '');
  };
  const ym = p.from.slice(0, 7);
  const uc = state.range === 'month' && !sub && kind === 'out' ? usual(B(), ym, now)?.cats.get(cat) : null;
  const vs = uc?.amt ? againstUsual(whole, uc, now.startsWith(ym)) : null;
  const vsWord = vs && { over: W('超過平常一整月', 'Past a usual month'), near: W('快到平常一整月', 'Almost a usual month'), more: W(`比平常多 ${plain(vs.diff)}`, `${plain(vs.diff)} over usual`), less: W(`比平常少 ${plain(-vs.diff)}`, `${plain(-vs.diff)} under usual`), same: W('跟平常差不多', 'About usual'), later: W('這個月還沒有', 'None yet this month') }[vs.say];
  let chart = null;
  if (w) {
    const subKeyOk = l => !sub || (sub === '-' ? !subKey(l) : l.sub === sub);
    const list = trendOf(B(), kind, w.from, w.to, w.unit, l => l.cat === cat && subKeyOk(l)).filter(x => x.key >= periodKey(w.unit, firstDay(state.books) || now));
    const cur = periodKey(w.unit, now);
    const done = list.filter(x => wholePeriod(w.unit, x.key, cur, now));
    const avg = uc?.amt || (done.length > 1 ? Math.round(done.reduce((n, x) => n + x.amt, 0) / done.length) : 0);
    const name = k => (w.unit === 'year' ? (en ? k : `${k}年`) : w.unit === 'month' ? monthLabel(k) : w.unit === 'day' ? dayLabel(k) : W(`${dayLabel(k, { week: false })}那週`, `Week of ${dayLabel(k, { week: false })}`));
    const unitName = { day: W('每天', 'a day'), week: W('每週', 'a week'), month: W('每月', 'a month'), year: W('每年', 'a year') }[w.unit];
    const few = list.slice(-12);
    if (list.filter(x => x.amt).length > 1)
      chart = bars(
        few.map(x => ({ key: x.key, a: x.amt, label: w.unit === 'year' ? x.key : w.unit === 'month' ? monthTick(x.key) : `${Number(x.key.slice(8))}`, say: `${name(x.key)} · ${money(x.amt)}` })),
        { now: periodKey(w.unit, p.from), vals: few.length <= 8, line: avg, color: c.color, cls: 'short', top: !avg ? '' : uc?.amt ? W(`平常一個月 ${plain(avg)}`, `Usual month ${plain(avg)}`) : W(`${unitName}平均 ${plain(avg)}`, `${plain(avg)} ${unitName} on average`) }
      );
  }
  paint();
  if (ring && only !== null) ring.pick(only);
  const title = sub && sub !== '-' ? `${catName(c, lang)} › ${catName(subOf(sub), lang)}` : catName(c, lang);
  const tone = vs ? (vs.say === 'over' ? 'over' : vs.say === 'more' || vs.say === 'near' ? 'ahead' : vs.say === 'less' ? 'under' : '') : '';
  const head = h('div', { class: 'mn-cat-head', style: `--mn-bar:${c.color}` }, [
    h('div', { class: 'mn-cat-top' }, [
      tile(glyph(c.icon), c.color),
      h('div', { class: 'mn-cat-sum' }, [
        h('b', { class: 'num q-fit', text: money(shownOf()) }),
        h('small', { text: sumWords() })
      ]),
      // (The usual month is the chart's dashed line, said under it; here only usual by today, or the month with no chart.)
      vs ? h('div', { class: `mn-cat-vs ${tone}`.trim() }, [h('b', { text: vsWord }), vs.by ? h('small', { class: 'num', text: W(`平常這時 ${plain(vs.ref)}`, `usual by now ${plain(vs.ref)}`) }) : !chart ? h('small', { class: 'num', text: W(`平常一個月 ${plain(uc.amt)}`, `usual month ${plain(uc.amt)}`) }) : null]) : null
    ]),
    chart
  ]);
  showSum = () => {
    head.querySelector('.mn-cat-sum b').textContent = money(shownOf());
    head.querySelector('.mn-cat-sum small').textContent = sumWords();
  };
  sheet({ title, subtitle: p.label, detent: 'large', body: [head, ring ? h('div', { class: 'mn-donut-sheet' }, [ring]) : null, split, rows] });
}

// An account's (or one way to pay's) entries in the period.
function openPay(kind, a, via, p) {
  const list = lines(B(), p.from, p.to)
    .filter(l => l.k === kind && (l.e.a === a || (l.e.also || []).some(x => x.a === a)) && (via == null || (l.e.a === a && (l.e.via || '') === via)))
    .sort(newest);
  const sum = byAccount(B(), kind, p.from, p.to).find(x => x.a === a);
  const amt = via == null ? sum?.amt || 0 : sum?.ways.find(w => w.via === via)?.amt || 0;
  const name = via ? card(via)?.name || '' : a ? acctName(a) : W('沒有帳戶', 'No account');
  sheet({ title: name, subtitle: `${p.label} · ${money(amt)}`, detent: 'large', body: [h('div', { class: 'q-rowcard' }, list.map(l => entryRow(l.e, { day: true, inAcct: true, line: l })))] });
}

// A place's entries in the period.
function openPlace(kind, name, p) {
  const list = lines(B(), p.from, p.to)
    .filter(l => l.k === kind && !l.fee && sameplace(placeOf(l.e), name))
    .sort(newest);
  sheet({ title: name, subtitle: `${p.label} · ${money(list.reduce((n, l) => n + l.amt, 0))}`, detent: 'large', body: [h('div', { class: 'q-rowcard' }, list.map(l => entryRow(l.e, { day: true, line: l })))] });
}

// ---- Against what's usual ----------------------------------------------------------

// 跟平常比 (Jay 2026-12-12: "compare it with the last few months… so I know my
// leisure is almost up my average… consider the flaw of average"): the month
// and each category against the usual month (lib/stats.mjs usual: the median
// of up to six whole months before, a month logged from late left out). Each
// bar is the usual month; its fill what's spent; while the month runs, a mark
// where usual is by today (rent paid on the 1st puts it early), and the words
// say whether that's ahead. The head says what usual is made of: one month is
// called last month, never an average. The number beside it is what the words
// compare with: usual by today (平常這時), or the whole month for a category
// paid once or twice a month (lib/stats.mjs againstUsual).
function usualCard(p, now) {
  const ym = p.from.slice(0, 7);
  const u = usual(B(), ym, now);
  if (!u) return null;
  const run = now.startsWith(ym);
  const spent = new Map(byCat(B(), 'out', p.from, run ? now : p.to).map(c => [c.cat, c.amt]));
  const all = [...spent.values()].reduce((n, v) => n + v, 0);
  const cats = [...new Set([...spent.keys(), ...[...u.cats].filter(([, x]) => x.amt).map(([c]) => c)])]
    .map(cat => ({ cat, amt: spent.get(cat) || 0, u: u.cats.get(cat) || { amt: 0, soFar: 0 } }))
    .map(x => ({ ...x, v: againstUsual(x.amt, x.u, run) }))
    .sort((a, b) => (a.v.say === 'none') - (b.v.say === 'none') || b.v.diff - a.v.diff || b.amt - a.amt);
  // (Short, so they fit beside the amounts at 320; the bar's mark says "by now".)
  const word = v =>
    ({
      none: W('平常沒有', 'Not usual'),
      over: W('超過平常一整月', 'Past usual'),
      near: W('快到平常一整月', 'Almost at usual'),
      more: W(`比平常多 ${plain(v.diff)}`, `Over by ${plain(v.diff)}`),
      less: W(`比平常少 ${plain(-v.diff)}`, `Under by ${plain(-v.diff)}`),
      same: W('跟平常差不多', 'About usual'),
      later: W('這個月還沒有', 'None yet this month')
    })[v.say];
  const row = (look, name, amt, x, onclick) => {
    const v = { ...againstUsual(amt, x, run), u: x };
    const tone = v.say === 'over' ? ' over' : v.say === 'more' || v.say === 'near' ? ' ahead' : '';
    return h(onclick ? 'button' : 'div', { class: `q-ritem${onclick ? ' chevron' : ''} mn-row mn-budget mn-usual`, ...(onclick ? { type: 'button', onclick } : {}) }, [
      look ? tile(glyph(look.icon), look.color) : tile(glyph('target'), '#8e8e93'),
      h('span', { class: 'q-ritem-text' }, [
        h('span', { class: 'q-ritem-title', text: name }),
        h('span', { class: 'mn-usual-bar' }, [h('span', { class: `mn-share${tone}` }, [h('i', { style: `width:${Math.min(100, v.fill * 100)}%` })]), v.mark != null && v.mark > 0 && v.mark < 1 ? h('i', { class: 'mn-usual-mark', style: `left:${(v.mark * 100).toFixed(1)}%` }) : null]),
        h('small', { text: word(v) })
      ]),
      h('span', { class: 'mn-catval' }, [h('b', { class: 'num', text: money(amt) }), h('small', { class: 'num', text: v.by ? W(`平常這時 ${plain(v.ref)}`, `usual by now ${plain(v.ref)}`) : W(`平常 ${plain(x.amt || 0)}`, `usual ${plain(x.amt || 0)}`) })])
    ]);
  };
  const n = u.months.length;
  const note = n === 1 ? W('平常＝上個月', 'last month') : n === 2 ? W('平常＝前 2 個月平均', '2-month average') : W(`平常＝前 ${n} 個月的中位數`, `median of ${n} months`);
  return section(
    W('跟平常比', 'Vs usual'),
    h('div', { class: 'q-rowcard' }, [
      row(null, W('全部支出', 'All spending'), all, { amt: u.amt, soFar: u.soFar }, null),
      ...cats.map(x => row(catOf(x.cat), catName(catOf(x.cat), lang), x.amt, x.u, () => openCat('out', x.cat, '', p)))
    ]),
    note
  );
}

// ---- Budgets ----------------------------------------------------------------------

function budgetCard(ym, now, redraw) {
  const list = budgetState(state.books, ym, now);
  const edit = h('button', { type: 'button', text: W('編輯', 'Edit'), onclick: () => openBudgets(redraw) });
  // (None set: nothing here; 預算 is set from 工具, where its tile always is.)
  if (!list.length) return null;
  return h('section', { class: 'q-section' }, [
    h('div', { class: 'q-section-head' }, [h('h2', { text: W('預算', 'Budget') }), edit]),
    h(
      'div',
      { class: 'q-rowcard' },
      list.map(x => {
        const c = x.cat ? catOf(x.cat) : null;
        const over = x.left < 0;
        const ahead = !over && x.pace > 1.05;
        return h('div', { class: 'q-ritem mn-budget' }, [
          c ? tile(glyph(c.icon), c.color) : tile(glyph('target'), '#8e8e93'),
          h('span', { class: 'q-ritem-text' }, [
            h('span', { class: 'q-ritem-title', text: c ? catName(c, lang) : W('每月總預算', 'Monthly budget') }),
            h('span', { class: `mn-share${over ? ' over' : ahead ? ' ahead' : ''}` }, [h('i', { style: `width:${Math.min(100, Math.max(2, x.share * 100))}%` })]),
            h('small', { text: over ? W(`超出 ${money(-x.left)}`, `${money(-x.left)} over`) : x.perDay && now.startsWith(ym) ? W(`每天可花 ${money(x.perDay)}`, `${money(x.perDay)} a day`) : W(`剩 ${money(x.left)}`, `${money(x.left)} left`) })
          ]),
          h('span', { class: 'mn-catval' }, [h('b', { class: 'num', text: money(x.spent) }), h('small', { class: 'num', text: `/ ${plain(x.amt)}` })])
        ]);
      })
    )
  ]);
}

export function openBudgets(redraw = () => {}) {
  const b = state.books;
  const have = Object.fromEntries(live(b.budgets).map(x => [x.cat, x]));
  const rows = [{ cat: '', name: W('每月總預算', 'Monthly budget'), icon: 'target', color: '#8e8e93' }, ...catList('out').map(c => ({ cat: c.id, name: catName(c, lang), icon: c.icon, color: c.color }))];
  const inputs = new Map();
  const body = h(
    'div',
    { class: 'q-rowcard mn-budget-edit' },
    rows.map(r => {
      const i = h('input', { class: 'q-field num', type: 'text', inputmode: 'numeric', placeholder: W('不設', 'None'), value: have[r.cat]?.amt ? String(have[r.cat].amt) : '', 'aria-label': r.name });
      inputs.set(r.cat, i);
      return h('label', { class: 'q-ritem' }, [tile(glyph(r.icon), r.color), h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: r.name })]), i]);
    })
  );
  const s = sheet({
    title: W('每月預算', 'Monthly budgets'),
    detent: 'large',
    body: [body],
    foot: h('div', { class: 'q-sheet-foot' }, [
      h('button', {
        class: 'q-btn primary block',
        type: 'button',
        text: W('儲存', 'Save'),
        onclick: () => {
          for (const [cat, i] of inputs) {
            const amt = ntOf(i.value);
            const was = have[cat];
            if (amt > 0 && amt !== was?.amt) put(b, 'budgets', { id: was?.id || `b-${cat || 'all'}`, cat, amt });
            else if (!amt && was) drop(b, 'budgets', was.id);
          }
          s.close();
          saved();
          toast(W('預算已更新', 'Budgets saved'));
          redraw();
        }
      })
    ])
  });
}
