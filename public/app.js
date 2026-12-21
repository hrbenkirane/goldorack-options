// GoldorackOptions page (options only: calls or puts on the option picks). Asks the server for its state every 15 seconds and redraws.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (v) => (v == null ? 'n/a' : '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3)));
const int = (v) => Math.round(v).toLocaleString('en-US');
const big = (x) => (x == null ? 'n/a' : x >= 1e9 ? (x / 1e9).toFixed(1) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? Math.round(x / 1e3) + 'K' : String(Math.round(x)));
const pct = (v, d = 1) => (v == null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(d) + '%');
const nyTime = (t) => new Date(t * 1000).toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

let D = null;
const sel = { option: null };
const focus = 'option'; // the only account of this app
const phaseWord = (s) => (s.phase === 'Funded' ? 'funded' : 'evaluation');
const alerted = new Set();
let alertsOn = localStorage.getItem('gp.alerts') === '1';

// ---------------------------------------------------------------- data
// The live price stream as last heard from the server. "Real time" shows only while the server keeps confirming
// it: 20 seconds of silence count as not live.
let LIVE = { on: false, syms: [], all: 0, error: null, at: 0 };
const liveOn = () => LIVE.on && Date.now() - LIVE.at < 20000;
const setLive = (l) => { LIVE = { on: !!l.on, syms: l.syms || [], all: l.all || 0, error: l.error || null, at: Date.now() }; };
// a price that the live stream keeps current: the span is rewritten when a new price comes
const pxLive = (sym, v) => `<span data-px="${esc(sym)}">${px(D.px?.[sym] ?? v)}</span>`;

let loading = false, again = false;
async function load(url = '/api/state', opt) {
  if (url === '/api/state' && loading) { again = true; return; } // one at a time; the newest state is fetched right after
  loading = true;
  try {
    const r = await fetch(url, opt);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'HTTP ' + r.status);
    D = await r.json();
    if (D.live) setLive(D.live);
    render();
  } catch (e) { $('asof').textContent = 'Cannot reach the GoldorackOptions server: ' + e.message; }
  finally { loading = false; if (again) { again = false; load(); } }
}
// the server says the moment there is something new: a new state (fetched and drawn at once), or live prices
function listen() {
  if (!('EventSource' in window)) return;
  const es = new EventSource('/api/events');
  es.onmessage = (e) => { if (!D || Number(e.data) !== D.rev) load(); };
  es.addEventListener('px', (e) => {
    if (!D) return;
    let o; try { o = JSON.parse(e.data); } catch { return; }
    D.px = D.px || {};
    for (const [sym, v] of Object.entries(o)) {
      if (v == null) continue;
      D.px[sym] = v;
      document.querySelectorAll(`[data-px="${sym}"]`).forEach((el) => { el.textContent = px(v); });
    }
  });
  es.addEventListener('live', (e) => { try { setLive(JSON.parse(e.data)); if (D) stampLive(); } catch { /* next one */ } });
}
// the line under the app's name: are the prices live, and when was the last scan
function stampLive() {
  const p = D.phase, rt = liveOn(), scan = D.scan ? `Scan ${new Date(D.scan.t).toLocaleTimeString()} · ${D.scan.found} gappers found` : 'First scan running…';
  const tag = p.phase === 'closed' ? '' : rt ? '<span class="rt-tag on">REAL TIME</span> ' : `<span class="rt-tag off">PRICES UP TO ${p.phase === 'open' ? '45 S' : '2 MIN'} LATE</span> `;
  $('asof').innerHTML = tag + esc(scan);
  $('asof').title = p.phase === 'closed' ? 'The market is closed: the page shows the last session.'
    : (rt ? `Live prices for ${LIVE.syms.join(', ')} (TradingView stream, Cboe One).` : `The live price stream is off${LIVE.error ? ' (' + LIVE.error + ')' : ''}: prices are read on a timer.`)
      + ' Signals: the 5-minute candles are fetched the moment a candle closes, so a signal shows three to four seconds after the close. Still about 15 minutes late, because their sources are: the scanner numbers (gap, volume, score) and the option quotes. Take the option premium from your broker.';
}
const current = (mode) => (D[mode].find((c) => c.sym === sel[mode] && c.ticket) || D[mode].find((c) => c.ticket) || null);

