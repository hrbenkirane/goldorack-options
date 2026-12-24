# GoldorackOptions

Finds the day's big, liquid stocks in play (gapped up or down on volume) and waits for the Goldorack setup on their 5-minute chart. A long signal means buy **calls**, a short signal means buy **puts**. The app names the contract and the number of contracts for a fixed dollar risk, and checks the trade against the rules of an options prop firm (Options Funding by default).

Options only. The stock side (shares, buys only, Trade The Pool) is its own app: **GoldorackStocks** in `Projects\goldrackstockoptions`, http://localhost:8788. The two apps were one (GoldrackStockOptions) until 20 December 2026.

This is a personal trading tool and study aid. It is not financial advice, and nothing in it promises a result.

## Run it

With Docker (the usual way):

```
docker compose up -d --build     build the image and start the app
docker compose logs -f           watch what it does
docker compose down              stop it (the data stays)
```

Then open **http://localhost:8791**.

| What | Name | Where |
| --- | --- | --- |
| App container | `goldorackoptions` | http://localhost:8791 (this computer only) |
| Database container | `goldorackoptions-mongo` | `mongodb://localhost:27021`, database `goldorackoptions` |
| Database files | Docker volume `goldorackoptions-mongo` | survive a rebuild |
| Settings and daily text copies of the database | `data/` | created on the first start, not in git |

Page-only changes can be copied into the running container without a rebuild (Git Bash):

```
MSYS_NO_PATHCONV=1 docker cp public/. goldorackoptions:/app/public/
```

Without Docker: `start.bat` (or `node server.js`). Node 20 or newer. The data then lives in files in `data/db`.

`certs/extra-ca.pem` is the certificate of an antivirus that scans HTTPS on this PC. It is needed at runtime and is not in git (`.gitignore`).

## The tabs

| Tab | What it shows |
| --- | --- |
| **Today** | A board: every option pick with its Goldorack state, the side (calls or puts), the contract, the number of contracts for the current phase and the verdict of the Levels tab. Pre-market sheet, CSV and TradingView watchlist. |
| **Goldorack** | The pick card: calls or puts, the four conditions, stop and targets on the stock, the contract, the contracts for the two risk sizes (the one of your phase is marked), the chart, the checklist with the prop firm's rules, the news, and the statistics of past signals. |
| **Levels** | Today's 5-minute candles with VWAP, yesterday's Camarilla levels (H3, H4, H5, L3, L4, L5) and yesterday's volume profile (point of control, value area high and low, 70% of the volume). A table of the prices, where the price is now, and which levels stand between the price and the target. |
| **Level Break** | The second entry setup (route `#/levelbreak`): the first 5-minute close beyond yesterday's value area and Camarilla H3 (calls) or L3 (puts), between 09:45 and 10:30 New York, on the right side of VWAP and with SPY on the same side of its own VWAP. A card with the five checks, the stop and the targets on the stock, the contract and the contracts for the two risk sizes, the chart with the trigger lines, its own statistics, a fixed research note and "how to trade it". |
| **Scanner** | The option list: score, gap, catalyst, and every scanner number rule by rule. Click a stock to analyse it. |
| **My trades** | Your journal: the option trades you took, with your own statistics. |
| **Account** | The prop firm's numbers in dollars for your account, and its rules. |
| **Learn** | How the app trades bought options, for someone coming from forex or futures. |

## The Level Break setup

A fixed rule on the underlying stock, both directions (`lib/levelbreak.js`):

- `up` = max(value area high, H3), `dn` = min(value area low, L3), from yesterday's regular session (`lib/aplus.js`).
- Calls: the first closed 5-minute candle of the day that closes above `up` while the candle before closed at or below it, and above the session VWAP. Puts: the mirror below `dn`.
- Only the first break of the day counts. It is traded when the candle starts between 09:40 and 10:25 New York (closes 09:45 to 10:30) and SPY's close of the same candle is on the same side of SPY's own session VWAP. Otherwise the setup is over for the day for that stock.
- Entry = the close of the break candle. Stop = min(candle low, `up`) − 0.25 × ATR(14) for calls, max(candle high, `dn`) + 0.25 × ATR for puts, at least 0.5 × ATR away. Targets 1R, 1.5R, 2R; out at the close of the 15:45 candle.
- The contract, the sizes ($400 evaluation, $200 funded) and the firm checks are the same code as for Goldorack.
- Signals are written to their own collection `lvl` (so the Goldorack statistics are not touched), with the outcome at 1R, 1.5R and 2R filled in as the candles come. Recorded live from 21 December 2026.
- Alerts: with "Alerts on", a new signal rings (a higher tone than Goldorack) and shows a desktop note.

