// Rebuilds the stock list for past days, so the strategy comparison can cover the whole stretch for which 5-minute
// candles still exist (Yahoo keeps about 60 days of them), not only the days on which the app was running.
//
// How a past day's list is rebuilt, and how that differs from the live scanner:
//   1. the stocks: what TradingView's screener lists TODAY as liquid US stocks (so a stock delisted since is missing,
//      and float and market value are today's figures, not that day's);
//   2. daily candles (Yahoo) give each day's gap at the open, the average volume of the 30 days before and the daily
//      Average True Range of the 14 days before; the 30 largest gaps of a day go on;
//   3. their 5-minute candles give the volume of the first candle after the bell (Yahoo has no volume before the
//      bell, so this stands in for the pre-market volume, with the same thresholds); the same score as the live scanner
//      is then worked out (lib/scan.js), with one gap in it: no news is known for a past day, so "Fundamental
//      catalyst" is left out of the check and of the points.
// A rebuilt day is marked `rebuilt: true` everywhere, so the page can show live days and rebuilt days apart.
import { getJSON, ny } from './net.js';
import { score } from './scan.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function tvUniverse(filter, count) {
  const cols = ['name', 'description', 'close', 'average_volume_30d_calc', 'float_shares_outstanding', 'market_cap_basic', 'ATR', 'sector', 'industry', 'exchange'];
  const body = JSON.stringify({
    markets: ['america'], symbols: { query: { types: [] }, tickers: [] }, options: { lang: 'en' }, columns: cols,
    filter: [
      { left: 'type', operation: 'in_range', right: ['stock', 'dr'] },
      { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] },
      { left: 'is_primary', operation: 'equal', right: true },
      ...filter,
    ],
    sort: { sortBy: 'average_volume_30d_calc', sortOrder: 'desc' }, range: [0, count],
  });
  const j = await getJSON('https://scanner.tradingview.com/america/scan', { method: 'POST', body, headers: { 'Content-Type': 'application/json' }, tries: 3 });
  return (j.data || []).map((r) => ({ tv: r.s, sym: r.d[0], name: r.d[1], last: r.d[2], avgVolNow: r.d[3], float: r.d[4], mcap: r.d[5], atrNow: r.d[6], sector: r.d[7], industry: r.d[8], exch: r.d[9] }));
}

// Today's liquid US stocks: everything that trades 300,000 shares a day or more above $1.
export async function universe() {
  const rows = await tvUniverse([{ left: 'close', operation: 'egreater', right: 1 }, { left: 'average_volume_30d_calc', operation: 'greater', right: 300000 }], 6000);
  return rows.filter((r) => /^[A-Z]{1,5}$/.test(r.sym)); // plain tickers only: Yahoo writes share classes differently
}

