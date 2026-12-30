// A category's sub chips, how many across: four or fewer on one line; else
// rows as full as they can be, never one left alone (five: three and two,
// so 補助's English names aren't cut at 320, Jay 2026-12-12).
export const subCols = n => (n <= 4 ? Math.max(n, 1) : n % 4 === 0 ? 4 : n % 3 === 0 || n === 5 ? 3 : 4);
