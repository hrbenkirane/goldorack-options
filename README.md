# GoldorackOptions

One options setup, checked and counted live: **Bounce Break**, a put on QQQ, SPY or IWM. The app tells you in the evening whether a trade is possible tomorrow, looks at every full and half hour of the session, rings when the signal is there, and names the put, the number of contracts for $200 and for $400 of risk, the stop and the targets 1:1 and 1:2. It also follows the rules of the Vanquish Trader 50K account.

Options only. The stock side is its own app: **GoldorackStocks** in `Projects\goldrackstockoptions`, http://localhost:8788.

This is a personal trading tool and study aid. It is not financial advice, nothing in it promises a result, and it never sends an order.

## The setup

`lib/bounce.js`, the same rules in the app, the TradingView dashboard, the guide and the films:

1. **The evening before**: yesterday closed up, and yesterday's close is still below its 20-day average.
2. **The look**: at 10:00, 10:30 ... 15:00 New York (16:00 to 21:00 Bern) the 5-minute candle that has just closed is below the break line and below VWAP. Break line = the lower of today's open and yesterday's close, minus 1.2 times the normal move of the last 14 days at that minute.
3. **The put**: next trading day's expiry, the first strike above the price (delta about 0.55), bid and ask at most 6% apart.
4. **The exits**: stop on the fund's price (VWAP, or the break line plus 2 ATR, whichever is lower, plus a quarter ATR, at least 0.75 ATR away); target 1:1 or 1:2 on the option's price; out at 15:50 New York (21:50 Bern).
5. One trade a day over the three funds. On short days the last look and the exit come earlier (`lib/calendar.js`).

## What the test says

21 ideas (31 entry rules with their variants), calls and puts, on 5-minute candles of three index markets from January 2014 to December 2026, after bid, ask, $0.65 a contract and side, and time value. One setup held up in the years used to choose it (from March 2021) and in the years kept for the exam (before).

| | Trades | Reached 1:1 | A trade | Reached 1:2 | A trade |
| --- | --- | --- | --- | --- | --- |
| Chosen on, March 2021 to 2026 | 137 | 56% | +0.20R | 41% | +0.49R |
| Exam, 2014 to March 2021 | 96 | 60% | +0.24R | 40% | +0.40R |
| All | 233 | 58% | +0.22R | 40% | +0.45R |

