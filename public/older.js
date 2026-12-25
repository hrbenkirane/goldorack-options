// The older setups (Goldorack 4 of 4, Level Break, the levels): kept to look at, no longer the plan. As options they lost money in
// the test (public/evidence.json, "methods"), so they ring no alarm. Drawn only when one of these pages is open.
// ---------------------------------------------------------------- pick cards
function scoreRing(score) {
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
    <div class="hero">${scoreRing(c.score)}<div style="min-width:0">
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
function goldChart(c) {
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
  goldChart(c);
  const lv = t?.levels;
  $('levels').innerHTML = lv ? [['VWAP', lv.vwap], ['Pre-market high', lv.pmh], ['Pre-market low', lv.pml], ['High of day', lv.hod], ['Low of day', lv.lod], ['Opening 5 min', lv.orh != null ? null : undefined], ['Prior day high', lv.pdh], ['Prior day low', lv.pdl], ['Prior close', lv.pdc]]
    .map(([k, v]) => (k === 'Opening 5 min' ? (lv.orh != null ? `<span>${k} <b>${px(lv.orl)} to ${px(lv.orh)}</b></span>` : '') : v != null ? `<span>${k} <b>${px(v)}</b></span>` : '')).join('') : '';
  $('checklist').innerHTML = (t?.checklist || []).map((k) => `<li><span class="mark ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}">${k.ok === true ? '✓' : k.ok === false ? '✗' : '?'}</span><span>${esc(k.label)}<span class="nt">${esc(k.note || '')}</span></span></li>`).join('') || '<li class="muted">Nothing to check yet.</li>';
  $('news').innerHTML = (c?.news || []).slice(0, 6).map((n) => `<li>${n.type ? `<span class="tag">${esc(n.type)}</span>` : ''}<a href="${esc(n.link)}" target="_blank" rel="noopener">${esc(n.title)}</a> <span class="muted small">${new Date(n.t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></li>`).join('') || '<li class="muted">No headline in the last four days.</li>';
}

const CHIP = { go: ['go', 'BUY now'], wait: ['wait', 'Waiting'], closed: ['off', 'Market closed'], skip: ['warn', 'Signal: skip'], late: ['warn', 'Too late'], over: ['off', 'Window over'], nodata: ['off', 'No candles'], loading: ['wait', 'Loading'] };
const SETUPS = [
  { key: 'gold', view: 'goldorack', method: 'Goldorack', name: '4 of 4', when: () => `${D.settings.windowStart}–${D.settings.windowEnd}` },
  { key: 'lb', view: 'levelbreak', method: 'Level Break', name: 'First close beyond', when: () => '09:45–10:30' },
];
const LBCHIP = { go: 'go', in: 'late', done: 'over', over: 'over', wait: 'wait', pre: 'wait', closed: 'closed' };
function cellOf(c, s) {
  if (s.key === 'lb') {
    const L = D.lb?.[c.sym]; if (!L) return { st: 'loading', note: '' };
    if (!L.ok) return { st: 'nodata', note: L.why || '' };
    const tr = L.trade, side = (d) => (d > 0 ? 'calls' : 'puts');
    const text = L.state === 'go' ? (tr.dir > 0 ? 'BUY CALLS now' : 'BUY PUTS now') : L.state === 'in' ? `${tr.dir > 0 ? 'Calls' : 'Puts'} since ${tr.at}` : L.state === 'done' ? `${tr.dir > 0 ? 'Calls' : 'Puts'} at ${tr.at}` : L.state === 'over' ? 'Over for today' : L.state === 'pre' ? 'Before the bell' : null;
    const best = tr ? tr.res[2] : null;
    const note = L.state === 'go' ? 'first close beyond the level' : L.state === 'in' ? 'do not chase' : L.state === 'done' ? (best >= 2 - 1e-9 ? 'reached 2R' : best <= -1 + 1e-9 ? 'stopped out' : (best >= 0 ? '+' : '') + best.toFixed(1) + 'R at 15:45')
      : L.state === 'over' ? (L.event ? `break ${L.event.dir > 0 ? 'up' : 'down'}: not traded` : 'no break in the window') : `${side(1)} > ${bMoney(L.up)} · ${side(-1)} < ${bMoney(L.dn)}`;
    return { st: LBCHIP[L.state] || 'wait', text, note, plan: tr };
  }
  const t = c.ticket; if (!t) return { st: 'loading', note: '' };
  if (s.key === 'gold') {
    const text = t.status === 'go' ? (t.dir > 0 ? 'BUY CALLS now' : 'BUY PUTS now') : null;
    return { st: t.status, text, note: t.status === 'go' ? `grade ${t.grade}` : t.status === 'wait' && D.phase.phase === 'open' ? `${t.count} of 4 ${t.dir > 0 ? 'long' : 'short'}` : t.status === 'nodata' ? (t.why || '') : '', plan: t.plan };
  }
  return { st: 'loading', note: '' };
}
const bMoney = (x) => (x == null ? '' : '$' + (x >= 100 ? x.toFixed(2) : x.toFixed(x < 10 ? 3 : 2)));
function board() {
  const el = $('board'); if (!el || !D) return;
  const picks = (D.option || []).filter((c) => c.pick), goes = Object.fromEntries(SETUPS.map((s) => [s.view, 0]));
  if (!picks.length) el.innerHTML = `<div class="empty">${D.scan ? 'No stock passes the scanner right now: no trade. The scanner looks again every two minutes.' : 'Scanning…'}</div>`;
  else {
    const head = `<tr><th>Stock</th>${SETUPS.map((s) => `<th><span class="bm bm-${s.view}">${s.method}</span><div>${s.name}</div><div class="muted small">${s.when()} NY</div></th>`).join('')}<th>Side</th><th>Contract</th><th>Size (${esc(D.settings.phase.toLowerCase())})</th><th>Levels</th></tr>`;
    const rows = picks.map((c) => {
      const t = c.ticket, o = t?.opt, funded = D.settings.phase === 'Funded';
      const tag = c.tier === 1 ? '<span class="rule t1">qualifies</span>' : '<span class="rule t3">does not qualify</span>';
      const cells = SETUPS.map((s) => {
        const k = cellOf(c, s), [cls, text] = CHIP[k.st] || ['off', k.st];
        if (k.st === 'go') goes[s.view]++;
        const plan = k.st === 'go' && k.plan ? `<div class="bplan">stock ${bMoney(k.plan.entry)} · stop ${bMoney(k.plan.stop)}</div>` : '';
        return `<td><button class="bcell ${cls}" data-go="${s.view}" data-gosym="${esc(c.sym)}" title="Open ${s.method} for ${esc(c.sym)}"><b>${esc(k.text || text)}</b>${k.note ? `<span>${esc(k.note)}</span>` : ''}${plan}</button></td>`;
      }).join('');
      const side = !t || !t.dir ? '' : t.dir > 0 ? '<b class="up">calls</b>' : '<b class="down">puts</b>';
      const z = o?.ok ? (funded ? o.size1 : o.size2) : null;
      const con = !o ? '' : !o.ok ? `<span class="muted small">${esc(o.why || '')}</span>` : `<b>${esc(o.label)}</b><div class="muted small">ask ${o.ask.toFixed(2)} · delta ${o.delta.toFixed(2)} · spread ${o.spreadPct.toFixed(0)}%</div>`;
      const size = c.tier === 3 ? '<span class="muted small">no trade</span>' : !z ? '' : o.stale ? '<span class="muted small">quotes not usable now</span>' : `<b>${z.contracts}</b> contract${z.contracts === 1 ? '' : 's'}<div class="muted small">risk $${t.risk} · costs $${int(z.cost)}</div>`;
      const L = D.levels?.[c.sym], lv = L?.ok ? `<button class="bcell ${L.side ? 'wait' : 'off'}" data-go="levels" data-gosym="${esc(c.sym)}" title="Open the levels of ${esc(c.sym)}"><b>${L.side > 0 ? 'Calls side' : L.side < 0 ? 'Puts side' : 'No side'}</b><span>${esc(L.where[0])} · ${esc(L.where[1].replace('yesterday\'s ', ''))}</span></button>` : '';
      return `<tr><th scope="row"><div class="bsym">${esc(c.sym)}</div><div class="muted small">${c.gap > 0 ? '+' : ''}${c.gap.toFixed(1)}% · ${bMoney(c.price)} · score ${c.score}</div>${tag}</th>${cells}<td>${side}</td><td>${con}</td><td>${size}</td><td>${lv}</td></tr>`;
    }).join('');
    el.innerHTML = `<div class="tablewrap"><table class="board"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
  }
}
const oldNote = () => { document.querySelectorAll('.oldnote').forEach((el) => { const M = window.EVID?.methods, g = M?.find((m) => m.name === 'Goldorack'), l = M?.find((m) => m.name === 'Level Break'); el.innerHTML = `<b>Not the plan any more.</b> ${M ? `Counted as options on QQQ, SPY and IWM since 2014, after costs, Goldorack made ${rNum(g.calls.two)}R a call and ${rNum(g.puts.two)}R a put at 1:2, Level Break ${rNum(l.calls.two)}R and ${rNum(l.puts.two)}R.` : ''} These pages stay for looking only. They ring no alarm.`; }); };
Object.assign(PAGES, { board: [oldNote, board], goldorack: [oldNote, () => card('option'), detail, record], levelbreak: [oldNote, levelBreakTab], levels: [oldNote, levelsTab] });
