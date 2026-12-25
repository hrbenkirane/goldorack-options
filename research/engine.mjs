// Every entry of twelve strategies, calls and puts, on the stock's own candles, with what was known at that moment and what came after.
//   node engine.mjs <m5|m15> <part> <parts>   -> cache/rows_<tf>_<part>.json
// One code path for both directions: for puts all prices are mirrored (x -> -x), so a put setup is exactly the mirror of the call setup.
import fs from 'node:fs'; import { ny } from '../lib/net.js'; import { goldorackSignals } from '../lib/setup.js';
const [tf, a, parts] = process.argv.slice(2), here = (f) => new URL(f, import.meta.url), J = (f) => JSON.parse(fs.readFileSync(here(f)));
const MIN = tf === 'm5' ? 5 : 15, FLAT = 950, TG = [1, 1.5, 2, 3, 99];
export const COLS = ['sym', 'd', 'hm', 'dir', 'st', 'px', 'gap', 'rvol', 'rs', 'spyV', 'spyD', 'mom20', 'sma20', 'sma50', 'vwapA', 'pdh', 'vah', 'h3', 'pmh', 'hod', 'ema', 'e50', 'e200', 'atrD', 'used', 'nth', 'hv', 'spO', ...TG.flatMap((t) => ['o' + t, 'om' + t]), 'spA', ...TG.flatMap((t) => ['a' + t, 'am' + t])];
const STR = ['lb', 'gold', 'orb15', 'orb30', 'orb60', 'pdh', 'pmh', 'hod', 'pull', 'abcd', 'reclaim', 'sweep', 'vwapx', 'first', 'noon'];
const emaA = (x, n) => { const k = 2 / (n + 1), o = new Float64Array(x.length); let e = x[0]; for (let i = 0; i < x.length; i++) { e = i ? x[i] * k + e * (1 - k) : x[0]; o[i] = e; } return o; };
function profile(B) { let hi = -1e9, lo = 1e9; for (const b of B) { hi = Math.max(hi, b.h); lo = Math.min(lo, b.l); } const N = 60, s = (hi - lo) / N || 0.01, r = new Float64Array(N); let tot = 0; for (const b of B) { const p = Math.max(0, Math.floor((b.l - lo) / s)), z = Math.min(N - 1, Math.floor((b.h - lo) / s)), v = b.v / (z - p + 1); for (let k = p; k <= z; k++) r[k] += v; tot += b.v; } let c = 0; for (let k = 1; k < N; k++) if (r[k] > r[c]) c = k; let p = c, z = c, sum = r[c]; while (sum < 0.7 * tot && (p > 0 || z < N - 1)) { const u = z < N - 1 ? r[z + 1] : -1, d = p > 0 ? r[p - 1] : -1; if (u >= d) { z++; sum += u; } else { p--; sum += d; } } return { vah: lo + (z + 1) * s, val: lo + p * s }; }
function load(sym) {
  const o = J(`./cache/c/${sym}.json`), B = []; for (const [t, op, h, l, c, v] of o[tf]) { const w = ny(t); if (w.hm >= 570 && w.hm < 960) B.push({ t, d: w.d, hm: w.hm, o: op, h, l, c, v: v || 0 }); }
  const pm = new Map(); for (const [t, , h, l] of o.x30) { const w = ny(t); if (w.hm >= 240 && w.hm < 570) { const p = pm.get(w.d) || [-1e9, 1e9]; p[0] = Math.max(p[0], h); p[1] = Math.min(p[1], l); pm.set(w.d, p); } }
  const D = o.d1.map(([t, op, h, l, c, v]) => ({ d: ny(t).d, o: op, h, l, c, v })), dm = new Map(); let atr = null;
  for (let i = 0; i < D.length; i++) { if (i >= 51) { const A = D.slice(i - 20, i).map((x) => x.c), m20 = A.reduce((x, y) => x + y) / 20, m50 = D.slice(i - 50, i).reduce((x, y) => x + y.c, 0) / 50, R = []; for (let k = i - 20; k < i; k++) R.push(Math.log(D[k].c / D[k - 1].c)); const mu = R.reduce((x, y) => x + y) / 20; dm.set(D[i].d, { pc: D[i - 1].c, mom20: (D[i - 1].c / D[i - 21].c - 1) * 100, m20, m50, atr, hv: Math.sqrt(R.reduce((x, y) => x + (y - mu) ** 2, 0) / 19 * 252) }); } if (i) { const tr = Math.max(D[i].h, D[i - 1].c) - Math.min(D[i].l, D[i - 1].c); atr = atr == null ? tr : (atr * 13 + tr) / 14; } }
  const days = []; for (let i = 0; i < B.length;) { let j = i; while (j < B.length && B[j].d === B[i].d) j++; days.push([i, j]); i = j; }
  return { B, pm, dm, days };
}
const spyL = load('SPY'), spy = new Map(); for (const [i, j] of spyL.days) { let pv = 0, vv = 0; for (let k = i; k < j; k++) { const b = spyL.B[k]; pv += (b.h + b.l + b.c) / 3 * b.v; vv += b.v; spy.set(b.t, [b.c - pv / vv, (b.c / spyL.B[i].o - 1) * 100]); } }
const U = J('./cache/uni.json').filter((u) => fs.existsSync(here(`./cache/c/${u.sym}.json`))), names = U.map((u) => u.sym), out = []; let nd = 0;
for (let ui = 0; ui < U.length; ui++) {
  if (ui % +parts !== +a) continue; const { B, pm, dm, days } = load(names[ui]); if (B.length < 1000) continue;
  const n = B.length, C = B.map((b) => b.c), E = [9, 20, 50, 200].map((k) => emaA(C, k)), atr = new Float64Array(n); for (let i = 0; i < n; i++) { const tr = i ? Math.max(B[i].h, B[i - 1].c) - Math.min(B[i].l, B[i - 1].c) : B[i].h - B[i].l; atr[i] = i < 14 ? (i ? (atr[i - 1] * i + tr) / (i + 1) : tr) : (atr[i - 1] * 13 + tr) / 14; }
  const G = new Map(); try { for (const g of goldorackSignals({ bars: B, time: B.at(-1).t + 9e4 }, { window: [570, 900] })) { const k = g.d + g.dir; if (g.hm + MIN >= 585 && g.hm + MIN <= 900 && !G.has(k)) G.set(k, g.t); } } catch (e) { if (ui < 2) console.log('gold', e.message); }
  const cum = new Map(); // minute -> last 10 cumulative volumes
  const per = 390 / MIN;
  for (let q = 1; q < days.length; q++) {
    const [i0, i1] = days[q], [y0, y1] = days[q - 1], len = i1 - i0, dd = B[i0].d, X = dm.get(dd); const cv = []; { let s = 0; for (let k = i0; k < i1; k++) { s += B[k].v; cv.push(s); } }
    const rv = (k) => { const L = cum.get(B[i0 + k].hm); return L && L.length >= 5 ? cv[k] / (L.reduce((x, y) => x + y) / L.length) : null; };
    const push = () => { for (let k = 0; k < len; k++) { const m = B[i0 + k].hm; if (!cum.has(m)) cum.set(m, []); const L = cum.get(m); L.push(cv[k]); if (L.length > 10) L.shift(); } };
    if (!X || !X.atr || B[i0].hm !== 570 || len < per * 0.5 || y1 - y0 < per * 0.5 || i0 < 210) { push(); continue; } nd++;
    const Y = B.slice(y0, y1), yh = Math.max(...Y.map((b) => b.h)), yl = Math.min(...Y.map((b) => b.l)), yc = Y.at(-1).c, vp = profile(Y), rg = (yh - yl) * 1.1 / 4, P = pm.get(dd), end = B[i1 - 1].hm + MIN, flat = Math.min(FLAT, end - 10);
    const vw = new Float64Array(len); { let pv = 0, vv = 0; for (let k = 0; k < len; k++) { const b = B[i0 + k]; pv += (b.h + b.l + b.c) / 3 * b.v; vv += b.v; vw[k] = vv ? pv / vv : b.c; } }
    for (const s of [1, -1]) {
      const O = [], H = [], L = [], K = [], V = [], AT = []; for (let k = 0; k < len; k++) { const b = B[i0 + k]; O.push(s * b.o); H.push(s > 0 ? b.h : -b.l); L.push(s > 0 ? b.l : -b.h); K.push(s * b.c); V.push(s * vw[k]); AT.push(atr[i0 + k]); }
      const PDH = s > 0 ? yh : -yl, PDL = s > 0 ? yl : -yh, VAH = s > 0 ? vp.vah : -vp.val, VAL = s > 0 ? vp.val : -vp.vah, H3 = s * yc + rg, PMH = P ? (s > 0 ? P[0] : -P[1]) : null, e = E.map((x) => (k) => s * x[i0 + k]);
      const done = new Set(), hits = []; let hod = H[0], hodK = 0, lod = L[0], lodK = 0; const or = [15, 30, 60].map((m) => { const c = Math.round(m / MIN); return c >= 1 ? { c, h: Math.max(...H.slice(0, c)), l: Math.min(...L.slice(0, c)) } : null; });
      const gt = G.get(dd + s);
      for (let k = 0; k < len; k++) {
        const t = B[i0 + k].hm + MIN, c = K[k], p = k ? K[k - 1] : null, at = AT[k]; if (t > 900) break;
        const go = (st, stop) => { if (done.has(st)) return; done.add(st); hits.push([st, k, Math.min(stop, c - 0.5 * at)]); }, up = c > V[k], first = k === 0;
        if (first && t >= 575) { const r = H[0] - L[0]; if (MIN === 15 && c > O[0] && c > L[0] + 0.75 * r && r > 0) go('first', L[0]); }
        if (MIN === 5 && k === 2) { const h = Math.max(H[0], H[1], H[2]), l = Math.min(L[0], L[1], L[2]); if (c > O[0] && c > l + 0.75 * (h - l)) go('first', l); }
        if (t >= 585 && !first) {
          const lb = Math.max(VAH, H3); if (c > lb && p <= lb && up) go('lb', Math.min(L[k], lb) - 0.25 * at);
          [['orb15', 0], ['orb30', 1], ['orb60', 2]].forEach(([nm, x]) => { const r = or[x]; if (k >= r.c && c > r.h && up) go(nm, (r.h + r.l) / 2); });
          if (c > PDH && p <= PDH && up) go('pdh', Math.min(L[k], PDH) - 0.5 * at);
          if (PMH != null && c > PMH && p <= PMH && up) go('pmh', Math.min(L[k], PMH) - 0.5 * at);
          if (k - hodK >= Math.round(45 / MIN) && c > hod && up) go('hod', Math.min(...L.slice(Math.max(0, k - Math.round(30 / MIN)), k + 1)));
          if (k >= 4 && e[0](k) > e[1](k) && up && c > H[k - 1] && c > O[k]) { let dip = false, lo = 1e9; for (let j = k - 3; j <= k; j++) { if (L[j] <= Math.max(V[j], e[1](j)) + 0.25 * AT[j]) dip = true; lo = Math.min(lo, L[j]); } if (dip) go('pull', lo - 0.1 * at); }
          if (!done.has('abcd') && k - hodK >= 2 && c < hod && c > O[k] && c > H[k - 1] && up) { let A = 1e9; for (let j = 0; j < hodK; j++) A = Math.min(A, L[j]); const run = hod - A; let cl = 1e9; for (let j = hodK + 1; j <= k; j++) cl = Math.min(cl, L[j]); const back = (hod - cl) / run; if (run >= 3 * at && back >= 0.24 && back <= 0.62) go('abcd', cl - 0.05 * at); }
          if (O[0] < VAL && p < VAL && c > VAL && up) go('reclaim', Math.min(...L.slice(Math.max(0, k - 3), k + 1)) - 0.1 * at);
          if (lod < PDL && k - lodK <= 4 && p <= PDL && c > PDL) go('sweep', lod - 0.1 * at);
          { let below = 0; for (let j = k - 1; j >= 0 && K[j] < V[j]; j--) below++; if (below >= Math.round(30 / MIN) && up) go('vwapx', Math.min(...L.slice(Math.max(0, k - 4), k + 1)) - 0.1 * at); }
          if (t === 630 && up && c > or[1].h && c > lod + 0.8 * (hod - lod)) go('noon', V[k] - 0.25 * at);
          if (gt != null && B[i0 + k].t === gt) go('gold', c - 2 * at);
        }
        if (H[k] > hod) { hod = H[k]; hodK = k; } if (L[k] < lod) { lod = L[k]; lodK = k; }
      }
      for (const [st, k, stop] of hits) {
        const c = K[k], at = AT[k], S = spy.get(B[i0 + k].t), out1 = (sp) => { const o = []; for (const tg of TG) { let r = null, m = 0; for (let j = k + 1; j < len; j++) { m = (j - k) * MIN; if (L[j] <= c - sp) { r = -1; break; } if (H[j] >= c + tg * sp) { r = tg; break; } if (B[i0 + j].hm + MIN >= flat) { r = (K[j] - c) / sp; break; } } if (r == null) { const j = len - 1; r = (K[j] - c) / sp; m = (j - k) * MIN; } o.push(+r.toFixed(3), m); } return o; };
        const spO = c - stop, spA = 2 * at; if (!(spO > 0) || !(spA > 0) || k >= len - 2) continue; const px = Math.abs(c), hodB = Math.max(...H.slice(0, k + 1)), day0 = O[0];
        out.push([ui, dd, B[i0 + k].hm + MIN, s, STR.indexOf(st), +px.toFixed(3), +(s * (B[i0].o / X.pc - 1) * 100).toFixed(2), rv(k) == null ? null : +rv(k).toFixed(2), S ? +(s * ((B[i0 + k].c / B[i0].o - 1) * 100 - S[1])).toFixed(2) : null, S ? (s * S[0] > 0 ? 1 : 0) : null, S ? +(s * S[1]).toFixed(2) : null, +(s * X.mom20).toFixed(1), s * (X.pc - X.m20) > 0 ? 1 : 0, s * (X.pc - X.m50) > 0 ? 1 : 0, +((c - V[k]) / at).toFixed(2), c > PDH ? 1 : 0, c > VAH ? 1 : 0, c > H3 ? 1 : 0, PMH == null ? null : c > PMH ? 1 : 0, c >= hodB - 0.1 * at ? 1 : 0, e[0](k) > e[1](k) ? 1 : 0, c > e[2](k) ? 1 : 0, c > e[3](k) ? 1 : 0, +(X.atr / px * 100).toFixed(2), +((c - day0) / X.atr).toFixed(2), hits.filter((h) => h[1] < k).length, +X.hv.toFixed(3), +(spO / px * 100).toFixed(3), ...out1(spO), +(spA / px * 100).toFixed(3), ...out1(spA)]);
      }
    }
    push();
  }
}
fs.writeFileSync(here(`./cache/rows_${tf}_${a}.json`), JSON.stringify(out)); console.log(tf, a, nd, 'stock-days', out.length, 'entries');