- All 31 rules lost with calls. No setup on single stocks made money (600,000 entries on 210 stocks): their options cost too much to buy and sell.
- It is rare: about 18 trades a year. The deepest fall was 5.7R at 1:1 and 6.3R at 1:2.
- **Limits**: 233 trades is a small sample. The option prices come from a model (volatility from the VIX family, today's spreads for all years), not from recorded quotes. Futures candles stand in for the funds. The three markets move together. With clearly higher costs the average falls to +0.17R and +0.36R.

Every number shown anywhere comes from `public/evidence.json` (written by `research/evidence.mjs`); the example days come from `public/examples.json` (`research/examples.mjs`). The candles used by the research are in `research/cache/` and not in git.

## Run it

```
docker compose up -d --build     build the image and start the app
docker compose logs -f           watch what it does
docker compose down              stop it (the data stays)
```

Then open **http://localhost:8791** and click once on the page, or the browser blocks the sound.

| What | Name | Where |
| --- | --- | --- |
| App container | `goldorackoptions` | http://localhost:8791 (this computer only) |
| Database container | `goldorackoptions-mongo` | `mongodb://localhost:27021`, database `goldorackoptions` |
| Database files | Docker volume `goldorackoptions-mongo` | survive a rebuild |
| Settings and daily text copies of the database | `data/` | created on the first start, not in git |

Without Docker: `start.bat` (or `node server.js`), Node 20 or newer. The data then lives in files in `data/db`.

`certs/extra-ca.pem` is the certificate of an antivirus that scans HTTPS on this PC. It is needed at runtime and is not in git.

## The pages

| Page | What it shows |
| --- | --- |
| **Today** | What to do now, the next look, the six checks, the whole order with both sizes, the chart with the looks, the break line, stop and targets. |
| **Scanner** | The three funds with their checks, how far each one is from a put day, what buying and selling an option costs, and the stocks that move (for information only). |
| **What works** | The test: 1:1 against 1:2, exam and choice, every trade added up, every idea, the plans of the prop firm compared. |
| **My trades** | Your journal with your own statistics. |
| **50K account** | The loss limit, your room, the target, the 30% rule and the 10 trades; how the limit moves; the payout. |
| **Guide** | The setup step by step on one real day, options for beginners, the platform. |
| **Older setups** | Goldorack and Level Break on single stocks, kept to look at. They ring no alarm: as options both lost money in the test. |

## Real time, and what is late

- Start TradingView with the desktop shortcut **TradingView live**. Then prices, candles and the scanner are live. Without it they can be about 15 minutes late.
- Option quotes come from Nasdaq's page, about 15 minutes late. The app uses them for the volatility and the spread and works the price out again for the moment of the signal. **Take the real ask from your platform**; if it is more than 10% away, count the contracts again.

## Settings

Kept in `data/settings.json`: risk when funded (`risk1`, $200), risk in the evaluation (`risk2`, $400), target 1:1 or 1:2, plan and phase, same-day or next-day expiry, the weaker grade B (off), sound (on, 30 seconds, a click stops it).

## The prop firm

`lib/firms.js` holds **Vanquish Trader**, read on 25 December 2026 from vanquishtrader.com/plans and its help pages, and on 26 December from its terms. **The terms allow only legal residents of the 50 US states or DC; an older help page says worldwide.** Ask the support in writing before you pay. The plans: Options (Basic), Rapid Express, Rapid Elite and Advanced at $50,000. Options Funding stays selectable with its rules of 20 December 2026. Firms change their rules: read their page, then edit the file.

## TradingView

`tradingview/goldorack-options-dashboard.pine` is the dashboard for the layout "Goldorack Options": break line, looks, two tables (the fund of the chart, and all three funds) and one alarm for all three ("GR Options", "Any alert() function call"). `research/check_pine.mjs` compares it with the app: 6 of 6 signals with the same stops from 11 November to 24 December 2026.

## The guide and the films

- `guide/COMPLETE_Options_Guide_Vanquish_50K.pdf`, 49 pages, for traders who come from futures and forex: options from zero, the strategy, the 50K account with its questions, the platform, with the app and without it, the first six weeks. Built by `guide/complete.mjs` from `guide/complete_pages.mjs`; it stops when a page is too full.
- The films are drawn by `video/render.mjs` in the GoldorackStocks project (films `ocourse`, `ostrategy`, `vanquish`, `dxtrade`): `Complete_Options_Course_Video`, `Options_Bounce_Break_How_to_Trade_Video`, `Vanquish_50K_Account_and_Platform_Video`, `Vanquish_DXtrade_Options_Tutorial` (every click on the platform, on the computer and on the phone). **Videos stay on the computer and are not in git.**
- `guide/old/` holds the two guides from before 25 December 2026 (Goldorack and Level Break, Options Funding, RixTrade). They are out of date.

## Files

| File | What it is |
| --- | --- |
| `server.js` | the refresh loop, the page data, the record of signals, the web server |
| `lib/bounce.js`, `lib/bounceview.js`, `lib/calendar.js` | the setup, its part of the page data, holidays and short days |
| `lib/contract.js`, `lib/options.js` | the put to buy and how many; the option chain |
| `lib/firms.js`, `lib/account.js` | the prop firms' rules; where your account stands |
| `lib/tvdesk.js`, `lib/tvlive.js`, `lib/net.js`, `lib/news.js` | live data from TradingView, HTTP, headlines |
| `lib/db.js`, `lib/mongo.js`, `lib/store.js`, `lib/journal.js` | the database (signals of the setup in `bb`) and the journal |
| `lib/scan.js`, `lib/setup.js`, `lib/levelbreak.js`, `lib/levels.js`, `lib/premarket.js` | the older setups on single stocks |
| `public/home.js`, `proof.js`, `account.js`, `steps.js`, `guide.js` | Today and Scanner, What works, 50K account, the guide pages |
| `public/older.js`, `lvlbreak.js`, `levels.js` | the older setups |
| `research/` | the study: candles, entries, option model, exam, simulation of the plans |

Not in the repository: `data/`, `certs/`, `node_modules/`, `.env`, logs, `research/cache/`, videos.
