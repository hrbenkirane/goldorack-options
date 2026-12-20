// The Aziz tab and the AtradeZ tab: two entries each, live on today's stock picks (lib/aziz.js: azizLive, atradezLive),
// and under them the statistics of those entries next to Goldorack, from the "strat" collection of the database.
let atzSide = localStorage.getItem('gp.atzside') || 'long';
const liveSym = { bt: localStorage.getItem('gp.btsym') || '', sip: localStorage.getItem('gp.sipsym') || '', hab: localStorage.getItem('gp.habsym') || '', ab2: localStorage.getItem('gp.ab2sym') || '', ap: localStorage.getItem('gp.apsym') || '', az: localStorage.getItem('gp.azsym') || '', atz: localStorage.getItem('gp.atzsym') || '' };
const liveAlerted = new Set();
const LIVE_TABS = [
  { pre: 'ap', brand: 'A+', data: () => D.ap, ids: ['apg', 'apa'], statIds: ['aplus', 'goldorack', 'abcd'], side: () => 'long', hz: 1320, rs: [0.75, 1.5, 2], invalid: 'Not today: the stock has no ✓ or gapped 30% or more',
    defs: { apg: { name: 'Goldorack + checks', when: '09:35 to 11:00 New York', stop: '2 x ATR of the 5-minute chart', exit: 'half at 0.75R, rest at 2R', halfR: 0.75 }, apa: { name: 'ABCD + checks', when: '09:45 to 15:00 New York', stop: 'one cent under the pullback low', exit: 'half at 0.75R, rest at 2R', halfR: 0.75 } },
    lines: (A) => [['y value area high', A.levels.vah, '--s1'], ['y point of control', A.levels.poc, '--muted'], ['Camarilla H3', A.levels.h3, '--s3'], ['Camarilla H4', A.levels.h4, '--s3']].filter((x) => x[1] != null), band: () => null,
    legend: null,
    manage: ['Take the entry only when <b>every line of the card has a ✓</b> on a closed 5-minute candle. One ✗ means no trade.', 'Send the buy order and the stop together. Take the shares from the box; never more.', 'Your target is <b>2R</b> (or <b>1.5R</b> if a level is in the way before 2R). Both prices are under the card.',
      'Safer way, counted as the "own exit" below: sell <b>half at 0.75R</b>, move the stop of the rest to your <b>entry price</b>, and sell the rest at <b>2R</b> or at 15:50 New York.', 'Full target way: all out at 1.5R or at 2R, nothing sold before. It makes more in total and wins far less often: see the Target 1.5R and Target 2R buttons below.', 'One trade at a time, and stop for the day after two losses.',
      'The levels: yesterday\'s value area high, point of control and Camarilla H3 and H4 are drawn on the chart. Below the value area high or below H3 the setup is off.', 'Trade The Pool: the stop must be 10 cents or more away, the stock must have traded 400,000 shares today, and you are flat by 15:50 New York.', 'These checks were chosen on the same 60 days they are counted on. Treat the numbers below as a first reading until new days confirm them.'] },
  { pre: 'ab2', brand: 'ABCD 2R', data: () => D.ab2, ids: ['ab2'], statIds: ['abcd2', 'abcd', 'aplus'], statTitle: 'ABCD 2R against the plain ABCD and the A+ setup', side: () => 'long', hz: 1480, rs: [1, 1.5, 2], invalid: 'Not today: the gap is not between 5% and 30%',
    defs: { ab2: { name: 'ABCD + four checks', when: '09:45 to 11:00 New York', stop: 'one cent under point C (the pullback low)', exit: 'all out at 2R', halfR: 1 } },
    lines: (A) => [['B high of day', A.levels.b, '--s1'], ['C pullback low', A.levels.c, '--s3'], ['A low', A.levels.a, '--muted']].filter((x) => x[1] != null), band: () => null,
    legend: null,
    manage: ['Take the entry only when <b>every line of the card has a ✓</b> on a closed 5-minute candle. One ✗ means no trade.', 'The pattern: a strong run from <b>A</b> (the low) to <b>B</b> (the high of the day), a pullback to <b>C</b> that holds above A, then <b>D</b>: the first green candle that closes above the high of the candle before it.',
      'Send the buy order with the stop <b>one cent under C</b> and the target at <b>2R</b>, together. Take the shares from the box; never more.', 'The count below is for <b>all out at 2R</b>, nothing sold before. Expect about four losers in ten, and losers come in rows.',
      'Calmer way, the "Own exit" button below: sell <b>half at 1R</b>, move the stop of the rest to your <b>entry price</b>, and sell the rest at <b>2R</b> or at 15:50 New York.', 'Only the <b>first</b> ABCD of the day on a stock counts. If it came with a ✗, the setup is over on that stock for today.', 'One trade a day with this setup. A signal comes on roughly one day in three or four: no signal means no trade.',
      'Trade The Pool: the stop must be 10 cents or more away, the stock must have traded 400,000 shares today, and you are flat by 15:50 New York.', 'The four checks were chosen on the same 60 days they are counted on, and the count is about 30 trades. Treat the numbers below as a first reading: 20 demo trades first.'] },
  { pre: 'bt', brand: 'B the Trader', data: () => D.bt, ids: ['btb'], statIds: ['btb', 'hab', 'abcd2'], statTitle: 'Daily Breakout against the HAB breakout and ABCD 2R', side: () => 'long', hz: 1480, rs: [1, 2, 3], invalid: 'No setup today',
    defs: { btb: { name: 'Daily Breakout', when: 'until 15:00 New York', stop: 'one cent under the tight range', exit: 'he wants 3 to 1; 2R here', halfR: 1 } },
    lines: (A) => [['daily level', A.levels.level, '--s1'], ['range low (stop)', A.levels.rangeLow, '--muted'], ['VWAP', A.levels.vwap, '--vwap']].filter((x) => x[1] != null), band: () => null,
    legend: null,
    manage: ['B the Trader finds every trade on the <b>daily chart</b> first. For a buy that is a level the price has not been above for days, with at least two or three days of pullback under it.', 'He wants volume: about <b>3 million shares</b> on a normal day, and more than usual today. A news catalyst makes it better.',
      'Then he waits. When the price reaches the level, he zooms in to a small chart and wants <b>structure</b>: a tight range pressed against the level. A straight run through the level is not his trade.', 'The buy is the <b>break out of that range through the level</b>. The stop is under the range. That is what makes the risk small.',
      'He takes the trade only if <b>3 to 1</b> is possible to the next level on the daily chart. With one bad fill that is still 2 to 1.', 'He moves the stop up under each new range the price builds, takes most of the position at the target and keeps a small piece.', 'His other three setups are <b>shorts</b> (exhaustion, support crack, breakdown pullback). They are described in the guide, not traded here: this account is buy only.',
      'This card is a <b>fixed 5-minute reading</b> of his breakout. The scanner of this app looks for gappers, so his setup shows up rarely on these stocks.'] },
  { pre: 'sip', brand: 'ORB in play', data: () => D.sip, ids: ['sip'], statIds: ['sip', 'orb', 'abcd2'], statTitle: 'ORB on Stocks in Play against the Aziz breakout and ABCD 2R', side: () => 'long', hz: 1480, rs: [1, 2, 3], invalid: 'No setup today',
    defs: { sip: { name: 'Opening range breakout, stocks in play', when: 'buy stop from 09:35 New York', stop: '10% of the daily ATR under the entry', exit: 'target 2R, or out at the close', halfR: 1 } },
    lines: (A) => [['buy stop', A.levels.buy, '--s1'], ['first candle low', A.levels.orl, '--muted'], ['VWAP', A.levels.vwap, '--vwap']].filter((x) => x[1] != null), band: () => null,
    legend: null,
    manage: ['This is the best-documented day trading strategy the web search found: a published study (Zarattini, Barbon, Aziz, 2024) of the <b>5-minute opening range breakout</b> on stocks with unusual volume.', 'At 09:35 New York, look at the first 5-minute candle. Trade the stock only if that candle is <b>green</b> and its volume is at least its own 14-day average.',
      'Place a <b>buy stop one cent above that candle\'s high</b>. This card shows the order price before it fills. It is a stop order, not a buy at a candle close.', 'The stop is <b>10% of the daily ATR</b> under your fill. It is tight: for Trade The Pool it must still be 10 cents or more, so skip cheap, quiet stocks.',
      'The study holds until the close. Your target is <b>2R</b>; what is left at 15:50 New York is sold.', '<b>Expect to lose most trades.</b> On this app\'s 60 days about one trade in three reached 2R. See the statistics below.', 'The app can only check this on its own stock picks. The study ranks the whole market by relative volume and takes the top 20.'] },
  { pre: 'hab', brand: 'HAB Capital', data: () => D.hab, ids: ['hab'], statIds: ['hab', 'goldorack', 'abcd2'], statTitle: 'HAB momentum against Goldorack and ABCD 2R', side: () => 'long', hz: 1180, rs: [1, 1.5, 2], invalid: 'No setup today',
    defs: { hab: { name: 'Momentum breakout', when: '09:45 to 15:00 New York', stop: 'one cent under the breakout candle\'s low', exit: 'half at 1R, rest at 2R', halfR: 1 } },
    lines: (A) => [['resistance (20 candles)', A.levels.res, '--s1'], ['SMA 200', A.levels.sma200, '--muted']].filter((x) => x[1] != null), band: () => null,
    legend: null,
    scan: (c) => { const M = (v) => (v == null ? 'not known' : v >= 1e9 ? (v / 1e9).toFixed(1) + 'B' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K'), row = (ok, t, n) => `<li><span class="mark ${ok === true ? 'y' : ok === false ? 'n' : ''}">${ok === true ? '✓' : ok === false ? '✗' : '?'}</span><span>${t}<span class="nt">${n}</span></span></li>`, f = 'https://finviz.com/quote.ashx?t=' + encodeURIComponent(c.sym);
      return `<ul class="checklist">${row(c.avgVol == null ? null : c.avgVol > 1e6, 'Liquid: average volume above 1 million shares a day', 'average volume ' + M(c.avgVol))}
        ${row(null, 'A reason: results, a contract, an FDA date, a hot sector (AI, energy, biotech)', 'read the news line on the Scanner tab and the results calendar')}
        ${row(null, 'Insiders own more than 10%', 'on Finviz: Insider Own')}${row(null, 'Institutions own more than 50%, but not nearly all of it', 'on Finviz: Inst Own')}
        ${row(null, 'Short float above 10% can fuel a squeeze', 'on Finviz: Short Float, Short Ratio')}${row(null, 'Value: PEG under 1, P/E 10 to 20, debt under 100% of equity', 'on Finviz: PEG, P/E, Debt/Eq. He uses this for longer holds')}</ul>
        <p class="muted small" style="margin:8px 0 0"><a href="${f}" target="_blank" rel="noopener">Open ${esc(c.sym)} on Finviz</a>. The app cannot read Finviz, so the lines with a ? are yours to check.</p>`; },
    manage: ['This is a <b>fixed 5-minute reading</b> of the course\'s momentum checklist. The course itself gives no exact stop or target and is aimed at holds of days, around a catalyst.', 'First the stock: it needs a reason to move and enough volume. Use the scanner card on this tab.',
      'The entry: the price is above the <b>200 average</b>, a candle <b>closes above the 20-candle high</b> on <b>1.5 times</b> the usual volume, and <b>RSI is rising under 70</b>.', 'The stop is tight: one cent under the breakout candle\'s low. Do not chase a price that already ran.',
      'Take profit in parts: <b>half at 1R</b>, stop to the entry price, the rest at <b>2R</b>.', '<b>Counted on this app\'s 60 days, this entry lost money</b> at every target. See the statistics below before you use it.', 'Trade The Pool: the stop must be 10 cents or more away, the stock must have traded 400,000 shares today, and you are flat by 15:50 New York.'] },
  { pre: 'az', brand: 'Aziz', data: () => D.aziz, ids: ['orb', 'vwap'], statIds: ['goldorack', 'orb', 'vwap'], side: () => 'long', hz: 660,
    defs: { orb: { name: 'Opening Range Breakout', when: '09:35 to 11:00 New York', stop: 'VWAP', exit: 'half at 1R' }, vwap: { name: 'VWAP', when: '09:45 to 15:00 New York', stop: 'one cent under VWAP or the candle', exit: 'half at 1R' } },
    lines: (A) => (A.levels.orh != null ? [['OR high', A.levels.orh, '--s1'], ['OR low', A.levels.orl, '--s1']] : []), band: (A) => (A.levels.orh != null ? [A.levels.orh, A.levels.orl] : null),
    legend: 'first 5-minute candle',
    manage: ['Send the buy order and the stop together. Take the shares from the box; never more.', 'At <b>1R</b> (the first green mark on the bar) sell <b>half</b>.', 'Move the stop of the other half to your <b>entry price</b>. The trade can no longer lose.',
      'Sell the rest when a 5-minute candle <b>closes below the 9 EMA</b>, or at a level in the way (pre-market high, yesterday\'s high, a round or half dollar).', 'The book\'s rule before the entry: the next level in the way must be at least <b>2R</b> away. If it is closer, skip the trade.', 'For more than 1R: keep the second half for <b>2R or 3R</b> (the prices are under the cards) instead of the 9 EMA exit. It wins less often and pays more: see the statistics below.', 'Opening Range Breakout: one try a day. If it is stopped, the setup is gone.', 'VWAP: a price that crosses VWAP back and forth is not respecting it. Leave the stock.',
      'Trade The Pool: the stop must be 10 cents or more away, the stock must have traded 400,000 shares today, and you are flat by 15:50 New York.'] },
  { pre: 'atz', brand: 'AtradeZ', data: () => D.atz, ids: ['atz2', 'atz4'], statIds: ['goldorack', 'atz2', 'atz4'], side: () => atzSide, hz: 990,
    defs: { atz2: { name: 'Open pullback (scenario 2)', when: '09:35 to 10:30 New York', stop: 'one cent under the pullback low', exit: 'half at 1R, a quarter at 2R' }, atz4: { name: 'Open reversal (scenario 4)', when: '09:40 to 10:30 New York', stop: 'one cent under the higher low', exit: 'half at 1R, a quarter at 2R' } },
    lines: (A) => (A.levels.open != null ? [['open', A.levels.open, '--s1'], ['high of day', A.levels.hod, '--muted'], ['low of day', A.levels.lod, '--muted']] : []), band: () => null,
    legend: null,
    manage: ['Before the bell: mark the pre-market high and the open price. You buy <b>before</b> a resistance, to ride its break.', 'Scenario 1 (straight up, no pullback) and scenario 3 (hard drop on big volume): <b>no trade</b>.', 'Send the buy order and the stop together. On an AtradeZ ✓ stock the risk is <b>the base size only</b>.',
      'At <b>1R</b> sell <b>half</b> and move the stop to your entry price.', 'At <b>2R</b> sell a <b>quarter</b> and move the stop to 1R. Let the last quarter run.', 'The book\'s rule: never a target under <b>1R</b>, and try for more. Its example is half at 1R, a quarter at 2R, the rest to the last target (3R and more).', 'Get out early on weakness: a failed breakout, falling volume, a double top.',
      'One position at a time. First hour only. These stocks move fast and get halted: a stop does not work during a halt.', 'The book reads the first minutes on 1-minute and faster charts. This tab reads 5-minute candles, so it is later than the book.'] },
];
const SCENES = { 1: 'Scenario 1: straight up with no pullback. Skip.', 2: 'Scenario 2: up from the open. Wait for the pullback toward the open.', 3: 'Scenario 3: hard drop. Skip.', 4: 'Scenario 4: weak drop at the open. Wait for a higher low and the break of the last high.' };

function liveCard(T, i, c, A) {
  const id = T.ids[i], el = $(T.pre + '-card-' + i), def = T.defs[id], s = D.settings;
  const kind = `<div class="kind"><span>${T.brand} · ${def.name} · buy only</span><span>${def.when}</span></div>`;
  if (!c) { el.className = 'card pickcard'; el.innerHTML = kind + `<div class="empty">${D.scan ? 'No stock pick right now: no trade.' : 'Scanning…'}</div>`; return; }
  if (!A || !A.ok) { el.className = 'card pickcard'; el.innerHTML = kind + `<div class="status"><span>${esc(A?.why || 'Loading candles…')}</span></div>`; return; }
  const x = A[id], tr = x.trade, qual = c.tier < 3, ph = D.phase.phase, tooTight = x.plan.stopPts < 0.1 - 1e-9;
  let st, head, right = 'LONG';
  if (x.state === 'go') { st = qual && !tooTight ? 'go' : 'skip'; head = !qual ? 'Entry, but the stock does not qualify: skip' : tooTight ? 'Entry, but the stop is under 10 cents: skip' : 'BUY signal'; right = 'since ' + nyTime(tr.t + 300) + ' NY'; }
  else if (x.state === 'in') { st = 'late'; head = tr.half ? 'In the trade: half is off, stop at the entry' : 'Entry was at ' + nyTime(tr.t + 300) + ' NY: do not chase it'; right = (tr.nowR >= 0 ? '+' : '') + tr.nowR.toFixed(1) + 'R now'; }
  else if (x.state === 'done') { st = 'over'; head = tr.stage === 'stopped' ? 'Today\'s entry was stopped out' : 'Today\'s entry is finished'; right = (tr.result >= 0 ? '+' : '') + tr.result.toFixed(1) + 'R'; }
  else if (x.state === 'invalid') { st = 'skip'; head = T.invalid || (T.pre === 'az' ? 'No setup today: the first candle is too big' : 'No setup today: the drop is too hard'); }
  else if (x.state === 'pre') { st = 'wait'; head = ph === 'closed' ? 'Market closed' : 'Wait for the opening bell'; }
  else if (x.state === 'over') { st = 'over'; head = 'The time for this entry is over for today'; }
  else { st = 'wait'; head = `Waiting: ${x.steps.filter((k) => k.ok === true).length} of ${x.steps.length} steps`; }
  el.className = 'card pickcard ' + st;
  const box = (risk, z, off) => sizeBox(risk, false, int(z.shares), 'shares', [`costs $${int(z.value)}${z.capped ? ' (cut to the buying power)' : ''}`, `loses $${int(z.risk)} at the stop · half at ${def.halfR || 1}R makes $${int((z.shares / 2) * x.plan.stopPts * (def.halfR || 1))}`], off);
  const off1 = qual ? (tooTight ? 'stop under 10 cents' : '') : 'not a qualifying pick', off2 = off1 || (c.tier === 2 ? 'not on AtradeZ picks' : '');
  const tag = T.pre === 'atz' ? `<div class="rule t${c.atradez ? 2 : 3}">${c.atradez ? 'AtradeZ ✓ stock: the kind the book trades' : 'Not an AtradeZ ✓ stock. The book\'s entries are meant for small gappers (gap 10%+, float under 50M).'}</div>` : '';
  el.innerHTML = kind + `<div class="hero"><div style="min-width:0"><div class="sym">${esc(c.sym)}</div><div class="co">${esc(c.name)} · price <b>${pxLive(c.sym, A.close)}</b></div></div><span class="grow"></span>${spark(D.charts[c.sym])}</div>${tag}
    <div class="status ${st}"><span>${esc(head)}</span><span class="grade">${esc(right)}</span></div>
    <ul class="checklist">${x.steps.map((k) => `<li><span class="mark ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}">${k.ok === true ? '✓' : k.ok === false ? '✗' : '?'}</span><span>${esc(k.label)}<span class="nt">${esc(k.note || '')}</span></span></li>`).join('')}</ul>
    ${x.state === 'over' || x.state === 'invalid' ? '<div class="note">Nothing to do with this entry today.</div>' : A.sessionOpen ? ladder({ plan: x.plan, live: !!tr }) + `<div class="sizes">${box(s.risk1, x.plan.size1, off1)}${box(s.risk2, x.plan.size2, off2)}</div>
    <div class="note">Stop: ${def.stop}, ${px(x.plan.stopPts)} a share away${x.widened ? ' (widened to half a 5-minute ATR: the level was closer than that)' : ''}. Exit: ${def.exit}. Targets: ${(T.rs || [1, 2, 3]).map((r) => `<b>${r}R ${px(x.plan.entry + r * x.plan.stopPts)}</b>`).join(' · ')}. ${tr ? 'These are the numbers of the entry candle.' : 'These numbers are for an entry at the last close; they move with every candle.'}</div>` : '<div class="note">Entry, stop and shares appear after the opening bell.</div>'}`;
}
function liveChart(T, c, A) {
  const cv = $(T.pre + 'Chart'), ch = c && D.charts[c.sym];
  const w = cv.clientWidth, hgt = 380, dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = hgt * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, hgt);
  g.font = '11px system-ui'; g.textBaseline = 'middle';
  if (!ch || !A?.ok) { g.fillStyle = css('--muted'); g.font = '14px system-ui'; g.fillText('No chart for this stock yet.', 16, 30); return; }
  let a = ch.t.length - 1; while (a > 0 && ch.t[a] - ch.t[a - 1] < 3600) a--; // the last session only
  const idx = []; for (let i = a; i < ch.t.length; i++) idx.push(i);
  const n = Math.max(idx.length, 24), padL = 8, padR = 74, padT = 10, padB = 22, plotH = hgt - padT - padB;
  const lines = T.lines(A).map(([k, v, col]) => [k, v, css(col)]);
  for (const id of T.ids) { const x = A[id]; if (x.trade) { lines.push(['entry', x.plan.entry, css('--ink')]); lines.push(['stop', x.plan.stop, css('--bear')]); for (const r of T.rs || [1, 2, 3]) lines.push([r + 'R', x.plan.entry + r * x.plan.stopPts, css('--good')]); } }
  let lo = Math.min(...idx.map((i) => ch.l[i])), hi = Math.max(...idx.map((i) => ch.h[i]));
  const span = hi - lo || 1;
  for (const [, v] of lines) if (v > lo - span && v < hi + span) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
  const X = (k) => padL + ((k + 0.5) * (w - padL - padR)) / n, Y = (v) => padT + ((hi - v) / (hi - lo)) * plotH, bw = Math.max(1, ((w - padL - padR) / n) * 0.7);
  g.strokeStyle = css('--grid'); g.fillStyle = css('--muted'); g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5, y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.fillText(v >= 5 ? v.toFixed(2) : v.toFixed(3), w - padR + 6, y); }
  g.textAlign = 'center';
  idx.forEach((i, k) => { if (new Date(ch.t[i] * 1000).getUTCMinutes() === 0 || k === 0) g.fillText(nyTime(ch.t[i]), X(k), hgt - padB + 12); });
  g.textAlign = 'left';
  const band = T.band(A);
  if (band) { g.fillStyle = 'rgba(184,134,11,.13)'; g.fillRect(padL, Y(band[0]), w - padL - padR, Y(band[1]) - Y(band[0])); }
  for (const [name, v, col] of lines) {
    if (v < lo || v > hi) continue;
    const y = Math.round(Y(v)) + 0.5;
    g.strokeStyle = col; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; g.textAlign = 'right'; g.fillText(name, w - padR - 4, y - 7); g.textAlign = 'left';
  }
  const line = (arr, col, wd = 1.5) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); let on = false; idx.forEach((i, k) => { const v = arr[i]; if (v == null) { on = false; return; } if (on) g.lineTo(X(k), Y(v)); else { g.moveTo(X(k), Y(v)); on = true; } }); g.stroke(); g.lineWidth = 1; };
  line(ch.ema[0], css('--s3'));
  line(ch.vwap, css('--ink'), 2.2);
  idx.forEach((i, k) => {
    const up = ch.c[i] >= ch.o[i]; g.strokeStyle = g.fillStyle = up ? css('--bull') : css('--bear');
    g.beginPath(); g.moveTo(Math.round(X(k)) + 0.5, Y(ch.h[i])); g.lineTo(Math.round(X(k)) + 0.5, Y(ch.l[i])); g.stroke();
    g.fillRect(X(k) - bw / 2, Math.min(Y(ch.o[i]), Y(ch.c[i])), bw, Math.max(1, Math.abs(Y(ch.o[i]) - Y(ch.c[i]))));
    for (const id of T.ids) if (A[id].trade && A[id].trade.t === ch.t[i]) { g.fillStyle = css('--good'); g.beginPath(); g.moveTo(X(k), Y(ch.l[i]) + 6); g.lineTo(X(k) - 6, Y(ch.l[i]) + 16); g.lineTo(X(k) + 6, Y(ch.l[i]) + 16); g.fill(); g.fillText('BUY', X(k) - 10, Y(ch.l[i]) + 25); }
  });
}
// the statistics of a tab's entries next to Goldorack: same stocks, same days, same candles
function liveStats(T) {
  const X = D.strat, el = $(T.pre + 'Stats');
  if (!X || !el) return;
  const key = X.keys.includes(stratSel.key) ? stratSel.key : '1', own = key === 'm', side = T.side(), S = X.sides[side] || X.sides.long;
  const need = own ? null : 100 / (1 + Number(key)), sgn = (v, d = 1) => (v >= 0 ? '+' : '') + v.toFixed(d), list = X.strats.filter((s) => T.statIds.includes(s.id));
  const tile = (s) => { const x = S[s.id], t = x.t[key]; return `<div class="card tile ${x.n ? (t.totalR >= 0 ? 'good' : 'bad') : ''}"><div class="k"><i class="xdot" style="background:${STRAT_COL[s.id]}"></i>${esc(s.name)}</div><div class="big">${x.n ? sgn(t.totalR) + 'R' : 'n/a'}</div><div class="d">${x.n ? `${t.n ?? x.n} trades · ${t.pct.toFixed(0)}% won (likely ${t.lo.toFixed(0)} to ${t.hi.toFixed(0)}%) · ${sgn(t.expR, 2)}R a trade · ${money(t.totalR * 200)} at $200` : 'no entry in the database yet'}</div></div>`; };
  el.innerHTML = `<div class="sechead" style="margin-top:18px"><h3 style="margin:0">Statistics: ${T.statTitle || T.brand + ' against Goldorack'}</h3><div class="ctl">${T.pre === 'atz' ? `<div class="seg" role="group" aria-label="Which stocks">${[['long', 'All stock picks'], ['atz', 'AtradeZ ✓ stocks only']].map(([k, l]) => `<button data-atzside="${k}" class="${atzSide === k ? 'on' : ''}">${l}</button>`).join('')}</div>` : ''}
      <div class="seg" role="group" aria-label="Exit">${X.keys.map((k) => `<button data-xkey="${k}" class="${k === key ? 'on' : ''}">${k === 'm' ? 'Own exit' : 'Target ' + k + 'R'}</button>`).join('')}</div></div></div>
    <div class="grid tiles">${list.map(tile).join('')}</div>
    <div class="grid two" style="margin-top:14px"><div class="card"><div class="tablewrap"><table><thead><tr><th class="l">Strategy</th><th>Trades</th><th>Won</th><th class="l">Win rate</th><th>Total</th><th>Per trade</th></tr></thead><tbody>${list.map((s) => { const x = S[s.id], t = x.t[key];
      return x.n ? `<tr><td class="l"><i class="xdot" style="background:${STRAT_COL[s.id]}"></i><b>${esc(s.name)}</b></td><td>${t.n ?? x.n}</td><td>${t.win}</td><td class="l"><span class="rtrack xtrack"><span class="rfill ${need == null || t.pct >= need ? 'ok' : 'low'}" style="width:${t.pct}%"></span><span class="rrange" style="left:${t.lo}%;width:${t.hi - t.lo}%"></span>${need == null ? '' : `<span class="rneed" style="left:${need}%"></span>`}</span> <b>${t.pct.toFixed(0)}%</b></td><td class="${t.totalR >= 0 ? 'up' : 'down'}"><b>${sgn(t.totalR)}R</b></td><td class="${t.expR >= 0 ? 'up' : 'down'}">${sgn(t.expR, 2)}R</td></tr>`
        : `<tr><td class="l"><i class="xdot" style="background:${STRAT_COL[s.id]}"></i><b>${esc(s.name)}</b></td><td>0</td><td colspan="4" class="l muted">no entry yet</td></tr>`; }).join('')}</tbody></table></div>
      <div class="note">Buys only, ${side === 'atz' ? 'on stocks with the AtradeZ ✓ tag' : 'on every stock the scanner put on the stock list'}, ${esc(X.counts.since || '')} to ${esc(X.counts.until || '')}. ${own ? `Own exit: the strategy's scaled exit; Goldorack is counted at ${X.managedGoldorack}R.` : `Each entry with its own stop and a target of ${key}R; the line in the bar is break-even (${need.toFixed(0)}%).`} No commission or slippage taken off. Few trades: the bracket shows how wide the true win rate may be.</div></div>
      <div class="card"><h3>Running total in R</h3>${stratLines(X, key, T.statIds, side)}</div></div>`;
}
function liveTabs() {
  for (const T of LIVE_TABS) {
    if (!$(T.pre + '-card-0')) continue;
    const picks = D.stock.filter((x) => x.pick), c = picks.find((x) => x.sym === liveSym[T.pre]) || (T.pre === 'atz' && picks.find((x) => x.atradez)) || (T.pre === 'ap' && picks.find((x) => x.tier < 3 && x.gap < 30)) || (T.pre === 'ab2' && picks.find((x) => x.tier < 3 && x.gap >= 5 && x.gap < 30)) || picks[0], A = c ? T.data()?.[c.sym] : null;
    $(T.pre + 'Pick').innerHTML = picks.map((x) => `<button data-livesym="${esc(x.sym)}" data-livetab="${T.pre}" class="${c && x.sym === c.sym ? 'on' : ''}">${esc(x.sym)} ${x.score}${T.pre === 'atz' && x.atradez ? ' ✓' : ''}</button>`).join('');
    T.ids.forEach((_, i) => liveCard(T, i, c, A));
    $(T.pre + 'ChartTitle').textContent = c ? `${c.sym} · today, 5-minute candles${T.pre === 'atz' && A?.ok && A.scene ? ' · ' + SCENES[A.scene] : ''}` : '';
    $(T.pre + 'Legend').innerHTML = `<span><i style="background:${css('--ink')}"></i>VWAP</span><span><i style="background:${css('--s3')}"></i>9 EMA</span>${T.legend ? `<span><i style="background:rgba(184,134,11,.5)"></i>${T.legend}</span>` : ''}`;
    liveChart(T, c, A);
    $(T.pre + 'Manage').innerHTML = T.manage.map((x) => `<li>${x}</li>`).join('');
    if (T.scan && $(T.pre + 'Scan')) $(T.pre + 'Scan').innerHTML = c ? T.scan(c) : '<div class="empty">No stock pick right now.</div>';
    liveStats(T);
    for (const x of picks) { const L = T.data()?.[x.sym]; if (!L?.ok) continue; for (const id of T.ids) { // sound and desktop alert on a fresh entry
      const e = L[id]; if (e.state !== 'go' || x.tier >= 3 || e.plan.stopPts < 0.1 - 1e-9) continue;
      const key = id + x.sym + e.trade.t; if (liveAlerted.has(key)) continue; liveAlerted.add(key);
      if (!alertsOn) continue;
      try { const ac = new AudioContext(), o = ac.createOscillator(), gn = ac.createGain(); o.connect(gn); gn.connect(ac.destination); o.frequency.value = T.hz; gn.gain.value = 0.08; o.start(); o.stop(ac.currentTime + 0.35); } catch { /* no sound available */ }
      if (window.Notification?.permission === 'granted') new Notification(T.brand + ' ' + T.defs[id].name, { body: `${x.sym}: buy near ${px(e.plan.entry)}, stop ${px(e.plan.stop)}.` });
    } }
  }
}
const azizTab = liveTabs; // the name app.js calls
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-livesym]'), a = e.target.closest('[data-atzside]');
  if (b) { liveSym[b.dataset.livetab] = b.dataset.livesym; localStorage.setItem('gp.' + b.dataset.livetab + 'sym', b.dataset.livesym); liveTabs(); }
  if (a) { atzSide = a.dataset.atzside; localStorage.setItem('gp.atzside', atzSide); liveTabs(); }
  if (e.target.closest('[data-xkey]')) setTimeout(liveTabs, 0); // strat.js has stored the new choice by then
});
if (typeof D !== 'undefined' && D) liveTabs();
