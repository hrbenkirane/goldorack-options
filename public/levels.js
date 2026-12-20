// The Levels tab: today's 5-minute candles of an option pick with VWAP, yesterday's Camarilla levels (H3 to H5, L3 to L5)
// and yesterday's volume profile (point of control, value area high and low). The numbers come from the server
// (lib/levels.js, in D.levels[symbol]); this file draws them. Loaded after ui2.js, before views.js.
let lvSym = localStorage.getItem('gp.lvsym') || '';
const LV_LINES = [ // [key in lv, label on the chart, colour variable]
  ['h5', 'H5', '--s3'], ['h4', 'H4', '--s3'], ['h3', 'H3', '--s3'], ['l3', 'L3', '--s4'], ['l4', 'L4', '--s4'], ['l5', 'L5', '--s4'],
  ['vah', 'VA high', '--s1'], ['poc', 'POC', '--muted'], ['val', 'VA low', '--s1'],
];

function levelsChart(L) {
  const cv = $('lvChart'), w = cv.clientWidth, hgt = 440, dpr = window.devicePixelRatio || 1;
  if (!w) return; // the tab is not open
  cv.width = w * dpr; cv.height = hgt * dpr;
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, hgt);
  g.font = '11px system-ui'; g.textBaseline = 'middle';
  if (!L?.ok) { g.fillStyle = css('--muted'); g.font = '14px system-ui'; g.fillText(L?.why || 'No chart for this stock yet.', 16, 30); return; }
  const ch = L.chart, lv = L.lv, m = ch.t.length, n = Math.max(m, 78), padL = 8, padR = 78, padT = 10, padB = 22, plotH = hgt - padT - padB;
  const lines = LV_LINES.map(([k, name, col]) => [name, lv[k], css(col)]).filter((x) => x[1] != null);
  let lo = Math.min(...ch.l), hi = Math.max(...ch.h);
  const span = hi - lo || 1;
  // a level is drawn when it is within one day-range of today's candles; further away it is only in the table
  for (const [, v] of lines) if (v > lo - span && v < hi + span) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
  const X = (k) => padL + ((k + 0.5) * (w - padL - padR)) / n, Y = (v) => padT + ((hi - v) / (hi - lo)) * plotH, bw = Math.max(1, ((w - padL - padR) / n) * 0.7);
  // yesterday's value area as a band
  if (lv.vah > lo && lv.val < hi) { g.fillStyle = 'rgba(184,134,11,.10)'; const y1 = Y(Math.min(hi, lv.vah)), y2 = Y(Math.max(lo, lv.val)); g.fillRect(padL, y1, w - padL - padR, y2 - y1); }
  g.strokeStyle = css('--grid'); g.fillStyle = css('--muted'); g.lineWidth = 1;
  for (let k = 0; k <= 5; k++) { const v = lo + ((hi - lo) * k) / 5, y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.fillText(v >= 5 ? v.toFixed(2) : v.toFixed(3), w - padR + 6, y); }
  g.textAlign = 'center';
  ch.t.forEach((t, k) => { if (new Date(t * 1000).getUTCMinutes() === 0 || k === 0) g.fillText(nyTime(t), X(k), hgt - padB + 12); });
  g.textAlign = 'left';
  let hidden = 0, lastY = -99, shift = 0; // labels of levels that sit close together step to the left instead of overlapping
  for (const [name, v, col] of [...lines].sort((p, q) => q[1] - p[1])) {
    if (v < lo || v > hi) { hidden++; continue; }
    const y = Math.round(Y(v)) + 0.5;
    shift = y - lastY < 12 ? shift + 52 : 0; lastY = y;
    g.strokeStyle = col; g.setLineDash(name === 'POC' ? [2, 3] : [6, 4]); g.beginPath(); g.moveTo(padL, y); g.lineTo(w - padR, y); g.stroke(); g.setLineDash([]);
    g.fillStyle = col; g.textAlign = 'right'; g.fillText(name, w - padR - 4 - shift, y - 7); g.textAlign = 'left';
  }
  // VWAP
  g.strokeStyle = css('--ink'); g.lineWidth = 2.2; g.beginPath();
  ch.vwap.forEach((v, k) => { if (k) g.lineTo(X(k), Y(v)); else g.moveTo(X(k), Y(v)); }); g.stroke(); g.lineWidth = 1;
  // candles
  for (let k = 0; k < m; k++) {
    const up = ch.c[k] >= ch.o[k]; g.strokeStyle = g.fillStyle = up ? css('--bull') : css('--bear');
    g.beginPath(); g.moveTo(Math.round(X(k)) + 0.5, Y(ch.h[k])); g.lineTo(Math.round(X(k)) + 0.5, Y(ch.l[k])); g.stroke();
    g.fillRect(X(k) - bw / 2, Math.min(Y(ch.o[k]), Y(ch.c[k])), bw, Math.max(1, Math.abs(Y(ch.o[k]) - Y(ch.c[k]))));
  }
  if (hidden) { g.fillStyle = css('--muted'); g.fillText(`${hidden} level${hidden === 1 ? ' is' : 's are'} far from today's range: see the table`, padL + 6, padT + 8); }
}