async function choose(mode, sym) {
  mode = 'option'; sel[mode] = sym;
  const c = D[mode].find((x) => x.sym === sym);
  if (c && !c.ticket) { $('card-' + mode).innerHTML = `<div class="empty">Analysing ${esc(sym)}…</div>`; await load('/api/track?sym=' + encodeURIComponent(sym), { method: 'POST' }); } else render();
}

// ---------------------------------------------------------------- header
function header() {
  const p = D.phase, names = { pre: 'Pre-market', open: p.inWindow ? 'Trade window open' : 'Market open', closed: 'Market closed' };
  const el = $('phase');
  el.textContent = names[p.phase]; el.className = 'pill ' + (p.inWindow ? 'go' : p.phase === 'pre' ? 'warn' : '');
  const mins = (m) => (m >= 1440 ? Math.floor(m / 1440) + 'd ' : '') + Math.floor((m % 1440) / 60) + 'h ' + String(m % 60).padStart(2, '0') + 'm';
  $('countdown').textContent = p.inWindow ? p.toWindowEnd + ' min left in the window' : p.toOpen != null ? 'opens in ' + mins(p.toOpen) : 'window over for today';
  stampLive();
  $('market').innerHTML = (D.market?.rows || []).map((r) => `<span class="mk ${r.dir > 0 ? 'mup' : r.dir < 0 ? 'mdown' : ''}"><b>${r.sym}</b>${r.spark ? sparkOf(r.spark, 56, 22) : ''}<span class="${r.chg >= 0 ? 'up' : 'down'}">${pct(r.chg)}</span><span class="mside">${r.dir > 0 ? 'above VWAP' : r.dir < 0 ? 'below VWAP' : 'mixed'}</span></span>`).join('');
  const s = D.settings;
  $('rulesline').textContent = `${s.phase}: risk $${s.phase === 'Funded' ? s.risk1 : s.risk2} a trade ($${s.risk2} in the evaluation, $${s.risk1} when funded) · stock stop ${s.atrMult} x ATR · window ${s.windowStart} to ${s.windowEnd} New York`;
  const errs = Object.entries(D.errors || {});
  $('errors').hidden = !errs.length;
  $('errors').textContent = errs.length ? 'Some data did not load: ' + errs.map(([k, v]) => k + ' (' + v + ')').join('; ') : '';
}
// the clocks: New York with seconds (the market's own time), and the time in Bern and in Dubai
const HOME = [['Bern', 'Europe/Zurich'], ['Dubai', 'Asia/Dubai']].map(([n, tz]) => [n, new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })]);
function clocks() {
  const d = new Date();
  $('nyclock').textContent = d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' NY';
  $('zones').textContent = HOME.map(([n, f]) => n + ' ' + f.format(d)).join(' · ');
}
clocks();
setInterval(clocks, 1000);

// The alert for a BUY signal: five seconds long, ten short beeps (two a second), so it is heard from across the room.
// One sound at a time: a second signal inside the five seconds does not start a second sound on top.
let toneUntil = 0;
function signalTone(hz = 880, seconds = 5) {
  if (Date.now() < toneUntil) return;
  toneUntil = Date.now() + seconds * 1000;
  try {
    const a = new AudioContext(), t0 = a.currentTime;
    for (let i = 0; i < seconds * 2; i++) {
      const o = a.createOscillator(), g = a.createGain(), t = t0 + i * 0.5;
      o.connect(g); g.connect(a.destination); o.frequency.value = i % 2 ? hz * 1.25 : hz;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.12, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
      o.start(t); o.stop(t + 0.4);
    }
    setTimeout(() => a.close().catch(() => {}), seconds * 1000 + 500);
  } catch { /* no sound available */ }
}
window.signalTone = signalTone;

