// Bounce Break: the put setup on the index funds (QQQ, SPY, IWM). The only one of 31 entry rules that stayed positive after option
// costs in 2021-2026 AND in the years kept aside for the exam, 2014-2020 (research/final.mjs, public/evidence.json).
//
// The idea: the market is weak, bounced yesterday, and today the bounce breaks.
//   before the bell   1) yesterday closed UP   2) yesterday's close is still BELOW its 20-day average           -> grade A
//                     (or instead of 2: yesterday's range was 0.9 x the usual range or more                     -> grade B, the weaker version)
//   from 10:00 New York, looked at only on the candle that closes at each full and half hour, until 15:00:
//                     3) the close is below the BREAK LINE and   4) below VWAP                                  -> buy a put
// Break line = the lower of today's open and yesterday's close, minus 1.2 x the normal move. The normal move is how far the price
// was from its open at this minute of the day, on average over the last 14 days.
// Stop (on the fund's price) = VWAP or the break line + 2 ATR, whichever is lower, plus a quarter ATR; at least 0.75 ATR away.
// Target 1:1 or 1:2 on the option's price. Flat ten minutes before the closing bell. One trade a day over all three funds.
import { closeOf } from './calendar.js';

export const BB = { band: 1.2, look: 14, avg: 20, wide: 0.9, from: 600, step: 30, atr: 14 };
// sp = the usual bid-ask spread of a one-day put, as a part of its price (quotes of 24 December 2026)
export const FUNDS = [
  { sym: 'QQQ', tv: 'NASDAQ:QQQ', name: 'Nasdaq 100', sp: 0.019, vol: '^VXN' },
  { sym: 'SPY', tv: 'AMEX:SPY', name: 'S&P 500', sp: 0.019, vol: null },
  { sym: 'IWM', tv: 'AMEX:IWM', name: 'Russell 2000', sp: 0.036, vol: '^RVX' },
];
export const FEE = 0.013; // $ per share for buying and selling one contract (0.65 a side): my assumption, the firm publishes none

// ---- the option model: a put priced on trading time. A session carries 70% of a day's movement, the night 30%.
const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
export const daysLeft = (dte, hm, close = 960) => Math.max(1e-6, dte + 0.7 * Math.max(0, close - hm) / 390);
export function put(S, K, q) { const a = (Math.log(S / K) + q * q / 2) / q, b = a - q; return { price: Math.max(0, K * cdf(-b) - S * cdf(-a)), delta: cdf(a) - 1 }; }
export const strikeFor = (S, q, delta = 0.55) => { let lo = S * 0.8, hi = S * 1.25; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (-put(S, m, q).delta < delta) lo = m; else hi = m; } return (lo + hi) / 2; };
// the day's volatility as the index options price it: VIX9D of yesterday's close, scaled to the fund with VXN or RVX
export const dayVol = ({ vix9d, vix, own }) => (vix9d && vix ? (0.836 * vix9d * ((own || vix) / vix)) / 100 / Math.sqrt(252) : null);

const RTH = (b) => b.hm >= 570 && b.hm < (closeOf(b.d) ?? 960); // on a short day the candles after 13:00 are after-hours
export function sessionsOf(bars) { const S = []; for (const b of bars) { if (!RTH(b)) continue; let s = S.at(-1); if (!s || s.d !== b.d) S.push((s = { d: b.d, b: [], h: -1e9, l: 1e9 })); s.b.push(b); s.h = Math.max(s.h, b.h); s.l = Math.min(s.l, b.l); s.c = b.c; } return S; }

// S = sessions (sessionsOf), q = index of the day to judge. The day's bars may be missing (before the bell) or unfinished.
export function dayPlan(S, q) {
  if (q < BB.avg + 1) return null;
  const y = S[q - 1], y2 = S[q - 2], back = S.slice(q - BB.avg, q), avg20 = back.reduce((a, s) => a + s.c, 0) / BB.avg, adr = back.reduce((a, s) => a + s.h - s.l, 0) / BB.avg;
  const up = (y.c / y2.c - 1) * 100, below = y.c < avg20, range = (y.h - y.l) / adr, grade = up > 0 ? (below ? 'A' : range >= BB.wide ? 'B' : null) : null;
  const move = Array.from({ length: 78 }, (_, k) => { let s = 0, n = 0; for (let z = q - BB.look; z < q; z++) { const b = S[z].b; if (b[k]) { s += Math.abs(b[k].c / b[0].o - 1); n++; } } return n ? s / n : null; });
  return { yday: y.d, yclose: y.c, yhigh: y.h, ylow: y.l, avg20, adr, up, below, range, grade, move };
}