function levelsTab() {
  if (!$('lvChart') || !D) return;
  const picks = (D.option || []).filter((x) => x.ticket && D.levels?.[x.sym]);
  const c = picks.find((x) => x.sym === lvSym) || picks.find((x) => x.sym === sel.option) || picks[0], L = c ? D.levels[c.sym] : null;
  $('lvPick').innerHTML = picks.map((x) => `<button data-lvsym="${esc(x.sym)}" class="${c && x.sym === c.sym ? 'on' : ''}">${esc(x.sym)} ${x.score}</button>`).join('');
  if (!c) {
    $('lvSub').textContent = ''; $('lvChartTitle').textContent = ''; $('lvLegend').innerHTML = '';
    $('lvWhere').innerHTML = `<div class="empty">${D.scan ? 'No option pick right now: no trade.' : 'Scanning…'}</div>`; $('lvTable').innerHTML = '';
    levelsChart({ ok: false, why: 'No option pick right now.' }); return;
  }
  $('lvChartTitle').textContent = L.ok ? `${c.sym} · 5-minute candles of ${L.day}, regular session (New York time)` : c.sym;
  $('lvLegend').innerHTML = `<span><i style="background:${css('--ink')}"></i>VWAP</span><span><i style="background:${css('--s3')}"></i>Camarilla H3 H4 H5</span><span><i style="background:${css('--s4')}"></i>Camarilla L3 L4 L5</span><span><i style="background:${css('--s1')}"></i>value area</span><span><i style="background:${css('--muted')}"></i>point of control</span>`;
  levelsChart(L);
  if (!L.ok) { $('lvSub').textContent = ''; $('lvWhere').innerHTML = `<div class="empty">${esc(L.why)}</div>`; $('lvTable').innerHTML = ''; return; }
  $('lvSub').textContent = L.ahead ? `Before the bell: the candles are the last session's (${L.day}); the levels are the ones for today, worked out from that session.`
    : `Levels worked out from the regular session of ${L.from}, the day before the candles shown (${L.day}).${D.phase.phase === 'closed' ? ' The market is closed: this is the last session.' : ''}`;
  const t = c.ticket, plan = t?.plan, sp = plan?.stopPts, dir = t?.dir || 0, tgt = D.targets[D.targets.length - 1];
  const price = D.px?.[c.sym] ?? L.price;
  const sideCls = L.side > 0 ? 'go' : L.side < 0 ? 'late' : 'wait';
  $('lvWhere').innerHTML = `<div class="status ${sideCls}"><span>${esc(L.verdict)}</span><span class="grade">${L.side > 0 ? 'CALLS' : L.side < 0 ? 'PUTS' : 'WAIT'}</span></div>
    <ul class="checklist">${L.where.map((x) => `<li><span class="mark"></span><span>${esc(c.sym)} at <b>${pxLive(c.sym, L.price)}</b> is <b>${esc(x)}</b></span></li>`).join('')}</ul>
    ${sp ? `<div class="note">Goldorack ${dir > 0 ? 'calls' : 'puts'} plan on the stock: stop ${px(sp)} away (1R), last target ${tgt}R at ${px(plan.entry + dir * sp * tgt)}. "In the way" = a level between the price and that target.</div>` : ''}`;
  // the table: every level, how far it is, and whether it stands between the price and the target of the plan
  const rows = L.rows.map((r) => {
    const d = r.price - price, pc = (d / price) * 100, inR = sp ? d / sp : null;
    const way = sp && dir && dir * d > 0 && Math.abs(d) < sp * tgt && r.kind !== 'vwap';
    return `<tr class="${way ? 'lvway' : ''}"><td class="l"><b>${esc(r.name)}</b></td><td>${px(r.price)}</td><td class="${d >= 0 ? 'up' : 'down'}">${pc >= 0 ? '+' : ''}${pc.toFixed(2)}%</td><td>${inR == null ? '' : (inR >= 0 ? '+' : '') + inR.toFixed(1) + 'R'}</td><td class="l">${way ? `in the way of ${dir > 0 ? 'calls' : 'puts'}` : d > 0 ? 'above the price' : 'below the price'}</td></tr>`;
  });
  // the price itself, in its place among the levels
  const at = L.rows.findIndex((r) => r.price < price), me = `<tr class="lvnow"><td class="l"><b>${esc(c.sym)} now</b></td><td><b>${pxLive(c.sym, L.price)}</b></td><td></td><td></td><td class="l">the price</td></tr>`;
  rows.splice(at < 0 ? rows.length : at, 0, me);
  $('lvTable').innerHTML = `<table><thead><tr><th class="l">Level</th><th>Price</th><th>Away</th><th>In R</th><th class="l">Where</th></tr></thead><tbody>${rows.join('')}</tbody></table>`;
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-lvsym]'); if (!b) return;
  lvSym = b.dataset.lvsym; localStorage.setItem('gp.lvsym', lvSym); levelsTab();
});