Research note (a fixed count, not live data): 60-day count on 30 liquid option names, 28 Sep–18 Dec 2026, counted on the stock: 280 trades · 55% reached 1R · 45% reached 1.5R · 34% reached 2R (+0.25R a trade at 2R). Index ETFs only: 41% reached 2R (78 trades). Puts carried it; the market fell in the second half. Option spread and time decay are not in these numbers. Goldorack on the same names: 28% reached 2R (+0.26R a trade).

The same rule is in the TradingView indicator `tradingview/goldorack-options-dashboard.pine` (the "LEVEL BREAK" rows of its table).

## How a pick is made

1. **Scanner** (`lib/scan.js`): TradingView's screener: real time through the signed-in TradingView desktop app (`lib/tvdesk.js`, since 21 December 2026), else about 15 minutes delayed. Companies worth $2 billion or more, share price $15 or more, 2 million shares a day on average, a gap of 1.5% or more either way, 50,000+ shares before the open. Each gets a score from 0 to 100.
2. **Qualifies**: the stock passes every rule of the gappers scan from Andrew Aziz's book (gap 2%+, 50,000+ shares pre-market, average volume 500,000+, ATR 50 cents+, relative volume 1.5+ after the open, a catalyst) and scores 60 or more. Anything else is no trade.
3. **Entry** (`lib/setup.js`): Goldorack on the stock's 5-minute candles, inside the trade window. All four: EMA 9 > 20 > 50 > 200, price above VWAP, RSI above its average and between 57 and 86, four green Genesis Matrix dots. The mirror image is the short signal (RSI 34 to 43).
4. **Contract** (`lib/options.js`): Nasdaq's delayed option chain. The nearest expiry 5 to 21 days away, the strike with a delta closest to 0.55, a spread of 10% or less. Options are only bought.
5. **Size**: the option is priced again (Black-Scholes, same implied volatility) at the stock's stop. Contracts = risk ÷ the loss of one contract there.
6. **Grade**: A or B = take it, C = skip (against the gap or against SPY and QQQ).

## Settings

| Setting | Default | Meaning |
| --- | --- | --- |
| Prop firm | Options Funding | or Vanquish Trader |
| Plan | Express 50K | or Growth 50K (Vanquish: its four plans) |
| Account size | $50,000 | |
| Phase | Evaluation | Evaluation or Funded: decides the risk per trade |
| Risk per trade in the evaluation | $400 | `risk2` |
| Risk per trade when funded | $200 | `risk1` |
| Stop distance on the stock | 2 x ATR (5-minute) | |
| Trade window | 09:30 to 11:00 New York | |
| Option list: lowest stock price | $15 | |
| Option delta to aim for | 0.55 | |
| Days to expiry | 5 to 21 | |
| Ethical screen | off | flags banks, alcohol, tobacco, gambling and weapons makers |

They are kept in `data/settings.json`.

## The prop firm rules in the app

`lib/firms.js`. **Options Funding** as published on https://optionsfunding.co/rules and the homepage, read 20 December 2026:

- **Express 50K**: buy options only (single-leg long calls and puts). Profit target 10% = $5,000. Trailing drawdown 5% = $2,500, intraday: the floor follows the equity in real time and touching it closes the account. No daily loss limit published, no minimum days, no time limit. List price $309, activation fee $149.
- **Growth 50K**: buy only. Target 12% = $6,000. Trailing drawdown 6% = $3,000 with an end-of-day floor (breaches are still monitored during the day). No daily loss limit published.
- **Funded (both)**: a payout needs 8 qualifying winning days per cycle, each with at least $150 of realised profit on a 50K account. Split 80/20. The floor locks at the starting balance at the lock balance or the first payout. A funded breach closes the account for good.
- Positions that expire are closed automatically at 15:55 New York on the expiration day (16:10 for SPY, QQQ, IWM, DIA). Holding overnight is allowed. Platform: RixTrade. Tradable: options on a whitelist of 288 tickers including SPY, QQQ, IWM and SPX.

