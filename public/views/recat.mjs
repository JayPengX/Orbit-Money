// 分類更新了 (Jay 2026-12-12): the first open after the fifteen (lib/cats.mjs
// redoCats) says what moved and lets the person change it. "upon entering the
// app we tell them we will be auto assigning them to the new ones and they can
// still manually change them." Each group (where it was · how many → where it
// went) changes as one; the ones nothing honest placed (待分類) are listed to
// pick, one by one, or with 幫我分 (AI, behind the tap: its picks shown, the
// person applies them). From 分類 it opens again for a month, or while
// anything waits.
// pickCat is the one category picker with a search (找): by name, by what goes
// in each (its hint), by words of a buy.
import { h, icons, tile, sheet, search, toast } from '#kit/ui.mjs';
import * as kitAI from '#kit/ai.mjs';
import { catList, subsOf, catOf, subOf, catName, glyph, hintOf, findCats, useBooksCats, wordsOf } from '../lib/cats.mjs';
import { put, live } from '../lib/books.mjs';
import { state, W, en, lang, money, saved, dayLabel } from '../shell.mjs';

const MONTH = 30 * 86_400_000;
const loose = b => (b.opt?.recat?.loose || []).map(id => b.entries[id]).filter(e => e && !e.del && (e.cat === 'other' || e.cat === 'otherin') && !e.sub);
const liveIds = (b, g) => [...g.e.filter(id => b.entries[id] && !b.entries[id].del), ...g.r.filter(id => b.recur[id] && !b.recur[id].del)];

// (Books with nothing that moved, a new phone's, never see it.)
const moved = r => Boolean(r && (r.groups?.length || r.loose?.length || r.budgets?.length));
export function recatOpen(b) {
  const r = b.opt?.recat;
  if (!moved(r)) return false;
  return !r.seen || loose(b).length > 0 || Date.now() - (r.at || 0) < MONTH;
}
export const recatDue = b => moved(b.opt?.recat) && !b.opt.recat.seen;

// "Top › Sub", or the top alone.
const placeName = (cat, sub) => (sub && subOf(sub) ? `${catName(catOf(cat), lang)} › ${catName(subOf(sub), lang)}` : catName(catOf(cat), lang));
const toName = id => (id.includes(':') ? placeName(id.split(':')[0], id) : placeName(id, ''));
const lead = id => {
  const c = catOf(id.split(':')[0]);
  return tile(glyph(c.icon), c.color);
};

// Pick a category or a sub: every one of the kind, or what a search finds → { cat, sub } | null.
export function pickCat({ kind = 'out', title = W('選分類', 'Pick a category'), current = '', query = '' } = {}) {
  return new Promise(resolve => {
    let done = false;
    const finish = v => {
      if (done) return;
      done = true;
      resolve(v);
      s.close();
    };
    const rows = h('div', { class: 'mn-pickcat' });
    const row = (cat, sub, note) =>
      h('button', { class: `q-ritem mn-row${(sub || cat) === current ? ' on' : ''}`, type: 'button', onclick: () => finish({ cat, sub }) }, [
        sub && !note ? h('span', { class: 'mn-pickcat-gap', 'aria-hidden': 'true' }) : tile(glyph(catOf(cat).icon), catOf(cat).color),
        h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: note ? placeName(cat, sub) : catName(sub ? subOf(sub) : catOf(cat), lang) }), h('small', { text: hintOf(sub ? subOf(sub) : catOf(cat), lang) })]),
        (sub || cat) === current ? h('span', { class: 'q-pick-on', 'aria-hidden': 'true', html: icons.check }) : null
      ]);
    const draw = (q = '') => {
      const t = q.trim();
      if (t) {
        const hits = findCats(t, kind);
        rows.replaceChildren(hits.length ? h('div', { class: 'q-rowcard' }, hits.map(x => row(x.cat, x.sub, true))) : h('p', { class: 'mn-hint', text: W('找不到，換個說法試試，或從下面選。', 'Nothing found: try other words.') }));
        return;
      }
      rows.replaceChildren(...catList(kind).map(c => h('div', { class: 'q-rowcard' }, [row(c.id, ''), ...subsOf(c.id).map(x => row(c.id, x.id))])));
    };
    const box = search({ placeholder: W('找：買了什麼、做什麼用', 'Find: what it was, what for'), value: query, onInput: draw });
    draw(query);
    const s = sheet({ title, detent: 'large', cls: 'mn-pickcat-sheet', body: [box, rows], onClose: () => finish(null) });
  });
}

