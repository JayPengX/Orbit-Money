// 分類 (from 更多): the person's own categories. Spending's or income's, each
// with its subs; a category opens to its name, look and subs. Anything can be
// renamed, put in order by its grip (the kit's reorder), hidden, or merged into another (its history goes
// with it, and a merge can be undone); one never used can be deleted. The
// built-ins can be hidden or (unused) deleted, and are always offered back.
// Which is whose is always plain (Jay 2026-12-12): ours say 預設, the
// person's 自訂, a default they renamed its own name too.
import { h, icons, tile, sheet, segmented, menu, toast, tick, grip, reorder } from '#kit/ui.mjs';
import { ask } from '#kit/orbit.mjs';
import { catList, catOf, subsOf, subOf, catName, glyph, usesOf, saveCat, renameCat, addCat, orderCats, mergeCat, removeCat, catUndo, useBooksCats, goneDefaults, backDefaults, hintOf, CAT_ICONS, CAT_COLORS } from '../lib/cats.mjs';
import { openRecat, recatOpen } from './recat.mjs';
import { state, W, lang, saved, money, acct, card } from '../shell.mjs';
import { payOptions } from './entry.mjs';
import { ntOf } from '../lib/books.mjs';

const changed = () => (useBooksCats(state.books), saved());
// 預設 or 自訂 beside a name (Jay 2026-12-12: "user need to know which one is
// created by them which one is default"): theirs in the app's colour, ours grey.
const whose = c => h('span', { class: `q-tag mn-whose ${c.mine ? 'tint' : 'gray'}`, text: c.mine ? W('自訂', 'Mine') : W('預設', 'Default') });
const titleOf = c => h('span', { class: 'q-ritem-title mn-whose-row' }, [h('span', { class: 'mn-whose-name', text: catName(c, lang) }), whose(c)]);
// A default renamed: what it's called by us.
const origOf = c => (c.orig ? W(`原本叫 ${c.orig.zh}`, `Was ${c.orig.en}`) : '');
// The subs in a line that never runs off: past three, the first two and the count.
const subLine = c => {
  const n = c.subs.filter(x => !x.hidden).map(x => catName(x, lang));
  if (!n.length) return W('沒有細項', 'No subs');
  return n.length > 3 ? W(`${n.slice(0, 2).join('、')} 等 ${n.length} 項`, `${n.slice(0, 2).join(', ')} +${n.length - 2}`) : n.join(W('、', ', '));
};

