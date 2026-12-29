// 問我的帳 (Jay 11-10, the family's AI): ask about your own books in your
// own words ("這個月外食花多少", "錢都怎麼付出去的"). The phone adds up the
// entries into tables (lib/ask.mjs askTables: by category, by how it was
// paid, inside a category, income, places, the largest, against last month,
// by month, this week, the budget); the Worker's AI (money-ask) only picks
// the tables that answer and writes one line, every number checked to be
// one of them. The answer is drawn, never a paragraph (Jay 11-10: "the
// response should never be a plain text"): the line, then those tables as
// rows with bars from the phone's own numbers, the rows it named lit. The
// bar to type in is the sheet's foot, so it sits on the keyboard. Nothing is
// sent until a question is.
import * as kitUI from '#kit/ui.mjs';
import { h, sheet } from '#kit/ui.mjs';
import * as kitAI from '#kit/ai.mjs';
import { askTables, booksFacts, commas } from '../lib/ask.mjs';
import { catOf, subOf, glyph } from '../lib/cats.mjs';
import { payPic } from './pics.mjs';
import { state, W, en, today, lang, money } from '../shell.mjs';

const STARTERS = [
  W('這個月花最多在哪？', 'Where did most of this month go?'),
  W('比上個月多花在哪？', 'What’s up on last month?'),
  W('這個月收入比上個月多嗎？', 'Is income up on last month?'),
  W('預算還剩多少？', 'How much budget is left?')
];

// (The AI writes the figures as given, 12169: shown as the app writes money, 12,169: lib/ask.mjs commas.)

// One table as rows: the label, the amount, how many times or what it was, a bar to the largest.
export function tableCard(t, mark = []) {
  const max = Math.max(1, ...t.rows.map(r => Math.max(r.amt, r.was || 0)));
  const lit = new Set(mark);
  return h('div', { class: 'mn-ask-table' }, [
    h('h4', { text: t.title }),
    ...t.rows.map(r => {
      const sub = r.was != null ? W(`之前 ${money(r.was)}`, `was ${money(r.was)}`) : r.n ? W(`${r.n} 筆`, `${r.n}×`) : '';
      return h('div', { class: `mn-ask-row${lit.has(r.label) ? ' on' : ''}` }, [
        h('span', { class: 'mn-ask-label' }, [h('span', { class: 'q-fit', text: r.label }), sub ? h('small', { text: sub }) : null]),
        h('b', { class: 'num', text: money(r.amt) }),
        h('i', { class: 'mn-ask-bar', 'aria-hidden': 'true' }, [
          r.was != null ? h('i', { class: 'was', style: `width:${(Math.max(0, r.was) / max) * 100}%` }) : null,
          h('i', { class: 'now', style: `width:${(Math.max(0, r.amt) / max) * 100}%` })
        ])
      ]);
    })
  ]);
}

// A row's picture (Jay 11-11: "icon, images… native and beautiful"): a
// category its own tile, a way to pay its card's or account's picture, the
// rest the glyph the table named (the family draws no emoji, 10-19).
const PIC_TINT = { pin: '#d24c49', calendar: '#1881e1', target: '#0e9a3f', card: '#ee7a1f', wallet: '#ca8a04' };
function leadOf(r) {
  if (r.pay) {
    const [a, via] = r.pay.split('|');
    return payPic(a, via || '', 32);
  }
  const c = r.id && (subOf(r.id) ? catOf(subOf(r.id).parent) : catOf(r.id));
  if (c?.icon) return { glyph: glyph(c.icon), color: c.color };
  return r.pic ? { glyph: glyph(r.pic), color: PIC_TINT[r.pic] || '#8e8e93' } : null;
}
// The answer drawn by the kit's one look for AI answers (aiAnswer); a phone
// on an older kit draws the tables as before.
function answerOf(line, shown, mark) {
  const lit = new Set(mark);
  const note = W('AI 挑的表，數字都是你帳本的', 'Tables picked by AI, every figure from your books');
  if (!kitAI.aiAnswer) return h('div', { class: 'mn-ask-a' }, [h('p', { class: 'mn-ask-line', text: commas(line) }), ...shown.map(t => tableCard(t, mark)), kitAI.aiNote(note)]);
  const sections = shown.map(t => {
    const max = Math.max(1, ...t.rows.map(r => Math.max(r.amt, r.was || 0)));
    return {
      title: t.title,
      rows: t.rows.map(r => ({
        lead: leadOf(r),
        label: r.label,
        sub: r.was != null ? W(`之前 ${money(r.was)}`, `was ${money(r.was)}`) : r.n ? W(`${r.n} 筆`, `${r.n}×`) : '',
        value: money(r.amt),
        bar: { now: r.amt, was: r.was ?? null, max },
        on: lit.has(r.label)
      }))
    };
  });
  return kitAI.aiAnswer({ line: commas(line), sections, note });
}

