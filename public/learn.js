// The Learn tab of GoldorackOptions: how this app day trades bought options, in plain words.
// It describes what the app does (scanner, Goldorack entry, contract choice, size) and the rules of the prop firm
// chosen in Settings. It is a study aid, not advice.
(() => {
  const ul = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
  const card = (title, body) => `<div class="card lcard"><h3>${title}</h3>${body}</div>`;
  const table = (rows) => `<table class="ltab"><tbody>${rows.map(([k, v]) => `<tr><th>${k}</th><td>${v}</td></tr>`).join('')}</tbody></table>`;

  const html = `
  <div class="card lcard llead">
    <h3>The method in one minute</h3>
    <ol>
      <li><b>Pick the stock before the open.</b> A big, heavily traded company that gapped up or down on real news. No such stock, no trade.</li>
      <li><b>Wait for Goldorack on the stock's 5-minute chart.</b> Four conditions on a closed candle. Long = buy a <b>call</b>. Short = buy a <b>put</b>.</li>
      <li><b>Check the side on the Levels tab.</b> Calls above VWAP and above yesterday's value area high and H3. Puts below VWAP and below the value area low and L3.</li>
      <li><b>Buy the contract the card names</b>, in the number of contracts of your phase: $400 at risk in the evaluation, $200 when funded.</li>
      <li><b>Exit by the stock's price</b>, not by the premium: out at the stock's stop, out at the stock's target.</li>
      <li><b>Write the trade down</b> in My trades.</li>
    </ol>
    <p class="muted small">A personal study aid. Nothing here is advice or a promise of a result.</p>
  </div>

  <h3 class="lhead">1. An option in five lines</h3>
  <div class="grid two">
    ${card('What you buy', table([
      ['Call', 'Gains when the stock rises. You buy it when Goldorack is long.'],
      ['Put', 'Gains when the stock falls. You buy it when Goldorack is short. This is how a buy-only account trades the short side.'],
      ['Premium', 'The price of the option, quoted per share. One contract covers 100 shares: a premium of 1.20 costs $120.'],
      ['Strike', 'The stock price the contract refers to. The app picks one near the current price.'],
      ['Expiry', 'The day the contract ends. The app picks one 5 to 21 days away.'],
    ]))}
    ${card('What moves the premium', table([
      ['Delta', 'How much the premium moves for $1 of the stock. The app aims for 0.55: the option moves about 55 cents per dollar.'],
      ['Time', 'An option loses a little value every day. With 5 days or more left, an hour-long trade hardly feels it.'],
      ['Implied volatility', 'The market\'s guess of how much the stock will move. It is high before earnings and falls after: a call can lose value even when the stock rises a little.'],
      ['Spread', 'The gap between bid and ask. You pay it on the way in and on the way out. Over 10% of the premium: skip, or use a limit order at the middle.'],
    ]))}
  </div>

  <h3 class="lhead">2. Coming from forex or futures</h3>
  <div class="grid two">
    ${card('What is different', ul([
      '<b>The most you can lose is the premium you paid.</b> There is no margin call on a bought option. That is also why the full premium must fit in the account.',
      '<b>There is no stop on the premium that behaves like a futures stop.</b> Option prices jump and the spread is wide. This app puts the stop on the <b>stock</b> and tells you where the option should be then.',
      '<b>The loss at the stop is an estimate.</b> The app prices the option again at the stock\'s stop. Real fills differ: count on a little more.',
      '<b>Size is in whole contracts.</b> One contract can already risk more than your $200 or $400. Then the answer is a cheaper contract or no trade, not a bigger risk.',
      '<b>Liquidity is per contract</b>, not per market. A stock can be busy and one of its strikes empty. Look at volume and open interest on the card.',
      '<b>Time works against you.</b> A futures position that goes nowhere costs nothing. An option that goes nowhere loses value.']))}
    ${card('What stays the same', ul([
      '<b>A fixed dollar risk per trade</b>, decided before the entry.',
      '<b>R as the unit.</b> 1R is the distance from the stock\'s entry to its stop. Targets are 1R, 1.2R and 1.5R of the stock.',
      '<b>One setup, written down,</b> on a closed candle.',
      '<b>A trailing drawdown</b>, as at a futures prop firm: it follows your best equity and never comes back down.',
      '<b>The trade window.</b> The first 90 minutes of the New York session.']))}
  </div>

  <h3 class="lhead">3. The setup: Goldorack on the stock, traded with an option</h3>
  <div class="grid two">
    ${card('Calls (Goldorack long)', table([
      ['When', 'Inside the trade window, on a closed 5-minute candle of the stock.'],
      ['All four', 'EMA 9 above 20 above 50 above 200. Close above VWAP. RSI above its average and between 57 and 86. Four green Genesis dots.'],
      ['Buy', 'The call the card names, with a limit order near the ask or the middle.'],
      ['Stop', 'The stock 2 x ATR (5-minute chart) under the entry. Sell the call when the stock gets there.'],
      ['Exit', 'Sell the call when the stock reaches the target. The card shows the premium to expect.'],
    ]))}
    ${card('Puts (Goldorack short)', table([
      ['When', 'Inside the trade window, on a closed 5-minute candle of the stock.'],
      ['All four', 'EMA 9 below 20 below 50 below 200. Close below VWAP. RSI below its average and between 34 and 43. Four red Genesis dots.'],
      ['Buy', 'The put the card names, with a limit order near the ask or the middle.'],
      ['Stop', 'The stock 2 x ATR above the entry. Sell the put when the stock gets there.'],
      ['Exit', 'Sell the put when the stock reaches the target.'],
    ]))}
  </div>
  <div class="card lcard">
    <h3>The grade</h3>
    <p>A signal gets up to four points: it goes with the gap, the market (SPY and QQQ) goes with it, the 15-minute, 30-minute and 1-hour trends agree, and there is room before the next level.</p>
    ${table([['A or B', 'Take it, at the risk of your phase.'], ['C', 'The signal is against the gap or against the market: skip.'], ['No ✓', 'The stock does not pass the scanner at 60 or more: no trade, whatever the signal.']])}
  </div>

  <h3 class="lhead">4. The contract and the size</h3>
  <div class="grid two">
    ${card('Which contract', table([
      ['Expiry', 'The nearest one at least 5 days away, at most 21. Not the same-day contract: its price swings too hard for a fixed risk.'],
      ['Strike', 'Delta closest to 0.55: at the money or one strike in the money.'],
      ['Quality', 'A real bid and ask, a spread of 10% or less, some volume or open interest.'],
      ['Change it', 'Days to expiry and delta are in Settings.'],
    ]))}
    ${card('How many contracts', `<p><b>Contracts = risk ÷ loss of one contract at the stock's stop.</b></p>
      ${table([
        ['Evaluation', '$400 at risk. The card marks this box while the phase in Settings is Evaluation.'],
        ['Funded', '$200 at risk. Switch the phase in Settings when the account is funded.'],
        ['Example', 'The call costs 1.20 and would be worth about 0.60 at the stock\'s stop. One contract loses about $60. With $400: 6 contracts. With $200: 3.'],
      ])}
      <p class="muted small">Keep your order small against the contract's volume and open interest (the checklist says how small).</p>`)}
  </div>

  <h3 class="lhead">5. The Levels tab</h3>
  <div class="grid two">
    ${card('What it shows', table([
      ['VWAP', 'The average price of today, weighted by volume. Above it buyers are in control, below it sellers.'],
      ['Value area', 'The price range that held 70% of yesterday\'s volume, with its busiest price (point of control). Above it or below it, the stock has left yesterday\'s business.'],
      ['Camarilla H3 / L3', 'Yesterday\'s close ± range × 1.1 ÷ 4. The edges of a quiet day.'],
      ['Camarilla H4 / L4', 'Close ± range × 1.1 ÷ 2. The breakout levels.'],
      ['Camarilla H5 / L5', 'H5 = high ÷ low × close; L5 mirrors it under the close. Far targets.'],
    ]))}
    ${card('How to use it', `<ol>
      <li><b>Calls</b> only above VWAP and above the value area high and H3.</li>
      <li><b>Puts</b> only below VWAP and below the value area low and L3.</li>
      <li>Do not buy into a level that is closer than your target. The table marks those rows.</li>
    </ol><p class="muted small">On this tab the levels are a filter on top of Goldorack. The Level Break tab turns two of them into an entry of its own (section 6).</p>`)}
  </div>

  <h3 class="lhead">6. The second setup: Level Break</h3>
  <div class="grid two">
    ${card('The rule', `<ol>
      <li>Two trigger prices from yesterday's regular session: <b>up</b> = the higher of the value area high and Camarilla H3; <b>down</b> = the lower of the value area low and L3.</li>
      <li><b>Calls</b>: the first 5-minute candle of the day that closes above <b>up</b> (the candle before closed at or under it) and above VWAP. <b>Puts</b>: the mirror under <b>down</b> and under VWAP.</li>
      <li>Only the first break of the day counts. It is traded when the candle closes between 09:45 and 10:30 New York and SPY is on the same side of its own VWAP. Otherwise the setup is over for the day.</li>
      <li>Entry: the close of that candle. Stop: a quarter ATR under the lower of the candle's low and the level (calls), mirrored for puts, and never closer than half an ATR.</li>
      <li>Targets 1R, 1.5R, 2R on the stock. The option is the same choice as for Goldorack: sell it when the <b>stock</b> hits the stop or the target; out by 15:45.</li>
    </ol>`)}
    ${card('What the count says <span class="muted">a fixed research note, not live data</span>', `<p>60-day count on 30 liquid option names, 28 Sep–18 Dec 2026, counted on the stock: 280 trades · 55% reached 1R · 45% reached 1.5R · 34% reached 2R (+0.25R a trade at 2R). Index ETFs only: 41% reached 2R (78 trades). Puts carried it; the market fell in the second half. Option spread and time decay are not in these numbers.</p><p class="muted">For comparison: Goldorack on the same names: 28% reached 2R (+0.26R a trade).</p>
      <p class="muted small">The Level Break tab keeps its own record of live signals from 21 December 2026, apart from the Goldorack statistics.</p>`)}
  </div>

  <h3 class="lhead">7. The prop firm</h3>
  <div class="card lcard"><div id="learnFirm" class="muted">Loading the rules…</div>
    <p class="muted small">The numbers and the full list are on the Account tab. Firms change their rules: read the firm's own page before you pay for an account.</p></div>

  <h3 class="lhead">8. Your day</h3>
  <div class="card lcard">${table([
    ['Before the open', 'Open <b>Scanner</b> and <b>Today</b>. Keep the stocks that qualify. Read why each one is moving. Open their option chains on your platform.'],
    ['09:30 to 09:35', 'Watch. Let the first candle close.'],
    ['09:35 to 11:00', 'The trade window. Take a signal only when the Goldorack card is green and the Levels tab agrees. Buy the contract and the number of contracts on the card.'],
    ['In the trade', 'Watch the stock, not the premium. Out at the stock\'s stop. Out at the stock\'s target.'],
    ['After the trade', 'Log it in <b>My trades</b>: contract, contracts, entry and exit premium, any rule broken.'],
    ['End of the day', 'This app plans day trades: be flat before the close, even where the firm allows holding overnight.'],
  ])}</div>`;

  // the firm's rules in a few lines, from the state the page already has
  function firm() {
    const el = document.getElementById('learnFirm');
    const op = typeof D !== 'undefined' && D && D.firms && D.firms.option;
    if (!el || !op) return false;
    const usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
    const share = ((op.risk / op.drawdown) * 100).toFixed(0), key = op.name + op.plan + op.phase + op.risk;
    if (el.dataset.key === key) return true;
    el.dataset.key = key; el.classList.remove('muted');
    const rows = [
      ['Account', `${op.name}, ${op.planLabel}, ${usd(op.account)}. Phase: <b>${op.phase}</b>.`],
      ['Target', `${usd(op.target)} (${op.pct.target}%).`],
      ['Trailing drawdown', `${usd(op.drawdown)} (${op.pct.drawdown}%), ${op.trailing}. ${op.drawdownNote ? op.drawdownNote.charAt(0).toUpperCase() + op.drawdownNote.slice(1) + '.' : 'It rises with your best equity.'}`],
      ['Your risk', `${usd(op.risk)} a trade: a full loss is ${share}% of the drawdown. ${Math.floor(op.drawdown / op.risk)} full losses in a row close the account.`],
    ];
    if (op.key === 'of') rows.push(['What you may do', `Buy single calls and puts only, on the firm's whitelist of ${op.whitelist} tickers.`],
      ['Expiry day', `A contract that expires is closed automatically at ${op.expiryClose} New York (${op.expiryCloseEtf} for ${op.expiryEtfs.join(', ')}).`],
      ['Funded', `A payout needs ${op.funded.winDays} winning days of ${usd(op.funded.winDayUsd)} or more. Split ${op.funded.split}.`]);
    else rows.push(['Flat by', `${op.flatBefore} New York. Nothing overnight.`], ['Consistency', op.consistency + '.']);
    el.innerHTML = table(rows);
    return true;
  }
  const body = document.getElementById('learnBody');
  if (body) { body.innerHTML = html; setInterval(firm, 1500); }
})();
