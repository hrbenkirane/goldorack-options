// The stock scanner of GoldorackOptions: it looks only for big, liquid companies that gapped up or down (their
// options are the ones worth trading). The scoring below still knows the stock app's 'stock' mode; this app uses 'option'.
// It asks TradingView's screener (the same feed the TradingView screener page uses, about
// 15 minutes delayed without a login) for today's gappers and scores them with the rules of two books:
//
//   Andrew Aziz, "How to Day Trade for a Living", chapter 4 (Stocks in Play, pre-market Gappers watchlist):
//     gap of at least 2% before the open, at least 50,000 shares traded pre-market, average daily volume above
//     500,000, Average True Range of at least 50 cents, a fundamental catalyst, short interest not above 30%.
//     Intraday "volume radar": relative volume of at least 1.5. Medium float ($10-$100, 5M-500M shares) is the
//     category his VWAP / support-resistance strategies work on; low float under $10 is momentum only.
//
//   Ahmed Zamzam, "Day Trading Roadmap" (AtradeZ), pre-market watchlist:
//     gap up of more than 10%, pre-market volume above 100,000, float below 50M shares, market cap below $200M,
//     a news catalyst, liquidity; avoid micro floats under 1M shares; float rotation (volume / float) above 2
//     means high volatility.
import { getJSON } from './net.js';
import { deskScan } from './tvdesk.js'; // real-time numbers through the signed-in TradingView desktop app

const COLS = ['name', 'description', 'close', 'premarket_close', 'premarket_change', 'premarket_volume', 'gap', 'change', 'volume',
  'average_volume_30d_calc', 'relative_volume_10d_calc', 'relative_volume_intraday|5', 'float_shares_outstanding', 'market_cap_basic',
  'ATR', 'sector', 'industry', 'exchange', 'earnings_release_date', 'earnings_release_next_date', 'high', 'low', 'open', 'update_mode'];