export function openCats(kind = 'out') {
  const b = state.books;
  let k = kind;
  let open = '';
  let lookOpen = false;
  const box = h('div', { class: 'mn-catedit' });
  const foot = h('div', { class: 'q-sheet-foot' });
  const s = sheet({ title: W('分類', 'Categories'), detent: 'large', cls: 'mn-catsheet', body: [box], foot });
  const title = s.el.querySelector('.q-sheet-head h2');

  // A card of rows put in order by their grips: the order saved, the page drawn again.
  const ordered = rows => {
    const card = h('div', { class: 'q-rowcard' }, rows);
    reorder(card, { onChange: ids => (orderCats(b, ids), changed(), paint()) });
    return card;
  };
  function paint() {
    useBooksCats(b);
    return open ? paintOne(open) : paintList();
  }

  // ---- Every category -------------------------------------------------------------
  function paintList() {
    title.textContent = W('分類', 'Categories');
    s.el.setAttribute('data-detent', 'large');
    const kinds = segmented(
      [
        { id: 'out', label: W('支出', 'Spending') },
        { id: 'in', label: W('收入', 'Income') }
      ],
      { value: k, label: W('種類', 'Kind'), onChange: x => ((k = x), paint()) }
    );
    // Each opens to its own page; its grip puts it in order (kit reorder).
    const rows = catList(k, { all: true }).map(c =>
      h('div', { class: `q-ritem mn-row${c.hidden ? ' mn-hiddencat' : ''}`, 'data-q-key': c.id }, [
        h('button', { class: 'q-row-open', type: 'button', onclick: () => ((open = c.id), paint()) }, [
          tile(glyph(c.icon), c.color),
          h('span', { class: 'q-ritem-text' }, [titleOf(c), h('small', { text: c.hidden ? W('已隱藏', 'Hidden') : origOf(c) || subLine(c) })])
        ]),
        grip(W(`拖曳排序：${catName(c, lang)}`, `Reorder ${catName(c, lang)}`))
      ])
    );
    // (The defaults deleted, offered back; what the 12-12 update moved, to look over.)
    const gone = goneDefaults().filter(c => c.k === k && !c.parent);
    const back = gone.length
      ? h('div', { class: 'q-rowcard' }, [h('button', { class: 'q-ritem chevron mn-row', type: 'button', onclick: () => (backDefaults(b), changed(), paint(), toast(W('預設分類都加回來了', 'Defaults are back'))) }, [tile(icons.plus, '#8e8e93'), h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('加回刪掉的預設分類', 'Bring back deleted defaults') }), h('small', { text: gone.map(c => catName(c, lang)).join(W('、', ', ')) })])])])
      : null;
    const recat = recatOpen(b)
      ? h('div', { class: 'q-rowcard' }, [h('button', { class: 'q-ritem chevron mn-row', type: 'button', onclick: () => openRecat(() => paint()) }, [tile(glyph('repeat'), '#8e8e93'), h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('這次分類更新搬了什麼', 'What the category update moved') }), h('small', { text: W('不對的可以改', 'Change anything that’s wrong') })])])])
      : null;
    box.replaceChildren(...[recat, kinds, ordered(rows), back, h('p', { class: 'mn-hint', text: W('預設是 Orbit 的分類，自訂是你加的；刪掉的預設隨時能加回來。', 'Default ones are Orbit’s, Mine are yours; deleted defaults can always come back.') })].filter(Boolean));
    foot.replaceChildren(h('button', { class: 'q-btn primary block', type: 'button', onclick: () => newCat() }, [h('span', { html: icons.plus }), W('新增分類', 'New category')]));
  }
  async function newCat() {
    const name = await nameAsk(W('新分類', 'New category'), '');
    if (!name) return;
    const c = addCat(b, { k, zh: name, icon: 'grid', color: CAT_COLORS[catList(k, { all: true }).length % CAT_COLORS.length] });
    changed();
    open = c.id;
    paint();
  }

  // ---- One category ---------------------------------------------------------------
  function paintOne(id) {
    const c = catOf(id);
    if (c.id !== id) return ((open = ''), paintList());
    title.textContent = catName(c, lang);
    // (As tall as what's in it: a category with two subs isn't a full-height page.)
    s.el.removeAttribute('data-detent');
    const back = h('button', { class: 'mn-backlink', type: 'button', onclick: () => ((open = ''), (lookOpen = false), paint()) }, [h('span', { html: icons.chevron }), W('所有分類', 'All categories')]);
    const head = h('div', { class: 'mn-cathead' }, [
      // (The look waits behind the tile: the subs are what's opened for.)
      h('button', { class: 'mn-cathead-t', type: 'button', 'aria-label': W('顏色和圖示', 'Colour and icon'), 'aria-expanded': String(lookOpen), onclick: () => ((lookOpen = !lookOpen), paint()) }, [tile(glyph(c.icon), c.color, 'lg'), h('span', { class: 'mn-cathead-edit', html: icons.pencil })]),
      h('span', { class: 'mn-catname-box' }, [
        h('button', { class: 'mn-pill mn-catname', type: 'button', onclick: async () => {
          const name = await nameAsk(W('名稱', 'Name'), catName(c, lang));
          if (renameCat(b, c, name, lang)) (changed(), paint());
        } }, [h('span', { class: 'mn-pill-t', text: catName(c, lang) }), h('span', { html: icons.pencil })]),
        h('span', { class: 'mn-catname-who' }, [whose(c), c.orig ? h('small', { text: origOf(c) }) : null])
      ]),
      h('button', { class: 'q-btn tinted small', type: 'button', 'aria-label': W('更多', 'More'), text: '⋯', onclick: e => actions(e.currentTarget, c) })
    ]);
    const looks = !lookOpen ? null : h('div', { class: 'mn-looks' }, [
      h('div', { class: 'mn-swatches', role: 'radiogroup', 'aria-label': W('顏色', 'Colour') }, CAT_COLORS.map(col => h('button', { class: 'mn-swatch', type: 'button', role: 'radio', 'aria-checked': String(col === c.color), style: `background:${col}`, 'aria-label': col, onclick: () => (tick(), saveCat(b, { id, color: col }), changed(), paint()) }))),
      h('div', { class: 'mn-icons', role: 'radiogroup', 'aria-label': W('圖示', 'Icon') }, CAT_ICONS.map(ic => h('button', { class: 'mn-iconpick', type: 'button', role: 'radio', 'aria-checked': String(ic === c.icon), html: glyph(ic), onclick: () => (tick(), saveCat(b, { id, icon: ic }), changed(), paint()) })))
    ]);
    const subs = subsOf(id, { all: true });
    const subRows = subs.map(x =>
      h('div', { class: `q-ritem mn-row mn-catsub${x.hidden ? ' mn-hiddencat' : ''}`, 'data-q-key': x.id }, [
        h('button', { class: 'q-row-open', type: 'button', onclick: e => actions(e.currentTarget, x) }, [
          h('span', { class: 'q-ritem-text' }, [titleOf(x), h('small', { text: x.hidden ? W('已隱藏', 'Hidden') : [origOf(x), defText(x) || hintOf(x, lang)].filter(Boolean).join(' · ') })]),
          h('span', { class: 'mn-more', 'aria-hidden': 'true', text: '⋯' })
        ]),
        subs.length > 1 ? grip(W(`拖曳排序：${catName(x, lang)}`, `Reorder ${catName(x, lang)}`)) : null
      ])
    );
    box.replaceChildren(
      ...[
      back,
      head,
      c.hidden ? h('div', { class: 'mn-closed-note' }, [h('span', { text: W('已隱藏：記帳時不會出現，紀錄還在', 'Hidden: off the picker, history kept') }), h('button', { class: 'q-btn tinted small', type: 'button', text: W('顯示', 'Show'), onclick: () => (saveCat(b, { id, hidden: false }), changed(), paint()) })]) : null,
      looks,
      h('div', { class: 'q-rowcard' }, [h('button', { class: 'q-ritem chevron mn-row mn-defrow', type: 'button', onclick: () => openDefaults(c, paint) }, [h('span', { class: 'q-ritem-text' }, [h('span', { class: 'q-ritem-title', text: W('自動帶入', 'Fill in') }), h('small', { text: defText(c) || W('付款方式、金額', 'Way to pay, amount') })])])]),
      h('section', { class: 'q-section' }, [h('div', { class: 'q-section-head' }, [h('h2', { text: W('細項', 'Subs') })]), subs.length ? ordered(subRows) : h('p', { class: 'mn-hint', text: W('還沒有細項。', 'No subs yet.') })])
      ].filter(Boolean)
    );
    foot.replaceChildren(h('button', { class: 'q-btn tinted block', type: 'button', onclick: async () => {
      const name = await nameAsk(W('新細項', 'New sub'), '');
      if (name) (addCat(b, { k: c.k, parent: id, zh: name }), changed(), paint());
    } }, [h('span', { html: icons.plus }), W('新增細項', 'New sub')]));
  }

  // A category's or a sub's menu: rename (a sub), hide or show, merge, delete (the order: its grip).
  function actions(anchor, c) {
    const sub = Boolean(c.parent);
    const uses = usesOf(b, c.id);
    menu(anchor, [
      sub ? { label: W('改名', 'Rename'), onClick: async () => {
        const name = await nameAsk(W('名稱', 'Name'), catName(c, lang));
        if (renameCat(b, c, name, lang)) (changed(), paint());
      } } : null,
      sub ? { label: W('自動帶入⋯', 'Fill in…'), onClick: () => openDefaults(c, paint) } : null,
      c.orig ? { label: W(`改回「${c.orig.zh}」`, `Back to “${c.orig.en}”`), onClick: () => (saveCat(b, { id: c.id, zh: '' }), changed(), paint()) } : null,
      { label: c.hidden ? W('顯示', 'Show') : W('隱藏', 'Hide'), onClick: () => (saveCat(b, { id: c.id, hidden: !c.hidden }), changed(), paint()) },
      { label: W('合併到⋯', 'Merge into…'), onClick: () => mergeMenu(anchor, c, uses) },
      // (Ours too, Jay 2026-12-12: unused, it goes; 分類 offers it back.)
      !uses ? { label: W('刪除', 'Delete'), danger: true, onClick: () => {
            const undo = catUndo(b);
        removeCat(b, c.id);
        if (open === c.id) open = '';
        changed();
        paint();
        toast(W(`已刪除 ${catName(c, lang)}`, `${catName(c, lang)} deleted`), { ms: 6000, action: { label: W('復原', 'Undo'), onTap: () => (undo(), changed(), paint()) } });
      } } : null
    ].filter(Boolean));
  }
  // Where it can go: another category of its kind, or (a sub) its own category, or another sub there.
  function mergeMenu(anchor, c, uses) {
    const into = c.parent ? [catOf(c.parent), ...subsOf(c.parent, { all: true }).filter(x => x.id !== c.id)] : catList(c.k, { all: true }).filter(x => x.id !== c.id);
    menu(anchor, into.map(x => ({ label: x.id === c.parent ? W(`${catName(x, lang)}（不分細項）`, `${catName(x, lang)} (no sub)`) : catName(x, lang), onClick: () => merge(c, x, uses) })));
  }
  async function merge(c, into, uses) {
    const name = catName(c, lang);
    const to = catName(into, lang);
    const ok = await ask({ title: W(`把 ${name} 合併到 ${to}？`, `Merge ${name} into ${to}?`), body: uses ? W(`${uses} 筆紀錄會改成 ${to}，${name} 不再出現。`, `${uses} entries become ${to}; ${name} goes away.`) : W(`${name} 不再出現。`, `${name} goes away.`), ok: W('合併', 'Merge'), cancel: W('取消', 'Cancel'), icon: 'swap' });
    if (!ok) return;
    const undo = catUndo(b);
    mergeCat(b, c.id, into.id);
    if (open === c.id) open = into.parent || into.id;
    changed();
    paint();
    toast(W(`${name} 已合併到 ${to}`, `${name} merged into ${to}`), { ms: 6000, action: { label: W('復原', 'Undo'), onTap: () => (undo(), changed(), paint()) } });
  }

  paint();
  return s;
}

