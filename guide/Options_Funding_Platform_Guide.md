# Options Funding: the RixTrade platform, step by step

**From the CALLS or PUTS card in the GoldorackOptions app to one order with stop and target.** · v1.0 · December 2026
Buy calls and puts only · Options Funding $50,000 · Risk $400 a trade in the evaluation · $200 when funded

> The app decides. RixTrade executes. **You place every order by hand: one buy, with a stop and a target set on the price of the stock.**

**Read this first.** This is education, not personal financial advice, and no promise of profit. I have no account at the firm, so I have not used the platform. The steps and the words on the buttons come from RixTrade's own lesson pages (rixtrade.com/how-to-use) and from Options Funding's FAQ, both read on 21 December 2026. The platform pictures are **sketches, not screenshots**. Three things I could not confirm are listed in Part 13: test them with one contract before you rely on them.

---

## Part 1. Two tools

| | What it is | What it does |
|---|---|---|
| **GoldorackOptions app** | Your own app, at `http://localhost:8791` | Finds the names, checks the setup, proposes the **contract**, the **number of contracts**, and the **stop and target on the stock** |
| **RixTrade** | The firm's platform, in the browser | The option chain, the order ticket, your positions and the firm's rule meters |
| **TradingView** | Your charts | The firm says RixTrade has no price chart yet. You chart on TradingView and trade in RixTrade |

**The app never sends an order**, and the firm allows no automation: every order is placed by hand in RixTrade.

**RixTrade is a simulated platform.** Orders are filled at the live quote: a buy at the ask, a sale at the bid. So the **spread is your cost** in and out.

**The app's option prices are about 15 minutes late.** The contract it proposes is a proposal. The price you act on is the one in RixTrade.

---

## Part 2. Get in and choose the account

![The Accounts page and the rule meters](img/r_accounts.svg)

1. Open RixTrade in the browser and **sign in** with your email: the **Password** tab, or the **Email link** tab to get a sign-in link by email. Type the password yourself; do not save it in a file.
2. Choose **Accounts** in the sidebar.
3. Each account card shows its phase: **Evaluation phase** or **Funded phase**. Press **Set Active** on the one you trade. The card then reads **Current active account**.
4. Read the firm's meters on the card:

| Meter | What it tells you |
|---|---|
| **TARGET PROGRESS** | How far you are toward the profit target, as $X of $Y |
| **BUFFER TO DD FLOOR** | How much you can still lose before the account is closed |
| **CONSISTENCY** and other lines | Shown where your plan has that rule |
| A **CLOSING ONLY** pill | The account can only close positions |

5. The **sidebar** shows **Buying Power**, **Unrealized**, **Realized** and **Fees** at all times.

**Before every session:** read BUFFER TO DD FLOOR. Your risk on a trade ($400 or $200) must be a small part of it.

---

## Part 3. Your day (Bern time)

| Bern | New York | What you do |
|---|---|---|
| 15:00 | 09:00 | App open, RixTrade open, TradingView open. Levels and trigger prices noted |
| 15:30 to 15:45 | 09:30 to 09:45 | The open. Do nothing |
| **15:45 to 16:30** | 09:45 to 10:30 | **The Level Break window** |
| until 17:00 | until 11:00 | Goldorack, if there was no Level Break |
| 21:45 | 15:45 | Out of everything |

One trade at a time. Two losses: the day is over.

---

## Part 4. The app: from the board to the card

![The Today board of the app](img/r_today.png)

1. **Today** tab: the option picks against the two setups.
2. **Levels** tab: where each pick stands against VWAP, H3 / L3 and yesterday's value area.
3. Switch **Alerts on**. The Level Break has its own tone.
4. **Level Break** tab: before a break, each card shows two trigger prices, "calls above, puts below". Do nothing until a 5-minute candle has closed and the card says **CALLS** or **PUTS**.

![A CALLS card, with example numbers](img/r_card.svg)