async function tv(filter, sortBy, sortOrder, count) {
  const body = {
    markets: ['america'], symbols: { query: { types: [] }, tickers: [] }, options: { lang: 'en' }, columns: COLS,
    filter: [
      { left: 'type', operation: 'in_range', right: ['stock', 'dr'] },
      { left: 'exchange', operation: 'in_range', right: ['NASDAQ', 'NYSE', 'AMEX'] },
      { left: 'is_primary', operation: 'equal', right: true },
      ...filter,
    ],
    sort: { sortBy, sortOrder }, range: [0, count],
  };
  const j = (await deskScan(body)) || await getJSON('https://scanner.tradingview.com/america/scan', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json' }, tries: 2 });
  return (j.data || []).map((r) => {
    const o = {}; COLS.forEach((c, i) => { o[c] = r.d[i]; });
    return {
      tv: r.s, rt: o.update_mode === 'streaming', sym: o.name, name: o.description, exch: o.exchange,
      last: o.close, pmPrice: o.premarket_close, gap: o.premarket_change ?? o.gap, openGap: o.gap, dayChg: o.change,
      pmVol: o.premarket_volume ?? 0, vol: o.volume ?? 0, avgVol: o.average_volume_30d_calc ?? 0,
      relVol: o.relative_volume_10d_calc, relVol5: o['relative_volume_intraday|5'],
      float: o.float_shares_outstanding, mcap: o.market_cap_basic, atr: o.ATR,
      sector: o.sector, industry: o.industry, earnings: o.earnings_release_date, earningsNext: o.earnings_release_next_date,
    };
  });
}

export async function scan(cfg) {
  const base = [{ left: 'premarket_volume', operation: 'greater', right: 20000 }];
  const big = [{ left: 'market_cap_basic', operation: 'greater', right: cfg.optMinMcap }, { left: 'close', operation: 'egreater', right: cfg.optMinPrice }];
  // every row forOption() can accept passes one of these two requests (the stock app asks three more, for small gappers)
  const res = await Promise.all([
    tv([...base, ...big, { left: 'premarket_change', operation: 'egreater', right: 1.5 }], 'premarket_volume', 'desc', 60),
    tv([...base, ...big, { left: 'premarket_change', operation: 'eless', right: -1.5 }], 'premarket_volume', 'desc', 60),
  ]);
  const m = new Map();
  for (const list of res) for (const r of list) if (r.gap != null && !m.has(r.sym)) m.set(r.sym, r);
  const rows = [...m.values()], rt = rows.filter((r) => r.rt).length;
  return { t: Date.now(), rows, live: rows.length > 0 && rt / rows.length >= 0.8, rtRows: rt };
}

const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const lin = (x, lo, hi) => clamp((x - lo) / (hi - lo));
const logScale = (x, lo, hi) => (x > 0 ? clamp(Math.log(x / lo) / Math.log(hi / lo)) : 0);
const fmtN = (x) => (x == null ? 'n/a' : x >= 1e9 ? (x / 1e9).toFixed(1) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? Math.round(x / 1e3) + 'K' : String(Math.round(x)));
const ETHICS = /bank|insurance|tobacco|alcohol|brewer|distill|casino|gaming|gambl|aerospace & defense|finance\/rental|investment (banks|managers)/i;

// Price to use for a candidate right now: the pre-market price before the bell, the last trade after it.
export const priceNow = (c, phase) => (phase === 'pre' && c.pmPrice ? c.pmPrice : c.last);

// One candidate scored 0-100 for one of the two lists. `cat` is the catalyst found for it (or null).
//   mode 'stock'  : long only, so only gap-ups; both books' pre-market rules.
//   mode 'option' : either direction (calls or puts), but the stock must be big and liquid enough to carry
//                   a tradable option chain.
export function score(c, mode, phase, cat, cfg) {
  const price = priceNow(c, phase), g = Math.abs(c.gap);
  const atrPct = c.atr && price ? (c.atr / price) * 100 : 0;
  const relNow = phase === 'open' ? (c.relVol5 ?? c.relVol) : phase === 'closed' ? c.relVol : null; // not meaningful before the bell
  const pmShare = c.avgVol ? c.pmVol / c.avgVol : 0;
  const rot = c.float ? (phase === 'pre' ? c.pmVol : c.vol) / c.float : null;
  const checks = [], add = (book, label, ok, val) => checks.push({ book, label, ok, val });

  add('Aziz', 'Gap of 2% or more', g >= 2, (c.gap > 0 ? '+' : '') + c.gap.toFixed(1) + '%');
  add('Aziz', 'Pre-market volume 50K+', c.pmVol >= 50000, fmtN(c.pmVol));
  add('Aziz', 'Average daily volume 500K+', c.avgVol >= 500000, fmtN(c.avgVol));
  add('Aziz', 'Average True Range 50 cents+', c.atr >= 0.5, c.atr != null ? '$' + c.atr.toFixed(2) : 'n/a');
  add('Aziz', 'Relative volume 1.5+', relNow == null ? null : relNow >= 1.5, relNow == null ? 'after the open' : relNow.toFixed(1) + 'x');
  add('Both', 'Fundamental catalyst', !!cat, cat ? cat.type : 'none found');
  if (mode === 'stock') {
    add('AtradeZ', 'Gap up above 10%', c.gap > 10, '+' + c.gap.toFixed(1) + '%');
    add('AtradeZ', 'Pre-market volume 100K+', c.pmVol >= 100000, fmtN(c.pmVol));
    add('AtradeZ', 'Float below 50M shares', c.float != null ? c.float < 50e6 : null, fmtN(c.float));
    add('AtradeZ', 'Market cap below $200M', c.mcap != null ? c.mcap < 200e6 : null, '$' + fmtN(c.mcap));
    add('AtradeZ', 'Not a micro float (1M+)', c.float != null ? c.float >= 1e6 : null, fmtN(c.float));
  }

  let s, style;
  if (mode === 'stock') {
    const floatPts = c.float == null ? 2 : c.float < 1e6 ? -10 : c.float < 5e6 ? 2 : c.float <= 500e6 ? 5 : 3;
    s = 25 * lin(g, 2, 20) + 20 * logScale(c.pmVol, 50000, 2e6)
      + 15 * (relNow != null ? lin(relNow, 1, 5) : lin(pmShare, 0.02, 0.2))
      + 10 * clamp(Math.max((c.atr || 0) / 0.5, atrPct / 5))
      + 10 * (c.avgVol >= 500000 ? 1 : lin(c.avgVol, 100000, 500000))
      + (cat ? (cat.type === 'Share offering' ? 5 : 15) : 0) + floatPts;
    style = price < 10 && (c.float ?? 1e9) < 50e6 ? 'Low float under $10: momentum only, half size (both books warn about these)'
      : price <= 100 && (c.float ?? 0) <= 500e6 ? 'Medium float $10 to $100: the kind Aziz trades with VWAP and trend setups'
        : 'Large company: needs a real catalyst to trade apart from the market';
  } else {
    s = 30 * lin(g, 1.5, 8) + 20 * logScale(c.pmVol, 100000, 3e6)
      + 15 * (relNow != null ? lin(relNow, 1, 4) : lin(pmShare, 0.01, 0.1))
      + 10 * clamp((c.atr || 0) / 2) + 10 * logScale(c.avgVol, 2e6, 30e6) + (cat ? 15 : 0);
    style = c.gap > 0 ? 'Gapped up: calls if Goldorack turns long' : 'Gapped down: puts if Goldorack turns short';
  }
  const aziz = checks.filter((k) => k.book !== 'AtradeZ' && k.ok === false).length === 0;
  const atradez = mode === 'stock' && checks.filter((k) => k.book !== 'Aziz' && k.ok === false).length === 0;
  return {
    ...c, price, atrPct, relNow, rot, checks, style, aziz, atradez,
    score: Math.round(clamp(s, 0, 100)), cat: cat || null,
    ethics: cfg.ethicalScreen && ETHICS.test(c.industry || '') ? 'Business to check (AtradeZ ethical screen): ' + c.industry : null,
  };
}

// Which rows belong on the list at all.
export const forOption = (c, phase, cfg) => Math.abs(c.gap) >= 1.5 && priceNow(c, phase) >= cfg.optMinPrice && (c.mcap ?? 0) >= cfg.optMinMcap && c.avgVol >= cfg.optMinAvgVol && c.pmVol >= 50000;
