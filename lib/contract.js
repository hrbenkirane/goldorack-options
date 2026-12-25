// The put to buy for a Bounce Break signal, and how many: from the option chain of the fund (Nasdaq, about 15 minutes late).
// The late quotes are not used as prices. They give the volatility and the spread of each strike; the price is worked out again
// for where the fund stands now. So the number of contracts is right at the moment of the signal, and the price in your platform
// should be close to it: if it is more than 10% away, use the platform's price in the size table of the guide.
import { getJSON } from './net.js';
import { put, daysLeft, strikeFor, FEE } from './bounce.js';
import { closeOf, nextDay, isTradingDay } from './calendar.js';

const num = (x) => { const v = Number(String(x ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 86400e3).toISOString().slice(0, 10);

export async function fundChain(sym, today) {
  const u = `https://api.nasdaq.com/api/quote/${sym}/option-chain?assetclass=etf&limit=3000&fromdate=${today}&todate=${addDays(today, 6)}&excode=oprac&callput=callput&money=all&type=all`;
  const j = await getJSON(u, { tries: 2 }), rows = j.data?.table?.rows; if (!rows?.length) throw new Error('no option chain for ' + sym);
  const by = {}; let e = null;
  for (const r of rows) { if (r.expirygroup) { const t = Date.parse(r.expirygroup + ' 12:00 UTC'); e = Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : null; continue; } const k = num(r.strike); if (!e || k == null) continue; (by[e] ??= []).push({ k, C: [num(r.c_Bid), num(r.c_Ask)], P: [num(r.p_Bid), num(r.p_Ask)], oi: num(r.p_Openinterest), v: num(r.p_Volume) }); }
  return { t: Date.now(), by, last: j.data?.lastTrade || '' };
}
const ok = (q) => q[0] > 0 && q[1] >= q[0], mid = (q) => (q[0] + q[1]) / 2;

// o: { today, hm, phase, spot, stop, vol, sp, same, risks:[200,400], cash }   vol = model volatility per day, used where the chain gives none
export function pickPut(ch, o) {
  const close = closeOf(o.today) ?? 960, exp = o.same ? o.today : nextDay(o.today), dte = o.same ? 0 : 1, hm = Math.min(Math.max(o.hm, 570), close - 10);
  const R = ch?.by?.[exp] || [], left = daysLeft(dte, hm, close);
  let vol = o.vol, sp = o.sp, strikes = null, live = false;
  const both = R.filter((r) => ok(r.C) && ok(r.P)).sort((a, b) => Math.abs(mid(a.C) - mid(a.P)) - Math.abs(mid(b.C) - mid(b.P)))[0];
  if (both) { // the volatility the market pays: from the strike nearest to the price the chain itself implies
    const S0 = both.k + mid(both.C) - mid(both.P), then = daysLeft(dte, Math.min(Math.max(hm - 15, 570), close - 5), close), P = mid(both.P); let lo = 0.0005, hi = 0.3;
    for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (put(S0, both.k, m * Math.sqrt(then)).price > P) hi = m; else lo = m; }
    const v = (lo + hi) / 2; if (v > 0.001 && v < 0.29 && (!o.vol || (v > o.vol * 0.4 && v < o.vol * 2.5))) { vol = v; live = true; } }
  if (!vol) return { ok: false, why: 'No option prices yet.' };
  const q0 = vol * Math.sqrt(left), want = strikeFor(o.spot, q0); strikes = R.map((r) => r.k); const step = o.spot > 400 ? 1 : 1;
  const K = strikes.length ? strikes.reduce((a, k) => (Math.abs(k - want) < Math.abs(a - want) ? k : a)) : Math.round(want / step) * step, row = R.find((r) => r.k === K);
  const g = put(o.spot, K, q0); if (row && ok(row.P)) sp = Math.min(0.25, Math.max(0.01, row.P[1] - row.P[0]) / Math.max(0.05, mid(row.P)));
  const half = Math.max(0.005, (g.price * sp) / 2), ask = Math.ceil((g.price + half) * 100) / 100;
  const bid = (p, m) => Math.max(0, put(p, K, vol * Math.sqrt(daysLeft(dte, Math.min(m, close - 1), close))).price - half);
  const atStop = bid(o.stop, hm), loss = Math.max(0.02, ask - atStop + FEE), cash = o.cash > 0 ? o.cash : 50000;
  const level = (prem) => { let lo = o.spot * 0.9, hi = o.spot; if (bid(lo, hm + 60) < prem) return null; for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (bid(m, hm + 60) >= prem) lo = m; else hi = m; } return (lo + hi) / 2; };
  const target = (n) => { const prem = ask + n * loss + FEE; return { n, premium: Math.round(prem * 100) / 100, level: level(prem) }; };
  const size = (risk) => { const per = loss * 100, n = Math.min(Math.floor(risk / per + 1e-9), Math.floor(cash / (ask * 100))); return { risk, contracts: n, cost: Math.round(n * ask * 100), loss: Math.round(n * per), win1: Math.round(n * per), win2: Math.round(2 * n * per) }; };
  const dt = new Date(exp + 'T12:00:00Z'), day = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' });
  return { ok: true, live, exp, expName: day, weekday: dt.toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' }), same: !!o.same, strike: K, label: `${day} $${K} put`, ask, stopPremium: Math.round(atStop * 100) / 100, lossPer: Math.round(loss * 100), delta: g.delta, iv: vol * Math.sqrt(252) * 100, spread: sp, spreadShare: (2 * half) / loss, oi: row?.oi ?? null, targets: [target(1), target(2)], sizes: (o.risks || [200, 400]).map(size), chainTime: ch?.t ?? null };
}