// ---------------------------------------------------------------- pick cards
function ring(score) {
  const r = 30, c = 2 * Math.PI * r, col = score >= 75 ? css('--good') : score >= 60 ? css('--s1') : css('--s4');
  return `<svg class="ring" width="76" height="76" viewBox="0 0 76 76" role="img" aria-label="Scanner score ${score} of 100">
    <circle cx="38" cy="38" r="${r}" fill="none" stroke="${css('--mid')}" stroke-width="7"/>
    <circle cx="38" cy="38" r="${r}" fill="none" stroke="${col}" stroke-width="7" stroke-linecap="round" stroke-dasharray="${(c * score) / 100} ${c}" transform="rotate(-90 38 38)"/>
    <text x="38" y="42" text-anchor="middle">${score}</text><text class="lbl" x="38" y="54" text-anchor="middle">SCORE</text></svg>`;
}
const cond = (name, v, dir) => `<div class="cond ${v === dir ? 'on' : v === -dir ? 'off' : ''}"><span class="light">${v === dir ? '✓' : v === -dir ? '✗' : ''}</span><span class="cn">${name}</span><span class="cs">${v === dir ? 'yes' : v === -dir ? 'against' : 'not yet'}</span></div>`;

// name = the phase the size belongs to; sugg marks the one of the phase chosen in Settings
function sizeBox(risk, sugg, main, unit, lines, off, name) {
  return `<div class="size ${sugg ? 'sugg' : ''} ${off ? 'off' : ''}"><div class="risk"><span>${name ? name + ': r' : 'R'}isk $${risk}</span><span>${off || (sugg ? 'your phase: use this one' : '')}</span></div>
    <div class="n">${main} <small>${unit}</small></div>${lines.map((l) => `<div class="d">${l}</div>`).join('')}</div>`;
}