export function openAsk() {
  const talk = h('div', { class: 'mn-ask-talk', 'aria-live': 'polite' });
  let open = true;
  // (The chat's turns, sent with each follow-up: 「那交通呢？」 reads with what came before. The kit's, a week's fallback.)
  const thread = kitAI.aiThread?.();
  const bar = kitAI.aiBar({ placeholder: W('問你的帳…', 'Ask your books…'), label: W('問我的帳', 'Ask my books'), max: 200, onSend: q => go(q) });
  const starters = h('div', { class: 'q-ai-chips mn-ask-starters' }, STARTERS.map(q => h('button', { class: 'q-chip', type: 'button', text: q, onclick: () => go(q) })));
  const hint = h('p', { class: 'mn-hint', text: W('從你的帳算，不會改動任何一筆。', 'From your own entries; nothing is changed.') });
  const foot = h('div', { class: 'q-sheet-foot mn-ask-foot' }, [bar]);
  // (As small as its words until the first question, then full: never a tall empty sheet, Jay 12-29. An older kit: full from the start.)
  const chat = kitUI.chatLog?.(talk, { foot });
  sheet({ title: W('問我的帳', 'Ask my books'), detent: chat ? '' : 'large', cls: 'mn-say mn-ask', body: [hint, starters, talk], foot, onClose: () => (open = false) });
  // (In the tap that opened it: iOS raises its keys only then; the kit lands the sheet first.)
  bar.input.focus();

  async function go(q) {
    if (bar.classList.contains('busy')) return;
    starters.hidden = true;
    bar.busy(true);
    bar.clear();
    const doing = W('翻一下你的帳…', 'Looking through your books…');
    const think = kitAI.aiAnswerWait?.({ text: doing, rows: 3 }) || kitAI.aiThinking(doing);
    const asked = h('p', { class: 'mn-say-you', text: q });
    talk.append(asked, think);
    if (chat) chat.asked(asked);
    else think.scrollIntoView?.({ block: 'nearest' });
    try {
      const day = today();
      // (The question goes in too: a store, a note or a category it names is looked up in the books.)
      const { tables } = askTables(state.books, day, { lang, q });
      const facts = booksFacts(state.books, day, { lang, q });
      const r = globalThis.ORBIT_TEST?.flags?.moneyAiCap ? { error: 'cap', left: 0 } : await kitAI.aiCall('money-ask', { question: q, facts, lang: en ? 'en' : 'zh', ...(thread ? { history: thread.history() } : {}) });
      if (!open) return;
      const line = r.out?.line || r.out?.answer;
      if (line) thread?.add(q, line);
      const shown = (r.out?.show || []).map(id => tables[id]).filter(Boolean);
      const a = line
        ? answerOf(line, shown, r.out?.mark || [])
        : h('p', { class: 'mn-hint mn-say-err', text: r.error ? kitAI.aiSays(r.error, r.left) : W('這個問題從帳本裡看不出來，換個問法試試。', 'Your books don’t say. Try asking another way.') });
      think.replaceWith(a);
      if (chat) chat.answered();
      else a.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' });
    } finally {
      bar.busy(false);
    }
  }
}
