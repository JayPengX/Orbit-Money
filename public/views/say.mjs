// 用說的記帳 (Jay 11-10; redone 12-15: "the AI box need redesign for it's
// short and easy purpose"): one line typed or dictated ("午餐 120 捷運 30",
// "昨天 全聯", "一百二 便當") and, as it's typed, what it will log: each
// entry's tile, its name, its category and way to pay, its amount. One
// button logs them. The phone reads it (lib/say.mjs, nothing sent); a line it
// can't read goes to the Worker's AI (money-say) only on that button's tap.
// Every category and way to pay is the person's own likeliest (placeBuys,
// the guesses 記一筆 makes); nothing said for the amount: 記一筆 opens with
// it left to type. A tap on a row opens it in 記一筆 to change before it's kept.
import { h, sheet, toast } from '#kit/ui.mjs';
import * as kitAI from '#kit/ai.mjs';
import { readSay, placeBuys } from '../lib/say.mjs';
import { put, drop, replayReloads, touches } from '../lib/books.mjs';
import { catOf, subOf, catName, shownCat } from '../lib/cats.mjs';
import { state, W, en, lang, today, money, dayLabel, saved, acct, card } from '../shell.mjs';
import { openEntry, payOptions, lastPay } from './entry.mjs';
import { lists } from './photo.mjs';
import { whatTile } from './pics.mjs';

const usable = p => p && acct(p.a) && !acct(p.a).closed && (!p.via || (card(p.via) && !card(p.via).closed));