function card(mode) {
  const el = $('card-' + mode), c = current(mode), s = D.settings;
  const fm = D.firms[mode];
  const kind = `Options · calls or puts · ${esc(fm.name)} ${esc(fm.plan)} $${int(fm.account)} · ${esc(s.phase)}`;
  if (!c) { el.className = 'card pickcard'; el.innerHTML = `<div class="kind"><span>${kind}</span></div><div class="empty">${D.scan ? 'No stock passes the scanner right now. That is a valid answer: no trade today.' : 'Scanning…'}</div>`; return; }
  const t = c.ticket, picks = D[mode].filter((x) => x.ticket);
  el.className = 'card pickcard ' + (t.status || '');
  const tags = `${c.aziz ? '<span class="tag aziz" title="Passes every rule of the scanner (the gappers scan of Aziz\'s book)">Scanner ✓</span>' : ''}`;
  let h = `<div class="kind"><span>${kind}</span><span>${tags}</span></div>
    <div class="hero">${ring(c.score)}<div style="min-width:0">
      <div class="sym"><a href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(c.tv)}&interval=5" target="_blank" rel="noopener" title="Open the 5-minute chart in TradingView">${esc(c.sym)}</a></div>
      <div class="co">${esc(c.name)} · ${esc(c.sector || '')}</div></div><span class="grow"></span>${spark(D.charts[c.sym])}</div>
    <div class="facts"><span>Price <b>${pxLive(c.sym, t.close ?? c.price)}</b></span><span>Gap <b class="${c.gap >= 0 ? 'up' : 'down'}">${pct(c.gap)}</b></span>
      <span>Pre-market vol <b>${big(c.pmVol)}</b></span><span>Rel. volume <b>${c.relNow != null ? c.relNow.toFixed(1) + 'x' : 'after open'}</b></span>
      <span>Float <b>${big(c.float)}</b></span><span>ATR <b>${c.atr != null ? '$' + c.atr.toFixed(2) : 'n/a'}</b></span></div>
    <div class="cat">${c.cat ? `<span class="tag">${esc(c.cat.type)}</span>${esc(c.cat.title)}` : '<span class="tag">No catalyst found</span>Check the news yourself before trading it.'}</div>
    <div class="note">${esc(c.style)}${c.ethics ? ' · ' + esc(c.ethics) : ''}</div>
    <div class="rule t${c.tier === 1 ? 1 : 3}">${c.tier === 1 ? `Qualifies · risk $${t.risk ?? s.risk2} a trade (${phaseWord(s)}) on grade A or B · grade C: skip` : 'Does not qualify (needs the scanner ✓ and a score of 60+): no trade under your rules'}</div>`;

  if (t.status === 'nodata' || t.status === 'loading') {
    h += `<div class="status"><span>${esc(t.why || 'Loading candles…')}</span></div>`;
  } else {
    const off1 = c.tier === 3 ? 'not a qualifying pick' : '', off2 = off1;
    const dirName = t.dir > 0 ? 'CALLS (long)' : 'PUTS (short)';
    h += `<div class="status ${t.status}"><span>${esc(t.headline)}${t.live && t.since ? ' · since ' + nyTime(t.since) + ' NY' : ''}</span><span class="grade">${t.grade === '-' ? dirName : 'Grade ' + t.grade}</span></div>
      <div class="conds">${cond('EMA stack', t.checks.ema, t.dir)}${cond('VWAP', t.checks.vwap, t.dir)}${cond('RSI ' + (t.rsi ?? 0).toFixed(0), t.checks.rsi, t.dir)}${cond('Genesis', t.checks.genesis, t.dir)}</div>
      ${ladder(t)}`;
    if (t.opt?.ok) {
      const o = t.opt;
      h += `<div class="contract">Buy <b>${esc(c.sym)} ${esc(o.label)}</b> · ${o.dte.toFixed(0)} days left · bid ${o.bid.toFixed(2)} / ask ${o.ask.toFixed(2)} · delta ${o.delta.toFixed(2)} · IV ${o.iv.toFixed(0)}%${o.oi != null ? ' · OI ' + int(o.oi) : ''}</div>`;
      if (o.stale) h += `<div class="note">The option quotes are not usable right now (spread ${o.spreadPct.toFixed(0)}%). Contract counts appear when the market is open and the quotes are real.</div>`;
      else {
        const box = (risk, z, sugg, off, name) => sizeBox(risk, sugg, int(z.contracts), z.contracts === 1 ? 'contract' : 'contracts', [`costs $${int(z.cost)} (${o.ask.toFixed(2)} x 100 each)${z.capped ? ', cut to the account size' : ''}`, z.contracts ? `loses about $${int(z.risk)} at the stock's stop` : 'one contract already risks more than this'], off, name);
        h += `<div class="sizes">${box(s.risk2, o.size2, t.suggest === 2 && c.tier < 3, off2, 'Evaluation')}${box(s.risk1, o.size1, t.suggest === 1 && c.tier < 3, off1, 'Funded')}</div>
          <div class="note">Exit by the STOCK price: sell the option when ${esc(c.sym)} hits ${px(t.plan.stop)} (option near ${o.stopPremium.toFixed(2)}) or a target (option near ${o.tps.map((x) => x.premium.toFixed(2)).join(' / ')}). One contract loses about $${int(o.lossPer)} at the stop.</div>`;
      }
      if (o.flags.length) h += `<ul class="flags">${o.flags.map((f) => `<li>⚠ ${esc(f)}</li>`).join('')}</ul>`;
    } else h += `<div class="note">${esc(t.opt?.why || 'No option data.')}</div>`;
    const hs = t.history, h1 = hs?.targets?.['1'];
    if (hs?.n) h += `<div class="note">Goldorack on ${esc(c.sym)} since ${esc(t.historyFrom)}: ${hs.n} window signal${hs.n > 1 ? 's' : ''}, ${h1.win} reached 1R (${h1.winPct.toFixed(0)}%). Small sample, a hint only.</div>`;
  }
  if (picks.length > 1) h += `<div class="others"><span>Top ${picks.length}:</span>${picks.map((x) => `<button class="chip ${x.sym === c.sym ? 'on' : ''}" data-mode="${mode}" data-sym="${esc(x.sym)}">${esc(x.sym)} ${x.score}</button>`).join('')}</div>`;
  el.innerHTML = h;
}

