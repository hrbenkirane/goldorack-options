// The 5-minute candle chart of the page: candles of the session, VWAP, the break line (ch.line), level lines, the entry, and a
// crosshair with the numbers of the candle under the mouse. drawCandles(canvas, chart, { lines, marks, height, looks })
//   looks: [first, last] minutes of the day: the candles that close at a full or half hour in between get a soft band
//   lines: [[name, price, css colour, strong?], ...]   marks: [{ t: candle time, text }]
const chartState = new WeakMap();
function drawCandles(cv, ch, o = {}, hover = null) {
  const w = cv.clientWidth, H = o.height || 380, dpr = window.devicePixelRatio || 1;
  if (!w) return; // hidden page: drawn when it opens
  cv.width = w * dpr; cv.height = H * dpr; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, w, H);
  g.font = '12px system-ui'; g.textBaseline = 'middle';
  if (!ch || !ch.t?.length) { g.fillStyle = css('--muted'); g.font = '14px system-ui'; g.textAlign = 'center'; g.fillText(o.empty || 'No candles of today yet.', w / 2, H / 2); chartState.delete(cv); return; }
  let a = ch.t.length - 1; while (a > 0 && ch.t[a] - ch.t[a - 1] < 3600) a--; // the last session only
  const idx = []; for (let i = a; i < ch.t.length; i++) idx.push(i);
  const n = Math.max(idx.length, 24), L = 6, R = 66, T = 12, B = 24, V = 44, plotH = H - T - B - V, step = (w - L - R) / n;
  let lo = Math.min(...idx.map((i) => Math.min(ch.l[i], ch.line?.[i] ?? 1e9))), hi = Math.max(...idx.map((i) => ch.h[i])); const span = hi - lo || 1;
  const lines = (o.lines || []).filter((x) => x[1] != null);
  for (const [, v, , strong] of lines) if (v > lo - span * (strong ? 1.5 : 0.35) && v < hi + span * (strong ? 1.5 : 0.35)) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const pad = (hi - lo) * 0.05; lo -= pad; hi += pad;
  const X = (k) => L + (k + 0.5) * step, Y = (v) => T + ((hi - v) / (hi - lo)) * plotH, bw = Math.max(2, step * 0.66), p2 = (v) => (v >= 5 ? v.toFixed(2) : v.toFixed(3));
  g.lineWidth = 1; g.strokeStyle = css('--grid'); g.fillStyle = css('--muted'); g.textAlign = 'left';
  for (let k = 0; k <= 4; k++) { const v = lo + ((hi - lo) * k) / 4, y = Math.round(Y(v)) + 0.5; g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); g.fillText(p2(v), w - R + 8, y); }
  // the looks: only a candle that closes at a full or half hour counts
  if (o.looks) for (let k = 0; k < n; k++) { const [h, m] = nyTime(ch.t[a] + k * 300).split(':').map(Number), end = h * 60 + m + 5; if (end % 30 || end < o.looks[0] || end > o.looks[1]) continue; g.fillStyle = css('--goldsoft'); g.fillRect(X(k) - step / 2, T, step, plotH); }
  g.fillStyle = css('--muted'); g.textAlign = 'center';
  let lastX = -99; idx.forEach((i, k) => { const x = Math.max(20, X(k)); if ((new Date(ch.t[i] * 1000).getUTCMinutes() === 0 || k === 0) && x - lastX > 44) { g.fillText(nyTime(ch.t[i]), x, H - B + 13); lastX = x; } });
  const vm = Math.max(...idx.map((i) => ch.v[i]), 1);
  idx.forEach((i, k) => { g.globalAlpha = 0.3; g.fillStyle = ch.c[i] >= ch.o[i] ? css('--bull') : css('--bear'); const vh = (ch.v[i] / vm) * (V - 8); g.fillRect(X(k) - bw / 2, H - B - vh, bw, vh); }); g.globalAlpha = 1;
  // level lines, labels moved apart so that they never overlap
  const lab = lines.filter(([, v]) => v >= lo && v <= hi).map(([name, v, col, strong]) => ({ name, y: Y(v), ly: Y(v), col, strong })).sort((p, q) => p.y - q.y);
  for (let k = 1; k < lab.length; k++) if (lab[k].ly - lab[k - 1].ly < 15) lab[k].ly = lab[k - 1].ly + 15;
  for (let k = lab.length - 1, cap = T + plotH - 6; k >= 0; k--) { if (lab[k].ly > cap) lab[k].ly = cap; cap = lab[k].ly - 15; } // keep the labels inside the plot
  for (const m of lab) { const y = Math.round(m.y) + 0.5; g.strokeStyle = m.col; g.lineWidth = m.strong ? 2 : 1; g.setLineDash(m.strong ? [] : [5, 4]); g.beginPath(); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); } g.setLineDash([]); g.lineWidth = 1;
  const path = (arr, col, wd) => { g.strokeStyle = col; g.lineWidth = wd; g.beginPath(); let on = false; idx.forEach((i, k) => { const v = arr?.[i]; if (v == null) { on = false; return; } if (on) g.lineTo(X(k), Y(v)); else { g.moveTo(X(k), Y(v)); on = true; } }); g.stroke(); g.lineWidth = 1; };
  g.save(); g.beginPath(); g.rect(L, T, w - L - R, plotH); g.clip(); // a line outside the price range must not run into the volume
  path(ch.vwap, css('--ink'), 2); g.setLineDash([7, 4]); path(ch.line, css('--s4'), 2.4); g.setLineDash([]); g.restore();
  idx.forEach((i, k) => { const up = ch.c[i] >= ch.o[i]; g.strokeStyle = g.fillStyle = up ? css('--bull') : css('--bear');
    g.beginPath(); g.moveTo(Math.round(X(k)) + 0.5, Y(ch.h[i])); g.lineTo(Math.round(X(k)) + 0.5, Y(ch.l[i])); g.stroke();
    g.fillRect(X(k) - bw / 2, Math.min(Y(ch.o[i]), Y(ch.c[i])), bw, Math.max(1.5, Math.abs(Y(ch.o[i]) - Y(ch.c[i])))); });
  for (const m of lab) { g.font = (m.strong ? '700 ' : '') + '12px system-ui'; const tw = g.measureText(m.name).width; g.fillStyle = css('--surface'); g.globalAlpha = 0.86; g.fillRect(w - R - tw - 12, m.ly - 8, tw + 10, 16); g.globalAlpha = 1; g.fillStyle = m.strong ? m.col : css('--ink-2'); g.textAlign = 'right'; g.fillText(m.name, w - R - 7, m.ly); }
  g.textAlign = 'center'; g.font = '700 12px system-ui';
  for (const m of o.marks || []) { const k = idx.findIndex((i) => ch.t[i] === m.t); if (k < 0) continue; const y = Y(ch.h[idx[k]]) - 8; g.fillStyle = css('--accent'); g.beginPath(); g.moveTo(X(k), y); g.lineTo(X(k) - 7, y - 11); g.lineTo(X(k) + 7, y - 11); g.fill(); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = css('--surface'); g.strokeText(m.text || 'BUY PUT', Math.max(34, X(k)), y - 20); g.fillText(m.text || 'BUY PUT', Math.max(34, X(k)), y - 20); }
  if (hover != null && idx[hover] != null) { const x = Math.round(X(hover)) + 0.5, y = Math.round(Y(ch.c[idx[hover]])) + 0.5; g.strokeStyle = css('--axis'); g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, T); g.lineTo(x, H - B); g.moveTo(L, y); g.lineTo(w - R, y); g.stroke(); g.setLineDash([]); }
  chartState.set(cv, { ch, o, idx, L, step, p2 });
  if (!cv.dataset.hov) {
    cv.dataset.hov = '1';
    cv.addEventListener('mousemove', (e) => { const s = chartState.get(cv); if (!s) return; const k = Math.min(s.idx.length - 1, Math.max(0, Math.floor((e.offsetX - s.L) / s.step))), i = s.idx[k], c = s.ch; drawCandles(cv, c, s.o, k); showTip(`<b>${nyTime(c.t[i])} New York</b><br>Open ${s.p2(c.o[i])} · High ${s.p2(c.h[i])}<br>Low ${s.p2(c.l[i])} · Close ${s.p2(c.c[i])}<br>Volume ${big(c.v[i])}${c.vwap?.[i] != null ? ` · VWAP ${s.p2(c.vwap[i])}` : ''}${c.line?.[i] != null ? `<br>Break line ${s.p2(c.line[i])}` : ''}`, e.clientX, e.clientY); });
    cv.addEventListener('mouseleave', () => { const s = chartState.get(cv); if (s) drawCandles(cv, s.ch, s.o); hideTip(); });
  }
}
// ---- one tooltip for the whole page: any element with data-tip, by mouse or by keyboard
function showTip(html, x, y) { const t = $('tip'); t.innerHTML = html; t.hidden = false; const w = t.offsetWidth, h = t.offsetHeight; t.style.left = Math.min(innerWidth - w - 8, Math.max(8, x + 14)) + 'px'; t.style.top = (y + h + 22 > innerHeight ? y - h - 12 : y + 16) + 'px'; }
function hideTip() { $('tip').hidden = true; }
document.addEventListener('mousemove', (e) => { const el = e.target.closest?.('[data-tip]'); if (el) showTip(esc(el.dataset.tip).replace(/\|/g, '<br>'), e.clientX, e.clientY); else if (e.target.tagName !== 'CANVAS') hideTip(); });
document.addEventListener('focusin', (e) => { const el = e.target.closest?.('[data-tip]'); if (el && el.matches(':focus-visible')) { const r = el.getBoundingClientRect(); showTip(esc(el.dataset.tip).replace(/\|/g, '<br>'), r.left, r.bottom); } });
document.addEventListener('focusout', hideTip);
