// Picks the option contract for a Goldorack signal and sizes it.
// Goldorack long -> buy a CALL, Goldorack short -> buy a PUT (options are only ever bought here, never sold).
//
// Contract rules (day trade of an hour or so, exit on the STOCK's stop and targets, not on the premium):
//   expiry : the nearest one at least `optMinDte` days away (default 5) so time decay and the last-days gamma swings
//            do not decide the trade; nothing further than `optMaxDte` (default 21)
//   strike : delta closest to `optDelta` (default 0.55): at the money or one strike in the money, so the option
//            moves about 55 cents for each dollar of the stock
//   quality: a real bid, spread no wider than 10% of the price, some open interest or volume
// Size: the option is re-priced (Black-Scholes, same implied volatility) at the stock's stop; the loss per
// contract is entry at the ask minus exit at that price less half the spread. Contracts = risk / that loss.
import { getJSON } from './net.js';

const num = (x) => { const v = Number(String(x ?? '').replace(/,/g, '')); return Number.isFinite(v) ? v : null; };
const ymd = (ms) => new Date(ms).toISOString().slice(0, 10);

// Nasdaq's delayed option chain (about 15 minutes behind): every strike of every expiry in the next weeks.
export async function chain(sym, maxDte = 21) {
  const url = `https://api.nasdaq.com/api/quote/${encodeURIComponent(sym)}/option-chain?assetclass=stocks&limit=6000&fromdate=${ymd(Date.now())}&todate=${ymd(Date.now() + (maxDte + 4) * 86400e3)}&excode=oprac&callput=callput&money=all&type=all`;
  const j = await getJSON(url, { tries: 2 });
  const rows = j.data?.table?.rows;
  if (!rows?.length) throw new Error('no option chain (' + (j.status?.bCodeMessage?.[0]?.errorMessage || 'the stock may have no listed options') + ')');
  const out = [];
  let exp = null;
  for (const r of rows) {
    if (r.expirygroup) { const t = Date.parse(r.expirygroup + ' 21:00 UTC'); exp = Number.isFinite(t) ? t : null; continue; } // 16:00 New York, near enough
    const k = num(r.strike);
    if (exp == null || k == null) continue;
    const side = (p) => ({ bid: num(r[p + '_Bid']), ask: num(r[p + '_Ask']), last: num(r[p + '_Last']), vol: num(r[p + '_Volume']) ?? 0, oi: num(r[p + '_Openinterest']) });
    out.push({ exp, k, C: side('c'), P: side('p') });
  }
  if (!out.length) throw new Error('option chain came back empty');
  return { t: Date.now(), rows: out };
}

// ---- Black-Scholes
const cdf = (x) => { // Abramowitz-Stegun
  const t = 1 / (1 + 0.2316419 * Math.abs(x)), d = 0.3989422804014327 * Math.exp(-x * x / 2);
  const p = d * t * (0.319381530 + t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
  return x > 0 ? 1 - p : p;
};
const R = 0.04;
function bs(type, S, K, T, v) {
  const sq = v * Math.sqrt(T), d1 = (Math.log(S / K) + (R + v * v / 2) * T) / sq, d2 = d1 - sq;
  const call = S * cdf(d1) - K * Math.exp(-R * T) * cdf(d2);
  return type === 'C' ? { price: call, delta: cdf(d1) } : { price: call - S + K * Math.exp(-R * T), delta: cdf(d1) - 1 };
}
function impliedVol(type, S, K, T, price) {
  const intrinsic = Math.max(0, type === 'C' ? S - K * Math.exp(-R * T) : K * Math.exp(-R * T) - S);
  if (!(price > intrinsic + 0.005)) return null;
  let lo = 0.01, hi = 6;
  if (bs(type, S, K, T, hi).price < price) return null;
  for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (bs(type, S, K, T, m).price > price) hi = m; else lo = m; }
  return (lo + hi) / 2;
}
const mid = (q) => (q.bid > 0 && q.ask > 0 && q.ask >= q.bid ? (q.bid + q.ask) / 2 : null);