export function openSay() {
  let open = true;
  // What's shown: the phone's read of the line as it stands, or the AI's of the line it was sent.
  let rows = [];
  let byAI = '';
  const input = h('textarea', { class: 'mn-say-in', rows: '1', maxlength: '400', enterkeyhint: 'done', autocomplete: 'off', placeholder: W('午餐 120、捷運 30', 'Lunch 120, bus 30'), 'aria-label': W('花了什麼、多少', 'What you spent') });
  const list = h('div', { class: 'q-rowcard mn-say-rows' });
  const note = h('div', { class: 'mn-say-note', 'aria-live': 'polite' });
  const go = h('button', { class: 'q-btn primary block mn-say-go', type: 'button', onclick: () => act() });
  const s = sheet({ title: W('用說的記帳', 'Say it'), detent: 'medium', cls: 'mn-say', body: [input, list, note], foot: h('div', { class: 'q-sheet-foot' }, [go]), onClose: () => (open = false) });

  const fit = () => ((input.style.height = ''), (input.style.height = `${Math.min(input.scrollHeight, 120)}px`));
  const place = buys => placeBuys(buys, state.books, { today: today() }).map(x => ({ ...x, pay: [...(x.pay ? [{ a: x.pay.split('|')[0], via: x.pay.split('|')[1] || '' }] : []), ...x.pays].find(usable) || lastPay() }));
  let t = 0;
  input.addEventListener('input', () => {
    fit();
    clearTimeout(t);
    t = setTimeout(read, 120);
  });
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) e.preventDefault(), act();
  });
  function read() {
    const text = input.value.trim();
    if (byAI && byAI === text) return;
    byAI = '';
    const own = text ? readSay(text, today()) : null;
    rows = own ? place(own) : [];
    paint();
  }

  const payName = p => {
    const o = payOptions().find(x => x.a === p?.a && x.via === (p?.via || ''));
    return o?.short || o?.label || '';
  };
  function paint() {
    const text = input.value.trim();
    list.replaceChildren(
      ...rows.map(x => {
        const look = subOf(x.sub) || catOf(x.cat || shownCat(x.k));
        const what = x.sub ? catName(subOf(x.sub), lang) : catName(catOf(x.cat || shownCat(x.k)), lang);
        const small = [x.day !== today() ? dayLabel(x.day, { week: false }) : '', x.store && x.store !== what ? what : '', payName(x.pay)].filter(Boolean).join(' · ');
        return h('button', { class: 'q-ritem chevron mn-row mn-say-row', type: 'button', onclick: () => edit(x) }, [
          whatTile(catOf(x.cat || shownCat(x.k)), x.sub, 36),
          h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: x.store || what }), h('small', { text: small })]),
          x.total ? h('span', { class: `q-ritem-value num${x.k === 'in' ? ' mn-amt in' : ''}`, text: money(x.total) }) : h('span', { class: 'q-ritem-value mn-say-blank', text: W('填金額', 'Amount') })
        ]);
      })
    );
    list.hidden = !rows.length;
    const ready = rows.filter(x => x.total > 0).length;
    note.replaceChildren(
      ...[
        !text
        ? h('p', { class: 'mn-hint', text: W('一次可以好幾筆，「昨天」也行；沒說金額就留給你填。', 'Several at once, “yesterday” too; no amount, and you type it.') })
        : !rows.length
          ? h('p', { class: 'mn-hint', text: W('這句交給 AI 整理。', 'Orbit AI will sort this one out.') })
          : null
      ].filter(Boolean)
    );
    go.toggleAttribute('data-ai-tap', Boolean(text && !rows.length));
    go.disabled = !text;
    go.textContent = !text || !rows.length ? (text ? W('AI 整理', 'Sort it out') : W('記下', 'Log it')) : !ready ? W('填金額', 'Type the amount') : ready === rows.length ? (ready === 1 ? W('記下', 'Log it') : W(`記下 ${ready} 筆`, `Log ${ready}`)) : W(`記下 ${ready} 筆，其餘再填`, `Log ${ready}, type the rest`);
  }

  // One row to change first: 記一筆 opens it filled in (over this sheet), and it leaves the list.
  function edit(x) {
    rows.splice(rows.indexOf(x), 1);
    if (!rows.length) s.close();
    else paint();
    openEntry({ day: x.day, kind: x.k, amt: x.total, note: x.store, cat: x.cat, sub: x.sub, pay: x.pay, typeAmt: !x.total });
  }

  async function act() {
    const text = input.value.trim();
    if (!text || go.classList.contains('busy')) return;
    clearTimeout(t);
    if (!byAI) read();
    if (rows.length) return log();
    // Only now, on the tap: the AI.
    go.classList.add('busy');
    input.readOnly = true;
    note.replaceChildren();
    try {
      const { cats, pays } = lists();
      const r = globalThis.ORBIT_TEST?.flags?.moneyAiCap
        ? { error: 'cap', left: 0 }
        : await kitAI.aiFlow(note, { feature: 'money-say', input: { text, today: today(), cats, pays, lang: en ? 'en' : 'zh' }, lists: { cat: cats, pay: pays }, titles: { cat: W('分類', 'Category'), pay: W('付款方式', 'Paid with') }, thinking: W('整理中…', 'Sorting it out…') });
      if (!open) return;
      if (r.error) return note.replaceChildren(h('p', { class: 'mn-hint mn-say-err', text: kitAI.aiSays(r.error, r.left) }));
      const buys = r.out?.buys || [];
      if (!buys.length) return note.replaceChildren(h('p', { class: 'mn-hint mn-say-err', text: W('沒看到花了什麼。說說買了什麼，例如「午餐 120」。', 'Nothing spent in that. Say what you bought, like “lunch 120”.') }));
      byAI = text;
      rows = place(buys);
      paint();
    } finally {
      go.classList.remove('busy');
      input.readOnly = false;
    }
  }

  // Each with an amount kept now (復原 takes them back); one without opens 記一筆 to type it.
  function log() {
    const b = state.books;
    const now = Date.now();
    const kept = [];
    for (const [n, x] of rows.filter(r => r.total > 0).entries()) {
      const e = put(b, 'entries', { d: x.day, k: x.k, amt: x.total, cat: x.cat, sub: x.sub, note: x.store, a: x.pay?.a || 'cash', via: x.pay?.via || '', to: '', t: now + n }, now);
      if (x.k === 'out') replayReloads(b, touches(e), e.d, now);
      kept.push(e);
    }
    rows = rows.filter(r => !(r.total > 0));
    if (kept.length) {
      const last = kept.at(-1);
      b.opt = { ...b.opt, lastPay: { a: last.a, via: last.via }, lastCat: { ...(b.opt?.lastCat || {}), [last.k]: last.cat } };
      b.st = Math.round(now / 1000);
      state.day = last.d;
      state.month = last.d.slice(0, 7);
      saved();
    }
    if (rows.length === 1) edit(rows[0]);
    else if (!rows.length) s.close();
    else {
      input.value = '';
      byAI = '';
      fit();
      paint();
      note.replaceChildren(h('p', { class: 'mn-hint', text: W('這幾筆沒說金額，點一下填。', 'No amount for these: tap one to type it.') }));
    }
    if (!kept.length) return;
    const one = kept.length === 1 ? kept[0] : null;
    toast(one ? W(`記好了 · ${money(one.amt)}`, `Logged · ${money(one.amt)}`) : W(`記好 ${kept.length} 筆`, `${kept.length} logged`), {
      action: {
        label: W('復原', 'Undo'),
        onTap: () => {
          for (const e of kept) drop(b, 'entries', e.id), e.k === 'out' && replayReloads(b, touches(e), e.d);
          saved();
        }
      }
    });
  }

  paint();
  // (In the tap that opened it: iOS raises its keys only then; the kit lands the sheet first.)
  input.focus();
}
