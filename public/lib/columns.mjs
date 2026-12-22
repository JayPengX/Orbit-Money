// A page's parts cut into n columns, each a run of them in reading order
// (shell.mjs flow): the cut whose tallest column is shortest, and of cuts as
// tall (within a pixel), the evenest. `tall`: each part's height; `first`
// parts always stay together at the head of the first column. Returns each
// column's end (an index into the parts, the last one parts.length).
// (Only the shortest tallest column, the first found: when the first
// column was the tallest anyway every cut tied on it, and 統計 left 預算 alone
// in the middle beside a long right column: Jay's iPad 2026-11-11.)
export function evenCuts(tall, n, first = 1) {
  const len = tall.length;
  const cuts = (from, left) => {
    if (left === 1) return [[len]];
    const out = [];
    for (let i = from + 1; i <= len - left + 1; i++) for (const rest of cuts(i, left - 1)) out.push([i, ...rest]);
    return out;
  };
  const all = cuts(Math.max(0, first - 1), n).map(c => {
    let from = 0;
    const hs = c.map(to => tall.slice(from, (from = to)).reduce((s, x) => s + x, 0));
    return { c, max: Math.max(...hs), even: hs.reduce((s, x) => s + x * x, 0) };
  });
  const low = Math.min(...all.map(x => x.max));
  return all.filter(x => x.max <= low + 1).reduce((a, b) => (b.even < a.even ? b : a)).c;
}

// A category's sub chips, how many across: four or fewer on one line; else
// rows as full as they can be, never one left alone (five: three and two,
// so 補助's English names aren't cut at 320, Jay 2026-12-12).
export const subCols = n => (n <= 4 ? Math.max(n, 1) : n % 4 === 0 ? 4 : n % 3 === 0 || n === 5 ? 3 : 4);
