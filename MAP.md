# Orbit Money: the map

Jay's own books (real money, kept apart from Orbit's play money): what is spent
each day and what each account holds, any receipt or screenshot logged from a
photo. Signs in with the Orbit Pass; the books sync on it.
Live: https://orbit.jaypengx.com/money/

## Rules

Jay's, dated (Taiwan day), newest wins; the family's are in Orbit-Core `docs/RULEBOOK.md`.

**Real money.**
- 10-27 Never invent entries, balances or categories the person didn't give. Jay started fresh 2026-11-01; never re-add the 天天記帳 import or commit his CSV.
- 10-27 Every change to what entries mean works on what's already logged: the move goes into `lib/upgrade.mjs` (loaded only for books that need one, `needsUpgrade`), with its own mark in `books.opt`, and `BOOKS_V` goes up. 12-12 No old-books code anywhere else in the app (Jay: no back-compat left in it); never on the server either (the books are locked on the phone, `../Orbit-Core/docs/PRIVACY.md`). Once every account has opened since a move, the file can be cut down. Removing an account never loses history.
- 10-27 退款 is never income: it comes off its spend, all or part; a friend's share of what you paid comes off too, their cash counted once handed over. A 自動加值 nobody in the books paid for (a parent's card) is 收入.
- 10-27 Fees (ATM, 境外交易手續費) are typed from the bill, with a 1.5% tap for a credit card; never calculated on their own.
- 10-27 LINE Points (any points or gift card) can pay part of a spend. 悠遊卡/一卡通 are 儲值卡, never 電子錢包.
- 11-12 A card that reloads itself (自動加值): when an earlier spend on it is added, changed or deleted, every later spend is run again in date order and each reload worked out afresh, so the balance is always right and never below zero because of the order the edits came in (`replayReloads`).
- 10-30 Cards carry their network (卡別: Visa, Mastercard, JCB, American Express, UnionPay…), picked when adding or editing and shown wherever the card is (its real mark).
- 10-27 Ways to pay show their own logos; 手機條碼 stays black on white in dark mode.

