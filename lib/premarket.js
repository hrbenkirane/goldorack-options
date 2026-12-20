// The pre-market sheet: today's picks in a form you can take away before the bell.
//   csv(data)        a table for a spreadsheet
//   watchlist(data)  a text file TradingView imports as a watchlist
//   sheet(data)      a page to print or save as PDF: the picks, the lines to draw on each chart, what to do at the bell
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (v) => (v == null ? '' : v >= 5 ? v.toFixed(2) : v.toFixed(3));
const big = (x) => (x == null ? '' : x >= 1e9 ? (x / 1e9).toFixed(1) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? Math.round(x / 1e3) + 'K' : String(Math.round(x)));
const RULE = { 1: 'qualifies', 2: 'qualifies', 3: 'no trade' };

export function csv(data) {
  const q = (v) => { if (v == null) return ''; const s = String(typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const cols = ['date', 'list', 'rank', 'rule', 'symbol', 'tradingview', 'name', 'score', 'price', 'gapPct', 'premarketVolume', 'averageVolume', 'relativeVolume', 'float', 'marketCap', 'dailyATR', 'catalyst', 'headline',
    'premarketHigh', 'premarketLow', 'priorDayHigh', 'priorDayLow', 'priorClose'];
  const rows = [];
  for (const list of ['option']) for (const c of data.lists[list]) rows.push({ date: data.date, list: 'OPTIONS (calls or puts)', rank: c.rank, rule: RULE[c.tier], symbol: c.sym, tradingview: c.tv, name: c.name, score: c.score, price: c.price, gapPct: c.gap,
    premarketVolume: c.pmVol, averageVolume: c.avgVol, relativeVolume: c.relNow, float: c.float, marketCap: c.mcap, dailyATR: c.atr, catalyst: c.cat?.type, headline: c.cat?.title,
    premarketHigh: c.levels?.pmh, premarketLow: c.levels?.pml, priorDayHigh: c.levels?.pdh, priorDayLow: c.levels?.pdl, priorClose: c.levels?.pdc });
  return [cols.join(','), ...rows.map((r) => cols.map((k) => q(r[k])).join(','))].join('\r\n') + '\r\n';
}

// TradingView: watchlist menu (three dots) > "Import list..." > choose this file
export function watchlist(data) {
  const take = (list) => data.lists[list].filter((c) => c.tier < 3).slice(0, 8).map((c) => c.tv);
  return ['###OPTIONS', ...take('option')].join(',') + '\n';
}

export function sheet(data) {
  const table = (list, title) => `<h2>${title}</h2><table><thead><tr><th>#</th><th>Stock</th><th>Rule</th><th>Score</th><th>Price</th><th>Gap</th><th>Pre-mkt vol</th><th>Rel vol</th><th>Float</th><th>ATR</th><th class="l">Why it moves</th></tr></thead><tbody>${
    data.lists[list].map((c) => `<tr class="t${c.tier}"><td>${c.rank}</td><td><b>${esc(c.sym)}</b><br><span class="s">${esc(c.name)}</span></td><td>${RULE[c.tier]}</td><td>${c.score}</td><td>$${px(c.price)}</td><td>${c.gap > 0 ? '+' : ''}${c.gap.toFixed(1)}%</td><td>${big(c.pmVol)}</td><td>${c.relNow != null ? c.relNow.toFixed(1) + 'x' : ''}</td><td>${big(c.float)}</td><td>${c.atr != null ? '$' + c.atr.toFixed(2) : ''}</td><td class="l">${c.cat ? `<b>${esc(c.cat.type)}</b>: ${esc(c.cat.title)}` : '<i>no catalyst found: read the news yourself</i>'}</td></tr>`).join('') || '<tr><td colspan="11">Nothing passes the scanner.</td></tr>'}</tbody></table>`;
  const prep = (list, label) => data.lists[list].filter((c) => c.tier < 3 && c.levels).slice(0, 4).map((c) => { const l = c.levels; return `<div class="prep"><h3>${esc(c.sym)} <span class="s">${label} · ${RULE[c.tier]} · score ${c.score} · ${esc(c.tv)}</span></h3>
    <table class="lv"><tr><th>Pre-market high</th><th>Pre-market low</th><th>Prior day high</th><th>Prior day low</th><th>Prior close</th></tr><tr><td>${px(l.pmh) || 'n/a'}</td><td>${px(l.pml) || 'n/a'}</td><td>${px(l.pdh) || 'n/a'}</td><td>${px(l.pdl) || 'n/a'}</td><td>${px(l.pdc) || 'n/a'}</td></tr></table>
    <p>☐ 5-minute chart open &nbsp; ☐ these five lines drawn &nbsp; ☐ headline read &nbsp; ☐ alert set &nbsp; ☐ option chain open (${c.gap > 0 ? 'calls' : 'puts'} first)</p></div>`; }).join('') || '<p class="s">No tracked pick with levels yet.</p>';
  const f = data.firms;
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>Pre-market sheet ${esc(data.date)}</title><style>
body{font:13px/1.45 "Segoe UI",Arial,sans-serif;color:#14181f;margin:24px auto;max-width:1000px;padding:0 16px}
h1{font-size:24px;margin:0 0 4px;border-bottom:3px solid #c79a2a;padding-bottom:8px} h2{font-size:16px;margin:22px 0 6px;padding-left:8px;border-left:4px solid #c79a2a} h3{font-size:15px;margin:0 0 6px}
table{border-collapse:collapse;width:100%;font-size:12px} th,td{border:1px solid #d9d6cc;padding:4px 7px;text-align:right;vertical-align:top} th{background:#14181f;color:#fff;font-weight:600} td.l,th.l{text-align:left} td:nth-child(2){text-align:left}
tr.t3 td{color:#8a8880} .s{font-size:11px;color:#6b6964;font-weight:400} .prep{border:1px solid #d9d6cc;border-radius:8px;padding:10px 12px;margin:8px 0;break-inside:avoid} .lv td{font-size:15px;font-weight:700;text-align:center} .lv th{text-align:center}
.bar{display:flex;gap:10px;align-items:center;margin:10px 0 0} button{font:inherit;padding:6px 14px;border-radius:8px;border:1px solid #14181f;background:#14181f;color:#fff;cursor:pointer} a{color:#1a5fb4}
.box{background:#f6f1e3;border-left:4px solid #c79a2a;padding:8px 12px;border-radius:0 6px 6px 0;margin:10px 0} ol{margin:6px 0 0;padding-left:20px} li{margin-bottom:3px}
@media print{.bar{display:none} body{margin:0;max-width:none}} @page{size:A4;margin:12mm}
</style><body>
<h1>Pre-market sheet · ${esc(data.date)}</h1>
<div class="s">Made ${esc(data.madeNY)} New York time · market ${esc(data.phase)} · SPY ${esc(data.spy)} · QQQ ${esc(data.qqq)} · scan data about 15 minutes delayed</div>
<div class="bar"><button onclick="window.print()">Print or save as PDF</button><a href="/api/premarket.csv">Download CSV</a><a href="/api/premarket.txt">Download TradingView watchlist</a><a href="/">Back to the app</a></div>
<div class="box"><b>The rule:</b> a stock qualifies when it passes every rule of the Aziz gappers scan and scores 60 or more. Grey rows do not qualify: no trade. Risk per trade: $${data.risk} (${esc(data.phaseName)}).</div>
${table('option', 'Stocks for options (calls or puts, ' + esc(f.option.name) + ')')}
<h2>Prepare the charts</h2>
${prep('option', 'options')}
<h2>At the bell</h2>
<ol><li>Do nothing for the first 5-minute candle (09:30 to 09:35 New York).</li><li>From 09:35 to ${esc(data.windowEnd)}: wait for all four Goldorack conditions on a <b>closed</b> candle.</li><li>4 of 4 long: buy calls. 4 of 4 short: buy puts. Grade A or B: risk $${data.risk} (${esc(data.phaseName)}). Grade C: skip.</li>
<li>Contracts = risk ÷ what one contract loses when the stock reaches its stop (the app's card gives the number). Stock stop = entry ∓ ${data.atrMult} x ATR of the 5-minute chart. Stock targets 1R, 1.2R, 1.5R.</li><li>Exit by the stock price, not by the premium. Never move the stop.</li>
<li>${esc(f.option.name)}: trailing drawdown $${Math.round(f.option.drawdown).toLocaleString('en-US')} (${esc(f.option.trailing)})${f.option.flatBefore ? ', flat by ' + esc(f.option.flatBefore) + ' New York' : f.option.expiryClose ? ', a contract that expires today is closed automatically at ' + esc(f.option.expiryClose) + ' New York' : ''}.</li></ol>
</body></html>`;
}