// Daily candles of one stock for the last six months, regular session.
export async function daily(sym) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=6mo&interval=1d`, { tries: 3 });
  const r = j.chart.result[0], q = r.indicators.quote[0], out = [];
  (r.timestamp || []).forEach((ts, i) => { if (q.close[i] != null && q.open[i] != null) out.push({ d: ny(ts).d, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 }); });
  return out;
}

// From a stock's daily candles: for each day in `days`, the gap at the open with the figures known BEFORE that open.
export function gapDays(bars, days) {
  const out = [];
  for (let i = 31; i < bars.length; i++) {
    const b = bars[i];
    if (!days.has(b.d)) continue;
    const prev = bars[i - 1];
    let vol = 0; for (let k = i - 30; k < i; k++) vol += bars[k].v;
    let tr = 0; for (let k = i - 14; k < i; k++) tr += Math.max(bars[k].h - bars[k].l, Math.abs(bars[k].h - bars[k - 1].c), Math.abs(bars[k].l - bars[k - 1].c));
    out.push({ d: b.d, open: b.o, prevClose: prev.c, gap: (b.o / prev.c - 1) * 100, avgVol: vol / 30, atr: tr / 14, dayVol: b.v });
  }
  return out;
}

// Yahoo gives prices before the bell but no volume, so the volume before the bell of a past day is not known.
// What stands in for it: the volume of the first 5-minute candle (09:30 to 09:35), known when that candle closes,
// which is before any entry of any strategy here. Also the last pre-market price.
export function premarket(raw) {
  const m = new Map();
  for (const b of raw.bars) {
    if (b.hm > 570 || b.hm < 240) continue;
    const o = m.get(b.d) || { vol: 0, price: null };
    if (b.hm === 570) o.vol = b.v; else o.price = b.c; // Yahoo carries no volume before the bell: the first candle stands in
    m.set(b.d, o);
  }
  return m;
}

// One rebuilt candidate, scored like the live scanner does before the bell (no catalyst known).
export function scoreRebuilt(u, g, pm, cfg) {
  const c = {
    tv: u.tv, sym: u.sym, name: u.name, exch: u.exch, last: g.open, pmPrice: pm.price ?? g.open, gap: g.gap, openGap: g.gap, dayChg: null,
    pmVol: pm.vol, vol: 0, avgVol: g.avgVol, relVol: null, relVol5: null, float: u.float, mcap: u.mcap, atr: g.atr, sector: u.sector, industry: u.industry,
  };
  const s = score(c, 'stock', 'pre', null, cfg);
  // the live list wants a catalyst for the ✓; a past day has no news, so the ✓ here is "every other check passed"
  const pass = (book) => s.checks.filter((k) => k.book !== book && k.label !== 'Fundamental catalyst' && k.ok === false).length === 0;
  const aziz = pass('AtradeZ'), atradez = pass('Aziz');
  // the catalyst is worth 15 points of 100 live; without it the bar of 60 becomes 51 of 85
  const tier = s.score >= 51 && aziz ? 1 : s.score >= 51 && atradez ? 2 : 3;
  return { ...c, price: g.open, score: s.score, aziz, atradez, tier };
}

export { sleep };

// The whole job. deps: { db, cfg, candles, signalsOf(raw) -> entries, picks, firstLive (first day with a live list),
// log, progress(o) }. Writes `scans` (rebuilt: true), `strat` and `stratdays`; safe to run again (done days are skipped).
export async function rebuildPast({ db, cfg, candles, signalsOf, picks, firstLive, version, stratVersion, log = () => {}, progress = () => {} }) {
  const ref = await candles('SPY', null, '60d');
  const today = ny(Date.now() / 1000).d;
  const days = new Set([...new Set(ref.bars.filter((b) => b.hm >= 570 && b.hm < 960).map((b) => b.d))].filter((d) => d < today && (!firstLive || d < firstLive) && db.meta.get('rebuilt:' + d)?.v !== version + ':2'));
  if (!days.size) return { days: 0 };
  log(`rebuilding the stock list of ${days.size} past days (${[...days][0]} to ${[...days].at(-1)})`);
  const uni = await universe(), bySym = new Map(uni.map((u) => [u.sym, u]));
  // 1. daily candles -> every gap of 2% or more on those days
  const gaps = new Map(); // day -> [{sym, ...}]
  let done = 0;
  await Promise.all([0, 1, 2, 3, 4].map(async (w) => {
    for (let i = w; i < uni.length; i += 5) {
      try {
        for (const g of gapDays(await daily(uni[i].sym), days)) {
          if (g.gap < 2 || g.open < (cfg.minPrice || 1) || g.avgVol < 100000) continue;
          if (!gaps.has(g.d)) gaps.set(g.d, []);
          gaps.get(g.d).push({ sym: uni[i].sym, ...g });
        }
      } catch { /* a stock Yahoo does not know: left out */ }
      if (++done % 200 === 0) progress({ step: 'daily candles', done, of: uni.length });
      await sleep(40);
    }
  }));
  // 2. per day: the 30 largest gaps among stocks that pass Aziz's volume and range rules, and the 15 largest of all
  const want = new Map(); // sym -> Map(day -> gap row)
  for (const [d, list] of gaps) {
    list.sort((a, b) => b.gap - a.gap);
    const a = list.filter((g) => g.avgVol >= 500000 && g.atr >= 0.5).slice(0, 30), b = list.slice(0, 15);
    for (const g of new Set([...a, ...b])) { if (!want.has(g.sym)) want.set(g.sym, new Map()); want.get(g.sym).set(d, g); }
  }
  // 3. 5-minute candles: pre-market volume, the score, and the entries of every strategy on those days
  const cand = new Map(), sigs = new Map(), noCandles = new Set(); // day -> [scored], 'd:sym' -> entries
  done = 0;
  for (const [sym, m] of want) {
    try {
      const raw = await candles(sym, null, '60d'), pm = premarket(raw), have = new Set(raw.bars.filter((b) => b.hm >= 570 && b.hm < 960).map((b) => b.d));
      const entries = signalsOf(raw);
      for (const [d, g] of m) {
        if (!have.has(d)) { noCandles.add(d + ':' + sym); continue; }
        const c = scoreRebuilt(bySym.get(sym), g, pm.get(d) || { vol: 0, price: null }, cfg);
        if (c.pmVol < 50000) continue; // the live list needs 50,000 shares before the bell; here: in the first candle
        if (!cand.has(d)) cand.set(d, []);
        cand.get(d).push(c);
        sigs.set(d + ':' + sym, entries.filter((s) => s.d === d));
      }
    } catch { /* no 5-minute candles for this stock */ }
    if (++done % 50 === 0) progress({ step: '5-minute candles', done, of: want.size });
    await sleep(250);
  }
  // 4. rank each day like the live list and keep what the live comparison would have counted
  let stockDays = 0, entries = 0;
  for (const d of [...days].sort()) {
    const list = (cand.get(d) || []).sort((a, b) => a.tier - b.tier || b.score - a.score);
    list.forEach((c, rank) => {
      if (!(rank < picks || c.tier < 3)) return;
      db.scans.put({ _id: d + ':stock:' + c.sym, d, list: 'stock', sym: c.sym, name: c.name, rank, score: c.score, tier: c.tier, aziz: c.aziz, atradez: c.atradez, gap: c.gap, price: c.price, pmVol: c.pmVol, avgVol: c.avgVol, float: c.float ?? null, atr: c.atr, rebuilt: true, updated: Date.now() });
      const ctx = { score: c.score, tier: c.tier, rank, gap: c.gap, price: c.price, aziz: c.aziz, atradez: c.atradez, rebuilt: true };
      for (const s of sigs.get(d + ':' + c.sym) || []) {
        db.strat.put({ _id: s.strat + ':' + c.sym + ':' + s.t + ':' + (s.dir > 0 ? 'L' : 'S'), sym: c.sym, month: s.d.slice(0, 7), ...s, live: false, ctx, seen: Date.now() });
        entries++;
      }
      db.stratdays.put({ _id: d + ':' + c.sym, d, sym: c.sym, candles: true, v: stratVersion ?? version, rebuilt: true, done: Date.now() });
      stockDays++;
    });
    db.meta.put({ _id: 'rebuilt:' + d, v: version + ':2', stocks: list.length, done: Date.now() });
  }
  await db.flush();
  log(`rebuilt ${days.size} days: ${stockDays} stock-days, ${entries} entries`);
  return { days: days.size, stockDays, entries };
}
