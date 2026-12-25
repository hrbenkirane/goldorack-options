// The app's database: collections of JSON documents. In Docker they live in MongoDB (lib/mongo.js, used when
// MONGO_URL is set); without it they live in files in data/db (lib/store.js). The code above this layer is the same.
//
// GoldorackOptions keeps only option records (modes: ['option'], list: 'option', account: 'option').
//   signals  one document per Goldorack window signal on a tracked stock, with everything known at that moment
//            (scanner score, gap, catalyst, market, trends, the option contract, the sizes) and what happened next
//            at each target. A closed signal is frozen: it is never rewritten.
//   scans    one document per day, list and stock: what the scanner said about it (rank, score, tier, numbers).
//   days     one document per trading day: the option pick and what the market did.
//   trades   one document per trade you actually took (the journal, see lib/journal.js).
//   lvl      one document per Level Break signal (lib/levelbreak.js), with the outcome at 1R, 1.5R and 2R. Kept apart
//            from signals so the Goldorack statistics stay Goldorack's.
//   bb       one document per Bounce Break signal and fund (lib/bounce.js), with the result of the option at 1:1 and 1:2.
//   strat, stratdays   empty here: the collections of the stock app's strategy comparison (lib/aziz.js). They are
//            kept open so a second entry strategy ("Options setup") can use them later.
//
// Nothing is ever deleted, so the history stays available for later analysis (CSV export on the page).
import fs from 'node:fs/promises';
import path from 'node:path';
import { openStore, backupStore } from './store.js';

const NAMES = ['signals', 'scans', 'days', 'trades', 'lvl', 'bb', 'strat', 'stratdays', 'meta'];
export async function openDb(dir) {
  const files = await openStore(dir);
  let st = files, kind = 'files in data/db';
  if (process.env.MONGO_URL) {
    try {
      const { openMongoStore } = await import('./mongo.js');
      st = await openMongoStore(process.env.MONGO_URL, process.env.MONGO_DB || 'goldorackoptions');
      kind = 'MongoDB';
    } catch (e) { console.error('MongoDB is not reachable, keeping the data in files instead:', e.message); }
  }
  const db = { dir, kind };
  for (const n of NAMES) db[n] = await st.collection(n);
  db.flush = async () => { let k = 0; for (const n of NAMES) k += await db[n].flush(); return k; };
  if (kind === 'MongoDB') {
    // first start with MongoDB: bring over everything the file store collected so far
    for (const n of NAMES) {
      if (db[n].size) continue;
      const old = await files.collection(n);
      for (const d of old.all()) db[n].put(d);
      if (old.size) console.log(`moved ${old.size} ${n} from data/db into MongoDB`);
    }
    await db.flush();
    // a dated copy of every collection as a text file, once a day, so the history never depends on one container
    db.backup = async (day) => {
      const out = path.join(dir, 'backups'), made = [];
      await fs.mkdir(out, { recursive: true });
      for (const n of NAMES) {
        const f = path.join(out, `${n}-${day}.jsonl`);
        try { await fs.access(f); continue; } catch { /* no copy of today yet */ }
        await fs.writeFile(f, db[n].all().map((d) => JSON.stringify(d)).join('\n') + '\n');
        made.push(path.basename(f));
      }
      return made;
    };
  } else db.backup = (day) => backupStore(dir, day);
  return db;
}

// The likely range of the true win rate given wins out of n: the 95% Wilson score interval, in percent.
export function winRange(win, n, z = 1.96) {
  if (!n) return { lo: null, hi: null };
  const p = win / n, z2 = z * z, den = 1 + z2 / n;
  const mid = (p + z2 / (2 * n)) / den, half = (z * Math.sqrt((p * (1 - p)) / n + z2 / (4 * n * n))) / den;
  return { lo: Math.max(0, (mid - half) * 100), hi: Math.min(100, (mid + half) * 100) };
}

const sum = (rows, mode, targets) => {
  const o = { n: rows.length, t: {} };
  for (const tg of targets) {
    const win = rows.filter((r) => r.res[tg] >= tg - 1e-9).length;
    const totalR = rows.reduce((a, r) => a + r.res[tg], 0);
    const usd = rows.reduce((a, r) => a + r.res[tg] * (r.risk?.[mode] || 0), 0);
    o.t[tg] = { win, pct: rows.length ? (win / rows.length) * 100 : null, ...winRange(win, rows.length), totalR, expR: rows.length ? totalR / rows.length : null, usd };
  }
  return o;
};