// ---------------------------------------------------------------- chart
const EMA_COL = ['--s1', '--s3', '--s4', '--s7'];
function drawChart(c) {
  const cv = $('chart'), ch = c && D.charts[c.sym], t = c?.ticket;
  const w = cv.clientWidth, hgt = 420, dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = hgt * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, hgt);
  if (!ch) { g.fillStyle = css('--muted'); g.font = '14px system-ui'; g.fillText('No chart for this stock yet.', 16, 30); return; }
  const n = ch.t.length, padL = 8, padR = 62, padT = 10, volH = 50, padB = 22, plotH = hgt - padT - padB - volH;
  const lines = [];
  if (t?.plan) { lines.push(['Stop', t.plan.stop, css('--bear')]); t.plan.tps.forEach((x) => lines.push([x.r + 'R', x.price, css('--good')])); }
  const lv = t?.levels || {};
  [['PM high', lv.pmh], ['PM low', lv.pml], ['PD high', lv.pdh], ['PD low', lv.pdl], ['PD close', lv.pdc]].forEach(([k, v]) => { if (v != null) lines.push([k, v, css('--muted')]); });
  let lo = Math.min(...ch.l), hi = Math.max(...ch.h);
  const span = hi - lo || 1;
  for (const [, v] of lines.slice(0, 4)) { if (v > lo - span && v < hi + span) { lo = Math.min(lo, v); hi = Math.max(hi, v); } } // always show stop and targets
  const pad = (hi - lo) * 0.04; lo -= pad; hi += pad;
  const X = (i) => padL + ((i + 0.5) * (w - padL - padR)) / n, Y = (v) => padT + ((hi - v) / (hi - lo)) * plotH;
  const bw = Math.max(1, ((w - padL - padR) / n) * 0.7);
  g.font = '11px system-ui'; g.textBaseline = 'middle';
  // grid and price axis
  g.strokeStyle = css('--grid'); g.fillStyle = css('--muted'); g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5, y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.fillText(v >= 5 ? v.toFixed(2) : v.toFixed(3), w - padR + 6, y); }
  // trade window shading and day breaks
  g.fillStyle = 'rgba(184,134,11,.09)';
  for (let i = 0; i < n; i++) if (ch.win[i]) g.fillRect(X(i) - (w - padL - padR) / n / 2, padT, (w - padL - padR) / n, plotH);
  g.fillStyle = css('--muted'); g.textAlign = 'center';
  for (let i = 0; i < n; i++) {
    const d = new Date(ch.t[i] * 1000), prev = i ? new Date(ch.t[i - 1] * 1000) : null;
    if (prev && ch.t[i] - ch.t[i - 1] > 3600) { g.strokeStyle = css('--axis'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(X(i) - bw, padT); g.lineTo(X(i) - bw, hgt - padB); g.stroke(); g.setLineDash([]); }
    const brk = (j) => j > 0 && j < n && ch.t[j] - ch.t[j - 1] > 3600;
    const nearBreak = [-6, -5, -4, -3, -2, -1, 1, 2, 3, 4, 5, 6].some((o) => brk(i + o));
    if (brk(i) || (d.getUTCMinutes() === 0 && !nearBreak && i > 2)) g.fillText(nyTime(ch.t[i]), X(i), hgt - padB + 12);
  }
  g.textAlign = 'left';
  // volume
  const vmax = Math.max(...ch.v, 1);
  for (let i = 0; i < n; i++) { g.fillStyle = ch.c[i] >= ch.o[i] ? css('--bull') : css('--bear'); g.globalAlpha = 0.35; const vh = (ch.v[i] / vmax) * (volH - 6); g.fillRect(X(i) - bw / 2, hgt - padB - vh, bw, vh); }
  g.globalAlpha = 1;
  // level lines
  for (const [k, v, col] of lines) {
    if (v < lo || v > hi) continue;
    const y = Math.round(Y(v)) + 0.5;
    g.strokeStyle = col; g.setLineDash([5, 4]); g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; g.textAlign = 'right'; g.fillText(k, w - padR - 4, y - 7); g.textAlign = 'left';
  }
  // overlays
  const line = (arr, col, dash) => { g.strokeStyle = col; g.lineWidth = 1.4; g.setLineDash(dash || []); g.beginPath(); let on = false; arr.forEach((v, i) => { if (v == null) { on = false; return; } const x = X(i), y = Y(v); if (on) g.lineTo(x, y); else { g.moveTo(x, y); on = true; } }); g.stroke(); g.setLineDash([]); g.lineWidth = 1; };
  ch.ema.forEach((e, i) => line(e, css(EMA_COL[i])));
  line(ch.vwap, css('--ink'), [2, 3]);
  // candles
  for (let i = 0; i < n; i++) {
    const up = ch.c[i] >= ch.o[i]; g.strokeStyle = g.fillStyle = up ? css('--bull') : css('--bear');
    g.beginPath(); g.moveTo(Math.round(X(i)) + 0.5, Y(ch.h[i])); g.lineTo(Math.round(X(i)) + 0.5, Y(ch.l[i])); g.stroke();
    g.fillRect(X(i) - bw / 2, Math.min(Y(ch.o[i]), Y(ch.c[i])), bw, Math.max(1, Math.abs(Y(ch.o[i]) - Y(ch.c[i]))));
  }
  // signal arrows: a 4-of-4 that starts inside the window
  for (let i = 1; i < n; i++) {
    const b = ch.bias[i];
    if (!b || ch.bias[i - 1] === b || !ch.win[i]) continue;
    g.fillStyle = b > 0 ? css('--bull') : css('--bear'); const x = X(i), y = b > 0 ? Y(ch.l[i]) + 12 : Y(ch.h[i]) - 12;
    g.beginPath(); g.moveTo(x, y - b * 7); g.lineTo(x - 6, y + b * 4); g.lineTo(x + 6, y + b * 4); g.closePath(); g.fill();
  }
}

