// 用說的記帳's own read (lib/say.mjs): plain "words amount" lines on the
// phone; anything that needs judgment left to the AI (null).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readSay, placeBuys, zhNumber } from '../public/lib/say.mjs';
import * as B from '../public/lib/books.mjs';
import { useCats } from '../public/lib/cats.mjs';

process.env.TZ = 'Asia/Taipei';
useCats({});

const read = t => readSay(t, '2026-11-10')?.map(b => [b.day, b.store, b.total, b.cat]) ?? null;

test('plain lines read on the phone, meals by their words', () => {
  assert.deepEqual(read('早餐 45 午餐 120 捷運 30'), [
    ['2026-11-10', '早餐', 45, 'food:breakfast'],
    ['2026-11-10', '午餐', 120, 'food:lunch'],
    ['2026-11-10', '捷運', 30, 'transport:ride']
  ]);
  assert.deepEqual(read('早上麥當勞 89 咖啡 50'), [
    ['2026-11-10', '麥當勞', 89, 'food:breakfast'],
    ['2026-11-10', '咖啡', 50, 'food:drink']
  ], 'a drink stays a drink after a meal');
  assert.deepEqual(read('昨天 全聯 356、星巴克 150').map(r => r[0]), ['2026-11-09', '2026-11-09']);
  assert.deepEqual(read('前天 ｕｂｅｒ ２３０元'), [['2026-11-08', 'uber', 230, 'transport:taxi']], 'full-width read as narrow');
});

test('a meal that doesn’t say which is left to the person’s own (placeBuys), never a question', () => {
  assert.deepEqual(read('便當 110'), [['2026-11-10', '便當', 110, 'food']]);
});

test('what needs judgment goes to the AI', () => {
  for (const t of ['午餐 120 用 line pay 付的', '午餐兩百多', '咖啡 幾十塊', '火鍋 350 好好吃', '媽給我零用錢 2000', '11/8 電影 320', '上週五 KTV 500', '明天要考數學', '', '退款 300'])
    assert.equal(read(t), null, t);
});

// (11-18) 便當 2個 200 came out as 便當 NT$2 and 個 NT$200; 早餐 45 昨天 晚餐 100
// as three of today's, one a store called 昨天 晚餐.
test('a count is no amount and a day said later no store: the AI’s', () => {
  for (const t of ['便當 2個 200', '全家 2杯咖啡 90', '電影票 2張 560', '停車 2小時 80', '咖啡 2 杯 90', '珍奶 60 x2', '住宿 2 晚 3000', '早上 8點 早餐 45', '早餐 45 昨天 晚餐 100', '明天 午餐 100', '大前天 早餐 50'])
    assert.equal(read(t), null, t);
  // What read before still does.
  assert.deepEqual(read('早餐45午餐120').map(r => [r[1], r[2]]), [['早餐', 45], ['午餐', 120]]);
  assert.deepEqual(read('計程車 235 塊').map(r => [r[1], r[2]]), [['計程車', 235]]);
  assert.deepEqual(read('豆漿25包子30').map(r => [r[1], r[2]]), [['豆漿', 25], ['包子', 30]]);
  assert.deepEqual(read('下午茶 120 點心 60').map(r => r[2]), [120, 60]);
  assert.deepEqual(read('早餐 45 晚餐 120').map(r => r[3]), ['food:breakfast', 'food:dinner']);
  assert.deepEqual(read('蛋餅 30 杯子蛋糕 45').map(r => [r[1], r[2]]), [['蛋餅', 30], ['杯子蛋糕', 45]]);
});

// (12-15) Jay: "be more flexible and smarter … if I didn't give it an amount just leave me to type".
test('numbers in words, the amount first, 花了: all read on the phone', () => {
  for (const [w, n] of [['三百五', 350], ['一千二', 1200], ['兩萬三', 23000], ['一百零五', 105], ['十五', 15], ['一百二十', 120], ['一千零五十', 1050]]) assert.equal(zhNumber(w), n, w);
  assert.deepEqual(read('跟同學吃火鍋花了三百五'), [['2026-11-10', '火鍋', 350, 'food']]);
  assert.deepEqual(read('午餐花了一百二'), [['2026-11-10', '午餐', 120, 'food:lunch']]);
  assert.deepEqual(read('120 便當'), [['2026-11-10', '便當', 120, 'food']]);
  assert.deepEqual(read('搭計程車 235'), [['2026-11-10', '計程車', 235, 'transport:taxi']]);
  assert.deepEqual(read('冰箱 1萬2').map(r => r[2]), [12000]);
  // (A name that has a number in it stays a name.)
  assert.deepEqual(read('五十嵐 60 小七 55').map(r => [r[1], r[2]]), [['五十嵐', 60], ['小七', 55]]);
});

test('no amount said: the person types it', () => {
  assert.deepEqual(read('午餐'), [['2026-11-10', '午餐', 0, 'food:lunch']]);
  assert.deepEqual(read('昨天 全聯'), [['2026-11-09', '全聯', 0, read('全聯')[0][3]]]);
  assert.deepEqual(read('午餐 120 晚餐'), [['2026-11-10', '午餐', 120, 'food:lunch'], ['2026-11-10', '晚餐', 0, 'food:dinner']]);
  assert.deepEqual(read('15'), [['2026-11-10', '', 15, '']], 'an amount alone: what it is from the amount');
});

test('placeBuys: every read gets a category and a way to pay from the person’s own', () => {
  const b = B.emptyBooks();
  let n = 0;
  const at = (d, hm) => Date.parse(`${d}T${hm}:00+08:00`);
  const put = (d, hm, e) => B.put(b, 'entries', { id: `e${n++}`, d, k: 'out', via: '', t: at(d, hm), ...e }, at(d, hm));
  for (const d of ['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11']) {
    put(d, '12:10', { cat: 'food', sub: 'food:lunch', amt: 90, a: 'cash', note: '阿姨' });
    put(d, '18:30', { cat: 'food', sub: 'food:dinner', amt: 130, a: 'linepay', note: '' });
  }
  put('2026-12-08', '16:00', { k: 'move', a: 'bank', to: 'cash', amt: 3000, fee: 15 });
  put('2026-12-10', '16:10', { k: 'move', a: 'bank', to: 'cash', amt: 2000, fee: 15 });
  const place = (t, hm = '15:00') => placeBuys(readSay(t, '2026-12-14'), b, { today: '2026-12-14', now: at('2026-12-14', hm) }).map(x => [x.store, x.total, x.cat, x.sub, x.pays[0] ? `${x.pays[0].a}` : '']);
  // Their own note: 阿姨 is their lunch, paid in cash, even with no amount and at 3 pm.
  assert.deepEqual(place('阿姨'), [['阿姨', 0, 'food', 'food:lunch', 'cash']]);
  // A meal the words don't name: the one they have then.
  assert.deepEqual(place('便當 130', '18:40'), [['便當', 130, 'food', 'food:dinner', 'linepay']]);
  // What the words say stays.
  assert.deepEqual(place('午餐 95', '20:00').map(x => x[3]), ['food:lunch']);
  // An amount alone: their NT$15 is their fee.
  assert.deepEqual(place('15').map(x => [x[2], x[3]]), [['tax', 'tax:fee']]);
});
