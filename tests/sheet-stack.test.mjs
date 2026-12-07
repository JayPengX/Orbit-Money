import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

// One way across the apps (Jay 2026-12-07; Orbit-Core docs/DESIGN.md §12):
// what a sheet opens comes over it and ✕ is back on it; a sheet never puts
// itself away to open the next. 固定收支's list keeps under its repeat and is
// drawn again as it changes; an account keeps under 轉帳 and 繳卡費 and shows
// its balance as it is now when they close.
const src = readFileSync(new URL('../public/views/accounts.mjs', import.meta.url), 'utf8');
const body = name => {
  const at = src.search(new RegExp(`^export function ${name}\\(`, 'm'));
  assert.ok(at >= 0, `${name} is there`);
  return src.slice(at, src.indexOf('\n}\n', at));
};

test('no sheet here closes itself to open the next', () => {
  assert.doesNotMatch(src, /\.close\(\), (openRepeat|openEntry|payBill)\(/);
});

test('固定收支: a repeat opens over the list, drawn again on save, delete and undo', () => {
  const list = body('openRepeats');
  assert.match(list, /openRepeat\(r, \{ onSaved: draw \}\)/);
  assert.match(list, /openRepeat\(null, \{ onSaved: draw \}\)/);
  const one = body('openRepeat');
  assert.equal((one.match(/onSaved\(\)/g) || []).length, 3);
});

test('an account is drawn again, in place, when what opened over it closes', () => {
  const a = body('openAccount');
  assert.match(a, /document\.addEventListener\('close', again, true\)/);
  assert.match(a, /const y = s\.el\.scrollTop;\n      openAccount\(id, s\);\n      s\.el\.scrollTop = y;/);
});