| # | On the card | Example | Where it goes in RixTrade |
|---|---|---|---|
| 1 | Stop, on the stock | 521.15 | **STOP LOSS**, as a price of the stock |
| 2 | Target, on the stock | 524.00 | **TAKE PROFIT**, as a price of the stock |
| 3 | Contract | 30 Dec 522 Call, delta 0.55 | The row you click on the chain |
| 4 | Contracts | 7 at $400, 3 at $200 | **Quantity**, after the premium check below |

**The premium check.** Never more than half your drawdown room in premium on one trade. With $2,500 of room that is $1,250. Seven contracts at $6.20 cost $4,340, so here you buy **2 contracts**. With a tight stop the premium, not the stop, limits your size.

---

## Part 5. The chain: find the contract

![The Options Chain](img/r_chain.svg)

1. Choose **Options Chain** in the sidebar.
2. Type the ticker in **Search** and pick it. The stock's live price is at the top.
3. Open the **expiration** menu and choose a date **5 to 14 days** away. Each date shows the days left; today's reads **0DTE**. This plan does not use 0DTE.
4. Read the table: **calls on the left, puts on the right**, the strike in the middle. Each side shows VOL, OI, IV, Δ (delta), BID and ASK.
5. Find the strike the app proposed, and check it with the live numbers:

| Check | Rule |
|---|---|
| Delta | **0.50 to 0.65** (for puts, −0.50 to −0.65) |
| Spread (ask − bid) | **10% of the premium or less.** Under 5% is good |
| Volume | Thousands of contracts today |

6. **Click the ASK** of that contract. The trade ticket opens with it as a **Buy** leg, quantity 1.

If the live numbers no longer fit (the delta moved, the spread is wide), take the next strike that fits, or skip the trade.

---

## Part 6. The ticket: one order with stop and target

![The trade ticket with the bracket switched on](img/r_ticket.svg)

| # | Field | What you do |
|---|---|---|
| 1 | Contract | Read it: symbol, date, strike, **Call** or **Put**, **BUY** |
| 2 | Quantity | Type the contracts. The QUICK SIZE buttons (5, 10, 25, 50, 100) are too big for this plan: type the number |
| 3 | Entry | **Limit**, then **Contract price** |
| 4 | Limit price | The **ask**. The line under the field must read **Fills at this quote**. If it reads **Will wait**, your price is under the ask and the order rests |
| 5 | **RISK** | Switch the bracket **on** |
| 6 | **STOP LOSS** | The stop of the card, set as a price of the **stock** |
| 7 | **TAKE PROFIT** | The target of the card, set as a price of the **stock** |
| 8 | **COST** | Read **TOTAL COST (Est.)** and **BUYING POWER EFFECT**. Total cost under half your drawdown room |
| 9 | The button | It names the trade, for example **BUY Long Call (Bracket)**. Read the ticket once more. Press |

The ticket then shows **Bracket order placed**. With both sides on, the first to fill cancels the other.

**Why the stop is on the stock, not on the option.** Your setup's stop and target are prices of the stock. An option's price also moves with time and volatility, so a stop on the premium can fire while the stock is still above your level.

**How long a limit rests:** **GTC** is the default, **Day** is cancelled at the close. For this plan choose **Day**.

---

## Part 7. Check it

![The position card](img/r_positions.svg)

1. Choose **Positions**. The new position is there with **ENTRY**, **MARK** and **OPEN P&L**.
2. Under **WORKING EXITS** you must see your stop and your target, each with **MODIFY** and **CANCEL**. The same orders are on the **Orders** page.

| If | Do this |
|---|---|
| The position has **no working exits** | Press **PROTECT**, set the stop and the target as prices of the stock, press **Attach** |
| The buy did **not fill** | **Orders** → **Cancel**. The browser asks you to confirm. Do not chase the price |
| An order was **cancelled** and you do not know why | **Orders**, filter by **CANCELLED**, press the line under the chip: it gives the reason |