function detail() {
  const c = current(focus), t = c?.ticket;
  // the stocks with a ticket (top picks and the ones you clicked in the scanner): choose which one the tab shows
  $('focus').innerHTML = D.option.filter((x) => x.ticket).map((x) => `<button class="${c && x.sym === c.sym ? 'on' : ''}" data-mode="option" data-sym="${esc(x.sym)}">${esc(x.sym)} ${x.score}</button>`).join('');
  $('chartTitle').textContent = c ? `${c.sym} · 5-minute candles, regular session (New York time)` : '';
  $('legend').innerHTML = c ? ['EMA 9', 'EMA 20', 'EMA 50', 'EMA 200'].map((k, i) => `<span><i style="background:${css(EMA_COL[i])}"></i>${k}</span>`).join('') + `<span><i style="background:${css('--ink')}"></i>VWAP</span><span>▲▼ signal</span><span style="color:${css('--gold')}">▮ trade window</span>` : '';
  drawChart(c);
  const lv = t?.levels;
  $('levels').innerHTML = lv ? [['VWAP', lv.vwap], ['Pre-market high', lv.pmh], ['Pre-market low', lv.pml], ['High of day', lv.hod], ['Low of day', lv.lod], ['Opening 5 min', lv.orh != null ? null : undefined], ['Prior day high', lv.pdh], ['Prior day low', lv.pdl], ['Prior close', lv.pdc]]
    .map(([k, v]) => (k === 'Opening 5 min' ? (lv.orh != null ? `<span>${k} <b>${px(lv.orl)} to ${px(lv.orh)}</b></span>` : '') : v != null ? `<span>${k} <b>${px(v)}</b></span>` : '')).join('') : '';
  $('checklist').innerHTML = (t?.checklist || []).map((k) => `<li><span class="mark ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}">${k.ok === true ? '✓' : k.ok === false ? '✗' : '?'}</span><span>${esc(k.label)}<span class="nt">${esc(k.note || '')}</span></span></li>`).join('') || '<li class="muted">Nothing to check yet.</li>';
  $('news').innerHTML = (c?.news || []).slice(0, 6).map((n) => `<li>${n.type ? `<span class="tag">${esc(n.type)}</span>` : ''}<a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="muted small">${new Date(n.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></li>`).join('') || '<li class="muted">No headline in the last four days.</li>';
}

