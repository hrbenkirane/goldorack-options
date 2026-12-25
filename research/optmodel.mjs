// A bought option as a trade: in at the ask, out at the bid, priced with Black-Scholes in trading time, from the quotes of quotes.json.
//   R of the option = its profit or loss / the planned loss (from the ask to the bid at the stock's stop).
import fs from 'node:fs'; const Q = JSON.parse(fs.readFileSync(new URL('./cache/quotes.json', import.meta.url)));
const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
export const inv = (p) => { let a = -4, b = 4; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (cdf(m) < p) a = m; else b = m; } return (a + b) / 2; };
const call = (S, K, q) => { if (q < 1e-6) return Math.max(0, S - K); const a = Math.log(S / K) / q + q / 2; return S * cdf(a) - K * cdf(a - q); };
// sessions from the quotes (close of 24 December) to an expiry: 25 December and 1 January are holidays
const HOL = new Set(['2026-12-25', '2027-01-01', '2027-01-18']), sess = (ms) => { let n = 0; for (let t = Date.UTC(2026, 11, 25); t <= ms; t += 864e5) { const d = new Date(t), k = d.toISOString().slice(0, 10); if (d.getUTCDay() % 6 && !HOL.has(k)) n++; } return n; };
const T0 = fs.statSync(new URL('./cache/quotes.json', import.meta.url)).mtimeMs;
// per name: for `days` = [lo, hi] sessions to expiry and a delta -> volatility per session, spread in % of the price
export function leg(sym, lo, hi, delta) { const L = []; for (const e of Q[sym]?.X || []) { const n = sess(T0 + e.dte * 864e5); if (n < lo || n > hi) continue; for (const [t, D, k, b, a, iv] of e.q) if (Math.abs(D - delta) < 0.01) L.push({ n, vs: iv * Math.sqrt(e.dte / 365 / n), sp: (a - b) / ((a + b) / 2) }); } if (!L.length) return null; const med = (f) => { const z = L.map(f).sort((x, y) => x - y); return z[z.length >> 1]; }; return { n: med((x) => x.n), vs: med((x) => x.vs), sp: med((x) => x.sp) }; }
// S stock price, stop % and result r (in R of the stock), minutes held, minute of the day of the entry
export function bsLeg(L, S, stopPct, r, mins, hm, delta, volK = 1, spK = 1) {
  const vs = L.vs * volK, left = L.n - 1 + 0.75 * (960 - hm) / 390, q0 = vs * Math.sqrt(left), z = inv(delta), K = Math.exp(-(z * q0 - q0 * q0 / 2)), m0 = call(1, K, q0), half = m0 * L.sp * spK / 2, st = stopPct / 100;
  const ask = m0 + half, atStop = Math.max(0.0001, call(1 - st, K, q0) - half), loss = ask - atStop, q1 = vs * Math.sqrt(Math.max(0.01, left - 0.75 * mins / 390)), exit = Math.max(0.0001, call(1 + r * st, K, q1) - half);
  return { r: (exit - ask) / loss, prem: ask, loss, cost: (2 * half) / loss };
}
