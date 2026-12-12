// Old books' moves live apart (Jay 2026-12-12: no back-compat code in the
// app): lib/upgrade.mjs loads only for books that need it (lib/cats.mjs
// needsUpgrade). Books moved are marked (`v`), empty ones never; a record
// with an old id, from a phone still on an old set, is always seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../public/lib/books.mjs';
import * as C from '../public/lib/cats.mjs';
import * as U from '../public/lib/upgrade.mjs';

process.env.TZ = 'Asia/Taipei';
const T = Date.UTC(2026, 11, 1);
const spend = (b, id, cat, sub, more = {}) => B.put(b, 'entries', { id, d: '2026-11-10', k: 'out', amt: 100, cat, sub, a: 'cash', ...more }, T);

test('only books that need it load the moves', () => {
  C.useCats({});
  const b = B.emptyBooks();
  assert.equal(C.needsUpgrade(b), false, 'a new phone: nothing to move');
  spend(b, 'e1', 'food', 'food:lunch');
  assert.equal(C.needsUpgrade(b), true, 'books never marked: looked over once');
  assert.ok(U.upgradeAll(b, T) > 0);
  assert.equal(b.opt.v, C.BOOKS_V);
  assert.equal(C.needsUpgrade(b), false, 'moved books: the app never loads it again');
  assert.equal(U.upgradeAll(b, T + 1), 0);
  // Their own category is no old one.
  B.put(b, 'cats', { id: 'c-1', k: 'out', parent: '', zh: '貓', icon: 'paw', color: '#ff2d55' }, T);
  spend(b, 'e2', 'c-1', '');
  assert.equal(C.needsUpgrade(b), false);
});

test('a record from a phone on an old set is seen, marked books or not', () => {
  C.useCats({});
  const b = B.emptyBooks();
  spend(b, 'e1', 'food', 'food:lunch');
  U.upgradeAll(b, T);
  const old = B.emptyBooks();
  spend(old, 'o1', 'shop', 'shop:style', { note: 'Uniqlo' });
  const m = B.mergeBooks(b, old);
  assert.equal(C.needsUpgrade(m), true);
  U.upgradeAll(m, T + 1);
  assert.deepEqual([m.entries.o1.cat, m.entries.o1.sub], ['look', 'look:clothes']);
  assert.equal(C.needsUpgrade(m), false);
  // (A change to a category that's gone, and a TPASS setting on a category, too.)
  const c = B.emptyBooks();
  c.opt.v = C.BOOKS_V;
  B.put(c, 'cats', { id: 'refund', hidden: true }, T);
  assert.equal(C.needsUpgrade(c), true);
  const d = B.emptyBooks();
  d.opt.v = C.BOOKS_V;
  B.put(d, 'cats', { id: 'transport:tpass', days: 30 }, T);
  assert.equal(C.needsUpgrade(d), true);
});

test('empty books are never marked: merged with old books, those still move', () => {
  C.useCats({});
  const empty = B.emptyBooks();
  assert.equal(C.needsUpgrade(empty), false);
  assert.equal(U.upgradeAll(empty, T), 0);
  assert.deepEqual(empty.opt, {}, 'no marks on an empty copy');
  const old = B.emptyBooks();
  old.opt = { cats12: 1, picked: 1, yb: 1, dig2: 1, dig3: 1 };
  spend(old, 'o1', 'food', 'food:drink', { note: '蛋糕' });
  const m = B.mergeBooks(old, empty);
  assert.equal(C.needsUpgrade(m), true);
  U.upgradeAll(m, T + 1);
  assert.equal(m.entries.o1.sub, 'food:snack');
});
