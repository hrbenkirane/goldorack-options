// Where the prop account stands: the loss limit, the room left, and what is missing for the target. The numbers come from the
// balance and the highest equity you type on the Account page, or, if you typed none, from the closed trades in the journal.
import { firmsView, phaseRisk } from './firms.js';

export function accountView(s, col) {
  const f = firmsView(s).option, start = f.account, T = col.all().filter((r) => r.account === 'option' && !r.open && r.pnl != null).sort((a, b) => a.t - b.t);
  let bal = start, peak = start; for (const r of T) { bal += r.pnl; peak = Math.max(peak, bal); }
  const typed = s.accBalance > 0; if (typed) { bal = s.accBalance; peak = Math.max(s.accPeak || 0, bal, start); }
  const funded = s.phase === 'Funded', locked = funded && f.buffer && peak >= f.buffer, limit = locked && f.lock ? f.lock : peak - f.drawdown, room = bal - limit, risk = phaseRisk(s);
  const wins = T.map((r) => ({ d: r.d, k: f.consUnit === 'day' ? r.d : [r.sym, r.contract, r.d].join('|'), pnl: r.pnl })), by = new Map(); for (const w of wins) by.set(w.k, (by.get(w.k) || 0) + w.pnl);
  const profit = bal - start, best = Math.max(0, ...by.values()), share = profit > 0 && best > 0 ? (best / profit) * 100 : null;
  return { start, balance: bal, peak, typed, limit, locked, room, risk, losses: Math.max(0, Math.floor(room / risk)), profit, target: f.target, toGo: Math.max(0, f.target - profit), trades: by.size, minTrades: f.minTrades, best, share, sharePct: f.consPct, unit: f.consUnit, needed: f.consPct && best > 0 ? best / (f.consPct / 100) : null, buffer: f.buffer, lock: f.lock, funded, phase: s.phase, fee: f.fee, reset: f.reset };
}