// Move every record of a group to a new place (and what came back off them).
function moveGroup(b, g, to) {
  const now = Date.now();
  const [cat, sub] = to.includes(':') ? [to.split(':')[0], to] : [to, ''];
  for (const [col, ids] of [['entries', g.e], ['recur', g.r]])
    for (const id of ids) {
      const e = b[col][id];
      if (!e || e.del) continue;
      const was = e.sub || e.cat;
      if (was !== g.to) continue;
      put(b, col, { ...e, cat, sub }, now);
      if (col === 'entries') for (const x of live(b.entries)) if (x.k === 'back' && x.of === id) put(b, 'entries', { ...x, cat, sub }, now);
    }
  g.to = to;
}

function placeOne(b, e, cat, sub) {
  const now = Date.now();
  put(b, 'entries', { ...e, cat, sub }, now);
  for (const x of live(b.entries)) if (x.k === 'back' && x.of === e.id) put(b, 'entries', { ...x, cat, sub }, now);
}

export function openRecat(onDone = () => {}) {
  const b = state.books;
  const body = h('div', { class: 'mn-recat' });
  let ideas = {};
  const keep = fn => {
    const r = { ...b.opt.recat, groups: b.opt.recat.groups.map(g => ({ ...g })) };
    fn(r);
    b.opt = { ...b.opt, recat: r };
  };
  const s = sheet({
    title: W('分類更新了', 'Categories updated'),
    detent: 'large',
    cls: 'mn-recat-sheet',
    body: [body],
    foot: h('div', { class: 'q-sheet-foot' }, [h('button', { class: 'q-btn primary block', type: 'button', text: W('好', 'Done'), onclick: () => s.close() })]),
    onClose: () => {
      if (!b.opt.recat.seen) keep(r => (r.seen = Date.now()));
      saved();
      onDone();
    }
  });

  function paint() {
    useBooksCats(b);
    const r = b.opt.recat;
    const groups = r.groups.map(g => ({ g, n: liveIds(b, g).length })).filter(x => x.n).sort((x, y) => (y.g.at || 0) - (x.g.at || 0) || y.n - x.n);
    const waiting = loose(b);
    const parts = [h('p', { class: 'mn-recat-lead', text: W('分類換成用途來分，收入看錢從哪來，更好找。舊的紀錄已經自動搬好；搬得不對，點「改」就整組換。', 'Categories now go by what the money was for, and income by where it came from. Your entries have moved; if a group landed wrong, tap Change to move it all.') })];
    if (groups.length)
      parts.push(
        h('section', { class: 'q-section' }, [
          h('div', { class: 'q-section-head' }, [h('h2', { text: W('搬到哪裡', 'What moved') })]),
          h('div', { class: 'q-rowcard' }, groups.map(({ g, n }) =>
            h('div', { class: 'q-ritem mn-row mn-recat-row' }, [
              lead(g.to),
              h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: toName(g.to) }), h('small', { text: W(`${n} 筆 · 從 ${g.from[0]}`, `${n} from ${g.from[1]}`) })]),
              h('button', { class: 'q-btn tinted small', type: 'button', text: W('改', 'Change'), onclick: async () => {
                const to = await pickCat({ kind: catOf(g.to.split(':')[0]).k === 'in' ? 'in' : 'out', current: g.to, title: W(`${g.from[0]} 的 ${n} 筆搬到`, `Move ${n} from ${g.from[1]} to`) });
                if (!to) return;
                const id = to.sub || to.cat;
                if (id === g.to) return;
                keep(rr => {
                  const gg = rr.groups.find(x => x.fromId === g.fromId && x.to === g.to);
                  moveGroup(b, gg, id);
                });
                saved();
                paint();
                toast(W(`${n} 筆搬到 ${toName(id)}`, `${n} moved to ${toName(id)}`));
              } })
            ]))
          )
        ])
      );
    if (waiting.length) {
      const any = Object.keys(ideas).length;
      parts.push(
        h('section', { class: 'q-section' }, [
          h('div', { class: 'q-section-head' }, [h('h2', { text: W(`待分類 ${waiting.length} 筆`, `To sort: ${waiting.length}`) })]),
          h('p', { class: 'mn-hint', text: W('這些舊的分類說不出用途（像只寫「購物」），先放在「其他」，選一下就好。', 'Their old category said nothing of what they were for (just “Shopping”), so they wait in Other.') }),
          h('div', { class: 'q-rowcard' }, waiting.map(e => {
            const idea = ideas[e.id];
            const words = wordsOf(e).trim();
            return h('div', { class: 'q-ritem mn-row mn-recat-row' }, [
              h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: words || W('（沒有備註）', '(no note)') }), h('small', { text: `${dayLabel(e.d)} · ${money(e.amt)}` }), idea ? h('small', { class: 'mn-recat-idea', text: `${W('建議', 'Idea')}：${toName(idea)}` }) : null]),
              h('button', { class: 'q-btn tinted small', type: 'button', text: idea ? W('換', 'Other') : W('選', 'Pick'), onclick: async () => {
                const to = await pickCat({ kind: e.k === 'in' ? 'in' : 'out', query: words.slice(0, 20), title: words || W('選分類', 'Pick a category') });
                if (!to) return;
                placeOne(b, e, to.cat, to.sub);
                delete ideas[e.id];
                saved();
                paint();
              } })
            ]);
          })),
          any
            ? h('div', { class: 'mn-recat-ai' }, [kitAI.aiNote(W('AI 建議的分類，套用前都能換。', 'AI’s ideas; change any before applying.')), h('button', { class: 'q-btn primary small', type: 'button', text: W(`套用 ${any} 個建議`, `Apply ${any}`), onclick: () => {
                for (const [id, to] of Object.entries(ideas)) {
                  const e = b.entries[id];
                  if (e) placeOne(b, e, to.split(':')[0], to.includes(':') ? to : '');
                }
                ideas = {};
                saved();
                paint();
              } })])
            : h('div', { class: 'mn-recat-ai' }, [kitAI.aiTap(W('幫我分', 'Sort them for me'), e => sortWithAi(e.currentTarget, waiting))])
        ])
      );
    }
    if (r.budgets?.length)
      parts.push(h('p', { class: 'mn-hint', text: r.budgets.map(x => W(`「${x.from === 'shop' ? '購物' : x.from === 'digital' ? '數位' : x.from}」的預算 ${money(x.amt)} 移到 ${x.to ? toName(x.to) : '（刪除）'}`, `The ${x.from} budget, ${money(x.amt)}, now on ${x.to ? toName(x.to) : '(removed)'}`)).join(W('；', '; ')) }));
    parts.push(h('p', { class: 'mn-hint', text: W('也都能在 工具 › 分類 改；刪掉的預設分類，那裡隨時加得回來。', 'Tools › Categories changes anything, and brings back any default you delete.') }));
    body.replaceChildren(...parts);
  }

  // 幫我分: the words and amounts of what waits, with our categories and what goes in each.
  async function sortWithAi(btn, waiting) {
    const host = h('div', { class: 'mn-recat-think' });
    btn.replaceWith(host);
    const cats = [];
    for (const k of ['out', 'in'])
      for (const c of catList(k)) {
        cats.push({ id: c.id, name: catName(c, 'zh'), k, hint: hintOf(c, 'zh').slice(0, 60) });
        for (const x of subsOf(c.id)) cats.push({ id: x.id, name: `${catName(c, 'zh')} › ${catName(x, 'zh')}`, k, hint: hintOf(x, 'zh').slice(0, 60) });
      }
    const items = waiting.slice(0, 40).map(e => ({ id: e.id, text: wordsOf(e).trim().slice(0, 80), amt: Number(e.amt) || 0, k: e.k === 'in' ? 'in' : 'out' }));
    const r = await kitAI.aiFlow(host, { feature: 'money-sort', input: { items, cats, lang: en ? 'en' : 'zh' }, thinking: W('分類中…', 'Sorting…') });
    if (!s.el.isConnected) return;
    if (r.error) {
      host.replaceChildren(h('p', { class: 'mn-hint', text: kitAI.aiSays(r.error, r.left) }));
      return;
    }
    const ok = new Map(cats.map(c => [c.id, c.k]));
    for (const x of r.out?.picks || []) {
      const it = items.find(i => i.id === x.id);
      if (it && ok.get(x.cat) === it.k && x.cat !== 'other' && x.cat !== 'otherin') ideas[x.id] = x.cat;
    }
    if (!Object.keys(ideas).length) toast(W('AI 也看不出來，自己選一下吧', 'AI couldn’t tell either'));
    paint();
  }

  paint();
  return s;
}