// Statistics for the page. Per account (stock / option):
//   taken    the trade the plan would take: the first signal of the day that qualifies (grade A or B on an Aziz
//            or AtradeZ pick), with the risk planned for it. This is the number that matters.
//   byGrade, byTier   every closed signal, to see whether the grade and the scanner type are worth anything.
// only = 'stock' or 'option': count just the signals of that account
export function stats(db, targets, only = null) {
  const all = db.signals.all().filter((r) => !only || r.modes.includes(only)), closed = all.filter((r) => !r.live).sort((a, b) => a.t - b.t);
  const modes = {};
  for (const mode of only ? [only] : ['stock', 'option']) {
    const rows = closed.filter((r) => r.modes.includes(mode));
    const g = (x) => rows.filter((r) => r.grade?.[mode] === x), ti = (x) => rows.filter((r) => (r.tier?.[mode] ?? 3) === x);
    const seen = new Set(), taken = [];
    for (const r of rows) {
      const ok = (r.grade?.[mode] === 'A' || r.grade?.[mode] === 'B') && (r.tier?.[mode] ?? 3) < 3;
      if (!ok || seen.has(r.d)) continue;
      seen.add(r.d); taken.push(r);
    }
    modes[mode] = {
      all: sum(rows, mode, targets), taken: sum(taken, mode, targets),
      byGrade: { A: sum(g('A'), mode, targets), B: sum(g('B'), mode, targets), C: sum(g('C'), mode, targets) },
      byTier: { Aziz: sum(ti(1), mode, targets), AtradeZ: sum(ti(2), mode, targets), 'No tag': sum(ti(3), mode, targets) },
      series: taken.map((r) => ({ t: r.t, d: r.d, sym: r.sym, dir: r.dir, grade: r.grade[mode], risk: r.risk?.[mode] || 0, res: r.res })),
    };
  }
  const scans = db.scans.all().filter((s) => !only || s.list === only), days = new Set(scans.map((s) => s.d));
  return {
    kind: db.kind,
    counts: { signals: all.length, closed: closed.length, open: all.length - closed.length, scans: scans.length, days: days.size, since: closed[0]?.d ?? [...days].sort()[0] ?? null },
    modes,
    recent: all.sort((a, b) => b.t - a.t).slice(0, 40),
  };
}

// Everything in one flat table, for a spreadsheet or later analysis.
export function csv(db, what, targets) {
  const q = (v) => { if (v == null) return ''; const s = String(typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  let cols, rows;
  if (what === 'scans') {
    cols = ['d', 'list', 'rank', 'sym', 'name', 'score', 'tier', 'aziz', 'atradez', 'price', 'gap', 'pmVol', 'avgVol', 'relVol', 'float', 'mcap', 'atr', 'sector', 'catalyst', 'firstSeen', 'updated'];
    rows = db.scans.all().sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : a.list < b.list ? -1 : a.list > b.list ? 1 : a.rank - b.rank)).map((s) => cols.map((c) => q(s[c])));
  } else {
    const flat = (r) => ({
      id: r._id, date: r.d, timeNY: r.hm != null ? String(Math.floor(r.hm / 60)).padStart(2, '0') + ':' + String(r.hm % 60).padStart(2, '0') : '', sym: r.sym, side: r.dir > 0 ? 'long' : 'short', accounts: r.modes.join('+'),
      gradeStock: r.grade?.stock, gradeOption: r.grade?.option, tierStock: r.tier?.stock, tierOption: r.tier?.option, riskStock: r.risk?.stock, riskOption: r.risk?.option,
      entry: r.entry, stop: r.stop, stopDistance: r.stopPts, ...Object.fromEntries(targets.map((tg) => ['result' + tg + 'R', r.live ? '' : r.res[tg]])), open: r.live ? 1 : 0,
      scoreStock: r.ctx?.score?.stock, scoreOption: r.ctx?.score?.option, gap: r.ctx?.gap, relVol: r.ctx?.relVol, pmVol: r.ctx?.pmVol, float: r.ctx?.float, mcap: r.ctx?.mcap, sector: r.ctx?.sector, catalyst: r.ctx?.cat,
      market: r.ctx?.market, trendsWith: r.ctx?.trendsWith, roomR: r.ctx?.roomR, vwapDistAtr: r.ctx?.vwapDist, rsi: r.ctx?.rsi, atr5m: r.ctx?.atr, seenLagSec: r.ctx?.lag,
      contract: r.opt?.label, optBid: r.opt?.bid, optAsk: r.opt?.ask, optDelta: r.opt?.delta, optIV: r.opt?.iv, optSpreadPct: r.opt?.spreadPct, optLossPer: r.opt?.lossPer, contracts200: r.opt?.contracts?.[0], contracts400: r.opt?.contracts?.[1],
    });
    const list = db.signals.all().sort((a, b) => a.t - b.t).map(flat);
    cols = Object.keys(list[0] || flat({ modes: [], res: {} }));
    rows = list.map((r) => cols.map((c) => q(r[c])));
  }
  return [cols.join(','), ...rows.map((r) => r.join(','))].join('\r\n') + '\r\n';
}