// The state of one fund. raw = lib/setup.js candles(); time = "now" in seconds; today = New York date of the session to judge.
export function bounce(raw, today, { time = raw?.time, hm = 0, vol = null, sp = 0.02 } = {}) {
  const bars = (raw?.bars || []).filter((b) => RTH(b)), closed = bars.filter((b) => b.t + 300 <= time), S = sessionsOf(closed);
  const at = S.findIndex((s) => s.d === today), q = at >= 0 ? at : S.length, P = dayPlan(S, q);
  if (!P) return { ok: false, why: 'Not enough candles yet to know the last 20 days.' };
  const D = at >= 0 ? S[at].b : [], close = closeOf(today) ?? 960, last = close - 60, flat = close - 10, O = D[0]?.o ?? null, base = O == null ? null : Math.min(O, P.yclose);
  // ATR over all regular candles, like in the test
  let atr = null, pc = null; const A = new Map(); for (const s of S) for (const b of s.b) { const tr = pc == null ? b.h - b.l : Math.max(b.h, pc) - Math.min(b.l, pc); atr = atr == null ? tr : (atr * (BB.atr - 1) + tr) / BB.atr; pc = b.c; A.set(b.t, atr); }
  const line = O == null ? null : P.move.map((m) => (m == null ? null : base - BB.band * O * m));
  let pv = 0, vv = 0; const vwap = D.map((b) => { pv += ((b.h + b.l + b.c) / 3) * b.v; vv += b.v; return vv ? pv / vv : b.c; });
  const stopOf = (k) => { const b = D[k], a = A.get(b.t), sv = Math.min(vwap[k], line[k] + 2 * a) + 0.25 * a; return b.c + Math.max(sv - b.c, 0.75 * a); };
  const looks = []; let trade = null;
  for (let k = 0; k < D.length; k++) { const b = D[k], t = b.hm + 5; if (t < BB.from || t > last || t % BB.step) continue; const hit = b.c < line[k] && b.c < vwap[k]; looks.push({ hm: t, price: b.c, line: line[k], vwap: vwap[k], hit }); if (hit && P.grade && !trade) { const stop = stopOf(k); trade = { t: b.t, hm: t, d: today, entry: b.c, stop, stopPts: stop - b.c, atr: A.get(b.t), k }; } }
  if (trade) trade.res = vol ? follow(D, trade, vol, sp, flat) : null;
  const n = D.length - 1, now = n >= 0 ? { hm: D[n].hm + 5, price: D[n].c, vwap: vwap[n], line: line[n], stop: stopOf(n), atr: A.get(D[n].t) } : null;
  const nextLook = trade || !P.grade ? null : Array.from({ length: 11 }, (_, i) => BB.from + i * BB.step).find((t) => t > hm && t <= last) ?? null;
  const kNext = nextLook == null ? null : (nextLook - 575) / 5;
  return { ok: true, d: today, plan: { ...P, move: undefined }, open: O, base, close, last, flat, vol, sp, looks, trade, now, nextLook, nextLine: line && kNext != null ? line[kNext] : null,
    chart: { t: D.map((b) => b.t), o: D.map((b) => b.o), h: D.map((b) => b.h), l: D.map((b) => b.l), c: D.map((b) => b.c), v: D.map((b) => b.v), vwap, line, t0: D[0]?.t ?? null } };
}

// What the bought put made after the entry, counted on the option's own price: bought at the ask, sold at the bid, fees taken off,
// out at the stop of the fund, at 1:1, at 1:2, or ten minutes before the bell. If the stop and a target fall in one candle, the stop counts.
export function follow(D, tr, vol, sp, flat, dte = 1) {
  const close = flat + 10, q0 = vol * Math.sqrt(daysLeft(dte, tr.hm, close)), K = strikeFor(tr.entry, q0), m0 = put(tr.entry, K, q0).price, half = (m0 * sp) / 2, ask = m0 + half + FEE;
  const bid = (p, hm) => Math.max(0, put(p, K, vol * Math.sqrt(daysLeft(dte, hm, close))).price - half), loss = ask - bid(tr.stop, tr.hm), out = {};
  const val = (p, hm) => (bid(p, hm) - ask) / loss;
  let open = true, lastR = 0; const T = [1, 2];
  for (let j = tr.k + 1; j < D.length && open; j++) { const b = D[j], hm = b.hm + 5;
    if (b.h >= tr.stop) { for (const g of T) out[g] ??= { r: val(tr.stop, hm), hm, how: 'stop' }; open = false; break; }
    for (const g of T) if (!out[g] && val(b.l, hm) >= g) out[g] = { r: g, hm, how: 'target' };
    lastR = val(b.c, hm);
    if (hm >= flat) { for (const g of T) out[g] ??= { r: lastR, hm, how: 'time' }; open = false; }
  }
  return { r1: out[1] || null, r2: out[2] || null, now: lastR, live: open && !out[2] };
}
