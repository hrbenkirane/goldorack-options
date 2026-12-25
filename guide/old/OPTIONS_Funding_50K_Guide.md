# OPTIONS: two setups, step by step

**The Level Break and Goldorack on an Options Funding $50,000 account. With the app and without it.** · v2.1 · December 2026
Buy calls and puts only · Risk $400 a trade in the evaluation · $200 a trade when funded

> You already know how to read a chart, place a stop and size a trade.
> An option adds three things: **the contract you pick, the price of time, and the spread.**
> This guide keeps two setups and drops everything else.

**Read this first.** This is education, not personal financial advice, and no promise of profit. The firm's rules are the ones published on optionsfunding.co on 20 December 2026; firms change rules and prices, so read their page before you pay. The statistics are my own count on 60 days of 5-minute candles of 30 liquid stocks and ETFs. They are counted on the **stock's** price, not on option prices, because I have no history of option quotes. Part 13 says what that means.

---

## Part 1. The plan on one page

![The four steps](img/o_plan.svg)

| Step | When (New York) | Bern | What |
|---|---|---|---|
| **1. Levels** | before 09:30 | before 15:30 | Mark VWAP, H3 / L3 and yesterday's value area on two or three busy names |
| **2. Wait** | 09:45 to 11:00 | 15:45 to 17:00 | One of the two setups on a **closed 5-minute candle** of the stock |
| **3. Contract** | at the signal | | Expiry, strike, number of contracts |
| **4. Exit** | after | | Close the option when the **stock** reaches the stop or the target |

**The two setups**

| | **Level Break** | **Goldorack** |
|---|---|---|
| Idea | The stock leaves yesterday's balance | Trend: averages, VWAP, RSI and dots agree |
| Signal | A close beyond the value area **and** H3 (calls) or L3 (puts) | 4 of 4 on a closed candle |
| Time | 09:45 to 10:30 | 09:30 to 11:00 |
| Stop, on the stock | A quarter ATR beyond the level | 2 x ATR |
| Target, on the stock | 1.5R or 2R | 1.5R or 2R |
| In the count, at 2R | 34% reached it, +0.25R a trade | 28% reached it, +0.26R a trade |
| In the count, at 1R | **55%** reached it | 52% reached it |

**Start with the Level Break.** It was the best of the five entries I tested with the levels, it gives fewer signals, and its stop is tight and easy to see. Goldorack is the setup you know from futures; use it when the Level Break gave nothing and the trend is clear.

**One trade at a time. Two losses and the day is over.**

**With the app or without it**

| | With the app | Without the app |
|---|---|---|
| Levels | The **Levels** tab | TradingView: VWAP, Camarilla, volume profile (Part 5) |
| Signal | The **Level Break** tab and the **Goldorack** tab | The options dashboard, or by hand (Part 10) |
| Contract and size | Proposed on the card | The option chain and one formula (Part 8) |
| The order | The firm's platform (Part 11) | The same |

---

## Part 2. Options in five minutes, for a futures and forex trader

| | Futures / forex | Buying an option |
|---|---|---|
| **What you hold** | The market itself, with leverage | The right to buy (call) or sell (put) 100 shares at a fixed price until a fixed day |
| **Going short** | Sell | Buy a **put**. You never sell anything first |
| **Most you can lose** | More than you planned, if it gaps | What you paid. Never more |
| **Price moves** | 1 to 1 with the market | Only a part of the stock's move: the **delta** |
| **Time** | Costs nothing during the day | Costs money every hour: **time decay** |
| **Spread** | One tick, almost nothing | Often 2% to 10% of the option's price |
| **Size** | Contracts × tick value | Contracts × 100 × the option's price |
| **Stop** | Stop order in the market | Decided on the **stock's chart**; you close the option when the stock gets there |

**Four words you need**

- **Call** = you profit when the stock goes up. **Put** = you profit when it goes down.
- **Strike** = the fixed price in the contract. **Expiry** = the last day of the contract.
- **Premium** = the price of the option, quoted per share: a premium of $2.50 costs **$250** for one contract.
- **Delta** = how much the premium moves when the stock moves $1. Delta 0.50: the stock moves $1, one contract gains or loses about $50.

**Two things that hurt beginners from futures**