Only the 50K account is written down. The whitelist itself is not in the app: the checklist reminds you to check the ticker on the platform.

**Vanquish Trader** stays selectable, with the rules read on 22 November 2026.

Firms change their rules. Read the firm's page and edit `lib/firms.js`.

## Real time, and what is late

- 5-minute candles: Yahoo Finance, fetched the moment a candle closes. A signal is on the page three to four seconds after the close.
- Live prices between candles: a stream from TradingView's chart feed (`lib/tvlive.js`).
- Option quotes: about 15 minutes late, because their source is. Scanner numbers are real time while the TradingView desktop app is open, else 15 minutes late. Take the live premium from your platform.

## The database

MongoDB in Docker (`lib/mongo.js`), files in `data/db` without it (`lib/store.js`). Collections: `signals` (every Goldorack window signal on a tracked stock, with the contract and the outcome at each target), `lvl` (every Level Break signal, same idea), `scans`, `days`, `trades` (your journal), `meta`. `strat` and `stratdays` are opened and stay empty until a second entry strategy uses them. A text copy of every collection is written to `data/db/backups` once a day. CSV and JSON exports are on the Goldorack and My trades tabs.

## Files

| File | What it is |
| --- | --- |
| `server.js` | the refresh loop, the ticket and its checklist, the database record, the web server |
| `lib/scan.js` | the scanner and the score |
| `lib/setup.js` | candles, indicators, the Goldorack signal, the plan on the stock |
| `lib/options.js` | the option chain, the contract choice and the size |
| `lib/levelbreak.js` | the Level Break setup: the rule, the state of the day, the outcome, the statistics |
| `public/lvlbreak.js` | the Level Break tab: card, chart, statistics, alert |
| `tradingview/goldorack-options-dashboard.pine` | the TradingView indicator with the Goldorack and Level Break rows (the same file as in the GoldorackStocks repository) |
| `lib/levels.js` | the Levels tab's numbers (uses `lib/aplus.js` for Camarilla and the volume profile) |
| `lib/firms.js` | the prop firms' rules |
| `lib/journal.js`, `lib/db.js`, `lib/mongo.js`, `lib/store.js` | the journal and the database |
| `lib/premarket.js`, `lib/news.js`, `lib/net.js`, `lib/tvlive.js` | the pre-market sheet, headlines, HTTP, the live stream |
| `lib/aziz.js`, `lib/aplus.js`, `lib/abcd2.js` | the stock app's other entries: not used by the server, kept importable |
| `public/` | the page: `app.js` (cards, chart, scanner, settings), `ui2.js` (statistics, account, journal), `levels.js`, `learn.js`, `views.js` (tabs and the Today board) |

Left over from the copy and not loaded by anything: `lib/rebuild.js`, `public/strat.js`, `public/azlive.js`, `public/edge.js`. They can be deleted.

## Not in the repository

`data/` (settings and database copies), `certs/`, `node_modules/`, `.env`, logs.

## Guide v2.0 (20 December 2026)

`guide/OPTIONS_Funding_50K_Guide.pdf` is rewritten on the two setups of this app, the Level Break and Goldorack: the plan on one page, the levels, each setup step by step, the contract and the number of contracts, the routine with the app and with TradingView only, the order, the day in Bern time, and the limits of the 60-day count.

## The RixTrade platform (21 December 2026)

- `guide/Options_Funding_Platform_Guide.pdf` (10 pages) and `video/Options_Funding_Platform_Tutorial.mp4` (9 minutes): from the CALLS or PUTS card in the app to one order in RixTrade with stop and target on the stock's price. Steps from rixtrade.com/how-to-use and the firm's FAQ; the platform pictures are sketches.
- `guide/OPTIONS_Funding_50K_Guide` is now v2.1: Part 11 no longer says the platform has no stop orders.
- Both options videos were recorded again on 23 December 2026 with a male voice and new animation, by `video/render.mjs` in the GoldorackStocks project (films `rix` and `options`). The new recordings are only on the computer, not in this repository.
