import fs from 'node:fs'; import { bsLeg } from './optmodel.mjs';
const here = (f) => new URL(f, import.meta.url), J = (f) => JSON.parse(fs.readFileSync(here(f)));
export const STR = ['lb', 'gold', 'orb15', 'orb30', 'orb60', 'pdh', 'pmh', 'hod', 'pull', 'abcd', 'reclaim', 'sweep', 'vwapx', 'first', 'noon'], TG = [1, 1.5, 2, 3, 99];
export const COLS = ['sym', 'd', 'hm', 'dir', 'st', 'px', 'gap', 'rvol', 'rs', 'spyV', 'spyD', 'mom20', 'sma20', 'sma50', 'vwapA', 'pdh', 'vah', 'h3', 'pmh', 'hod', 'ema', 'e50', 'e200', 'atrD', 'used', 'nth', 'hv', 'spO', ...TG.flatMap((t) => ['o' + t, 'om' + t]), 'spA', ...TG.flatMap((t) => ['a' + t, 'am' + t])];
export const X = Object.fromEntries(COLS.map((c, i) => [c, i])); export const U = J('./cache/uni.json'), ETF = new Set(U.map((u, i) => (u.etf ? i : -1)).filter((i) => i >= 0));
export const SPLIT = '2026-07-01';
export function rows(tf, part = null) { let R = []; for (let p = 0; p < 8; p++) { if (part != null && p !== part) continue; R = R.concat(J(`./cache/rows_${tf}_${p}.json`)); } return R; }
// average, share of winners, and a t-value that counts days, not trades (many trades of one day are one event)
export function stat(L, v, w) { const n = L.length; if (!n) return { n: 0 }; const D = new Map(); let s = 0, h = 0; for (const r of L) { const x = v(r); s += x; if (w(r)) h++; const d = r[X.d]; const q = D.get(d) || [0, 0]; q[0] += x; q[1]++; D.set(d, q); } const m = s / n; let e = 0; for (const [a, b] of D.values()) e += (a - b * m) ** 2; return { n, avg: m, hit: h / n, t: m / (Math.sqrt(e) / n), days: D.size, sum: s }; }
export const fmt = (s) => s.n ? `n ${String(s.n).padStart(6)} ${String(Math.round(s.hit * 100)).padStart(3)}% ${(s.avg >= 0 ? '+' : '') + s.avg.toFixed(3)}R t ${s.t.toFixed(1).padStart(5)}` : 'n 0';