1. **You can be right and still lose.** If the stock moves your way slowly, time decay can eat the gain. A day trade should work within an hour or two.
2. **The spread is a real cost.** Buy at the ask, sell at the bid: on a $2.00 option with a 10 cent spread you start 5% down. Trade only tight, busy contracts.

---

## Part 3. The Options Funding $50,000 account

As published on optionsfunding.co/rules and the home page, read 20 December 2026.

| | Express 50K | Growth 50K |
|---|---|---|
| **What you may do** | Buy calls and puts, one leg | Buy only |
| **Profit target** | 10% = $5,000 | 12% = $6,000 |
| **Trailing drawdown** | 5% = $2,500, followed **in real time** | 6% = $3,000, moved at the **end of the day** |
| **Touching the floor** | Account closed | Account closed |
| **Daily loss limit** | none published | none published |
| **Minimum days / time limit** | none / none | none / none |
| **List price** | $309 | $439 |
| **Activation fee when you pass** | $149, added back on the first payout | $149 |

**Funded account, both plans**

- **Payout:** you need **8 winning days** in the cycle, each with at least **$150** of realised profit. They need not be in a row.
- **Split:** 80% to you. Each payout is half of the profit, with caps ($1,000 on the first, then $1,500, $2,000 and more).
- **The floor locks** at your starting balance once you reach the lock balance or take the first payout.
- **A funded breach closes the account for good.** No reset.

**Other rules**

- **What you can trade:** options on a whitelist of 288 symbols, including SPY, QQQ, IWM and SPX.
- **Expiry day:** positions that expire today are closed for you at 15:55 New York (16:10 for SPY, QQQ, IWM, DIA).
- **Platform:** RixTrade, in the browser. Orders are placed by hand, at the live quote.
- **Same-day expiries (0DTE), news and earnings:** allowed. This guide does not use same-day expiries or overnight holds.

**Not published on the pages I read:** a limit on contracts or premium per trade, and commissions per contract. The platform has its own lesson pages (rixtrade.com/how-to-use): they show a ticket with a stop and a target attached. The firm says RixTrade has no price chart yet, so you do your analysis in TradingView.

**Express or Growth?** A comparison of the published rules, not a recommendation: **Express** is cheaper and has the lower target, but its floor follows your open profit in real time, so a trade that goes $600 up and comes back to zero has moved your floor up by $600. **Growth** costs more and needs $1,000 more profit, but the floor only moves at the close, and it is $500 wider.

---

## Part 4. Your risk on this account

| | Evaluation | Funded |
|---|---|---|
| **Risk a trade** | **$400** | **$200** |
| **Share of the $2,500 drawdown (Express)** | 16% | 8% |
| **Full losses until the account is gone** | 6 | 12 |
| **A 2R win** | $800: about 7 of them, net, reach the target | $400 |
| **A 1R win** | $400 | $200: counts as a winning day ($150 needed) |

**Four house rules**

1. **One trade at a time. Two losses and the day is over** ($800 in the evaluation, $400 funded).
2. **On Express, take the money at the target.** Open profit that you give back still raises your floor.
3. **Never hold a contract into its expiry close.**
4. **Never more than half the drawdown room in premium on one trade.** If the stock gaps, the premium is what you can lose, not your planned $400.

---

## Part 5. The levels

Before the open, mark these on the 5-minute chart of your stock, from **yesterday's regular session**.

| Level | What it is | By hand |
|---|---|---|
| **VWAP** | Today's average price weighted by volume | The VWAP indicator, session anchored |
| **H3 / L3** | Camarilla: yesterday's close ± 27.5% of yesterday's range | Close ± (High − Low) × 0.275 |
| **Value area high / low** | The band where 70% of yesterday's volume traded | Fixed Range Volume Profile over yesterday |
| **H4 / L4** | Camarilla, further out: close ± 55% of the range | Close ± (High − Low) × 0.55 |

| Example | |
|---|---|
| Yesterday: high, low, close | 522.00, 516.00, 520.00 (range 6.00) |
| **H3** | 520.00 + 6.00 × 0.275 = **521.65** |
| **L3** | 520.00 − 6.00 × 0.275 = **518.35** |

**How to read them**

- **Inside yesterday's value area** the market is in balance. Breakouts fail more often. In the count, entries still inside the value area made nothing.
- **Outside the value area and beyond H3 or L3**, the market has left yesterday's balance. That is where a trend day starts.
- **VWAP is the referee.** Calls only above it, puts only below it.
- **A level in front of you is a target, not an entry.** Do not buy a call just under H4 if H4 is closer than your target.

