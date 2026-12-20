// The "A+" setup: a Goldorack signal or an Aziz ABCD entry (buys only) that also passes a set of checks found on the
// 60 days of the comparison (research/): the stop is 1 to 4% of the price, the price is above VWAP, above yesterday's
// value area high (volume profile) and above yesterday's Camarilla H3, and SPY is above its own VWAP.
// Two more checks belong to the stock and are applied where the scanner's verdict is known: a ✓ and a gap under 30%.
// Own exit: half at 0.75R, stop of the rest to the entry price, rest at 2R or at the close.
const RTH = (b) => b.hm >= 570 && b.hm < 960;
export const APLUS = { stopMin: 1, stopMax: 4, gapMax: 30, halfR: 0.75, restR: 2 };
export const aplusStock = (ctx) => (ctx?.tier ?? 3) < 3 && (ctx?.gap ?? 99) < APLUS.gapMax;

// volume profile of one session from 5-minute candles: each candle's volume spread evenly over its range, 60 rows
function profile(bars) {
  const hi = Math.max(...bars.map((b) => b.h)), lo = Math.min(...bars.map((b) => b.l)), N = 60, step = (hi - lo) / N || 0.01, rows = new Array(N).fill(0);
  for (const b of bars) {
    const a = Math.max(0, Math.floor((b.l - lo) / step)), z = Math.min(N - 1, Math.floor((b.h - lo) / step)), share = (b.v || 0) / (z - a + 1);
    for (let k = a; k <= z; k++) rows[k] += share;
  }
  const total = rows.reduce((x, y) => x + y, 0); if (!total) return null;
  let poc = 0; for (let k = 1; k < N; k++) if (rows[k] > rows[poc]) poc = k;
  let a = poc, z = poc, sum = rows[poc];
  while (sum < 0.7 * total && (a > 0 || z < N - 1)) { const up = z < N - 1 ? rows[z + 1] : -1, dn = a > 0 ? rows[a - 1] : -1; if (up >= dn) { z++; sum += up; } else { a--; sum += dn; } }
  return { poc: lo + (poc + 0.5) * step, vah: lo + (z + 1) * step, val: lo + a * step };
}
// Camarilla levels and the volume profile of one finished regular session (y = its 5-minute candles).
// H3/L3 = close ± range x 1.1 / 4, H4/L4 = close ± range x 1.1 / 2, H5 = high / low x close, L5 = close - (H5 - close).
export function sessionLevels(y) {
  const vp = y.length >= 30 ? profile(y) : null; if (!vp) return null;
  const H = Math.max(...y.map((b) => b.h)), L = Math.min(...y.map((b) => b.l)), C = y.at(-1).c, r = H - L, h5 = L > 0 ? (H / L) * C : null;
  return { h3: C + (r * 1.1) / 4, h4: C + (r * 1.1) / 2, h5, l3: C - (r * 1.1) / 4, l4: C - (r * 1.1) / 2, l5: h5 == null ? null : C - (h5 - C), yhigh: H, ylow: L, yclose: C, ...vp };
}
// day -> the levels known before that day opens (from the regular session of the day before)
export function dayLevels(raw) {
  const by = new Map(), out = new Map();
  for (const b of raw?.bars || []) if (RTH(b)) { if (!by.has(b.d)) by.set(b.d, []); by.get(b.d).push(b); }
  const days = [...by.keys()].sort();
  for (let i = 1; i < days.length; i++) {
    const lv = sessionLevels(by.get(days[i - 1])); if (lv) out.set(days[i], { from: days[i - 1], ...lv });
  }
  if (days.length) { const lv = sessionLevels(by.get(days.at(-1))); if (lv) out.set('next', { from: days.at(-1), ...lv }); }
  return out;
}
// candle time -> { c, vwap, o: the open of that day } of SPY in the regular session
export function spyMap(spy) {
  const m = new Map(); let pv = 0, vv = 0, d = null, o = null;
  for (const b of spy?.bars || []) { if (!RTH(b)) continue; if (b.d !== d) { d = b.d; pv = 0; vv = 0; o = b.o ?? null; } pv += ((b.h + b.l + b.c) / 3) * b.v; vv += b.v; m.set(b.t, { c: b.c, vwap: vv ? pv / vv : b.c, o }); }
  return m;
}
function sessionVwap(bars, i) { let pv = 0, vv = 0; for (let k = i; k >= 0 && bars[k].d === bars[i].d; k--) { pv += ((bars[k].h + bars[k].l + bars[k].c) / 3) * bars[k].v; vv += bars[k].v; } return vv ? pv / vv : bars[i].c; }