// What picking it fills in, in a few words ('' none): 「悠遊卡 · NT$5 一單位」.
function defText(c) {
  const pay = c.pay?.a && acct(c.pay.a) ? (c.pay.via && card(c.pay.via) ? `${acct(c.pay.a).name} · ${card(c.pay.via).name}` : acct(c.pay.a).name) : '';
  const amt = c.unit > 0 ? W(`${money(c.unit)} 一單位`, `${money(c.unit)} a unit`) : c.amt > 0 ? W(`固定 ${money(c.amt)}`, `always ${money(c.amt)}`) : '';
  return [pay, amt].filter(Boolean).join(' · ');
}

// 自動帶入: the way to pay and the amount a category (or a sub) fills in when
// it's picked. Nothing until the person sets it; the entry can still change both.
function openDefaults(c, done) {
  const b = state.books;
  const f = { pay: c.pay?.a ? { a: c.pay.a, via: c.pay.via || '' } : null, mode: c.unit > 0 ? 'unit' : c.amt > 0 ? 'amt' : 'none', n: String(c.unit || c.amt || '') };
  const payBtn = h('button', { class: 'mn-pill', type: 'button' });
  const paintPay = () => payBtn.replaceChildren(h('span', { class: 'mn-pill-t', text: (f.pay && payOptions({ all: true }).find(o => o.a === f.pay.a && o.via === f.pay.via)?.label) || W('不指定', 'Any') }), h('i', { html: icons.chevron }));
  payBtn.onclick = e => menu(e.currentTarget, [{ label: W('不指定', 'Any'), icon: f.pay ? '' : '✓', onClick: () => ((f.pay = null), paintPay()) }, ...payOptions({ keep: f.pay ? [f.pay.a, f.pay.via] : [] }).map(o => ({ label: o.label, icon: f.pay?.a === o.a && f.pay?.via === o.via ? '✓' : '', onClick: () => ((f.pay = { a: o.a, via: o.via }), paintPay()) }))]);
  paintPay();
  const num = h('input', { class: 'q-field num', type: 'text', inputmode: 'numeric', maxlength: '7', placeholder: 'NT$', value: f.n, 'aria-label': W('金額', 'Amount') });
  num.addEventListener('input', () => (f.n = num.value));
  const hint = h('p', { class: 'mn-hint' });
  const paintMode = () => {
    num.hidden = f.mode === 'none';
    hint.textContent = f.mode === 'unit' ? W('記帳時點 ×1、×2 就算好。', 'Tap ×1, ×2… when recording.') : f.mode === 'amt' ? W('每次都填這個金額。', 'The same amount every time.') : W('選它時自動填好，還是可以改。', 'Filled in when picked; still changeable.');
  };
  const modes = segmented(
    [
      { id: 'none', label: W('不帶入', 'None') },
      { id: 'amt', label: W('固定金額', 'Fixed') },
      { id: 'unit', label: W('每單位', 'Per unit') }
    ],
    { value: f.mode, label: W('金額', 'Amount'), onChange: m => ((f.mode = m), paintMode(), m !== 'none' && num.focus()) }
  );
  paintMode();
  const field = (label, ctl) => h('div', { class: 'mn-field' }, [h('span', { class: 'mn-field-l', text: label }), ctl]);
  const s = sheet({
    title: W(`${catName(c, lang)} 自動帶入`, `${catName(c, lang)}: fill in`),
    body: [h('div', { class: 'mn-form' }, [field(W('付款方式', 'Paid with'), payBtn), field(W('金額', 'Amount'), modes), num, hint])],
    foot: h('div', { class: 'q-sheet-foot' }, [
      h('button', {
        class: 'q-btn primary',
        type: 'button',
        text: W('儲存', 'Save'),
        onclick: () => {
          const v = ntOf(f.n);
          if (f.mode !== 'none' && !(v > 0)) return toast(W('請填金額', 'Fill in the amount'), { tone: 'bad' });
          saveCat(b, { id: c.id, pay: f.pay, amt: f.mode === 'amt' ? v : 0, unit: f.mode === 'unit' ? v : 0 });
          changed();
          s.close();
          done();
        }
      })
    ])
  });
}

// A name typed in a small sheet of its own (the keyboard rule keeps it above the keys).
function nameAsk(title, value) {
  return new Promise(resolve => {
    let done = false;
    const input = h('input', { class: 'q-field mn-big-in', type: 'text', maxlength: '12', value, enterkeyhint: 'done', autocomplete: 'off', placeholder: W('名稱', 'Name') });
    const finish = v => {
      if (done) return;
      done = true;
      resolve(v);
      s.close();
    };
    const go = () => finish(input.value.trim());
    input.addEventListener('keydown', e => e.key === 'Enter' && (e.preventDefault(), go()));
    const s = sheet({ title, cls: 'mn-namesheet', body: [input], onClose: () => finish(''), foot: h('div', { class: 'q-sheet-foot' }, [h('button', { class: 'q-btn primary block', type: 'button', text: W('好', 'Done'), onclick: go })]) });
    input.focus();
  });
}