---

## Part 6. Setup 1: the Level Break

**The rule.** All five on one closed 5-minute candle of the stock:

| # | Check | Calls | Puts |
|---|---|---|---|
| 1 | **Time** | The candle closes between **09:45 and 10:30** New York | same |
| 2 | **Value area** | The close is **above** yesterday's value area high | **below** the value area low |
| 3 | **Camarilla** | The close is **above H3** | **below L3** |
| 4 | **VWAP** | The close is above VWAP | below VWAP |
| 5 | **Market** | SPY is above its own VWAP | SPY is below its VWAP |

It must be the **first** close beyond both levels. If the stock opened beyond them, no candle crosses, and there is no Level Break on that stock today.

**The stop**, on the stock: take the lower of the level and the break candle's low (for puts: the higher of the level and the candle's high) and go **a quarter of the 5-minute ATR** beyond it. If that is closer than half an ATR to your entry, use half an ATR.

**The target**, on the stock: **1.5R or 2R**. A level in the way (H4, yesterday's high) is the target if it comes first.

| Example, calls | |
|---|---|
| QQQ: value area high, H3 | 521.20, 521.65 |
| A candle closes at 10:05 | 522.10: above both, above VWAP; SPY above its VWAP |
| Candle low, ATR (5-minute) | 521.30, 0.60 |
| Stop | 521.30 − 0.15 = **521.15**: distance **0.95** |
| Target 2R | 524.00 |

**Skip the first 15 minutes.** Breaks in the first three candles lost in the count.

**What it did on 60 days** (30 names, counted on the stock):

| Version | Trades | Reached 1R | Reached 1.5R | Reached 2R | Average at 2R |
|---|---|---|---|---|---|
| Level break, any time until 11:30 | 763 | 50% | 39% | 30% | +0.12R |
| **With the time window and the SPY check** | **280** | **55%** | **45%** | **34%** | **+0.25R** |
| Index ETFs only (SPY, QQQ, IWM) | 78 | | | 41% | +0.34R |

Both halves of the period were positive at 2R (+10.6R and +58.5R), but unevenly: the puts in the falling market of the second half carried it.

---

## Part 7. Setup 2: Goldorack

The setup you know from futures, on the stock's 5-minute chart. All four must agree on a **closed** candle, between **09:30 and 11:00** New York:

| # | Calls | Puts |
|---|---|---|
| 1 | EMA 9 above 20 above 50 above 200 | The reverse order |
| 2 | Close above VWAP | Close below VWAP |
| 3 | RSI above its average, between 57 and 86 | RSI below its average, between 34 and 43 |
| 4 | Four Genesis dots green | Four dots red |

**The stop**, on the stock: 2 × the 5-minute ATR from the entry. **The target:** 1.5R or 2R.

**Make it stronger with the levels.** Take the Goldorack signal only when the close is also **outside yesterday's value area** and on the right side of H3 or L3. Inside the value area, wait.

**What it did on the same 60 days** (30 names, every signal, counted on the stock):

| Target | Trades | Reached it | Average a trade |
|---|---|---|---|
| 1R | 1,283 | 52% | +0.12R |
| 1.5R | 1,283 | 39% | +0.21R |
| 2R | 1,283 | 28% | +0.26R |

Almost all of the profit came from **puts in the second half**, when the market fell. Calls were about flat. It is a trend setup: it pays when the market trends and does little otherwise.

### The honest picture on win rate

**Neither setup reaches 2R more than about four times in ten.** With a 2R target you break even at 34%. If you want to be right more often, the Level Break with a **1R** target won 55% of the time, and with 1.5R 45%. You choose between being right often and being paid more per win; the count does not offer both.

---

## Part 8. Which contract, and how many

![Which contract](img/o_contract.svg)

| Choice | Rule | Why |
|---|---|---|
| **Underlying** | SPY, QQQ, IWM or a very busy large stock | Tight spreads, fair prices |
| **Expiry** | 5 to 14 days away | Little time decay during one day |
| **Strike** | Delta **0.50 to 0.65**: at the money or one strike in the money | Moves enough with the stock |
| **Spread** | **10% of the premium or less.** Under 5% is good | It is your cost in and out |
| **Activity** | Thousands of contracts traded today | You must be able to get out |

**Avoid** cheap far-away strikes (delta under 0.30). They look like leverage, but the stock must move far and fast before they pay.

**How many contracts.** You know this from futures: risk ÷ loss per contract at the stop.

> **Loss of one contract at the stop ≈ stop distance on the stock × delta × 100, plus the spread × 100.**

| Example: the QQQ Level Break of Part 6 | |
|---|---|
| Stop distance on the stock | 0.95 |
| Call: delta, premium, spread | 0.55, $6.20, 4 cents |
| Loss of one contract at the stop | 0.95 × 0.55 × 100 = $52.25, plus $4 → about **$56** |
| Evaluation, $400 | 400 ÷ 56 = **7 contracts** (premium paid: 7 × $620 = $4,340) |
| Funded, $200 | **3 contracts** (premium $1,860) |

**Check the premium.** $4,340 is more than the whole Express drawdown. House rule 4 says: not more than half the drawdown room, about $1,250. So here you take **2 contracts**, and you risk about $112 instead of $400. With a tight stop the premium, not the stop, limits your size. That is normal on options.

---

## Part 9. With the app

The app is **GoldorackOptions**, at http://localhost:8791.

| Tab | What you do there |
|---|---|
| **Today** | The board: the option picks (big, busy names that move today) against the two setups |
| **Levels** | For each pick: where the price is against VWAP, H3 / L3 and yesterday's value area |
| **Level Break** | A card per pick with the five checks. Before a break it shows the two trigger prices: "calls above, puts below" |
| **Goldorack** | A card per pick with the four conditions |
| **Account** | The Options Funding rules and your room |
| **My trades** | Your journal |

**The routine**

1. **15:00 Bern.** Open **Today** and **Levels**. Note the picks and their trigger prices.
2. Click **Alerts** on. The Level Break has its own tone.
3. **15:45 to 16:30.** Watch the **Level Break** tab. When all five checks are ticked the card says **CALLS** or **PUTS**, with the stock's entry, stop and targets.
4. The card proposes a **contract** (expiry, strike, delta, bid, ask, spread) and the **number of contracts** for $400 and for $200.
5. **Check the quote on the platform.** The app's option prices are about 15 minutes late.
6. Buy in the platform (Part 11).
7. In the ticket, attach the **stop and the target on the stock's price** (Part 11). Also set an **alert on the stock** at the stop price as a backup.
8. If the alert rings and the position is still open, **close the option at once**, by hand.
9. Log the trade in **My trades**.

No Level Break by 16:30: look at the **Goldorack** tab until 17:00. After that, no new trade.

---

## Part 10. Without the app: TradingView only

### 10.1 The evening before, or before the open

1. Pick two or three names: SPY, QQQ and one busy large stock.
2. On each, note yesterday's high, low and close. Work out **H3 and L3** (Part 5) and draw them.
3. Draw the **value area** with the Fixed Range Volume Profile over yesterday's session. Mark its high and low.
4. Add the **VWAP** indicator. Open a second chart with SPY and VWAP.

### 10.2 With the options dashboard

The file `tradingview/goldorack-options-dashboard.pine` is the dashboard. Open the Pine Editor, paste the file, click **Add to chart** on a 5-minute chart.

- The **Goldorack** block shows the four conditions, calls or puts, the stop and the targets on the stock.
- The **Level Break** block shows the five checks and the two trigger prices.
- Type the option's **bid, ask and delta** into its settings and it gives the number of contracts.
- Its value area is an estimate from the chart's candles. You can type your own value area high and low in the settings.

### 10.3 By hand

1. **09:30.** Watch. Do nothing for 15 minutes.
2. **09:45 to 10:30.** Wait for a 5-minute candle to close beyond the value area **and** H3 or L3, on the right side of VWAP, with SPY agreeing.
3. No such candle: check the four Goldorack conditions until 11:00.
4. Stop and target on the stock's chart.
5. Open the option chain: expiry 5 to 14 days out, delta 0.50 to 0.65, spread under 10%.
6. **Contracts = risk ÷ (stop distance × delta × 100 + spread × 100).** Round down. Then the premium check of Part 8.

---

## Part 11. The order on the platform

The full walk-through, with pictures, is in its own guide: **Options_Funding_Platform_Guide.pdf**. In short, from RixTrade's lesson pages (I have no account at the firm, so I have not used the platform):

1. **Options Chain**: search the ticker, choose the **expiration**, find the **strike** on the **call** side or the **put** side.
2. **Click the ask** of the contract. The ticket opens with a Buy leg of 1.
3. Type the **quantity**. Entry **Limit** at the ask: the line under the price must read "Fills at this quote".
4. Switch **RISK** on and set **STOP LOSS** and **TAKE PROFIT** as prices of the **stock**. The first to fill cancels the other.
5. Read **TOTAL COST**, then press the button. It reads, for example, **BUY Long Call (Bracket)**.
6. **Positions**: the card must show your stop and target under **WORKING EXITS**. If not, press **PROTECT** and attach them.
7. **To close by hand:** the **CLOSE** button sells at the bid at once, with no confirm step.

Keep an **alert on the stock** in TradingView at the stop price as a backup, and test the stop on the stock's price with one contract first (the platform guide, Part 13, says why).

---

## Part 12. Your day

| Bern time | |
|---|---|
| 15:00 | Levels on two or three names. Trigger prices noted |
| 15:30 to 15:45 | The open. Do nothing |
| **15:45 to 16:30** | **The Level Break window** |
| until 17:00 | Goldorack, if there was no Level Break |
| 21:45 | Out of everything (15:45 New York) |

- One trade at a time.
- Two losses: the day is over.
- A 2R win in the evaluation: the day is over.
- Funded: a day with $150 or more of realised profit is a winning day. Stop there.

---

## Part 13. What the numbers cannot tell you

- **Counted on the stock, not on the option.** A trade that reaches 2R on the stock pays somewhat less than 2R on the option after the spread, and a slow one loses to time decay. Take a little off every number.
- **60 days, one market mood.** The market fell in the second half and puts did most of the work. In a rising market the same rules would lean on calls, and I cannot show that from this data.
- **The time window and the SPY check were chosen on the same data.** Both halves stayed positive, but the next 60 days are the real test.
- **Many signals at once.** On a trend day ten of the 30 names break together. You take one. Your results will swing more than the table.
- **5-minute candles, entry at the close**, no slippage.
- **The app's Level Break statistics are still empty.** The tab was added on 20 December 2026 and fills from live days.

**Before paying for an account:** paper trade 20 Level Break trades and 20 Goldorack trades, write down the option's real fill prices, and compare your result in dollars with the R on the stock. That tells you what the options really cost you.

---

## Part 14. If this, then that

| If | Then |
|---|---|
| The stock opened beyond the value area and H3 / L3 | No Level Break on it today |
| The break comes before 09:45 or after 10:30 | Skip |
| SPY is on the other side of its VWAP | Skip |
| The close is still inside yesterday's value area | Wait |
| Three of four Goldorack conditions | Wait |
| The spread is more than 10% of the premium | Another strike, another name, or no trade |
| The premium is more than half your drawdown room | Fewer contracts |
| The contract expires today | Another expiry |
| The stock reaches the stop | Close the option now. Do not wait for it to come back |
| The trade is flat after an hour | Close it. Time is against you |
| Two losses today | Finished |
| The app is offline | Part 10 |

---

## Part 15. The card

```
ACCOUNT        Options Funding 50K · buy calls/puts only · floor trails $2,500 (Express)
RISK           evaluation $400 a trade · funded $200 · two losses = day over
UNDERLYING     SPY, QQQ, IWM or a very busy large stock
LEVELS         VWAP · H3/L3 = close ± range x 0.275 · yesterday's value area high/low
LEVEL BREAK    09:45-10:30 NY · first 5-min close beyond the value area AND H3/L3
               right side of VWAP · SPY on the same side of its VWAP
GOLDORACK      09:30-11:00 NY · EMA 9>20>50>200 · VWAP · RSI 57-86 (calls) / 34-43 (puts) · 4 dots
STOP           on the STOCK: 1/4 ATR beyond the level or the candle (Level Break) · 2 x ATR (Goldorack)
TARGET         1.5R or 2R on the stock. A level in the way is the target.
CONTRACT       expiry 5-14 days · delta 0.50-0.65 · spread under 10% · busy
CONTRACTS      risk ÷ (stop distance x delta x 100 + spread x 100), round down
PREMIUM        not more than half the drawdown room
EXIT           by hand, when the stock is at the stop or the target. Out by 15:45 NY.
60-DAY COUNT   Level Break: 55% reach 1R · 45% 1.5R · 34% 2R  (on the stock)
```
