// Option quotes of every name in uni.json: for each expiry up to 45 days, the calls and puts nearest to a list of deltas (bid, ask, implied volatility, open interest).
// Runs inside the app's container (Nasdaq answers there):  see README. -> quotes.json
import fs from 'node:fs'; import { getJSON } from '/app/lib/net.js';
const U = JSON.parse(fs.readFileSync('/tmp/uni.json')), out = {}, ymd = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), num = (x) => { const v = Number(String(x ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const cdf = (x) => { const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2), p = d * t * (0.31938153 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429)))); return x > 0 ? 1 - p : p; };
const bs = (c, S, K, T, v) => { const q = v * Math.sqrt(T), a = (Math.log(S / K) + (0.04 + v * v / 2) * T) / q, b = a - q, C = S * cdf(a) - K * Math.exp(-0.04 * T) * cdf(b); return c ? { p: C, d: cdf(a) } : { p: C - S + K * Math.exp(-0.04 * T), d: cdf(a) - 1 }; };
const iv = (c, S, K, T, p) => { let lo = 0.02, hi = 5; if (bs(c, S, K, T, hi).p < p || bs(c, S, K, T, lo).p > p) return null; for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (bs(c, S, K, T, m).p > p) hi = m; else lo = m; } return (lo + hi) / 2; };
async function one(u) {
  const j = await getJSON(`https://api.nasdaq.com/api/quote/${u.sym}/option-chain?assetclass=${u.etf ? 'etf' : 'stocks'}&limit=9000&fromdate=${ymd(0)}&todate=${ymd(45)}&excode=oprac&callput=callput&money=all&type=all`, { tries: 2 });
  const last = j.data?.lastTrade || '', by = new Map(); let e = null;
  for (const r of j.data?.table?.rows || []) { if (r.expirygroup) { e = Date.parse(r.expirygroup + ' 21:00 UTC'); continue; } const k = num(r.strike); if (!e || k == null) continue; if (!by.has(e)) by.set(e, []); by.get(e).push({ k, C: [num(r.c_Bid), num(r.c_Ask), num(r.c_Openinterest), num(r.c_Volume)], P: [num(r.p_Bid), num(r.p_Ask), num(r.p_Openinterest), num(r.p_Volume)] }); }
  const X = []; let S0 = null;
  for (const [exp, R] of [...by].sort((a, b) => a[0] - b[0])) {
    const T = (exp - Date.now()) / 864e5 / 365, dte = T * 365; if (dte < 0.5) continue; const ok = (q) => q[0] > 0 && q[1] >= q[0], m = (q) => (q[0] + q[1]) / 2;
    const B = R.filter((r) => ok(r.C) && ok(r.P)).sort((a, b) => Math.abs(m(a.C) - m(a.P)) - Math.abs(m(b.C) - m(b.P)))[0]; if (!B) continue; const S = B.k * Math.exp(-0.04 * T) + m(B.C) - m(B.P); S0 ??= S;
    const row = { dte: +dte.toFixed(1), S: +S.toFixed(2), n: R.length, q: [] };
    for (const c of [1, 0]) { const G = R.filter((r) => ok(c ? r.C : r.P)).map((r) => { const q = c ? r.C : r.P, v = iv(c, S, r.k, T, m(q)); return v && { k: r.k, bid: q[0], ask: q[1], oi: q[2], vol: q[3], iv: v, d: Math.abs(bs(c, S, r.k, T, v).d) }; }).filter(Boolean); for (const D of [0.35, 0.45, 0.55, 0.65, 0.75, 0.85]) { const g = [...G].sort((a, b) => Math.abs(a.d - D) - Math.abs(b.d - D))[0]; if (g && Math.abs(g.d - D) < 0.08) row.q.push([c ? 'C' : 'P', D, g.k, g.bid, g.ask, +g.iv.toFixed(3), g.oi, g.vol, +g.d.toFixed(2)]); } }
    if (row.q.length) X.push(row);
  }
  return { last, S: S0, X };
}
const Q = [...U]; await Promise.all([0, 1, 2].map(async () => { while (Q.length) { const u = Q.shift(); try { out[u.sym] = await one(u); } catch (e) { out[u.sym] = { err: e.message.slice(0, 100) }; } await new Promise((r) => setTimeout(r, 150)); } }));
fs.writeFileSync('/tmp/quotes.json', JSON.stringify(out)); const g = Object.entries(out); console.log(g.length, 'names,', g.filter(([, v]) => v.X?.length).length, 'with quotes; first dates', g.slice(0, 3).map(([s, v]) => s + ' ' + v.last).join(' | ')); process.exit(0);
