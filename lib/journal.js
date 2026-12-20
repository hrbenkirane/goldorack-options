// The journal: the trades you actually took, one document each in the `trades` collection, and the statistics
// drawn from them. This is separate from `signals` (what the setup did): the journal is what YOU did.
import { ny } from './net.js';
import { winRange } from './db.js';

const num = (v) => { if (v == null || v === '') return null; const x = Number(String(v).replace(/[,$\s]/g, '')); return Number.isFinite(x) ? x : null; };
const text = (v, n) => String(v ?? '').trim().slice(0, n);

// Builds (or updates) a trade document from what the page sends. Throws a readable message when something is missing.
//   options: entry and exit are the premium per share; P&L = (exit - entry) x 100 x contracts
// A P&L typed by hand always wins over the computed one (your platform's number is the truth).
export function makeTrade(inp, old, settings) {
  const account = 'option'; // this app keeps option trades only
  const sym = text(inp.sym, 10).toUpperCase().replace(/[^A-Z0-9.]/g, '');
  if (!sym) throw new Error('Which stock? The symbol is missing.');
  const qty = num(inp.qty), entry = num(inp.entry), exit = num(inp.exit), typed = num(inp.pnl);
  if (!(qty > 0)) throw new Error('How many contracts?');
  if (!(entry > 0)) throw new Error('The entry price is missing.');
  const side = inp.side === 'put' ? 'put' : 'call';
  const risk = num(inp.risk) > 0 ? num(inp.risk) : settings.phase === 'Funded' ? settings.risk1 : settings.risk2;
  const open = exit == null && typed == null;
  let pnl = typed;
  if (pnl == null && exit != null) pnl = (exit - entry) * 100 * qty;
  const t = Date.parse(inp.when) || old?.t || Date.now();
  return {
    _id: old?._id || 'T' + t.toString(36) + Math.random().toString(36).slice(2, 7),
    t, d: ny(Math.floor(t / 1000)).d, month: ny(Math.floor(t / 1000)).d.slice(0, 7), sym, account, side,
    contract: text(inp.contract, 40) || null,
    signalId: text(inp.signalId, 60) || null, grade: /^[ABC]$/.test(inp.grade) ? inp.grade : null,
    qty, entry, exit, pnl: pnl == null ? null : Math.round(pnl * 100) / 100, risk, r: pnl == null ? null : pnl / risk, open,
    followed: inp.followed === false || inp.followed === 'no' ? false : true, // did you follow the plan (signal, size, stop)?
    notes: text(inp.notes, 600), created: old?.created || Date.now(), updated: Date.now(),
  };
}

function summarize(rows) {
  const n = rows.length, win = rows.filter((r) => r.pnl > 0).length, usd = rows.reduce((a, r) => a + r.pnl, 0), totalR = rows.reduce((a, r) => a + r.r, 0);
  return { n, win, pct: n ? (win / n) * 100 : null, ...winRange(win, n), usd, totalR, avgR: n ? totalR / n : null, best: n ? Math.max(...rows.map((r) => r.pnl)) : null, worst: n ? Math.min(...rows.map((r) => r.pnl)) : null };
}

export function journalView(col) {
  const all = col.all().filter((r) => r.account === 'option').sort((a, b) => a.t - b.t), closed = all.filter((r) => !r.open && r.pnl != null);
  const by = (fn) => summarize(closed.filter(fn));
  return {
    count: all.length, open: all.length - closed.length,
    all: summarize(closed), calls: by((r) => r.side !== 'put'), puts: by((r) => r.side === 'put'),
    followed: by((r) => r.followed), broke: by((r) => !r.followed),
    byGrade: { A: by((r) => r.grade === 'A'), B: by((r) => r.grade === 'B'), 'No grade': by((r) => !r.grade || r.grade === 'C') },
    series: closed.map((r) => ({ t: r.t, d: r.d, sym: r.sym, side: r.side, grade: r.grade, pnl: r.pnl, r: r.r })),
    trades: [...all].reverse().slice(0, 300),
  };
}

export function tradesCsv(col) {
  const q = (v) => { if (v == null) return ''; const s = String(typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const cols = ['d', 'timeNY', 'sym', 'account', 'side', 'contract', 'grade', 'qty', 'entry', 'exit', 'pnl', 'risk', 'r', 'followed', 'open', 'signalId', 'notes'];
  const rows = col.all().sort((a, b) => a.t - b.t).map((r) => { const w = ny(Math.floor(r.t / 1000)); return { ...r, timeNY: String(Math.floor(w.hm / 60)).padStart(2, '0') + ':' + String(w.hm % 60).padStart(2, '0'), followed: r.followed ? 1 : 0, open: r.open ? 1 : 0 }; });
  return [cols.join(','), ...rows.map((r) => cols.map((c) => q(r[c])).join(','))].join('\r\n') + '\r\n';
}