// ---------------------------------------------------------------- scanner and record
function scanner() {
  for (const mode of ['option']) {
    $('bars-' + mode).innerHTML = D[mode].map((c) => `<button class="bar ${c.gap < 0 ? 'down' : ''} ${current(mode)?.sym === c.sym ? 'on' : ''}" data-mode="${mode}" data-sym="${esc(c.sym)}" title="${esc(c.name)}: click to analyse">
      <span class="s">${esc(c.sym)}</span><span class="track ${c.tier === 3 ? 'dim' : ''}"><span class="fill" style="width:${c.score}%"></span><span class="in">${c.score} · ${c.tier === 1 ? 'qualifies' : 'no trade'}${c.cat ? ' · ' + esc(c.cat.type) : ''}</span></span><span class="g ${c.gap >= 0 ? 'up' : 'down'}">${pct(c.gap)}</span></button>`).join('') || '<div class="empty">Nothing passes today.</div>';
  }
  $('scaninfo').textContent = D.scan ? (D.scan.live ? 'TradingView screener, real time through your TradingView app · refreshed every minute' : 'TradingView screener, about 15 minutes delayed' + (D.scan.desk && D.scan.desk.error ? ' (TradingView app not reachable: open it for real time)' : '')) + ' · option quotes stay about 15 minutes late · bar length = score out of 100' : '';
  const row = (c) => `<tr><td><b>${esc(c.sym)}</b></td><td>${c.score}</td><td>${px(c.price)}</td><td class="${c.gap >= 0 ? 'up' : 'down'}">${pct(c.gap)}</td><td>${big(c.pmVol)}</td><td>${big(c.avgVol)}</td><td>${c.relNow != null ? c.relNow.toFixed(1) + 'x' : ''}</td><td>${big(c.float)}</td><td>$${big(c.mcap)}</td><td>${c.atr != null ? c.atr.toFixed(2) : ''}</td><td>${c.rot != null ? c.rot.toFixed(2) : ''}</td><td class="l">${esc(c.cat?.type || '')}</td><td class="l">${c.checks.filter((k) => k.ok === false).map((k) => esc(k.book + ': ' + k.label)).join('; ') || 'passes all'}</td></tr>`;
  $('table').innerHTML = `<table><thead><tr><th>Stock</th><th>Score</th><th>Price</th><th>Gap</th><th>Pre-mkt vol</th><th>Avg vol</th><th>Rel vol</th><th>Float</th><th>Mkt cap</th><th>ATR $</th><th>Float rotation</th><th class="l">Catalyst</th><th class="l">Rules it fails</th></tr></thead><tbody>${D.option.map((c) => row(c)).join('')}</tbody></table>`;
}

