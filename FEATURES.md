# Features kept

Every feature a person uses in this app, with the code that makes it.
`tests/features.test.mjs` fails if any mark below disappears, so a refactor cannot
drop a feature silently (2026-11-03, after the lost-features audit).
To remove a feature on purpose, delete its line here in the same commit and say why.
- 餐飲's 早餐, 午餐, 晚餐 apart (Jay 11-01) — `public/lib/cats.mjs`: `'breakfast', '早餐'`, `'lunch', '午餐'`, `'dinner', '晚餐'`; `public/lib/upgrade.mjs`: `splitMeals`
- The twelve categories, old books moved once — `public/lib/upgrade.mjs`: `broadCats`
- The fifteen, by what the money was for, every sub saying what goes in it; old books moved on the first open, 待分類 when nothing says (Jay 12-12) — `public/lib/cats.mjs`: `hintOf`; `public/lib/upgrade.mjs`: `redoCats`
- Income by where it came from, with subs (薪水 › 獎金, 兼職接案 › 家教…); old income moved once by its words, 分類更新了 shown again (Jay 12-12) — `public/lib/cats.mjs`: `IN`; `public/lib/upgrade.mjs`: `in16`, `ALSO_IN`
- 分類更新了 on the first open: each group changeable as one, 待分類 to pick or 幫我分 (AI) — `public/views/recat.mjs`: `openRecat`, `money-sort`, `moveGroup`; `public/app.mjs`: `recatDue(state.books)`
- 預設 and 自訂 on every category; defaults deletable and always offered back; a renamed default's own name (Jay 12-12) — `public/views/cat-edit.mjs`: `whose`, `backDefaults`, `origOf`
- 找: a category by what was bought or what for — `public/views/entry.mjs`: `mn-catfind`; `public/views/recat.mjs`: `pickCat`; `public/lib/cats.mjs`: `findCats`
- 收入's 中獎 — `public/lib/cats.mjs`: `id: 'prize'`
- TPASS and YouBike show their own logos — `public/views/pics.mjs`: `'transport:tpass': 'tpass'`, `'transport:youbike': 'youbike'`
- YouBike is 交通's own sub (Ubike, U-bike, 微笑單車 in the words pick it) — `public/lib/cats.mjs`: `['youbike', 'YouBike', 'YouBike',`
- 拍照記帳, a match offered to merge — `public/views/photo.mjs`: `拍照記帳`, `mergeInto`
- 用說的記帳: one line, what it will log shown as it's typed (tile, category, way to pay, amount), one button; numbers in words, 花了, the amount first or none (記一筆 opens to type it), each category and way to pay the person's own likeliest; the AI only for a line the phone can't read, on the tap (Jay 11-10, 12-15) — `public/views/say.mjs`: `mn-say-in`, `mn-say-rows`, `mn-say-blank`; `public/lib/say.mjs`: `readSay`, `zhNumber`, `placeBuys`; `public/views/entry.mjs`: `typeAmt`
- A paper 電子發票's QR codes read on the phone before the AI — `public/views/photo.mjs`, `public/lib/receipt-qr.mjs`: `fromQr`, `readInvoices`
- 自動帶入 per category, guesses from your own entries — `public/lib/cats.mjs`, `public/views/tools.mjs`: `智慧帶入`
- 記一筆's first guess: what most people log at the hour and amount in a first week, catch-ups in the day's order, payday on its date; guessed again once the amount or a note is typed, the person's own notes first: their 全家 is their own habit; a small amount their fee, a transfer's fee counted too, each thing's amounts as wide as the person's own (Jay 11-03, 12-12, 12-15) — `public/lib/guess.mjs`: `COMMON`, `USUAL`, `nightShare`, `monthly`, `guessNew`, `guessTyped`, `wordsIn`, `spreadOf`, `MODEL`; `public/views/entry.mjs`: `guessAgain`; `public/lib/cats.mjs`: `subFromWords`
- 轉帳 only a transfer's fields: 從 over 到 with logos and balances, a swap, 手續費, the usual pair guessed (Jay 11-03) — `public/views/entry.mjs`, `public/lib/guess.mjs`: `paintMove`, `mn-xfer-swap`, `mn-fee-pill`, `guessMove`
- 自動加值 on stored-value cards — `public/lib/books.mjs`: `autoReload`
- 自動加值 run again from an earlier spend changed or deleted — `public/lib/books.mjs`: `replayReloads`
- 到期提醒 the evening before and that morning — `public/lib/renew.mjs`: `DEFAULT_EVE`
- Money back, fees, 朋友分攤, LINE Points — `public/lib/books.mjs`, `public/views/entry.mjs`: `backsFor`, `feeOf`, `朋友分攤`, `LINE Points`
- Card networks (卡別) — `public/views/accounts.mjs`, `public/views/pics.mjs`: `卡別`, `netTile`
- 到期提醒 and the TPASS countdown — `public/views/renew.mjs`: `reminderTile`
- Budgets — `public/views/stats.mjs`: `budget`
- 統計 by 日, 週, 月, 年 or any two days, ‹ › and a menu on the card (Jay 11-03) — `public/views/stats.mjs`: `['day', W('日', 'Day')]`, `pickPeriod`, `openCustom`
- 不計入 — `public/lib/stats.mjs`: `不計入`
- 統計 compares a running period with the same days of the one before, and 跟平常比 sets the month and each category against the usual month, whole months only (Jay 12-12); a category paid once or twice a month against the whole month, never by the day, the number shown the one compared (Jay 12-15) — `public/lib/stats.mjs`: `sameSoFar`, `usual`, `againstUsual`, `later`; `public/views/stats.mjs`: `usualCard`, `mn-pbar-ahead`, `平常這時`
- A category's sheet: its amount, how many entries, against usual, its bars in its colour each with its amount and a dashed line at usual (Jay 12-15) — `public/views/stats.mjs`: `mn-cat-head`, `mn-bars-line`, `每筆約`
- 月曆's card with a budget: what's left to spend first, a day's worth and the days to go, the month's mark on the bar — `public/lib/books.mjs`, `public/views/calendar.mjs`: `monthLeft`, `leftCard`, `mn-pace`
- On an iPad or a computer: 月曆 a big month beside the day, 帳戶 with the newest entries beside the accounts, an account opened beside its list — `public/shell.mjs`, `public/views/accounts.mjs`, `public/money.css`: `function onBoard`, `function recentCard`, `beside: true`, `.q-board-across > .mn-cal-card`
- A phone on its side: 月曆 beside the day, 帳戶 beside the newest entries, 統計's title and 問我的帳 in one row — `public/money.css`: `q-side`
- 調整餘額 that lowers a balance can count as 支出 (asked, 不要再問, or 工具 › 設定 餘額調低時: 每次問 / 算支出 / 只改餘額, the ones before too) (Jay 11-26, 12-28) — `public/lib/books.mjs`: `adjSpends`; `public/views/accounts.mjs`: `adjAsk`; `public/views/tools.mjs`: `openSettings`
- 問我的帳: a chat, each follow-up asked with its earlier turns (Jay 12-07), its sheet as small as its words until the first question (12-29) — `public/views/ask.mjs`: `kitAI.aiThread`, `thread?.add(q, line)`, `kitUI.chatLog`
- 問我的帳 knows six months of spending and income side by side (每月收入, 每月結餘, each month by category, the same stretch last month) and looks up a store, a note or a category the question names (Jay 12-28) — `public/lib/ask.mjs`: `incm`, `vsin`, `askWords`, `trend.`, `FACTS_MAX`
- 每天提醒記帳: off or a time, none the day something's been logged (Jay 12-28) — `public/lib/renew.mjs`: `logTimes`; `public/app.mjs`: `kind: 'log'`; `public/views/tools.mjs`: `openSettings`
- 智慧帶入's 付款方式: 照習慣猜, 上次用的 or 固定一個; 常用金額 on or off (Jay 12-28) — `public/views/tools.mjs`: `payMode`, `usualSw`; `public/views/entry.mjs`: `fixedPay`, `opt.usual === 0`
- 匯出 by dates (這個月, 上個月, 今年, 全部) and kind (全部, 支出, 收入) (Jay 12-28) — `public/views/tools.mjs`: `openExport`
- A repeat, 轉帳 and 繳卡費 open over their sheet, which is drawn again as they close — `public/views/accounts.mjs`: `openRepeat(r, { onSaved: draw })`, `document.addEventListener('close', again, true)`
- 工具: the three ways in as its hero, the tools as tiles that say where each stands (Jay 12-22) — `public/views/tools.mjs`: `mn-ways`, `kitUI.tileGrid`, `toolsLine`
- 問我的帳 as a field on top of 統計 (Jay 12-22) — `public/views/stats.mjs`: `q-ai-tap block field`, `openAsk`