// plan = the stock trade (entry, stop, targets in stock prices), type 'C' or 'P'
export function pick(ch, type, plan, cfg, now = Date.now()) {
  const dte = (e) => (e - now) / 86400e3;
  const exps = [...new Set(ch.rows.map((r) => r.exp))].sort((a, b) => a - b);
  const exp = exps.find((e) => dte(e) >= cfg.optMinDte && dte(e) <= cfg.optMaxDte) ?? exps.find((e) => dte(e) >= 1.5) ?? exps.at(-1);
  const rows = ch.rows.filter((r) => r.exp === exp).sort((a, b) => a.k - b.k);
  const T = Math.max(dte(exp), 0.25) / 365;
  // The chain is delayed and the stock may have moved since (or after hours): read the stock price the option
  // market itself is using from call-put parity at the strike nearest the plan's entry.
  let S = plan.entry, shift = 0;
  const near = [...rows].filter((r) => mid(r.C) && mid(r.P)).sort((a, b) => Math.abs(a.k - plan.entry) - Math.abs(b.k - plan.entry))[0];
  if (near) { const implied = near.k * Math.exp(-R * T) + mid(near.C) - mid(near.P); if (Math.abs(implied / plan.entry - 1) > 0.01) { shift = implied - plan.entry; S = implied; } }

  const cands = [];
  for (const r of rows) {
    const q = r[type], m = mid(q);
    if (!m || m < 0.05) continue;
    const iv = impliedVol(type, S, r.k, T, m);
    if (iv == null) continue;
    const g = bs(type, S, r.k, T, iv);
    cands.push({ r, q, m, iv, delta: g.delta, spreadPct: ((q.ask - q.bid) / m) * 100 });
  }
  if (!cands.length) return { ok: false, why: 'No contract with a usable bid and ask right now (the chain is delayed 15 minutes and empty outside market hours).' };
  const good = cands.filter((c) => c.spreadPct <= 10);
  const best = (good.length ? good : cands).sort((a, b) => Math.abs(Math.abs(a.delta) - cfg.optDelta) - Math.abs(Math.abs(b.delta) - cfg.optDelta))[0];
  const { r, q, m, iv } = best, half = (q.ask - q.bid) / 2;
  const at = (stockPrice) => Math.max(0.01, bs(type, stockPrice + shift, r.k, T, iv).price);
  const exitStop = Math.max(0.01, at(plan.stop) - half);
  const lossPer = Math.max(0.01, q.ask - exitStop) * 100;
  // options are bought only and paid in full: the premium can never be more than the account
  const cash = cfg.accountOption > 0 ? cfg.accountOption : Infinity;
  const size = (risk) => { const want = Math.floor(risk / lossPer + 1e-9), n = Math.min(want, Math.floor(cash / (q.ask * 100))); return { contracts: n, capped: n < want, cost: n * q.ask * 100, risk: n * lossPer }; };
  const traded = Math.max(q.vol || 0, q.oi || 0);
  const d = new Date(exp);
  const flags = [];
  if (best.spreadPct > 10) flags.push(`Wide spread (${best.spreadPct.toFixed(0)}% of the price): you lose that just getting in and out. Use a limit order at the mid price or skip.`);
  if ((q.oi ?? 0) < 100 && q.vol < 100) flags.push('Thin contract: little open interest and volume.');
  if (dte(exp) < cfg.optMinDte) flags.push(`Only ${Math.max(0, dte(exp)).toFixed(0)} days to expiry: time decay and wild swings. Smaller size.`);
  if (shift) flags.push('The option quotes imply a stock price ' + (shift > 0 ? 'above' : 'below') + ' the last 5-minute close (after-hours move or delayed chain): check the live premium before sizing.');
  if (lossPer > cfg.risk1) flags.push(`One contract already risks about $${Math.round(lossPer)}, more than your $${cfg.risk1}. Skip, or accept the bigger risk knowingly.`);
  return {
    ok: true, stale: best.spreadPct > 40, traded, type, typeName: type === 'C' ? 'CALL' : 'PUT', strike: r.k, exp, dte: Math.max(0, dte(exp)),
    label: `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })} $${r.k} ${type === 'C' ? 'call' : 'put'}`,
    bid: q.bid, ask: q.ask, mid: m, spreadPct: best.spreadPct, delta: best.delta, iv: iv * 100, oi: q.oi, vol: q.vol,
    stopPremium: exitStop, lossPer, size1: size(cfg.risk1), size2: size(cfg.risk2),
    tps: plan.tps.map((t) => ({ r: t.r, stock: t.price, premium: Math.max(0.01, at(t.price) - half), gainPer: (Math.max(0.01, at(t.price) - half) - q.ask) * 100 })),
    flags, chainTime: ch.t,
  };
}
