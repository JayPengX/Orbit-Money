// Jay 12-03: 儲存 sometimes didn't log (after switching category or way to pay): leaving the amount
// field ran a guess at once that redrew the form under the tap or blanked an amount filled in for a
// category. Now the guess waits its pause and is dropped at 儲存; a shown amount is never blanked.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('the entry form keeps what was shown when 儲存 is tapped', () => {
  const src = readFileSync(new URL('../public/views/entry.mjs', import.meta.url), 'utf8');
  assert.match(src, /amountIn\.addEventListener\('blur', \(\) => guessAgain\(\)\);/);
  assert.doesNotMatch(src, /f\.amt = v \? String\(v\) : f\.auto \? '' : f\.amt;/);
  assert.match(src, /async function commit\(\) \{\n\s+\/\/[^\n]*\n\s+clearTimeout\(again\);/);
});
