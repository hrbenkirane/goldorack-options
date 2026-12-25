// The Bounce Break part of the page data. Kept apart from the server so that past days can be replayed (research/replay.mjs).
import { FUNDS } from './bounce.js';
import { pickPut } from './contract.js';

// What the page gets about the setup: the day, the three funds, and the one trade of the day.
// While waiting: the order as it would be if the next look closed right at the line that has to break.
function atLine(x) {
  const n = x.now, a = n.atr, spot = Math.min(x.nextLine ?? n.line, n.vwap), stop = spot + Math.max(Math.min(n.vwap, (x.nextLine ?? n.line) + 2 * a) + 0.25 * a - spot, 0.75 * a);
  return { spot, stop, hm: x.nextLook };
}
// ph = marketPhase(), bb and chains = Maps by symbol, spotOf(sym) = the live price or null.
export function bounceView(ph, { bb, chains, settings, vol, spotOf }) {
  const live = ph.phase === 'open', rows = FUNDS.map((f) => {
    const x = bb.get(f.sym) || { ok: false, why: 'Loading candles…' }; if (!x.ok) return { ...f, ok: false, why: x.why };
    const t = x.trade, g = x.plan.grade, spot = spotOf(f.sym) ?? x.now?.price ?? x.plan.yclose, age = t ? ph.hm - t.hm : null;
    const state = !g ? 'no' : t ? (live && age < 10 ? 'go' : t.res?.live && live ? 'in' : 'done') : ph.phase === 'pre' || (ph.phase === 'closed' && !x.now) ? 'pre' : live && x.nextLook != null ? 'wait' : 'over';
    const from = t ? { spot: t.entry, stop: t.stop, hm: t.hm } : live && x.now && x.nextLook != null ? atLine(x) : live && x.now ? { spot: x.now.price, stop: x.now.stop, hm: x.now.hm } : { spot, stop: spot * 1.0045, hm: 600 }; // before the bell: the usual stop of the test, 0.45%
    let put = null; try { put = pickPut(chains.get(f.sym), { today: ph.next, ...from, vol: x.vol, sp: f.sp, same: settings.bbSame, risks: [settings.risk1, settings.risk2], cash: settings.accountOption }); } catch (e) { put = { ok: false, why: String(e.message || e) }; }
    return { ...f, ...x, state, price: spot, put, stopNow: from.stop, entryNow: from.spot, guess: !t };
  });
  // the one trade of the day: the first signal of a grade you trade; at the same look grade A before B, then QQQ, SPY, IWM
  const take = (r) => r.plan?.grade === 'A' || (settings.bbB && r.plan?.grade === 'B'), sig = rows.filter((r) => r.trade && take(r)).sort((a, b) => a.trade.hm - b.trade.hm || (a.plan.grade > b.plan.grade) - (a.plan.grade < b.plan.grade)), first = sig[0]?.sym || null;
  return { day: ph.next, today: ph.next === ph.date, funds: rows.map((r) => ({ ...r, extra: !!r.trade && take(r) && r.sym !== first, weak: r.plan?.grade === 'B' && !settings.bbB })), first, grade: rows.some((r) => r.plan?.grade === 'A') ? 'A' : rows.some((r) => r.plan?.grade === 'B') ? 'B' : null, vol: vol && { vix: vol.vix, vix9d: vol.vix9d } };
}
