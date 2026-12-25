// The TradingView dashboard against the app: same signals, same stops?  node check_pine.mjs <folder with oexp_QQQ.json ...>
// The three files hold what the indicator drew: [candle time, marker, stop, break line, VWAP]
import fs from 'node:fs'; import path from 'node:path'; import { bounce, FUNDS, dayVol, sessionsOf } from '../lib/bounce.js'; import { ny } from '../lib/net.js';
const J = (f) => JSON.parse(fs.readFileSync(f)), here = (f) => new URL(f, import.meta.url); let same = 0, diff = 0;
for (const f of FUNDS) { const T = J(path.join(process.argv[2], `oexp_${f.sym}.json`)), bars = J(here(`./cache/c/${f.sym}.json`)).m5.map((b) => { const w = ny(b[0]); return { t: b[0], d: w.d, hm: w.hm, o: b[1], h: b[2], l: b[3], c: b[4], v: b[5] }; }), S = sessionsOf(bars), P = new Map(T.H.map((h) => [ny(h[0]).d, h])), from = ny(T.from).d;
  for (let q = 21; q < S.length; q++) { const d = S[q].d; if (d < from) continue; const x = bounce({ bars: bars.filter((b) => b.d <= d), time: S[q].b.at(-1).t + 300 }, d, { hm: 955, vol: 0.01, sp: f.sp }), a = x.trade && x.plan.grade === 'A' ? x.trade : null, p = P.get(d); if (!a && !p) continue;
    const ok = a && p && a.t === p[0] && Math.abs(a.stop - p[2]) < 0.05; ok ? same++ : diff++; console.log(f.sym, d, ok ? 'same' : 'DIFFERENT', 'app', a ? `${a.hm} stop ${a.stop.toFixed(2)}` : '-', '| dashboard', p ? `${ny(p[0]).hm + 5} stop ${p[2].toFixed(2)}` : '-'); } }
console.log({ same, diff });