// the price checks of one candle: [{ id, ok, note }]
export function aplusChecks({ price, stopPts, vwap, lv, spy }) {
  const pct = (stopPts / price) * 100, f = (v) => '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3));
  return [
    { id: 'vwap', label: 'The price is above VWAP', ok: price > vwap, note: `VWAP ${f(vwap)}` },
    { id: 'spy', label: 'The market is with you: SPY is above its own VWAP', ok: spy ? spy.c > spy.vwap : null, note: spy ? `SPY ${spy.c.toFixed(2)}, its VWAP ${spy.vwap.toFixed(2)}` : 'no SPY candle yet' },
    { id: 'vah', label: 'The price is above yesterday\'s value area high (volume profile)', ok: lv ? price > lv.vah : null, note: lv ? `value area high ${f(lv.vah)}, point of control ${f(lv.poc)}` : 'no candles of the day before' },
    { id: 'h3', label: 'The price is above yesterday\'s Camarilla H3', ok: lv ? price > lv.h3 : null, note: lv ? `H3 ${f(lv.h3)}, H4 ${f(lv.h4)}` : 'no candles of the day before' },
    { id: 'stop', label: 'The stop is between 1% and 4% of the price', ok: pct >= APLUS.stopMin && pct <= APLUS.stopMax, note: `${f(stopPts)} a share = ${pct.toFixed(1)}%` },
  ];
}

// From the Goldorack and ABCD buys of a stock, the ones that pass the price checks, with the result of the own exit.
export function aplusSignals(raw, base, spy) {
  const bars = (raw?.bars || []).filter((b) => RTH(b) && b.t + 300 <= raw.time), at = new Map(bars.map((b, i) => [b.t, i]));
  const lv = dayLevels(raw), S = spy instanceof Map ? spy : spyMap(spy), out = [], seen = new Set();
  for (const s of base) {
    if (s.dir !== 1 || (s.strat !== 'goldorack' && s.strat !== 'abcd') || seen.has(s.t)) continue;
    const i = at.get(s.t); if (i == null) continue;
    const checks = aplusChecks({ price: s.entry, stopPts: s.stopPts, vwap: sessionVwap(bars, i), lv: lv.get(s.d), spy: S.get(s.t) });
    if (!checks.every((k) => k.ok === true)) continue;
    seen.add(s.t);
    const R = s.stopPts, px = s.entry, t1 = px + APLUS.halfR * R, t2 = px + APLUS.restR * R;
    let got = null, half = false, j = i + 1;
    for (; j < bars.length && bars[j].d === s.d; j++) {
      const b = bars[j];
      if (!half) { if (b.l <= s.stop) { got = -1; break; } if (b.h >= t1) { half = true; if (b.h >= t2) { got = (APLUS.halfR + APLUS.restR) / 2; break; } } }
      else { if (b.l <= px) { got = APLUS.halfR / 2; break; } if (b.h >= t2) { got = (APLUS.halfR + APLUS.restR) / 2; break; } }
    }
    let live = false;
    if (got == null) { const last = bars[j - 1], x = (last.c - px) / R; live = j >= bars.length && last.hm < 955; got = half ? APLUS.halfR / 2 + Math.max(0, Math.min(APLUS.restR, x)) / 2 : Math.max(-1, x); }
    out.push({ ...s, strat: 'aplus', via: s.strat, managed: got, live: live || s.live, widened: !!s.widened, t1 });
  }
  return out;
}
