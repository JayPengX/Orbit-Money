<p align="center">
  <img src="public/icons/icon-192.png" width="96" height="96" alt="">
</p>

<h1 align="center">Orbit Money</h1>

<p align="center">
  <b>Every dollar, in its place.</b><br>
  <a href="https://orbit.jaypengx.com/app/"><b>Use it in Orbit</b></a> · on its own at <a href="https://orbit.jaypengx.com/money/">orbit.jaypengx.com/money</a>
</p>

<p align="center">
  <img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-ES_modules-F7DF1E?logo=javascript&logoColor=000"> <img alt="PWA" src="https://img.shields.io/badge/PWA-works_offline-5A0FC8?logo=pwa&logoColor=fff"> <img alt="Cloudflare" src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=fff"> <img alt="Tests" src="https://img.shields.io/badge/Tests-node_--test-339933?logo=nodedotjs&logoColor=fff">
</p>

Your own books for real money: what you spend each day, what each account holds, and any receipt logged from a photo. Part of **Orbit**, a family of apps for life in Taiwan that share one sign-in, the Orbit Pass.

> **Best in Orbit.** Add [Orbit](https://orbit.jaypengx.com/app/) to your home screen: every Orbit app in one, signed in once, switching between them without reloading. Orbit Money also works on its own at [orbit.jaypengx.com/money](https://orbit.jaypengx.com/money/) if it's the only one you want.

<p align="center">
  <img src="docs/screenshots/money-1.webp" width="30%" alt="Your month, at a glance">
  <img src="docs/screenshots/money-2.webp" width="30%" alt="Where the money went">
  <img src="docs/screenshots/money-3.webp" width="30%" alt="Log in seconds, category guessed">
</p>

<p align="center">
  <img src="docs/screenshots/money-4.webp" width="30%" alt="Banks, cards and EasyCard, all in one">
  <img src="docs/screenshots/money-5.webp" width="30%" alt="The whole year, month by month">
  <img src="docs/screenshots/money-6.webp" width="30%" alt="Ask your books, see the answer">
</p>

<details>
<summary>中文畫面</summary>

<p align="center">
  <img src="docs/screenshots/money-1.zh.webp" width="30%" alt="一整個月，花多少一眼看">
  <img src="docs/screenshots/money-2.zh.webp" width="30%" alt="錢花到哪裡，一圈看懂">
  <img src="docs/screenshots/money-3.zh.webp" width="30%" alt="幾秒記一筆，分類自動猜好">
</p>

<p align="center">
  <img src="docs/screenshots/money-4.zh.webp" width="30%" alt="銀行、信用卡、悠遊卡，全都管">
  <img src="docs/screenshots/money-5.zh.webp" width="30%" alt="一整年，每個月比一比">
  <img src="docs/screenshots/money-6.zh.webp" width="30%" alt="問你的帳，答案畫成圖">
</p>

</details>

<p align="center"><sub>Screenshots use made-up sample books.</sub></p>

## Features

- **Orbit AI:** 問我的帳 (這個月吃飯花了多少？) is added up on the phone and drawn as rows with category tiles, cards and bars, AI only picking the tables and writing one line; 每月回顧 the same, with one suggestion; 用說的記帳 reads an entry from words. The whole book is never sent.
- **車資記帳:** a ride Orbit Transit planned is offered on 月曆 as a 交通 entry to look over and save.
- **月曆 Calendar:** opens on today: the month's spent, income and what's left against the budget, the week around today, and today's entries right below; the whole month a tap away.
- **帳戶 Accounts:** cash, banks, 電子票證, 電子支付 and credit cards, each with its own logo; every card shows its network (Visa, Mastercard, JCB, American Express, UnionPay, Diners Club); TPASS and YouBike with their own logos; total assets; fixed income and expenses.
- **統計 Stats:** one page, top to bottom. Pick week, month, year or your own dates; the card shows the total against the period before, the daily average and where the month is heading, over gold bars of the periods before (tap one to jump to it). Under it, a donut of the categories with their sub-categories around them (tap one to leave it out of the count), and budgets.
- **拍照記帳 From a photo:** a paper 電子發票's QR codes read on the phone itself (the seller named from 經濟部's register); any other receipt, invoice, bill, app screenshot, transfer notice or price tag; AI reads the amount, day, store, items, category and way to pay into an entry to check before saving, and offers to merge it with one you already logged.
- **記一筆 Entries:** guesses the kind, category, sub-category and way to pay from your own entries most like now (the hour, the weekday, today's), with the usual amounts one tap away; spending, income, moves between your own accounts, balance fixes and repeats added on their day.
- **Categories:** one broad set of twelve (餐飲, 交通, 購物, 居住, 娛樂, 數位, 醫療, 學習, 人情, 家人, 稅費, 其他), each with two to five subs; yours to rename, hide, add or merge in 更多 › 分類.
- **Syncs** between devices through the Orbit Pass, record by record.
- **Every screen, either way up:** 月曆's month beside the day's entries, 帳戶 and 統計 in two or three columns, 更多's tools as a grid of cards.

## Tech stack

| Layer | What |
| --- | --- |
| App | Plain JavaScript (ES modules), HTML and CSS; no framework, no build step, no runtime dependencies |
| Platform | Installable web app with a service worker; pictures read by Gemini through the Orbit proxy, only on a tap |
| Shared | Look and the Orbit Pass from the kit in [Orbit-Core](https://github.com/JayPengX/Orbit-Core) |
| Storage | The books on the Orbit Pass (`m1:` + gzip, up to 1 MB) |
| Tests | `node --test` on the books, categories, guesses and stats |

## How it works

- **The books are pure and tested** (`lib/books.mjs`): accounts, entries, budgets and repeats, each record stamped with its last change. A removal is a tombstone kept 120 days, and two devices merge record by record, the newest change winning.
- **Nothing comes in twice:** a photo's entry is matched against what's logged (same amount, within a day) and offered as a merge.
- **Real money, apart from Orbit's play money:** the app never invents entries, balances or categories.

Details: **[MAP.md](MAP.md)**.

## Project structure

```
public/
├── index.html, app.mjs, shell.mjs, money.css
├── views/               calendar, accounts, stats, entry, photo,
│                        categories, more
├── lib/
│   ├── books.mjs        the books: records, totals, merging
│   ├── cats.mjs         categories and guessing them
│   └── logos.mjs, brands.mjs   banks' and wallets' logos
├── img/brand/           logos
└── sw.js
tools/sample-books.mjs   made-up books for screenshots
tests/                   node --test
MAP.md                   how it works
```

## Getting started

The app loads the shared kit from a sibling folder, so clone this repo next to [Orbit-Core](https://github.com/JayPengX/Orbit-Core):

```bash
git clone https://github.com/JayPengX/Orbit-Core.git
git clone https://github.com/JayPengX/Orbit-Money.git
cd Orbit-Money
```

Requirements: Node.js 22 or newer. There is nothing to install: no framework, no `node_modules`.

```bash
npm test   # links ../Orbit-Core/kit as .kit, then runs node --test
```

See it on a phone-sized screen, signed in with a made-up wallet (needs Playwright):

```bash
# a screenshot, saved in /tmp/orbit-preview
node ../Orbit-Core/tools/preview.mjs money --width 375
# serve it, then open http://localhost:8123/Orbit-Money/
node ../Orbit-Core/tools/preview.mjs money --serve --port 8123
```

`--dark`, `--lang en`, `--webkit` (Safari's engine) and the other flags are listed in [Orbit-Core/tools/README.md](https://github.com/JayPengX/Orbit-Core/blob/main/tools/README.md).

See it with made-up books instead of an empty one:

```bash
node tools/sample-books.mjs > /tmp/books.txt
node ../Orbit-Core/tools/preview.mjs money cal accts stats inv --webkit --width 320 --payload /tmp/books.txt
```

## Deploying

Push to `main`. GitHub Actions runs the tests, stamps every file with its content hash (so a phone downloads only what changed) and publishes `public/` to Cloudflare at its orbit.jaypengx.com address (Orbit-Core `deploy/cf-site.mjs`). There are no pull requests or release branches.

## Credits

QR reading falls back to [jsQR](https://github.com/cozmo/jsQR) (Apache-2.0), kept in `public/vendor/`.

## Part of Orbit

Every app below is in **[Orbit](https://orbit.jaypengx.com/app/)**, one home-screen app for them all; each also works on its own.

| App | What it is |
| --- | --- |
| [Orbit Sports](https://github.com/JayPengX/Orbit-Sports) | Every game you can watch in Taiwan, live |
| [Orbit Transit](https://github.com/JayPengX/Orbit-Transit) | Bus, train, metro and YouBike, planned and navigated |
| [Orbit Weather](https://github.com/JayPengX/Orbit-Weather) | One clear forecast, to the township |
| [Orbit Words](https://github.com/JayPengX/Orbit-Words) | English vocabulary that stays |
| [Orbit Securities](https://github.com/JayPengX/Orbit-Securities) | A Taiwan broker on play money |
| [Orbit Class](https://github.com/JayPengX/Orbit-Class) | Today's classes at a glance |
| [Orbit Beats](https://github.com/JayPengX/Orbit-Beats) | Endless music and your own beats |
| [Orbit Law](https://github.com/JayPengX/Orbit-Law) | Laws, rulings and bills, linked |
| [Orbit Money](https://github.com/JayPengX/Orbit-Money) | Your own books |
| [Orbit News](https://github.com/JayPengX/Orbit-News) | One story, every side |
| [Orbit-Core](https://github.com/JayPengX/Orbit-Core) | The kit, the Orbit Pass and the Workers behind them all |

How it was all built, in pictures and numbers: [jaypengx.com/showcase](https://jaypengx.com/showcase/).
