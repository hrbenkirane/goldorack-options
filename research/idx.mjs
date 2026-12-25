// Five years of SPY, QQQ and IWM (through the ES, NQ and RTY contracts): every entry of 22 strategies, calls and puts, traded as a bought option.
//   node idx.mjs <ES|NQ|RTY> <0|1>   -> cache/idx_<root>_<half>.json
import fs from 'node:fs'; import { ny } from '../lib/net.js'; import { goldorackSignals } from '../lib/setup.js'; import { leg, inv } from './optmodel.mjs';
const here = (f) => new URL(f, import.meta.url), J = (f) => JSON.parse(fs.readFileSync(here(f)));
export const STR = ['lb', 'gold', 'orb5', 'orb15', 'orb30', 'orb60', 'pdh', 'pmh', 'onh', 'hod', 'pull', 'abcd', 'reclaim', 'sweep', 'vwapx', 'first', 'noon', 'noise', 'noise30', 'gapgo', 'gapfade', 'late', 'n08', 'n12', 'n15', 'nV', 'nA2', 'nA3', 'nO', 'nEvery', 'nSpan'];
export const LEGS = [['0 days d.55', 0, .55], ['1 day d.55', 1, .55], ['1 day d.45', 1, .45], ['4 days d.65', 4, .65]], TG = [1, 1.5, 2, 3, 99];
export const COLS = ['root', 'd', 't', 'hm', 'dir', 'st', 'px', 'stop', 'vix', 'dvix', 'gap', 'rvol', 'agree', 'agreeO', 'mom5', 'mom20', 'sma20', 'sma50', 'pdh', 'pdc', 'vah', 'h3', 'pmh', 'onh', 'hod', 'ema', 'e50', 'e200', 'used', 'vwapA', 'nr', 'dow', 'o30', 'first', 'mom1', 'tr10', ...LEGS.flatMap((_, l) => TG.map((t) => 'L' + l + 'T' + t)), ...TG.map((t) => 'm' + t), 'x1', 'x2'];
export const X = Object.fromEntries(COLS.map((c, i) => [c, i])), ROOT = { ES: 'SPY', NQ: 'QQQ', RTY: 'IWM' }, SPLIT = '2025-01-01';
const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
export const call = (S, K, q) => { if (q < 1e-5) return Math.max(0, S - K); const a = Math.log(S / K) / q + q / 2; return S * cdf(a) - K * cdf(a - q); };
const emaA = (x, n) => { const k = 2 / (n + 1), o = new Float64Array(x.length); let e = x[0]; for (let i = 0; i < x.length; i++) { e = i ? x[i] * k + e * (1 - k) : x[0]; o[i] = e; } return o; };
export function profile(B) { let hi = -1e9, lo = 1e9; for (const b of B) { hi = Math.max(hi, b.h); lo = Math.min(lo, b.l); } const N = 60, s = (hi - lo) / N || 0.01, r = new Float64Array(N); let tot = 0; for (const b of B) { const p = Math.max(0, Math.floor((b.l - lo) / s)), z = Math.min(N - 1, Math.floor((b.h - lo) / s)), v = b.v / (z - p + 1); for (let k = p; k <= z; k++) r[k] += v; tot += b.v; } let c = 0; for (let k = 1; k < N; k++) if (r[k] > r[c]) c = k; let p = c, z = c, sum = r[c]; while (sum < 0.7 * tot && (p > 0 || z < N - 1)) { const u = z < N - 1 ? r[z + 1] : -1, d = p > 0 ? r[p - 1] : -1; if (u >= d) { z++; sum += u; } else { p--; sum += d; } } return { vah: lo + (z + 1) * s, val: lo + p * s }; }
const OLD = process.env.OLD === '1', DIR = OLD ? 'old' : 'f'; // OLD=1: the exam years 2014-2020
const VOL = {}; for (const v of ['VIX', 'VIX9D', 'VXN', 'RVX']) { VOL[v] = new Map(J(`./cache/${DIR}/${v}.json`).map((b) => [ny(b[0]).d, b[4]])); }
const vdays = [...VOL.VIX.keys()].sort(); const prevV = new Map(vdays.map((d, i) => [d, i ? vdays[i - 1] : null]));
// volatility per session of a one-to-four day option, known before the open: yesterday's 9-day VIX, scaled to the index
export const volOf = (root, d) => { const p = prevV.get(d); if (!p) return null; const a = VOL.VIX9D.get(p) ?? VOL.VIX.get(p), b = VOL.VIX.get(p), c = root === 'NQ' ? VOL.VXN.get(p) : root === 'RTY' ? VOL.RVX.get(p) : b; return a && b && c ? { vs: 0.836 * a * (c / b) / 100 / Math.sqrt(252), vix: b, dvix: b - (VOL.VIX.get(prevV.get(p)) ?? b) } : null; };
const CODES = []; for (let y = OLD ? 2014 : 2021; y <= (OLD ? 2020 : 2027); y++) for (const [c, m] of [['H', 2], ['M', 5], ['U', 8], ['Z', 11]]) { if (y === 2027 && c !== 'H') continue; const f = new Date(Date.UTC(y, m, 1)), fr = 1 + ((5 - f.getUTCDay() + 7) % 7) + 14; CODES.push({ c: c + y, roll: new Date(Date.UTC(y, m, fr - 8)).toISOString().slice(0, 10) }); }
export function loadC(root, i) {
  const o = J(`./cache/${DIR}/${root}${CODES[i].c}.json`), B = []; for (const [t, op, h, l, c, v] of o.m5) { const w = ny(t); if (w.hm >= 570 && w.hm < 960) B.push({ t, d: w.d, hm: w.hm, o: op, h, l, c, v: v || 0 }); }
  const days = []; for (let a = 0; a < B.length;) { let b = a; while (b < B.length && B[b].d === B[a].d) b++; if (b - a >= 30) days.push({ d: B[a].d, a, b }); a = b; }
  const pm = new Map(), on = new Map(), add = (m, d, h, l) => { const p = m.get(d) || [-1e9, 1e9]; p[0] = Math.max(p[0], h); p[1] = Math.min(p[1], l); m.set(d, p); }; const dl = days.map((x) => x.d); let di = 0;
  for (const [t, , h, l] of o.x30) { const w = ny(t); if (w.hm >= 240 && w.hm < 570) add(pm, w.d, h, l); if (w.hm < 570) add(on, w.d, h, l); else if (w.hm >= 1080) { while (di < dl.length && dl[di] <= w.d) di++; if (di < dl.length) add(on, dl[di], h, l); } }
  return { B, days, pm, on, from: i ? CODES[i - 1].roll : OLD ? '2014-01-01' : '2021-03-11', to: CODES[i].roll };
}
if (process.argv[1]?.endsWith('idx.mjs')) {
  const [root, half] = process.argv.slice(2), rootI = Object.keys(ROOT).indexOf(root), out = []; const sym = ROOT[root], sp = leg(sym, 1, 3, .55).sp, sp4 = leg(sym, 4, 6, .65).sp; let nd = 0;
  for (let ci = 0; ci < CODES.length; ci++) {
    if ((CODES[ci].c.slice(1) >= (OLD ? '2018' : '2024')) !== (half === '1')) continue; let C0; try { C0 = loadC(root, ci); } catch { continue; } const { B, days, pm, on, from, to } = C0, n = B.length;
    const others = Object.keys(ROOT).filter((r) => r !== root).map((r) => { const m = new Map(); let o; try { o = loadC(r, ci); } catch { return m; } for (const { a, b } of o.days) { let pv = 0, vv = 0; for (let k = a; k < b; k++) { const x = o.B[k]; pv += (x.h + x.l + x.c) / 3 * x.v; vv += x.v; m.set(x.t, [x.c - pv / vv, x.c - o.B[a].o]); } } return m; });
    const C = B.map((b) => b.c), E = [9, 20, 50, 200].map((k) => emaA(C, k)), atr = new Float64Array(n); for (let i = 0; i < n; i++) { const tr = i ? Math.max(B[i].h, B[i - 1].c) - Math.min(B[i].l, B[i - 1].c) : B[i].h - B[i].l; atr[i] = i < 14 ? (i ? (atr[i - 1] * i + tr) / (i + 1) : tr) : (atr[i - 1] * 13 + tr) / 14; }
    const G = new Map(); for (const g of goldorackSignals({ bars: B, time: B.at(-1).t + 9e4 }, { window: [570, 900] })) { const k = g.d + g.dir; if (g.hm + 5 >= 585 && !G.has(k)) G.set(k, g.t); }
    const D = days.map(({ d, a, b }) => { let h = -1e9, l = 1e9, v = 0; for (let k = a; k < b; k++) { h = Math.max(h, B[k].h); l = Math.min(l, B[k].l); v += B[k].v; } return { d, o: B[a].o, h, l, c: B[b - 1].c, v }; });
    for (let q = 21; q < days.length; q++) {
      const { d, a: i0, b: i1 } = days[q]; if (d <= from || d > to) continue; const V0 = volOf(root, d); if (!V0) continue; nd++;
      const len = i1 - i0, Y = B.slice(days[q - 1].a, days[q - 1].b), y = D[q - 1], vp = profile(Y), rg = (y.h - y.l) * 1.1 / 4, P = pm.get(d), N = on.get(d), flat = Math.min(950, B[i1 - 1].hm + 5 - 10), back = D.slice(q - 20, q), adr = back.reduce((s, x) => s + x.h - x.l, 0) / 20, m20 = back.reduce((s, x) => s + x.c, 0) / 20, m50 = q >= 50 ? D.slice(q - 50, q).reduce((s, x) => s + x.c, 0) / 50 : m20, nr = (y.h - y.l) / adr;
      // the noise band: how far the price usually is from its open at this minute (average of 14 days)
      const nz = new Float64Array(len); for (let k = 0; k < len; k++) { let s = 0, c = 0; for (let z = q - 14; z < q; z++) { const x = days[z]; if (x.a + k < x.b) { s += Math.abs(B[x.a + k].c / B[x.a].o - 1); c++; } } nz[k] = c ? s / c : 9; }
      const cv = [], vw = new Float64Array(len); { let s = 0, pv = 0; for (let k = 0; k < len; k++) { const b = B[i0 + k]; s += b.v; pv += (b.h + b.l + b.c) / 3 * b.v; cv.push(s); vw[k] = s ? pv / s : b.c; } } const rv = (k) => { let s = 0, c = 0; for (let z = q - 10; z < q; z++) { const x = days[z]; let u = 0; for (let j = x.a; j <= Math.min(x.b - 1, x.a + k); j++) u += B[j].v; s += u; c++; } return s ? cv[k] / (s / c) : null; };
      for (const s of [1, -1]) {
        const O = [], H = [], L = [], K = [], V = [], AT = []; for (let k = 0; k < len; k++) { const b = B[i0 + k]; O.push(s * b.o); H.push(s > 0 ? b.h : -b.l); L.push(s > 0 ? b.l : -b.h); K.push(s * b.c); V.push(s * vw[k]); AT.push(atr[i0 + k]); }
        const PDH = s > 0 ? y.h : -y.l, PDL = s > 0 ? y.l : -y.h, PDC = s * y.c, VAH = s > 0 ? vp.vah : -vp.val, VAL = s > 0 ? vp.val : -vp.vah, H3 = PDC + rg, PMH = P ? (s > 0 ? P[0] : -P[1]) : null, ONH = N ? (s > 0 ? N[0] : -N[1]) : null, e = E.map((x) => (k) => s * x[i0 + k]);
        const done = new Set(), hits = []; let hod = H[0], hodK = 0, lod = L[0], lodK = 0; const or = [1, 3, 6, 12].map((c) => ({ c, h: Math.max(...H.slice(0, c)), l: Math.min(...L.slice(0, c)) })), gt = G.get(d + s), gap = (O[0] - PDC) / adr;
        for (let k = 0; k < len; k++) {
          const t = B[i0 + k].hm + 5, c = K[k], p = k ? K[k - 1] : null, at = AT[k]; if (t > 930) break; const go = (st, stop) => { if (done.has(st)) return; done.add(st); hits.push([st, k, Math.min(stop, c - 0.75 * at)]); }, up = c > V[k];
          if (k === 2) { const h = or[1].h, l = or[1].l; if (c > O[0] && c > l + 0.75 * (h - l)) go('first', l); }
          if (k === 5) { const h = or[2].h, l = or[2].l; if (gap > 0.15 && c > O[0] && up) go('gapgo', l); if (gap < -0.15 && c > O[0] && up) go('gapfade', l); }
          if (t >= 580 && k >= 1) {
            const lb = Math.max(VAH, H3); if (t >= 585 && c > lb && p <= lb && up) go('lb', Math.min(L[k], lb) - 0.25 * at);
            [['orb5', 0], ['orb15', 1], ['orb30', 2], ['orb60', 3]].forEach(([nm, x]) => { const r = or[x]; if (k >= r.c && c > r.h && up) go(nm, x === 0 ? r.l : (r.h + r.l) / 2); });
            if (c > PDH && p <= PDH && up) go('pdh', Math.min(L[k], PDH) - 0.5 * at); if (PMH != null && c > PMH && p <= PMH && up) go('pmh', Math.min(L[k], PMH) - 0.5 * at); if (ONH != null && c > ONH && p <= ONH && up) go('onh', Math.min(L[k], ONH) - 0.5 * at);
            if (k - hodK >= 9 && c > hod && up) go('hod', Math.min(...L.slice(Math.max(0, k - 6), k + 1)));
            if (k >= 6 && e[0](k) > e[1](k) && up && c > H[k - 1] && c > O[k]) { let dip = false, lo = 1e9; for (let j = k - 3; j <= k; j++) { if (L[j] <= Math.max(V[j], e[1](j)) + 0.25 * AT[j]) dip = true; lo = Math.min(lo, L[j]); } if (dip) go('pull', lo - 0.1 * at); }
            if (!done.has('abcd') && k - hodK >= 2 && c < hod && c > O[k] && c > H[k - 1] && up) { let A = 1e9; for (let j = 0; j < hodK; j++) A = Math.min(A, L[j]); const run = hod - A; let cl = 1e9; for (let j = hodK + 1; j <= k; j++) cl = Math.min(cl, L[j]); const bk = (hod - cl) / run; if (run >= 3 * at && bk >= 0.24 && bk <= 0.62) go('abcd', cl - 0.05 * at); }
            if (O[0] < VAL && p < VAL && c > VAL && up) go('reclaim', Math.min(...L.slice(Math.max(0, k - 3), k + 1)) - 0.1 * at);
            if (lod < PDL && k - lodK <= 6 && p <= PDL && c > PDL) go('sweep', lod - 0.1 * at);
            { let bl = 0; for (let j = k - 1; j >= 0 && K[j] < V[j]; j--) bl++; if (bl >= 6 && up) go('vwapx', Math.min(...L.slice(Math.max(0, k - 4), k + 1)) - 0.1 * at); }
            if (t === 630 && up && c > or[2].h && c > lod + 0.8 * (hod - lod)) go('noon', V[k] - 0.25 * at);
            const band = Math.max(O[0], PDC) + Math.abs(O[0]) * nz[k]; if (t >= 600 && c > band && up) { go('noise', Math.max(V[k], band - 2 * at) - 0.25 * at); if (t % 30 === 0) go('noise30', Math.max(V[k], band - 2 * at) - 0.25 * at); }
            const top0 = Math.max(O[0], PDC), hh = t % 30 === 0 && t >= 600; if (hh && up) { for (const [nm, m] of [['n08', .8], ['n12', 1.2], ['n15', 1.5]]) { const bb = top0 + m * Math.abs(O[0]) * nz[k]; if (c > bb) go(nm, Math.max(V[k], bb - 2 * at) - 0.25 * at); } if (c > band) { go('nV', V[k]); go('nA2', c - 2 * at); go('nA3', c - 3 * at); go('nO', Math.max(V[k], band) - 0.25 * at); if (t <= 660) go('nSpan', c - 0.4 * nz[len - 1] * Math.abs(O[0])); } } if (t >= 600 && t % 15 === 0 && up && c > band) go('nEvery', Math.max(V[k], band - 2 * at) - 0.25 * at);
            if (t === 900 && up && c > O[0] && c > lod + 0.75 * (hod - lod)) go('late', c - 2 * at);
            if (gt != null && B[i0 + k].t === gt) go('gold', c - 2 * at);
          }
          if (H[k] > hod) { hod = H[k]; hodK = k; } if (L[k] < lod) { lod = L[k]; lodK = k; }
        }
        for (const [st, k, stop] of hits) {
          if (k >= len - 3 || B[i0 + k].hm + 5 >= flat - 10) continue; const c = K[k], at = AT[k], px = Math.abs(c), sd = (c - stop) / px; if (!(sd > 0)) continue; const hm = B[i0 + k].hm + 5, res = []; let mins = null;
          for (const [, dte, dl] of LEGS) {
            const left = (m) => dte - (dte ? 0 : 0) + 0.70 * Math.max(0, 960 - m) / 390 * (1) + 0, vs = V0.vs, q0 = vs * Math.sqrt(left(hm)), z = inv(dl), KK = Math.exp(-(z * q0 - q0 * q0 / 2)), m0 = call(1, KK, q0), hf = (m0 * (dte >= 4 ? sp4 : sp)) / 2, com = 0.0130 / ({ ES: 740, NQ: 680, RTY: 268 }[root]), ask = m0 + hf + com, bid = (x, m) => Math.max(0, call(1 + x, KK, vs * Math.sqrt(Math.max(1e-6, left(m)))) - hf), loss = ask - bid(-sd, hm), r = TG.map(() => null), mm = TG.map(() => 0); let openN = TG.length;
            for (let j = k + 1; j < len && openN; j++) { const m = B[i0 + j].hm + 5, lo = (L[j] - c) / px, hi = (H[j] - c) / px, cl = (K[j] - c) / px, el = (j - k) * 5; if (lo <= -sd) { const v = (bid(-sd, m) - ask) / loss; r.forEach((x, i) => { if (x == null) { r[i] = v; mm[i] = el; openN--; } }); break; } const bh = (bid(hi, m) - ask) / loss; TG.forEach((tg, i) => { if (r[i] == null && bh >= tg) { r[i] = tg; mm[i] = el; openN--; } }); if (m >= flat) { const v = (bid(cl, m) - ask) / loss; r.forEach((x, i) => { if (x == null) { r[i] = v; mm[i] = el; openN--; } }); break; } }
            const eo = (bid((K[len - 1] - c) / px, 955) - ask) / loss; res.push(...r.map((x) => +(x ?? eo).toFixed(3))); if (dte === 1 && dl === .55) mins = mm;
          }
          let x1 = null, x2 = null; for (let j = k + 1; j < len; j++) { if (L[j] <= stop) { x1 ??= -1; x2 ??= -1; break; } if (x1 == null && H[j] >= c + (c - stop)) x1 = 1; if (x2 == null && H[j] >= c + 2 * (c - stop)) x2 = 2; if (B[i0 + j].hm + 5 >= flat) { const v = +((K[j] - c) / (c - stop)).toFixed(3); x1 ??= v; x2 ??= v; break; } }
          const t = B[i0 + k].t, ot = others.map((m) => m.get(t)), hb = Math.max(...H.slice(0, k + 1));
          out.push([rootI, d, t, hm, s, STR.indexOf(st), px, +(sd * 100).toFixed(3), V0.vix, +(-s * V0.dvix).toFixed(2), +gap.toFixed(2), +(rv(k) ?? 0).toFixed(2), ot.filter((o) => o && s * o[0] > 0).length, ot.filter((o) => o && s * o[1] > 0).length, +(s * (y.c / D[q - 6].c - 1) * 100).toFixed(2), +(s * (y.c / D[q - 21].c - 1) * 100).toFixed(2), s * (y.c - m20) > 0 ? 1 : 0, s * (y.c - m50) > 0 ? 1 : 0, c > PDH ? 1 : 0, c > PDC ? 1 : 0, c > VAH ? 1 : 0, c > H3 ? 1 : 0, PMH == null ? null : c > PMH ? 1 : 0, ONH == null ? null : c > ONH ? 1 : 0, c >= hb - 0.1 * at ? 1 : 0, e[0](k) > e[1](k) ? 1 : 0, c > e[2](k) ? 1 : 0, c > e[3](k) ? 1 : 0, +((c - O[0]) / adr).toFixed(2), +((c - V[k]) / at).toFixed(2), +nr.toFixed(2), ny(t).dow, len > 6 ? (K[Math.min(5, k)] > O[0] ? 1 : 0) : null, K[0] > O[0] ? 1 : 0, +(s * (y.c / D[q - 2].c - 1) * 100).toFixed(2), s * (y.c - D.slice(q - 10, q).reduce((z, x) => z + x.c, 0) / 10) > 0 ? 1 : 0, ...res, ...mins, x1 ?? 0, x2 ?? 0]);
        }
      }
    }
  }
  fs.writeFileSync(here(`./cache/idx${OLD ? 'old' : ''}_${root}_${half}.json`), JSON.stringify(out)); console.log(root, half, nd, 'days', out.length, 'trades, spread', (100 * sp).toFixed(1) + '%');
}
