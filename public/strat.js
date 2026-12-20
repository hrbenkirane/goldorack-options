// Goldorack against the Aziz entries: the comparison drawn from the "strat" collection of the database (lib/aziz.js).
const stratSel = { side: 'long', // stocks are traded as buys only
  key: localStorage.getItem('gp.xkey') || '1' };
const STRAT_COL = { btb: '#4338ca', sip: '#be123c', hab: '#a16207', abcd2: '#0f766e', aplus: '#15803d', goldorack: '#d4a017', orb: '#2a78d6', vwap: '#1baf7a', abcd: '#e34948', ema9: '#8a5cf6', r2g: '#eb6834', reversal: '#4a9fb5', atz2: '#c2409b', atz4: '#7a8b2e', borb: '#0e7490', bolt: '#b45309', babcd: '#be123c' };
const RULES = {
  aplus: ['A Goldorack signal or an Aziz ABCD entry, buy only, taken only when all of this holds: the stock has a ✓ and gapped under 30%, the stop is 1 to 4% of the price, the price is above VWAP, above yesterday\'s value area high and above yesterday\'s Camarilla H3, and SPY is above its own VWAP.', 'The stop of the entry: 2 x ATR for Goldorack, one cent under the pullback low for ABCD', 'Half at 0.75R, stop to the entry price, rest at 2R or at the close. Or all out at 1.5R or 2R: use the Target buttons.'],
  abcd2: ['The first Aziz ABCD buy of the day on a stock, taken only when all four hold: the entry candle closes between 09:45 and 11:00 New York, the stop is 1 to 4% of the price, the stock gapped 5 to 30% at the open, and SPY is above its own open of the day.', 'One cent under point C, the pullback low (at least half a 5-minute ATR)', 'All out at 2R: use the Target 2R button. Own exit: half at 1R, stop to the entry price, rest at 2R or at the close.'],
  btb: ['A fixed 5-minute reading of B the Trader\'s Daily Breakout, buy only: the level is the highest high of the last 10 days and was made 3 or more days ago, the stock trades about 3 million shares a day, today opened under the level. The entry is the first 5-minute close above the level (before 15:00) when the 6 candles before it form a tight range (at most 4 times the 5-minute ATR) that ends within one ATR of the level.', 'One cent under that range (at least half a 5-minute ATR)', 'He wants 3 to 1 to the next daily level and trails the stop under new ranges. Here: the fixed targets, or half at 1R and the rest by the 9 EMA.'],
  sip: ['The 5-minute opening range breakout on Stocks in Play from the study by Zarattini, Barbon and Aziz (2024), buy side: open at $5 or more, about 1 million shares a day, daily ATR of 50 cents or more, the first 5-minute candle is green and trades at least its own 14-day average volume. A buy stop one cent above that candle\'s high, filled inside the candle that trades there (before 15:00).', '10% of the daily ATR under the fill (at least half a 5-minute ATR)', 'The study holds to the close. Here: the fixed targets, or half at 1R and the rest by the 9 EMA. A stop or target inside the entry candle itself is not counted.'],
  hab: ['A fixed 5-minute reading of the HAB Capital momentum checklist, buy only, 09:45 to 15:00 New York: the close is above the 200-candle simple average, a green candle closes above the highest high of the 20 candles before it on at least 1.5 times their average volume, and RSI is rising and under 70. First one of the day.', 'One cent under the breakout candle\'s low (at least half a 5-minute ATR)', 'Half at 1R, stop to the entry price, rest at 2R or at the close. The course itself names no fixed target.'],
  goldorack: ['All four on a closed 5-minute candle, 09:30 to 11:00 New York: EMA 9 > 20 > 50 > 200, close above VWAP, RSI above its average and between 57 and 86, four Genesis dots green.', '2 x ATR of the 5-minute chart', '1R, 1.2R or 1.5R, all out'],
  orb: ['The first 5-minute candle is smaller than 30% of the daily ATR. Buy the first candle that closes above its high and above VWAP, before 11:00.', 'VWAP', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  vwap: ['From 09:45. Two closes above VWAP, then a green candle whose low comes back to VWAP (within a quarter ATR) and that closes above it.', 'One cent under VWAP or under the candle, whichever is lower', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  abcd: ['A run of 3 ATR or more to the high of the day (A to B), a pullback that keeps at least 38% of the run (C), then a green candle closing above the high of the one before, still under B.', 'One cent under C', 'Half at B (point D), stop to break-even, rest out on a close below the 9 EMA'],
  ema9: ['From 11:00. 9 EMA above the 20 EMA, six closes above the 9 EMA, then a green candle that touches the 9 EMA and closes above it.', 'A tenth of an ATR under the 9 EMA', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  r2g: ['The stock opened below yesterday\'s close. Before 12:00, a green candle above VWAP and still below yesterday\'s close, on 1.5 times the day\'s average volume.', 'VWAP', 'All out at yesterday\'s close'],
  borb: ['Bootcamp tradebook. The first 5-minute candle is green, has a real body, no rejection wick, and is at most a third of the daily ATR. Candle 2 or 3 (09:35 to 09:45) trades above its body (its close, not its wick), not more than 1.5 ATR above VWAP.', 'One cent under VWAP', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  bolt: ['Bootcamp tradebook, 09:40 to 15:00. From under VWAP the price pushes through it (a move of 2 ATR or more), dips back under VWAP giving back less than half of that move, closes above VWAP again, and the next candle closes higher.', 'One cent under the low of the dip', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  babcd: ['Bootcamp tradebook, from 09:45. A run of 3 ATR or more to the high of the day, a pullback of 40 to 70% of it whose low reaches the 9 EMA, then a green candle closing above the high of the one before, still under the high of the day.', 'One cent under the low of the pullback (C)', 'Half at 1R, stop to break-even, rest out on a close below the 9 EMA'],
  atz2: ['Before 10:30. The price ran up 1 ATR or more from the open, came back toward the open (gave back half the run or more, not under the open), then a green candle closes above the high of the one before on more volume.', 'One cent under the pullback low', 'Half at 1R, a quarter at 2R, the rest trails (stop to the entry, then to 1R)'],
  atz4: ['Before 10:30. First candle red, a weak drop (half an ATR to 3 ATR), a higher low that holds two candles, then a green candle closes above the high since the low on more volume.', 'One cent under the higher low', 'Half at 1R, a quarter at 2R, the rest trails (stop to the entry, then to 1R)'],
  reversal: ['Five or more red candles in a row with RSI under 20, then a green candle that closes above the high of the one before.', 'One cent under the low of the fall', 'All out at the nearest of VWAP, 9 EMA and 20 EMA'],
};

// ids and side are given by the Aziz and AtradeZ tabs, which draw only their own lines
function stratLines(X, key, ids, side) {
  const days = X.days, cur = X.curves[side || stratSel.side], list = X.strats.filter((s) => !ids || ids.includes(s.id)), w = 640, h = 260, pl = 46, pr = 14, pt = 12, pb = 26;
  if (days.length < 2) return '<div class="empty">The lines start when two days are in the database.</div>';
  const all = list.flatMap((s) => cur[s.id][key]), lo = Math.min(0, ...all), hi = Math.max(0, ...all), sp = hi - lo || 1;
  const Xp = (i) => pl + (i / (days.length - 1)) * (w - pl - pr), Y = (v) => pt + (1 - (v - lo) / sp) * (h - pt - pb);
  const ticks = [lo, lo + sp / 2, hi].map((v) => `<line x1="${pl}" x2="${w - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${css('--grid')}"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="${css('--muted')}">${v >= 0 ? '+' : ''}${v.toFixed(0)}R</text>`).join('');
  const lines = list.map((s) => `<path d="${cur[s.id][key].map((v, i) => (i ? 'L' : 'M') + Xp(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ')}" fill="none" stroke="${STRAT_COL[s.id]}" stroke-width="${s.id === 'goldorack' ? 3.2 : 1.8}" stroke-linejoin="round"><title>${esc(s.name)}</title></path>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="equity" role="img" aria-label="Running total in R for each strategy">${ticks}<line x1="${pl}" x2="${w - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="${css('--axis')}" stroke-dasharray="4 4"/>${lines}
    <text x="${pl}" y="${h - 6}" font-size="11" fill="${css('--muted')}">${esc(days[0])}</text><text x="${w - pr}" y="${h - 6}" font-size="11" text-anchor="end" fill="${css('--muted')}">${esc(days[days.length - 1])}</text></svg>
    <div class="xlegend">${list.map((s) => `<span><i style="background:${STRAT_COL[s.id]}"></i>${esc(s.name.replace('Aziz: ', ''))}</span>`).join('')}</div>`;
}

function strategies() {
  const X = D.strat;
  if (!X || !$('xtable')) return;
  const key = X.keys.includes(stratSel.key) ? stratSel.key : '1', own = key === 'm', S = X.sides[stratSel.side];
  const need = own ? null : 100 / (1 + Number(key));
  $('xCtl').innerHTML = `<span class="muted small">Buys only</span>
    <div class="seg" role="group" aria-label="Exit">${X.keys.map((k) => `<button data-xkey="${k}" class="${k === key ? 'on' : ''}">${k === 'm' ? 'Aziz\'s own exit' : 'Target ' + k + 'R'}</button>`).join('')}</div>`;
  const ranked = X.strats.map((s) => ({ s, x: S[s.id] })).sort((a, b) => (b.x.n ? b.x.t[key].expR : -9) - (a.x.n ? a.x.t[key].expR : -9));
  const best = ranked.find((r) => r.x.n >= 10), gold = S.goldorack;
  const tile = (k, v, d, cls = '') => `<div class="card tile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  const sgn = (v, d = 1) => (v >= 0 ? '+' : '') + v.toFixed(d);
  $('xtiles').innerHTML = tile('Best so far', best ? esc(best.s.name.replace('Aziz: ', '')) : 'n/a', best ? `${sgn(best.x.t[key].expR, 2)}R per trade over ${best.x.t[key].n ?? best.x.n} trades (10 or more needed to be ranked)` : 'no strategy has 10 trades yet', best ? (best.x.t[key].expR >= 0 ? 'good' : 'bad') : '')
    + tile('Goldorack', gold.n ? sgn(gold.t[key].totalR) + 'R' : 'n/a', gold.n ? `${gold.t[key].n ?? gold.n} trades, ${gold.t[key].pct.toFixed(0)}% won, ${sgn(gold.t[key].expR, 2)}R per trade${own ? ' (counted at ' + X.managedGoldorack + 'R)' : ''}` : 'no signal yet', gold.n ? (gold.t[key].totalR >= 0 ? 'good' : 'bad') : '')
    + tile('Stocks and days', X.counts.stockDays, `${X.counts.stocks} stocks from the scanner's stock list${X.counts.since ? ', ' + esc(X.counts.since) + ' to ' + esc(X.counts.until) : ''}`)
    + tile('Entries in the database', X.counts.rows, `${X.counts.open} still open today`);
  $('xtable').innerHTML = `<table><thead><tr><th class="l">Strategy</th><th>Trades</th><th>Won</th><th class="l">Win rate</th><th>Total</th><th>Per trade</th><th>At $200 a trade</th></tr></thead><tbody>${ranked.map(({ s, x }) => {
    if (!x.n) return `<tr><td class="l"><i class="xdot" style="background:${STRAT_COL[s.id]}"></i><b>${esc(s.name)}</b></td><td>0</td><td colspan="5" class="l muted">no entry yet</td></tr>`;
    const t = x.t[key];
    return `<tr><td class="l"><i class="xdot" style="background:${STRAT_COL[s.id]}"></i><b>${esc(s.name)}</b><div class="muted small">${esc(s.short)}</div></td><td>${t.n ?? x.n}</td><td>${t.win}</td>
      <td class="l"><span class="rtrack xtrack"><span class="rfill ${need == null || t.pct >= need ? 'ok' : 'low'}" style="width:${t.pct}%"></span><span class="rrange" style="left:${t.lo}%;width:${t.hi - t.lo}%"></span>${need == null ? '' : `<span class="rneed" style="left:${need}%"></span>`}</span> <b>${t.pct.toFixed(0)}%</b> <span class="muted small">${t.lo.toFixed(0)} to ${t.hi.toFixed(0)}%</span></td>
      <td class="${t.totalR >= 0 ? 'up' : 'down'}"><b>${sgn(t.totalR)}R</b></td><td class="${t.expR >= 0 ? 'up' : 'down'}">${sgn(t.expR, 2)}R</td><td class="${t.totalR >= 0 ? 'up' : 'down'}">${money(t.totalR * 200)}</td></tr>`;
  }).join('')}</tbody></table>
  <div class="note">${own ? `Aziz's own exit: half off at the first target, stop to break-even, the rest out when a 5-minute candle closes through the 9 EMA or at the close. A trade counts as won when it ends above zero. Goldorack has no such exit and is counted at ${X.managedGoldorack}R here.` : `Every entry is measured with its own stop and the same target of ${key}R, so the strategies can be compared. Line in the bar = break-even (${need.toFixed(0)}%).`} Bracket = likely range of the true win rate. No commission or slippage is taken off.</div>`;
  $('xchart').innerHTML = `<h3>Running total in R <span class="muted">${stratSel.side === 'long' ? 'buys only' : 'buys and shorts'}, ${own ? 'own exit' : 'target ' + key + 'R'}</span></h3>${stratLines(X, key)}`;
  $('xrules').innerHTML = `<table><thead><tr><th class="l">Strategy</th><th class="l">Buy when</th><th class="l">Stop</th><th class="l">Exit</th></tr></thead><tbody>${X.strats.map((s) => `<tr><td class="l"><b>${esc(s.name)}</b></td>${RULES[s.id].map((x) => `<td class="l wrap">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p class="muted small">Shorts are the mirror image. Every stop is at least half a 5-minute ATR away. One entry per strategy, side, stock and day: the first. The two AtradeZ entries are buys only. Not included: Bull Flag (1-minute chart, low-float stocks under $10) and Support or Resistance (levels drawn by eye).</p>`;
  deepLooks(X, key, own, sgn);
  const out = (r) => (r.live ? 'open' : (r.strat === 'goldorack' ? '' : sgn(r.managed) + 'R'));
  $('xrecent').innerHTML = X.recent.length ? `<table><thead><tr><th class="l">Strategy</th><th>Stock</th><th class="l">When (NY)</th><th class="l">Side</th><th>Entry</th><th>Stop</th>${D.targets.map((t) => `<th>${t}R</th>`).join('')}<th>Own exit</th></tr></thead><tbody>${X.recent.map((r) => `<tr><td class="l"><i class="xdot" style="background:${STRAT_COL[r.strat]}"></i>${esc((X.strats.find((s) => s.id === r.strat)?.name || r.strat).replace('Aziz: ', ''))}</td><td><b>${esc(r.sym)}</b></td><td class="l">${esc(r.d)} ${nyTime(r.t)}</td><td class="l ${r.dir > 0 ? 'up' : 'down'}">${r.dir > 0 ? 'long' : 'short'}</td><td>${px(r.entry)}</td><td>${px(r.stop)}</td>${D.targets.map((t) => `<td>${r.live ? 'open' : r.res[t] >= t - 1e-9 ? 'won' : r.res[t] <= -1 + 1e-9 ? 'lost' : sgn(r.res[t]) + 'R'}</td>`).join('')}<td>${out(r)}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">No entry yet.</p>';
}
// ---- the Edge simulation (X.sim): one row per strategy for the chosen exit and day plan
let simPlan = Number(localStorage.getItem('gp.simplan') || 0);
function edgeSimTable(X, key, own, dot, dn) {
  const S = X.sim; if (!S || !$('xsim')) return;
  const E = S.edge, usd = (v) => (v < 0 ? '-$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US');
  $('xsimSub').textContent = `${usd(E.account)} account: target ${usd(E.target)}, max loss ${usd(E.maxLoss)} trailing, ${usd(E.dailyLoss)} in a day ends it · ${own ? 'own exit' : 'target ' + key + 'R'}`;
  $('xsimCtl').innerHTML = `<div class="seg" role="group" aria-label="Day plan">${S.plans.map((n, i) => `<button data-simplan="${i}" class="${i === simPlan ? 'on' : ''}">${esc(n)}</button>`).join('')}</div>`;
  const ids = X.strats.filter((st) => S.by[st.id]);
  if (!ids.length) { $('xsim').innerHTML = '<p class="muted">Not enough trades on ✓ stocks yet (20 needed per strategy).</p>'; return; }
  const spark = (c) => { const lo = Math.min(0, ...c), hi = Math.max(0, ...c), sp = hi - lo || 1, w = 120, h = 30; return `<svg viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" aria-hidden="true"><line x1="0" x2="${w}" y1="${(h - ((0 - lo) / sp) * h).toFixed(1)}" y2="${(h - ((0 - lo) / sp) * h).toFixed(1)}" stroke="${css('--axis')}" stroke-dasharray="3 3"/><path d="${c.map((v, i) => (i ? 'L' : 'M') + ((i / Math.max(1, c.length - 1)) * w).toFixed(1) + ' ' + (h - ((v - lo) / sp) * h).toFixed(1)).join(' ')}" fill="none" stroke="${c.at(-1) >= 0 ? css('--good') : css('--badtext')}" stroke-width="1.8"/></svg>`; };
  const badge = (o) => (o === 'passed' ? '<span class="pill go">passed</span>' : o === 'failed' ? '<span class="pill bad">failed</span>' : '<span class="pill">still open</span>');
  $('xsim').innerHTML = `<table><thead><tr><th class="l">Buys on ✓ stocks</th><th>Trades taken</th><th>Total</th><th>Deepest fall</th><th class="l">Balance, day by day</th><th class="l">Started on the first day</th><th title="Every trading day tried as the start day">Starts that passed</th><th>Starts that failed</th><th>Still open</th><th>Days to pass</th></tr></thead><tbody>${ids.map((st) => {
    const r = S.by[st.id][key][simPlan], n = r.passed + r.failed + r.open;
    return `<tr><td class="l">${dot(st)}<b>${dn(st)}</b></td><td>${r.trades}</td><td class="${r.total >= 0 ? 'up' : 'down'}"><b>${usd(r.total)}</b></td><td class="${-r.deepest >= E.maxLoss ? 'down' : ''}">${usd(r.deepest)}</td><td class="l">${spark(r.curve)}</td><td class="l">${r.first ? badge(r.first.out) + ` <span class="muted small">${r.first.out === 'open' ? usd(r.first.bal) + ' so far' : 'after ' + r.first.days + ' days'}</span>` : ''}</td><td class="up">${r.passed} of ${n}</td><td class="down">${r.failed} of ${n}</td><td>${r.open}</td><td>${r.medPass ?? 'n/a'}</td></tr>`;
  }).join('')}</tbody></table><div class="note">Buys on stocks with Aziz ✓ or AtradeZ ✓ only, in the order they came. Every trading day of the stretch is tried as a start day. A late start has few days left and mostly stays open, so read "passed" against "failed". Results are booked on the entry day; no commission or slippage is taken off; the past does not promise the future.</div>`;
}
// ---- deeper looks (buys only), from X.deep: every exit side by side, the rough patches, weeks, time of day, kind of stock
function deepLooks(X, key, own, sgn) {
  if (!X.deep || !$('xmatrix')) return;
  const heat = (v, scale) => (v === 0 ? '' : `background:color-mix(in srgb, var(${v > 0 ? '--good' : '--badtext'}) ${(Math.min(1, Math.abs(v) / scale) * 46).toFixed(0)}%, transparent)`);
  const L = X.sides.long, dn = (st) => esc(st.name.replace('Aziz: ', '').replace('AtradeZ: ', 'AtradeZ ').replace('Bootcamp: ', 'Bootcamp ')), dot = (st) => `<i class="xdot" style="background:${STRAT_COL[st.id]}"></i>`;
  const act = X.strats.filter((st) => L[st.id].n >= 5), maxR = Math.max(1, ...act.flatMap((st) => X.keys.map((k) => Math.abs(L[st.id].t[k].totalR))));
  $('xmatrix').innerHTML = `<table class="matrix"><thead><tr><th class="l">Buys only</th><th>Trades</th>${X.keys.map((k) => `<th><button class="linkbtn ${k === key ? 'on' : ''}" data-xkey="${k}">${k === 'm' ? 'Own exit' : k + 'R'}</button></th>`).join('')}</tr></thead><tbody>${act.map((st) => {
    const bestK = X.keys.reduce((a, k) => (L[st.id].t[k].totalR > L[st.id].t[a].totalR ? k : a), X.keys[0]);
    return `<tr><td class="l">${dot(st)}<b>${dn(st)}</b></td><td>${L[st.id].n}</td>${X.keys.map((k) => { const t = L[st.id].t[k]; return `<td class="mcell ${k === bestK && t.totalR > 0 ? 'best' : ''}" style="${heat(t.totalR, maxR)}"><b>${sgn(t.totalR)}R</b><div class="muted small">${t.pct.toFixed(0)}% of ${t.n}</div></td>`; }).join('')}</tr>`;
  }).join('')}</tbody></table><div class="note">Outlined = the best exit of that strategy in this stretch. Strategies with fewer than 5 buys are left out. ${X.liveDays} days the app saw live and ${X.rebuiltDays} days rebuilt from candles.</div>`;
  edgeSimTable(X, key, own, dot, dn);
  $('xriskSub').textContent = own ? 'own exit' : 'target ' + key + 'R';
  $('xrisk').innerHTML = `<table><thead><tr><th class="l">Buys only</th><th title="The largest fall from a high point of the running total">Deepest fall</th><th>at $400 a trade</th><th>Losses in a row</th><th>Worst day</th><th>Green days</th></tr></thead><tbody>${act.map((st) => {
    const k = X.deep[st.id].risk[key];
    return `<tr><td class="l">${dot(st)}<b>${dn(st)}</b></td><td class="down">-${k.dd.toFixed(1)}R</td><td class="${k.dd * 400 >= 2000 ? 'down' : ''}">${money(-k.dd * 400)}</td><td>${k.streak}</td><td class="down">${sgn(k.worstDay)}R</td><td>${k.greenDays} of ${k.days}</td></tr>`;
  }).join('')}</tbody></table><div class="note">Deepest fall counts every entry of that strategy on every stock, one after the other. Edge ends at a fall of $2,000 from your best end of day: a red number in the $400 column would have ended the account at that size.</div>`;
  const mini = (m) => (m.n ? `<b>${sgn(m.R)}R</b><div class="muted small">${((m.win / m.n) * 100).toFixed(0)}% of ${m.n}</div>` : '<span class="muted">none</span>');
  const grid = (names, field) => {
    const mx = Math.max(1, ...act.flatMap((st) => X.deep[st.id][field][key].map((m) => Math.abs(m.R))));
    return `<table class="matrix"><thead><tr><th class="l">Buys only</th>${names.map((n) => `<th>${esc(n)}</th>`).join('')}</tr></thead><tbody>${act.map((st) => `<tr><td class="l">${dot(st)}<b>${dn(st)}</b></td>${X.deep[st.id][field][key].map((m) => `<td class="mcell" style="${heat(m.R, mx)}">${mini(m)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  };
  $('xslots').innerHTML = grid(X.slotNames, 'slots');
  $('xkinds').innerHTML = grid(X.kindNames, 'kinds') + '<div class="note">On rebuilt days the ✓ is given without a news check, because no news is known for a past day.</div>';
  $('xsrc').innerHTML = grid(X.srcNames, 'src') + '<div class="note">Rebuilt days: the stock list is worked out afterwards from daily and 5-minute candles, with the volume of the first candle standing in for the volume before the bell. If the two columns disagree strongly, trust the live one more.</div>';
  const mw = Math.max(1, ...act.flatMap((st) => X.deep[st.id].weekly[key].map(Math.abs)));
  $('xweeks').innerHTML = `<table class="matrix"><thead><tr><th class="l">Week of</th>${X.weeks.map((w) => `<th>${esc(w.slice(5))}</th>`).join('')}<th>Green weeks</th></tr></thead><tbody>${act.map((st) => {
    const ws = X.deep[st.id].weekly[key];
    return `<tr><td class="l">${dot(st)}<b>${dn(st)}</b></td>${ws.map((v) => `<td class="mcell" style="${heat(v, mw)}">${v === 0 ? '<span class="muted">0</span>' : sgn(v)}</td>`).join('')}<td>${ws.filter((v) => v > 0).length} of ${ws.length}</td></tr>`;
  }).join('')}</tbody></table>`;
}
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-xside]'), b = e.target.closest('[data-xkey]');
  if (a) { stratSel.side = a.dataset.xside; localStorage.setItem('gp.xside', stratSel.side); strategies(); }
  const sp = e.target.closest('[data-simplan]');
  if (sp) { simPlan = Number(sp.dataset.simplan); localStorage.setItem('gp.simplan', simPlan); strategies(); }
  if (b) { stratSel.key = b.dataset.xkey; localStorage.setItem('gp.xkey', stratSel.key); strategies(); }
});
if (typeof D !== 'undefined' && D) strategies();