**Set a backup alert in TradingView** on the stock at the stop price. If the alert rings and the position is still open, close it by hand.

---

## Part 8. While the trade is open

- **Hands off.** The stop is not moved further away.
- **On the Express plan, take the money at the target.** Its floor follows your open profit in real time, so profit you give back has still raised the floor.
- **Still open at 21:45 Bern:** close by hand. Never hold a contract into its expiry close.

---

## Part 9. Close

| Button on the position card | What it does |
|---|---|
| **CLOSE** | Sends a **market order at once, with no confirm step**. A long option closes at the bid |
| **TRIM** | Takes some contracts off, at market or at a limit. With 1 contract it reads **CLOSE (LIMIT)** |
| **ADD** | Adds contracts. Not used in this plan |
| **PROTECT** | Attaches or changes the stop and the target |

After closing, look at **Orders**: no working order should be left. Closed positions move to **History**.

---

## Part 10. After the trade: the app again

![The Account tab of the app](img/r_appaccount.png)

1. **My trades**, **Log a trade**: the name, the contract, the number of contracts, entry and exit premium, and whether you followed the plan.
2. **Account** tab: the Options Funding rules and your room.
3. Compare with RixTrade: **History →** on the Positions page lists the closed positions with the P&L of each, and there is a P&L calendar by day.

---

## Part 11. Expiry day, and other things the platform does for you

- **Options that expire today:** new positions are blocked after the day's entry cutoff; the ticket says **Past 0DTE entry cutoff**. Stock and ETF options that expire today are closed for you just after it. This plan buys 5 to 14 days out, so you should never meet this.
- **"Arm at SPY cross"** is a kind of limit entry that sends a market order when the stock crosses a level you type, even with RixTrade closed. This plan does **not** use it: your entry needs a **closed** 5-minute candle and five checks, and a price cross alone is not that.
- **Quick Chain** has a setting **Confirm before send (two-tap safety)**. It is off by default. Switch it on if you use Quick Chain.

---

## Part 12. Seven mistakes the platform lets you make

| Mistake | What happens | Do this instead |
|---|---|---|
| Bracket left off | A position with no stop | Check WORKING EXITS after every fill |
| A QUICK SIZE button pressed | 5 to 100 contracts | Type the quantity |
| Market entry on a wide spread | You pay the whole spread | Limit at the ask, spread under 10% |
| A limit under the ask | "Will wait": it fills later, when the setup may be gone | The line must read "Fills at this quote" |
| The stop set on the option price | It can fire on time decay or volatility | Set it on the stock's price |
| Pressing CLOSE to "look" | It sells at once, no confirm | Only press it to close |
| Too much premium | A gap can cost more than your planned risk | Total cost under half the drawdown room |

---

## Part 13. What I could not confirm

| Point | What to do |
|---|---|
| **The stop and target on the stock's price.** RixTrade's lesson says each can be set as "an option price or a SPY price"; its example trades SPY. I read that as the price of whatever stock the option is on, but I have not seen it on another name | On your first trade, use **1 contract**, check the WORKING EXITS line, and keep the TradingView alert |
| **How your Options Funding account appears in RixTrade** (which email, how fast after you buy) | The firm's welcome email, or its support |
| **Commission per contract** | The ticket's COST section shows **Commission** before you send |

---

## The card to keep

> **1.** The card says **CALLS** or **PUTS** on a closed candle
>
> **2.** Chain: 5 to 14 days · delta 0.50 to 0.65 · spread 10% or less · click the **ASK**
>
> **3.** Ticket: quantity typed · **Limit** at the ask, "Fills at this quote" · **RISK on** · stop and target as **stock** prices
>
> **4.** Positions: **WORKING EXITS** shows the stop and the target
>
> **5.** Hands off · out by **21:45 Bern** · log the trade
>
> **Day:** one trade at a time · two losses end it

*Platform pictures are sketches from RixTrade's lesson pages, read 21 December 2026. Firm rules as published on optionsfunding.co: check them again. Not financial advice.*