function record() {
  const st = D.stats, tile = (k, v, d) => `<div class="card tile"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  const wr = (s, tg) => (s?.n ? s[tg].pct.toFixed(0) + '%' : 'n/a');
  $('stats').innerHTML = tile('Closed signals', st.total, `${st.a.n} of them grade A`)
    + D.targets.map((tg) => tile(`Grade A win rate at ${tg}R`, wr(st.a, tg), st.a.n ? `${st.a[tg].win} of ${st.a.n} · total ${st.a[tg].totalR.toFixed(1)}R` : 'no grade A signal recorded yet')).join('');
  $('recent').innerHTML = st.recent.length ? `<table><thead><tr><th>Stock</th><th class="l">When (NY)</th><th class="l">Side</th><th class="l">Grade</th><th>Entry</th><th>Stop</th>${D.targets.map((tg) => `<th>${tg}R</th>`).join('')}</tr></thead><tbody>${st.recent.map((r) => `<tr><td><b>${esc(r.sym)}</b></td><td class="l">${esc(r.d)} ${nyTime(r.t)}</td><td class="l ${r.dir > 0 ? 'up' : 'down'}">${r.dir > 0 ? 'long' : 'short'}</td><td class="l">${esc(r.grade)}</td><td>${px(r.entry)}</td><td>${px(r.stop)}</td>${D.targets.map((tg) => `<td>${r.live ? 'open' : r.res[tg] >= tg - 1e-9 ? 'won' : r.res[tg] <= -1 + 1e-9 ? 'lost' : r.res[tg].toFixed(1) + 'R'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="muted">Signals are written here as they happen during the trade window.</p>';
}

// ---------------------------------------------------------------- alerts
function alertCheck() {
  for (const mode of ['option']) for (const c of D[mode]) {
    const t = c.ticket; if (!t || t.status !== 'go') continue;
    const id = mode + c.sym + t.since; if (alerted.has(id)) continue; alerted.add(id);
    if (!alertsOn) continue;
    const msg = `${c.sym}: ${t.headline}, grade ${t.grade}.${t.opt?.ok ? ' ' + t.opt.label + '.' : ''} Stock entry ${px(t.plan.entry)}, stock stop ${px(t.plan.stop)}.`;
    signalTone(880);
    if (window.Notification?.permission === 'granted') new Notification('GoldorackOptions signal', { body: msg });
  }
}
function alertButton() { $('notify').textContent = alertsOn ? '🔔 Alerts on' : '🔕 Alerts off'; }
$('notify').onclick = async () => { alertsOn = !alertsOn; localStorage.setItem('gp.alerts', alertsOn ? '1' : '0'); if (alertsOn) signalTone(); /* lets you hear the five-second alert when you switch it on */ if (alertsOn && window.Notification && Notification.permission === 'default') await Notification.requestPermission(); alertButton(); };

// ---------------------------------------------------------------- settings
const FIELDS = [
  ['risk2', 'Risk per trade in the EVALUATION, $'], ['risk1', 'Risk per trade when FUNDED, $'],
  ['atrMult', 'Stop distance on the stock, in 5-minute ATRs'],
  ['windowStart', 'Trade window starts (New York)'], ['windowEnd', 'Trade window ends (New York)'],
  ['optMinPrice', 'Option list: lowest stock price, $'], ['optDelta', 'Option delta to aim for'],
  ['optMinDte', 'Option: fewest days to expiry'], ['optMaxDte', 'Option: most days to expiry'],
];
$('openSettings').onclick = () => {
  const s = D.settings;
  $('settingsFields').innerHTML = firmSelects() + FIELDS.map(([k, label]) => `<label>${label}<input name="${k}" value="${esc(s[k])}" ${typeof s[k] === 'number' ? 'inputmode="decimal"' : ''}></label>`).join('')
    + `<label class="chk"><input type="checkbox" name="ethicalScreen" ${s.ethicalScreen ? 'checked' : ''}> Flag banks, alcohol, tobacco, gambling and weapons makers (ethical screen)</label>`;
  firmSelectsWire();
  $('settings').showModal();
};
$('settings').addEventListener('close', async () => {
  if ($('settings').returnValue !== 'save') return;
  const f = new FormData($('settingsForm')), body = { ethicalScreen: f.get('ethicalScreen') === 'on' };
  for (const [k] of FIELDS) body[k] = f.get(k);
  for (const k of ['optionFirm', 'optionPlan', 'accountOption', 'phase']) body[k] = f.get(k);
  await load('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
});

// ---------------------------------------------------------------- wiring
function render() { header(); card('option'); detail(); scanner(); record(); journal(); accounts(); if (typeof levelsTab === 'function') levelsTab(); if (typeof levelBreakTab === 'function') levelBreakTab(); alertCheck(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sym][data-mode]'); if (b) return choose(b.dataset.mode, b.dataset.sym);
});
$('refresh').onclick = async () => { $('refresh').disabled = true; await load('/api/refresh', { method: 'POST' }); $('refresh').disabled = false; };
$('theme').onclick = () => { const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'; document.documentElement.dataset.theme = dark ? 'light' : 'dark'; localStorage.setItem('gp.theme', document.documentElement.dataset.theme); if (D) render(); };
if (localStorage.getItem('gp.theme')) document.documentElement.dataset.theme = localStorage.getItem('gp.theme');
window.addEventListener('resize', () => { if (D) { detail(); if (typeof levelsTab === 'function') levelsTab(); if (typeof levelBreakTab === 'function') levelBreakTab(); } });
alertButton();
load();
listen();
setInterval(() => load(), 15000);
setInterval(() => { if (D) stampLive(); }, 5000); // the REAL TIME tag must fall away by itself when the server goes quiet