**Categories.**
- 10-27 Categories have subs and are the person's to edit (add, rename, hide, merge); 自動帶入 is set per person, never hardcoded. 12-12 Which is whose is always plain: ours say 預設 (grey), the person's 自訂 (the app's colour), a default they renamed shows what we call it (改回 puts it back). Ours can be deleted too when unused; 分類 always offers them back (加回刪掉的預設分類).
- 12-21 Category colours are the family's tuned palette (DESIGN §3); a colour a book saved before is shown as its tuned twin (`TUNED` in `lib/cats.mjs`), never rewritten in the book.
- 12-12 One set for everyone, by what the money was for, never by its form (no 數位, 購物 or 3C as a category: an NBA single-game pass is 娛樂 › 影音 whether it came from an app or not, a basketball 娛樂 › 運動). Fifteen: 餐飲 早餐/午餐/晚餐/飲料/點心零食/食材; 交通 TPASS/捷運公車/計程車/YouBike/長途/汽機車; 居住 房租房貸/水電瓦斯/日用品/家具家電/居家服務; 服飾美容 服飾鞋包/美妝保養/美髮美容; 科技 3C 設備/電信網路/軟體訂閱; 娛樂 影音/遊戲/休閒/運動/嗜好; 旅遊 住宿/交通/吃喝/玩樂購物; 健康 看診/藥品/保健; 保險 人身/產險車險; 學習 學費/課程考試/書籍/文具; 工作 專案費用/工作用品; 人情 禮物/紅包禮金/請客/捐款; 家人 孝親/育兒/寵物; 稅費 手續費/稅金規費/罰單/利息; 其他. Income adds 補助 and 二手轉賣. Every sub says what goes in it (`hint`), shown in 分類, searched by 找 and sent to the AI. Borderlines: a thing bought for a trip is 旅遊; a subscription goes by what it's for (Netflix 影音, iCloud 軟體訂閱, a domain for a project 工作); a gift is 人情 whatever it is.
- 12-12 What was logged under the old set moved on the first open (`redoCats`), amounts and days untouched: by its words where a split needs them (購物 › 日用品: 文具 to 學習, 菜 to 食材, else 居住 › 日用品), the person's own categories that are now ours merged into ours, a sub of theirs under 購物 or 數位 under the category its name fits; one whose old place said nothing (just 購物 or 數位, no words) goes to 其他 as 待分類, never guessed. Budgets on 購物 or 數位 go where most of that money went. Every default hidden or deleted came back. The first open shows 分類更新了 (`views/recat.mjs`): each group (from · how many → where), changeable as one; 待分類 to pick, or 幫我分 (AI `money-sort`, behind the tap, its picks shown before they're applied). 分類 offers the sheet again for a month, or while anything waits. A record from a phone still on the old set moves the same way when it turns up.
- 12-12 Income by where the money came from, each with subs saying what goes in it: 薪水 (月薪, 獎金, 加班加給), 兼職接案 (打工, 接案, 家教, 創作), 家人給的 (零用錢, 生活費, 資助), 理財 (股利, 利息, 買賣價差, 租金), 紅包禮金, 補助 (政府, 獎學金, 退稅, 理賠, 年金), 回饋, 中獎 (發票, 抽獎彩券), 二手轉賣, 自動加值, 其他. Moved once (`books.opt.in16`, as `redoCats`): 獎金 became 薪水 › 獎金 (also later, from a phone on the old set); an income at a category's top gets the sub its words say (年終 → 獎金), else stays at the top; the person's own that are ours merged; hidden income defaults back. Books that saw 分類更新了 see it again with the income groups first; the spending side is left as the person left it. A word rule says income or spending, never both (`subFromWords(text, kind)`: 利息 is 理財 for income, 稅費 for a spend).
- 11-19 YouBike (WeMo, GoShare too) is 交通's own sub, beside 捷運公車 (Jay: it fits none of the others; NT$5 a half hour on the 儲值卡). 12-12 計程車 (Uber, yoxi) is its own too.
- 11-01 Meals stay three: 早餐/午餐/晚餐 apart; 宵夜 counts as 晚餐; no 三餐 sub. 11-03 No 聚餐 sub: a meal out counts as its meal.
- 12-12 記一筆's last tile is 找: a search by what was bought or what for, over every category and sub (`findCats`, `views/recat.mjs` `pickCat`).
- 12-24 記一筆 fits on one screen on any phone, 常用 and the note above 儲存 (Jay: "make it fit in one page"): the tighter sizes on every phone, tighter still on an SE (`money.css`, the entry sheet's height media rules).

**Entering.**
- 10-27 記一筆: the amount is a field (the iPhone's keys, no keypad of our own); every category in view, no pages to swipe; something not set shows nothing (no example values). 預算 sits in 工具 until one is set, then in 統計 too (11-21: it stays in 工具, its count on its tile; a row that vanished confused).
- 10-30 記一筆 guesses kind, category, sub and way to pay from the person's own entries (time of day, weekday/weekend, place when allowed, past picks); the amount is only offered and fills on a tap. Location is opt-in (工具 › 智慧帶入), kept to about 100 m.
- 11-03 The guesses must be right far more often: a first week guesses from the hour as most people live it until their own entries outweigh it; a catch-up goes through the day in order; pay and bills on their day of the month; 智慧帶入's 猜中 counts only guesses made the current way. Any change is measured first: `TZ=Asia/Taipei node scripts/backtest-guess.mjs --against <ref>` (as it opens; `--typed` once the amount is in; `--words` once the note is).
- 11-03 轉帳 shows only what a transfer has: the amount, 從 and 到 (logo and balance, a swap), the day, 手續費, a note; it opens on the accounts usually moved between.
- 10-31 No 發票 features (no 對獎, 手機條碼, scanner or 載具 file): one 拍照記帳 for any picture (receipt, invoice, bill, app screenshot, transfer notice, price tag); the AI reads amount, day, store, items, category and way to pay; it opens as a filled entry to check, and a matching entry already logged (same amount, within a day) is offered to merge, never added twice.
- 12-15 用說的記帳 is short: one line, what it will log under it as it's typed, one button that logs it (復原 in the toast). Every entry gets a category and a way to pay, the person's own likeliest (`placeBuys`, the same guesses as 記一筆), never a question; no amount said is no error: 記一筆 opens with it left to type. The phone reads numbers in words (三百五), 花了, the amount first; only a line it can't read goes to the AI, on the tap, and the AI keeps a thing said with no amount at 0 and asks back only for a loose amount (兩百多) or another currency.
- 11-10 拍照記帳 reads a paper 電子發票's QR codes on the phone first (exact number, day, total and items with no AI read; the seller's name from 經濟部's register), nothing to tap or see added; any other picture goes to the AI.
- 10-27 A TPASS (any sub with 有效天數) is counted down on 月曆, with a notice the evening before (18:00, while still out: by 20:00 he's home, too late to renew) and the morning of its last day (08:00); 11-12 the days before at the evening time, that day at the morning time, both the person's to change.

**統計 and the look.**
- 10-27 統計 is a full statistics area: every category with its subs and their share; every useful cut (account and way to pay, a category across months, against the period before, fixed vs day to day, fees, money back, largest, places, weekdays, income vs spending, any dates). 支出 and 收入 are separate views, never netted; the share kept is secondary, under 收入.
- 10-31 統計 and 帳戶 open dense: one short card, no chart when only one period has anything; groups of a list 16 apart; 分類 a small donut beside one split bar, each line's share and change, subs folded until tapped; a quick-facts strip.
- 11-03 統計's card has room and holds still: 支出/收入 and 篩選 on one row, 日 / 週 / 月 / 年 on its own row; the card leads with the period's name (its menu: recent periods and 自訂期間) and ‹ ›; two figures always; a pick or a step changes words and bars, never the card's size or the page's place. 自訂期間's days are our own centred text over the phone's picker.
- 12-12 統計 gives spending its context: a period still running is compared with the same days of the one before (比上月同期: Dec 1–12 against Nov 1–12, never all of November), its categories' ▲▼ too; the card's bar for a running month shows, dashed, where this pace ends it. 跟平常比 (a month): the month and each category against the usual month, the median of up to six whole months before (one month is called 上個月, two their average); a month the books start in late (after its 3rd) is never in an average or a comparison; a category a month didn't have counts 0 there, so a one-off isn't usual; while the month runs, a mark on each bar where usual is by today (`lib/stats.mjs` `usual`, `sameSoFar`, `againstUsual`).
- 12-28 No setting is one switch alone (Jay: "a lot of one option settings, look at other apps, make it better"): 工具 › 設定 holds 每天提醒記帳 (關 / 20:00 / 21:00 / 22:00, none the day something's been logged, notice kind `log`) and 餘額調低時 (每次問 / 算支出 / 只改餘額); 智慧帶入 holds 付款方式 (照習慣猜 / 上次用的 / 固定一個, a category's own way to pay still first), 常用金額 and 用所在位置; 匯出 picks dates and kind. Each group shows every option at once (the kit's `segmented`), a line under it saying what the pick does.
- 12-28 問我的帳 answers what was asked, first (Jay: "still fucking stupid": asked whether this month's income beat last month's, it said last month had none, because its facts held only this month's income). The facts: six months of spending, income and what's left, each month by category and income source, the same stretch last month for both, each big category month by month, the daily average, and whatever the question names (a store or a note: `askWords`, a category: `trend.<id>`) looked up in the books. Over `FACTS_MAX` whole tables go, least telling first, never half a line.
- 12-29 Money's gold is gold: ＋ and every main button `#eeb43a` with dark ink (`--q-hero-*` in `money.css`; deepened for white words it was brown), the card at the top of a tab a neutral black, never brown, its figures and marks drawn for black in light mode too.
- 12-22 Every tab opens on Money's black card with gold, on the amber glow: 月曆 還能花, 帳戶 總資產, 統計 the period and its bars, 工具 (was 更多) the three ways in (拍照記帳, 用說的, 問我的帳) as big tiles. 工具's tools are tiles, each saying where it stands (26 個, 猜中 24%, TPASS 2 天後; 尚未設定 when nothing is). 統計 opens with 問我的帳 as a field.
- 10-27 Sheets fit their content; nothing that matters below the fold.
- 11-06 Days are the phone's (`localDay`); NT$ only.

## How it works

- **Tabs:** 月曆 (the month's card: with a budget, what's left a day; the picked day's week, the whole month under its handle; a day's entries) · 帳戶 (總資產, accounts by kind, 固定收支) · 統計 (numbers in `lib/stats.mjs`, tested; 篩選 switches every category and sub off and on; every row opens its entries) · 工具 (`views/tools.mjs`: the three ways in, then the tools as the kit's `tileGrid`). Each title's line of facts: `accountsLine`, `statsLine`, `toolsLine`. The + adds an entry anywhere. Wide screens: `shell.mjs columns`/`flow` and `lib/columns.mjs evenCuts`; the tools' rows stay full (the kit's `.q-rows-even`).
- **The books** (`lib/books.mjs`, pure, tested): accounts (cash, bank, 電子票證, 電子支付, credit, other; `inTotal: false` keeps one out of 總資產), debit cards on a bank, entries (`out`, `in`, `move`, `adj` a balance fix, `back` money back for a spend; `fee`, `also` a part paid another way), budgets, repeats (`r-<id>-<day>`, one to a month, week or year: moving its day never makes a second), 到期提醒 (`renew`, `lib/renew.mjs`). Every total goes through `lines` (one function); a fix down counts as spending (category 調整餘額) when it has `spend: true` or `opt.adjSpend` is `always` (`adjSpends`). Every record has `u`; a removal is a tombstone kept 120 days; devices merge record by record, newest `u` wins. Stored on the Pass as `m1:` + gzip base64 (`orbit-money`, 1 MB).
- **Categories** (`lib/cats.mjs`): the one set; `views/cat-edit.mjs` orders them with the kit's `reorder`.
- **Old books** (`lib/upgrade.mjs`, tested): every move since 2026-10 (money back, top-ups, the TPASS settings, the twelve, three meals, YouBike, the fifteen, income), each once by its mark; a record with an old id from a phone on an old set moves when it turns up (`needsUpgrade` sees it). app.mjs loads it before drawing, and after a Pass copy comes in.
- **拍照記帳** (`views/photo.mjs`): a paper 電子發票's QR codes read on the phone (`lib/receipt-qr.mjs`, ZXing WebAssembly in `vendor/zxing`, loaded only here); anything else to Orbit-Core `/money-read` (`money-read.js`, 30 a day a Pass) with the person's own categories and ways to pay. Several entries are looked over in one sheet. Never twice: `sameAs` / `matchBuys` offer 合併.
- **The guesses** (`lib/guess.mjs`, tested): every spend and income of the last half year is a clue, weighed by recency (half-life 45 days), weekday, place (`pl`, only with 用所在位置), the hour, what usually follows; monthly things count ten times; `COMMON`/`PRIOR` fill a first week; `guessAgain` once an amount or a note is typed: the person's own entries with notes like it (`wordsIn`, `wordsAlike`) count about a hundred times more, and decide over a store's words once two or more of theirs match (`guessTyped`); an amount is set against each thing's own amounts as wide as they are (`spreadOf`: their fees 5 to 30, their TPASS always 799), and a fee paid with a transfer or a spend is a 稅費 › 手續費 clue of its own (12-15: a small amount is often the person's fee). Each entry keeps what was guessed (`g`), so 智慧帶入 can count hits (`MODEL`, `guessReplay`).
- **The family's AI** (code first): 用說的記帳 (`lib/say.mjs`: plain "words amount" lines, numbers in words and no amount read on the phone, `placeBuys` the person's own category and way to pay; only the rest to `money-say`, on the tap); 幫我分 (`money-sort`, views/recat.mjs: what the category update couldn't place, its picks shown before they're applied); 問我的帳 (`lib/ask.mjs`: the phone builds the tables (six months, plus what the question names), `money-ask` picks one or two and writes one or two sentences, every number checked: one of the tables' own, or a share, total, gap or average it worked out and the Worker did again, ai-util.js `numbersWorked`; drawn as rows, never a paragraph); 每月回顧 is no AI (`lib/month.mjs`: last month's figures, its three biggest categories, the place gone to most, the biggest buy, weekends against weekdays, and one suggestion with its own number worked out from them, `suggestOf`; Jay 12-03: the AI's tip, kept from numbers, said nothing).
- **Logos** (`img/brand/`, `lib/logos.mjs`, `scripts/brand-logos.mjs`) and card networks (`img/network/`, `lib/networks.mjs`, payment-icons MPL-2.0).

## Files (`public/`)

| File | What |
| --- | --- |
| `app.mjs`, `shell.mjs`, `index.html`, `money.css` | Start, session and sync, tabs, the page; on a tablet or a computer each tab says what stands where (`onBoard`, the kit's board), a phone on its side deals it by height (`columns`, `flow`) |
| `lib/books.mjs`, `cats.mjs`, `stats.mjs`, `upgrade.mjs` | The books and every total; the categories; 統計's numbers; old books brought up to date |
| `lib/guess.mjs`, `say.mjs`, `ask.mjs`, `month.mjs`, `receipt-qr.mjs` | The guesses; 用說的記帳; 問我的帳's tables; 每月回顧; 電子發票 QR |
| `lib/renew.mjs`, `columns.mjs`, `logos.mjs`, `brands.mjs`, `networks.mjs` | 到期提醒; even columns; logos and card networks |
| `testing.mjs` | Money's switches in the kit's hidden 測試工具 (display and reads only, nothing saved): `moneyRead` (拍照記帳 cap/fail), `moneyAiCap`, `moneyBudget` (low/over), `moneyTpass`, `moneyRide`, `moneyNoticeDenied`, `moneyGeoDenied` |
| `views/` | Each tab and sheet: `calendar`, `accounts`, `stats`, `tools`, `entry` (記一筆), `photo`, `say`, `ask`, `renew`, `cat-edit`, `recat` (分類更新了 and the picker with 找), `pics` |

## Run and test

```bash
npm test
node tools/sample-books.mjs > /tmp/books.txt
node ../Orbit-Core/tools/preview.mjs money cal accts stats inv --webkit --width 320 --payload /tmp/books.txt   # add --dark
```

## If you change…

| This | Also check |
| --- | --- |
| What an entry means | a move in `lib/upgrade.mjs` and `BOOKS_V` up, for books already logged; every total through `lines` |
| The categories | `tools/sample-books.mjs` and the showcase's demo books (`Orbit-Showcase/scripts/demo/money-books.mjs`, its tour in `public/lib/demos.mjs`) in the new ids: old ones open 分類更新了 over the page (12-12 to 12-14 no demo recorded) |
| The guessing | `scripts/backtest-guess.mjs` before and after |
| The payload | older copies open; the merge by `u` |
