// The Level Break tab: the first 5-minute close beyond yesterday's value area and Camarilla H3 / L3, traded with a
// bought call or put. The rule runs on the server (lib/levelbreak.js); D.lb[symbol] holds its state, the contract
// and the checks, D.levels[symbol].chart the candles, D.lbStats the app's own record. Loaded after levels.js.
let lbSym = localStorage.getItem('gp.lbsym') || '';
const lbAlerted = new Set();
const LB_ST = { go: 'go', in: 'late', done: 'over', over: 'over', wait: 'wait', pre: 'wait', closed: 'closed' };
const lbR = (v) => (v >= 0 ? '+' : '') + v.toFixed(1) + 'R';

function lbChart(c, B) {
  const cv = $('lbChart'), w = cv.clientWidth, hgt = 420, dpr = window.devicePixelRatio || 1;
  if (!w) return; // the tab is not open
  cv.width = w * dpr; cv.height = hgt * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, hgt);
  g.font = '11px system-ui'; g.textBaseline = 'middle';
  const L = c && D.levels?.[c.sym], ch = L?.ok ? L.chart : null;
  if (!ch || !B?.ok) { g.fillStyle = css('--muted'); g.font = '14px system-ui'; g.fillText(B?.why || L?.why || 'No chart for this stock yet.', 16, 30); return; }
  const lv = B.lv, t = B.trade, m = ch.t.length, n = Math.max(m, 78), padL = 8, padR = 84, padT = 10, padB = 22, plotH = hgt - padT - padB;
  // the two triggers are drawn strong; the level that is not the trigger on each side is drawn faint
  const lines = [['calls above', B.up, css('--good'), 2], ['puts below', B.dn, css('--bear'), 2]];
  for (const [name, v] of [['VA high', lv.vah], ['H3', lv.h3], ['VA low', lv.val], ['L3', lv.l3]]) if (Math.abs(v - B.up) > 1e-9 && Math.abs(v - B.dn) > 1e-9) lines.push([name, v, css('--muted'), 1]);
  if (t) { lines.push(['entry', t.entry, css('--ink'), 1], ['stop', t.stop, css('--bear'), 1], ['2R', t.tps[t.tps.length - 1].price, css('--good'), 1]); }
  let lo = Math.min(...ch.l), hi = Math.max(...ch.h);
  const span = hi - lo || 1;
  for (const [, v] of lines) if (v > lo - span && v < hi + span) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
  const X = (k) => padL + ((k + 0.5) * (w - padL - padR)) / n, Y = (v) => padT + ((hi - v) / (hi - lo)) * plotH, bw = Math.max(1, ((w - padL - padR) / n) * 0.7);
  // the time window of the break candle: 09:40 to 10:30
  g.fillStyle = 'rgba(184,134,11,.09)';
  ch.t.forEach((x, k) => { const d = new Date(x * 1000), hm = Number(d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' }).replace(':', '')); if (hm >= 940 && hm <= 1025) g.fillRect(X(k) - (w - padL - padR) / n / 2, padT, (w - padL - padR) / n, plotH); });
  g.strokeStyle = css('--grid'); g.fillStyle = css('--muted'); g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5, y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.fillText(v >= 5 ? v.toFixed(2) : v.toFixed(3), w - padR + 6, y); }
  g.textAlign = 'center';
  ch.t.forEach((x, k) => { if (k === 0) { g.textAlign = 'left'; g.fillText(nyTime(x), padL, hgt - padB + 12); g.textAlign = 'center'; } else if (new Date(x * 1000).getUTCMinutes() === 0 && k > 4) g.fillText(nyTime(x), X(k), hgt - padB + 12); });
  g.textAlign = 'left';
  let hidden = 0, lastY = -99, shift = 0;
  for (const [name, v, col, wd] of [...lines].sort((p, q) => q[1] - p[1])) {
    if (v < lo || v > hi) { hidden++; continue; }
    const y = Math.round(Y(v)) + 0.5;
    shift = y - lastY < 12 ? shift + 70 : 0; lastY = y;
    g.strokeStyle = col; g.lineWidth = wd; g.setLineDash(wd > 1 ? [] : [6, 4]); g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.setLineDash([]); g.lineWidth = 1;
    g.fillStyle = col; g.textAlign = 'right'; g.fillText(name, w - padR - 4 - shift, y - 7); g.textAlign = 'left';
  }
  g.strokeStyle = css('--ink'); g.lineWidth = 2.2; g.beginPath();
  ch.vwap.forEach((v, k) => { if (k) g.lineTo(X(k), Y(v)); else g.moveTo(X(k), Y(v)); }); g.stroke(); g.lineWidth = 1;
  for (let k = 0; k < m; k++) {
    const up = ch.c[k] >= ch.o[k]; g.strokeStyle = g.fillStyle = up ? css('--bull') : css('--bear');
    g.beginPath(); g.moveTo(Math.round(X(k)) + 0.5, Y(ch.h[k])); g.lineTo(Math.round(X(k)) + 0.5, Y(ch.l[k])); g.stroke();
    g.fillRect(X(k) - bw / 2, Math.min(Y(ch.o[k]), Y(ch.c[k])), bw, Math.max(1, Math.abs(Y(ch.o[k]) - Y(ch.c[k]))));
  }
  // the break candle: an arrow for a signal, a small cross for a break that was not traded
  const ev = t || B.event, k = ev ? ch.t.indexOf(ev.t) : -1;
  if (k >= 0) {
    const d = ev.dir, x = X(k), y = d > 0 ? Y(ch.l[k]) + 12 : Y(ch.h[k]) - 12;
    g.fillStyle = t ? (d > 0 ? css('--good') : css('--bear')) : css('--muted');
    g.beginPath(); g.moveTo(x, y - d * 7); g.lineTo(x - 6, y + d * 4); g.lineTo(x + 6, y + d * 4); g.closePath(); g.fill();
    g.textAlign = 'center'; g.fillText(t ? (d > 0 ? 'CALLS' : 'PUTS') : 'not traded', x, y + d * 14); g.textAlign = 'left';
  }
  if (hidden) { g.fillStyle = css('--muted'); g.fillText(`${hidden} line${hidden === 1 ? ' is' : 's are'} far from today's candles: see the card`, padL + 6, padT + 8); }
}

function lbCardHtml(c, B) {
  const s = D.settings, fm = D.firms.option;
  const kind = `<div class="kind"><span>Level Break · calls or puts · ${esc(fm.name)} ${esc(fm.plan)} $${int(fm.account)} · ${esc(s.phase)}</span><span>break candle closes ${B?.window ? B.window[0] + ' to ' + B.window[1] : '09:45 to 10:30'} NY</span></div>`;
  if (!c) return ['', kind + `<div class="empty">${D.scan ? 'No option pick right now: no trade.' : 'Scanning…'}</div>`];
  if (!B || !B.ok) return ['', kind + `<div class="status"><span>${esc(B?.why || 'Loading candles…')}</span></div>`];
  const t = B.trade, st = LB_ST[B.state] || 'wait';
  const right = B.state === 'go' ? 'since ' + t.at + ' NY' : B.state === 'in' ? lbR(t.nowR) + ' now' : t ? [1, 1.5, 2].map((r) => (t.res[r] >= r - 1e-9 ? r + 'R ✓' : '')).filter(Boolean).pop() || lbR(t.res[2]) : B.dir > 0 ? 'CALLS side' : 'PUTS side';
  let h = kind + `<div class="hero"><div style="min-width:0"><div class="sym"><a href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(c.tv)}&interval=5" target="_blank" rel="noopener" title="Open the 5-minute chart in TradingView">${esc(c.sym)}</a></div><div class="co">${esc(c.name)} · price <b>${pxLive(c.sym, B.price)}</b></div></div><span class="grow"></span>${spark(D.charts[c.sym])}</div>
    <div class="facts"><span>Calls above <b>${px(B.up)}</b></span><span>Puts below <b>${px(B.dn)}</b></span><span>Value area <b>${px(B.lv.val)} to ${px(B.lv.vah)}</b></span><span>H3 <b>${px(B.lv.h3)}</b></span><span>L3 <b>${px(B.lv.l3)}</b></span>${B.vwapNow != null ? `<span>VWAP <b>${px(B.vwapNow)}</b></span>` : ''}</div>
    <div class="status ${st}"><span>${esc(B.headline)}</span><span class="grade">${esc(right)}</span></div>
    ${B.why ? `<div class="note">${esc(B.why)}</div>` : ''}
    <ul class="checklist">${B.steps.map((k) => `<li><span class="mark ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}">${k.ok === true ? '✓' : k.ok === false ? '✗' : '?'}</span><span>${esc(k.label)}<span class="nt">${esc(k.note || '')}</span></span></li>`).join('')}</ul>`;
  if (c.tier === 3) h += `<div class="note">The scanner does not give ${esc(c.sym)} its ✓ today. The Level Break rule does not ask for it, but a stock without news often follows the market.</div>`;
  if (t) {
    h += `<div class="facts"><span>Stock entry <b>${px(t.entry)}</b></span><span>Stock stop <b class="down">${px(t.stop)}</b></span>${t.tps.map((x) => `<span>${x.r}R <b class="up">${px(x.price)}</b></span>`).join('')}<span>1R = <b>${px(t.stopPts)}</b></span></div>
      <div class="note">Stop: ${t.dir > 0 ? 'under the lower of the break candle\'s low and the level' : 'above the higher of the break candle\'s high and the level'}, a quarter ATR beyond${t.widened ? ' (widened to half an ATR: it was closer than that)' : ''}. ${B.state === 'done' ? `Result on the stock: ${[1, 1.5, 2].map((r) => `${r}R target ${t.res[r] >= r - 1e-9 ? 'reached' : t.res[r] <= -1 + 1e-9 ? 'stopped' : lbR(t.res[r])}`).join(' · ')}.` : 'Target 1.5R or 2R. Out by 15:45 New York.'}</div>`;
    const o = B.opt;
    if (o?.ok) {
      h += `<div class="contract">Buy <b>${esc(c.sym)} ${esc(o.label)}</b> · ${o.dte.toFixed(0)} days left · bid ${o.bid.toFixed(2)} / ask ${o.ask.toFixed(2)} · delta ${o.delta.toFixed(2)} · IV ${o.iv.toFixed(0)}%${o.oi != null ? ' · OI ' + int(o.oi) : ''}</div>`;
      if (B.state !== 'go') h += `<div class="note">The contract and the sizes below are priced from the option quotes of now, for reference. They were the trade at ${t.at}.</div>`;
      if (o.stale) h += `<div class="note">The option quotes are not usable right now (spread ${o.spreadPct.toFixed(0)}%). Contract counts appear when the market is open and the quotes are real.</div>`;
      else {
        const box = (risk, z, sugg, name) => sizeBox(risk, sugg, int(z.contracts), z.contracts === 1 ? 'contract' : 'contracts', [`costs $${int(z.cost)} (${o.ask.toFixed(2)} x 100 each)${z.capped ? ', cut to the account size' : ''}`, z.contracts ? `loses about $${int(z.risk)} at the stock's stop` : 'one contract already risks more than this'], '', name);
        h += `<div class="sizes">${box(s.risk2, o.size2, B.suggest === 2, 'Evaluation')}${box(s.risk1, o.size1, B.suggest === 1, 'Funded')}</div>
          <div class="note">Exit by the STOCK price: sell the option when ${esc(c.sym)} hits ${px(t.stop)} (option near ${o.stopPremium.toFixed(2)}) or a target (option near ${o.tps.map((x) => x.premium.toFixed(2)).join(' / ')}). One contract loses about $${int(o.lossPer)} at the stop.</div>`;
      }
      if (o.flags.length) h += `<ul class="flags">${o.flags.map((f) => `<li>⚠ ${esc(f)}</li>`).join('')}</ul>`;
    } else h += `<div class="note">${esc(o?.why || 'No option data.')}</div>`;
  } else if (B.state === 'wait' || B.state === 'pre') h += '<div class="note">The contract and the number of contracts appear with the signal.</div>';
  return [st, h];
}

function lbStatsHtml() {
  const S = D.lbStats; if (!S) return '';
  const tile = (k, v, d, cls = '') => `<div class="card tile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  const tiles = tile('Signals recorded', S.n, S.n ? `${S.calls} calls, ${S.puts} puts closed${S.open ? ' · ' + S.open + ' still open' : ''}` : 'none yet')
    + [1, 1.5, 2].map((r) => { const x = S.t[r]; return tile(`Reached ${r}R`, S.closed ? x.pct.toFixed(0) + '%' : 'n/a', S.closed ? `${x.win} of ${S.closed} · total ${lbR(x.totalR)} · ${x.expR >= 0 ? '+' : ''}${x.expR.toFixed(2)}R a trade` : `needs ${(100 / (1 + r)).toFixed(0)}% to break even`, S.closed ? (x.totalR >= 0 ? 'good' : 'bad') : ''); }).join('');
  const rows = S.recent.map((r) => `<tr><td><b>${esc(r.sym)}</b></td><td class="l">${esc(r.d)} ${nyTime(r.t + 300)}</td><td class="l ${r.dir > 0 ? 'up' : 'down'}">${r.dir > 0 ? 'calls' : 'puts'}</td><td class="l">${esc(r.opt?.label || '')}</td><td>${px(r.entry)}</td><td>${px(r.stop)}</td>${[1, 1.5, 2].map((t) => `<td>${r.live ? 'open' : r.res[t] >= t - 1e-9 ? 'won' : r.res[t] <= -1 + 1e-9 ? 'lost' : r.res[t].toFixed(1) + 'R'}</td>`).join('')}</tr>`).join('');
  return `<div class="grid tiles">${tiles}</div>
    <p class="muted small" style="margin:8px 2px 0">Recorded live from 21 December 2026; no history yet. Counted on the stock: the option's spread and time decay are not in these numbers.</p>
    ${S.n ? `<details class="card fold"><summary>The recorded signals</summary><div class="tablewrap"><table><thead><tr><th>Stock</th><th class="l">When (NY)</th><th class="l">Side</th><th class="l">Contract</th><th>Entry</th><th>Stop</th><th>1R</th><th>1.5R</th><th>2R</th></tr></thead><tbody>${rows}</tbody></table></div></details>` : ''}`;
}

function levelBreakTab() {
  if (!$('lbCard') || !D) return;
  const picks = (D.option || []).filter((x) => x.pick && D.lb?.[x.sym]);
  const c = picks.find((x) => x.sym === lbSym) || picks.find((x) => D.lb[x.sym].state === 'go') || picks.find((x) => x.sym === sel.option) || picks[0], B = c ? D.lb[c.sym] : null;
  $('lbPick').innerHTML = picks.map((x) => `<button data-lbsym="${esc(x.sym)}" class="${c && x.sym === c.sym ? 'on' : ''}">${esc(x.sym)} ${x.score}</button>`).join('');
  const [st, html] = lbCardHtml(c, B);
  $('lbCard').className = 'card pickcard ' + st; $('lbCard').innerHTML = html;
  $('lbChartTitle').textContent = c && B?.ok ? `${c.sym} · 5-minute candles of ${B.day}, regular session (New York time)` : '';
  $('lbLegend').innerHTML = `<span><i style="background:${css('--ink')}"></i>VWAP</span><span><i style="background:${css('--good')}"></i>calls above</span><span><i style="background:${css('--bear')}"></i>puts below</span><span style="color:${css('--gold')}">▮ 09:40 to 10:30</span>`;
  lbChart(c, B);
  $('lbChecks').innerHTML = (B?.checklist || []).map((k) => `<li><span class="mark ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}">${k.ok === true ? '✓' : k.ok === false ? '✗' : '?'}</span><span>${esc(k.label)}<span class="nt">${esc(k.note || '')}</span></span></li>`).join('') || '<li class="muted">The contract and prop firm checks appear with the signal.</li>';
  $('lbStats').innerHTML = lbStatsHtml();
  // the dot on the tab, and the sound and desktop note on a new signal (a higher tone than Goldorack's)
  let goes = 0;
  for (const x of picks) {
    const L = D.lb[x.sym]; if (!L.ok || L.state !== 'go') continue;
    goes++;
    const id = 'lb' + x.sym + L.trade.t; if (lbAlerted.has(id)) continue; lbAlerted.add(id);
    if (!alertsOn) continue;
    try { const a = new AudioContext(), o = a.createOscillator(), gn = a.createGain(); o.connect(gn); gn.connect(a.destination); o.frequency.value = 1320; gn.gain.value = 0.08; o.start(); o.stop(a.currentTime + 0.35); } catch { /* no sound available */ }
    if (window.Notification?.permission === 'granted') new Notification('GoldorackOptions: Level Break', { body: `${x.sym}: ${L.headline}.${L.opt?.ok ? ' ' + L.opt.label + '.' : ''} Stock entry ${px(L.trade.entry)}, stock stop ${px(L.trade.stop)}.` });
  }
  const dot = $('dot-levelbreak'); if (dot) dot.hidden = !goes;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lbsym]'); if (!b) return;
  lbSym = b.dataset.lbsym; localStorage.setItem('gp.lbsym', lbSym); levelBreakTab();
});
