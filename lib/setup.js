// Goldorack setup ("Trade with The Twins") on stocks. Same four conditions as in goldMacro, on 5-minute candles of
// the regular session (09:30-16:00 New York):
//   1) EMA 9 > 20 > 50 > 200 (or the reverse)      2) close above / below the day's VWAP
//   3) RSI(14) above its 14-average and in the 57-86 zone (below it and 34-43 for shorts)
//   4) Genesis Matrix: TVI slope, CCI sign, T3 slope and GannHiLo all the same colour
// A signal counts only inside the trade window (09:30-11:00 New York by default).
// Stop = 2 x ATR(14) of the 5-minute chart, targets 1.0R / 1.2R / 1.5R, size from the $ risk per trade.
import { getJSON, ny } from './net.js';

export const DEFAULTS = {
  ema: [9, 20, 50, 200], rsiLen: 14, rsiMaLen: 14,
  rsiLongMin: 57, rsiLongMax: 86, rsiShortMax: 43, rsiShortMin: 34,
  htfFast: 20, htfSlow: 50, tvi: [12, 12, 5], cciLen: 20, t3Len: 8, t3B: 0.618, gannLen: 10,
  atrLen: 14, atrMult: 2, risk1: 200, risk2: 400, targets: [1.0, 1.2, 1.5], window: [570, 660], buyingPower: 0,
  commission: 0, commissionMin: 0, // the stock firm's commission: $ per share per order, and the least per order
};
const TICK = 0.01;

function smooth(src, len, alpha) {
  const out = new Array(src.length).fill(null);
  const start = src.findIndex((x) => x != null);
  if (start < 0 || src.length - start < len) return out;
  let v = 0;
  for (let i = start; i < start + len; i++) v += src[i];
  v /= len; out[start + len - 1] = v;
  for (let i = start + len; i < src.length; i++) { v = alpha * src[i] + (1 - alpha) * v; out[i] = v; }
  return out;
}
const ema = (s, n) => smooth(s, n, 2 / (n + 1));
const rma = (s, n) => smooth(s, n, 1 / n);
function sma(src, len) {
  const out = new Array(src.length).fill(null);
  let s = 0, cnt = 0;
  for (let i = 0; i < src.length; i++) {
    if (src[i] == null) { s = 0; cnt = 0; continue; }
    s += src[i]; cnt++;
    if (cnt > len) { s -= src[i - len]; cnt = len; }
    if (cnt === len) out[i] = s / len;
  }
  return out;
}

// 5-minute candles for the last month, pre-market and after-hours included (they give the pre-market high and low).
// Yahoo's candles of US stocks are one to two seconds behind the market. prev = what the last call returned: for a
// quarter of an hour after a full download only today's candles are fetched and laid over it (a small, quick request,
// which is what lets the app ask again the moment a candle closes).
export async function candles(sym, prev = null, range = '1mo') {
  const light = !!prev?.bars?.length && Date.now() / 1000 - (prev.fullAt || 0) < 900;
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=${light ? '1d' : range}&interval=5m&includePrePost=true`, { tries: light ? 2 : 3 });
  const r = j.chart.result[0], q = r.indicators.quote[0], m = new Map(light ? prev.bars.map((b) => [b.t, b]) : []);
  (r.timestamp || []).forEach((ts, i) => {
    if (q.close[i] == null) return;
    const t = Math.floor(ts / 300) * 300, w = ny(t);
    m.set(t, { t, d: w.d, hm: w.hm, o: q.open[i], h: q.high[i], l: q.low[i], c: q.close[i], v: q.volume[i] || 0 });
  });
  return { time: Math.floor(Date.now() / 1000), fullAt: light ? prev.fullAt : Date.now() / 1000, bars: [...m.values()].sort((a, b) => a.t - b.t) };
}

export function indicators(bars, cfg) {
  const n = bars.length;
  const c = bars.map((b) => b.c), h = bars.map((b) => b.h), l = bars.map((b) => b.l);
  const hlc3 = bars.map((b) => (b.h + b.l + b.c) / 3);
  const E = cfg.ema.map((len) => ema(c, len));
  const vwap = new Array(n).fill(null);
  let pv = 0, vv = 0;
  for (let i = 0; i < n; i++) {
    if (i === 0 || bars[i].d !== bars[i - 1].d) { pv = 0; vv = 0; }
    pv += hlc3[i] * bars[i].v; vv += bars[i].v;
    vwap[i] = vv ? pv / vv : hlc3[i];
  }
  const up = c.map((x, i) => (i ? Math.max(x - c[i - 1], 0) : null)), dn = c.map((x, i) => (i ? Math.max(c[i - 1] - x, 0) : null));
  const ru = rma(up, cfg.rsiLen), rd = rma(dn, cfg.rsiLen);
  const rsi = ru.map((u, i) => (u == null ? null : rd[i] === 0 ? 100 : 100 - 100 / (1 + u / rd[i])));
  const rsiMa = sma(rsi, cfg.rsiMaLen);
  const e3x = (s) => ema(ema(ema(s, cfg.tvi[0]), cfg.tvi[1]), cfg.tvi[2]);
  const num = e3x(bars.map((b) => (b.c - b.o) / TICK)), den = e3x(bars.map((b) => b.v));
  const tvi = num.map((x, i) => (x == null || den[i] == null ? null : den[i] !== 0 ? (100 * x) / den[i] : 0));
  const smaT = sma(hlc3, cfg.cciLen), cci = new Array(n).fill(null);
  for (let i = cfg.cciLen - 1; i < n; i++) {
    if (smaT[i] == null) continue;
    let md = 0;
    for (let j = i - cfg.cciLen + 1; j <= i; j++) md += Math.abs(hlc3[j] - smaT[i]);
    md /= cfg.cciLen;
    cci[i] = md ? (hlc3[i] - smaT[i]) / (0.015 * md) : 0;
  }
  const b = cfg.t3B;
  const t1 = ema(c, cfg.t3Len), t2 = ema(t1, cfg.t3Len), t3e = ema(t2, cfg.t3Len), t4 = ema(t3e, cfg.t3Len), t5 = ema(t4, cfg.t3Len), t6 = ema(t5, cfg.t3Len);
  const k1 = -b * b * b, k2 = 3 * b * b + 3 * b * b * b, k3 = -6 * b * b - 3 * b - 3 * b * b * b, k4 = 1 + 3 * b + b * b * b + 3 * b * b;
  const t3 = t6.map((x, i) => (x == null ? null : k1 * x + k2 * t5[i] + k3 * t4[i] + k4 * t3e[i]));
  const sH = sma(h, cfg.gannLen), sL = sma(l, cfg.gannLen);
  const tr = bars.map((x, i) => (i ? Math.max(x.h - x.l, Math.abs(x.h - c[i - 1]), Math.abs(x.l - c[i - 1])) : x.h - x.l));
  const atr = rma(tr, cfg.atrLen);

  const dots = [new Int8Array(n), new Int8Array(n), new Int8Array(n), new Int8Array(n)];
  const bias = new Int8Array(n), bull = new Int8Array(n), bear = new Int8Array(n), inWin = new Uint8Array(n), flags = new Array(n);
  let gann = 0;
  for (let i = 0; i < n; i++) {
    if (i > 0 && sH[i - 1] != null) { if (c[i] > sH[i - 1]) gann = 1; else if (c[i] < sL[i - 1]) gann = -1; }
    dots[3][i] = gann;
    if (i === 0 || E[3][i] == null || tvi[i - 1] == null || t3[i - 1] == null || cci[i] == null || rsiMa[i] == null) continue;
    dots[0][i] = tvi[i] >= tvi[i - 1] ? 1 : -1;
    dots[1][i] = cci[i] > 0 ? 1 : -1;
    dots[2][i] = t3[i] >= t3[i - 1] ? 1 : -1;
    const emaBull = E[0][i] > E[1][i] && E[1][i] > E[2][i] && E[2][i] > E[3][i];
    const emaBear = E[0][i] < E[1][i] && E[1][i] < E[2][i] && E[2][i] < E[3][i];
    const vwBull = c[i] > vwap[i], vwBear = c[i] < vwap[i];
    const rsiBull = rsi[i] > rsiMa[i] && rsi[i] > cfg.rsiLongMin && rsi[i] <= cfg.rsiLongMax;
    const rsiBear = rsi[i] < rsiMa[i] && rsi[i] < cfg.rsiShortMax && rsi[i] >= cfg.rsiShortMin;
    const genBull = dots[0][i] === 1 && dots[1][i] === 1 && dots[2][i] === 1 && gann === 1;
    const genBear = dots[0][i] === -1 && dots[1][i] === -1 && dots[2][i] === -1 && gann === -1;
    bull[i] = emaBull + vwBull + rsiBull + genBull;
    bear[i] = emaBear + vwBear + rsiBear + genBear;
    bias[i] = bull[i] === 4 ? 1 : bear[i] === 4 ? -1 : 0;
    // a 5-minute candle is judged at its close, so the candle that starts at 09:30 belongs to the window
    inWin[i] = bars[i].hm >= cfg.window[0] && bars[i].hm < cfg.window[1] ? 1 : 0;
    flags[i] = { emaBull, emaBear, vwBull, rsiBull, rsiBear, genBull, genBear };
  }
  return { n, c, h, l, E, vwap, rsi, rsiMa, atr, dots, bias, bull, bear, inWin, flags };
}

// trend of a higher timeframe built from the 5m bars, on its last closed candle
function htfTrend(bars, k, cfg, sec) {
  const closes = [];
  let cur = null;
  for (let i = 0; i <= k; i++) {
    const id = bars[i].d + Math.floor(bars[i].t / sec);
    if (id !== cur) { closes.push(bars[i].c); cur = id; } else closes[closes.length - 1] = bars[i].c;
  }
  const f = ema(closes, cfg.htfFast).at(-1), s = ema(closes, cfg.htfSlow).at(-1), c = closes.at(-1);
  if (f == null || s == null) return { dir: 0, na: true };
  return { dir: c > s && f > s ? 1 : c < s && f < s ? -1 : 0 };
}

const stopOf = (atr, cfg) => Math.ceil((atr * cfg.atrMult) / TICK - 1e-6) * TICK;

// every window signal of the month with what happened next (stop first when both are inside one candle)
function history(bars, I, cfg) {
  const out = [];
  for (let i = 1; i < I.n; i++) {
    const b = I.bias[i];
    if (!b || I.bias[i - 1] === b || !I.inWin[i] || I.atr[i] == null) continue;
    const sp = stopOf(I.atr[i], cfg);
    if (!(sp > 0)) continue;
    const entry = I.c[i], sl = entry - b * sp, res = {}, open = new Set(cfg.targets);
    let j = i + 1;
    for (; j < I.n && bars[j].d === bars[i].d && open.size; j++) {
      const hitSL = b === 1 ? I.l[j] <= sl : I.h[j] >= sl;
      for (const tg of [...open]) {
        const tp = entry + b * sp * tg, hitTP = b === 1 ? I.h[j] >= tp : I.l[j] <= tp;
        if (hitSL) { res[tg] = -1; open.delete(tg); } else if (hitTP) { res[tg] = tg; open.delete(tg); }
      }
    }
    const last = Math.min(j, I.n) - 1;
    const live = open.size > 0 && j >= I.n && bars[last].hm < 955;
    for (const tg of open) res[tg] = Math.max(-1, Math.min(tg, (b * (I.c[last] - entry)) / sp)); // day ended: out at the close
    out.push({ t: bars[i].t, d: bars[i].d, hm: bars[i].hm, dir: b, entry, stop: sl, stopPts: sp, res, live });
  }
  return out;
}
const summarize = (list, targets) => {
  const o = { n: list.length, targets: {} };
  for (const tg of targets) {
    const rs = list.map((x) => x.res[tg]);
    o.targets[tg] = list.length ? { win: rs.filter((r) => r >= tg - 1e-9).length, winPct: (rs.filter((r) => r >= tg - 1e-9).length / list.length) * 100, totalR: rs.reduce((a, r) => a + r, 0) } : null;
  }
  return o;
};

// Every Goldorack window signal in the candles given (closed candles only), for the comparison with the Aziz entries
export function goldorackSignals(raw, userCfg = {}) {
  const cfg = { ...DEFAULTS, ...userCfg };
  const bars = (raw?.bars || []).filter((b) => b.hm >= 570 && b.hm < 960 && b.t + 300 <= raw.time);
  if (bars.length < 260) return [];
  return history(bars, indicators(bars, cfg), cfg);
}

export function analyze(raw, userCfg = {}) {
  const cfg = { ...DEFAULTS, ...userCfg };
  const all = raw?.bars || [];
  const bars = all.filter((b) => b.hm >= 570 && b.hm < 960);
  if (bars.length < 260) return { ok: false, why: 'Not enough 5-minute history for the 200 EMA (new listing, or it hardly trades).' };
  const I = indicators(bars, cfg);
  let k = I.n - 1;
  if (bars[k].t + 300 > raw.time) k--; // judge on the last CLOSED candle
  const f = I.flags[k];
  if (!f || I.atr[k] == null) return { ok: false, why: 'Indicators are not ready on this stock yet.' };

  // key levels (Aziz and AtradeZ both trade around these)
  const lastDay = all.at(-1).d, day = bars[k].d;
  const today = bars.filter((b, i) => b.d === day && i <= k);
  const prevDay = [...new Set(bars.filter((b) => b.d < lastDay).map((b) => b.d))].at(-1);
  const prev = bars.filter((b) => b.d === prevDay);
  const pm = all.filter((b) => b.d === lastDay && b.hm < 570 && b.hm >= 240);
  const mx = (a, key) => (a.length ? Math.max(...a.map((b) => b[key])) : null), mn = (a, key) => (a.length ? Math.min(...a.map((b) => b[key])) : null);
  const sessionOpen = day === lastDay; // false before the bell: the last regular candle is still yesterday's
  const levels = {
    pmh: mx(pm, 'h'), pml: mn(pm, 'l'), pdh: mx(prev, 'h'), pdl: mn(prev, 'l'), pdc: prev.at(-1)?.c ?? null,
    hod: sessionOpen ? mx(today, 'h') : null, lod: sessionOpen ? mn(today, 'l') : null,
    orh: sessionOpen && today[0] ? today[0].h : null, orl: sessionOpen && today[0] ? today[0].l : null, vwap: I.vwap[k],
  };

  const entry = I.c[k], sp = stopOf(I.atr[k], cfg);
  const plan = (dir) => {
    const cap = cfg.buyingPower > 0 ? Math.floor(cfg.buyingPower / entry) : Infinity;
    // the commission on the buy and on the sell is part of the risk: shares = risk / (stop distance + commission)
    const fees = (q) => (q > 0 ? 2 * Math.max(cfg.commissionMin, q * cfg.commission) : 0);
    const sh = (risk) => {
      let q = Math.floor(risk / (sp + 2 * cfg.commission) + 1e-9);
      while (q > 0 && q * sp + fees(q) > risk + 1e-6) q--;
      const n = Math.min(q, cap);
      return { shares: n, capped: q > cap, value: n * entry, fees: fees(n), risk: n * sp + fees(n) };
    };
    // room: the nearest level in the way of the trade
    const names = dir > 0 ? [['pre-market high', levels.pmh], ['high of day', levels.hod], ['prior day high', levels.pdh]]
      : [['pre-market low', levels.pml], ['low of day', levels.lod], ['prior day low', levels.pdl]];
    const ahead = names.filter(([, v]) => v != null && dir * (v - entry) > 0.25 * sp).sort((a, b) => dir * (a[1] - b[1]))[0];
    return {
      dir, entry, stop: entry - dir * sp, stopPts: sp, tps: cfg.targets.map((r) => ({ r, price: entry + dir * sp * r })),
      size1: sh(cfg.risk1), size2: sh(cfg.risk2),
      next: ahead ? { name: ahead[0], price: ahead[1], r: (dir * (ahead[1] - entry)) / sp } : null,
    };
  };

  let since = k;
  while (since > 0 && I.bias[since - 1] === I.bias[k]) since--;
  const hist = history(bars, I, cfg);
  const a = Math.max(0, k - 155), cut = (arr) => Array.from(arr.slice(a, k + 1)), seg = bars.slice(a, k + 1);
  return {
    ok: true, barTime: bars[k].t, close: entry, sessionOpen,
    bias: I.bias[k], bull: I.bull[k], bear: I.bear[k], inWindow: !!I.inWin[k] && sessionOpen,
    fresh: I.bias[k] !== 0 && since === k, since: I.bias[k] ? bars[since].t : null,
    checks: { ema: f.emaBull ? 1 : f.emaBear ? -1 : 0, vwap: f.vwBull ? 1 : -1, rsi: f.rsiBull ? 1 : f.rsiBear ? -1 : 0, genesis: f.genBull ? 1 : f.genBear ? -1 : 0 },
    rsi: I.rsi[k], rsiMa: I.rsiMa[k], dots: I.dots.map((d) => d[k]), vwap: I.vwap[k], emas: I.E.map((e) => e[k]), atr: I.atr[k],
    vwapDist: (entry - I.vwap[k]) / I.atr[k],
    trends: [['15m', 900], ['30m', 1800], ['1h', 3600]].map(([tf, sec]) => ({ tf, ...htfTrend(bars, k, cfg, sec) })),
    levels, long: plan(1), short: plan(-1),
    history: { from: bars[0].d, all: summarize(hist, cfg.targets), long: summarize(hist.filter((x) => x.dir === 1), cfg.targets), short: summarize(hist.filter((x) => x.dir === -1), cfg.targets) },
    signals: hist.filter((x) => x.t < bars[k].t || !x.live), // for the record: a signal on the newest candle waits for one more close
    chart: { t: seg.map((x) => x.t), o: seg.map((x) => x.o), h: seg.map((x) => x.h), l: seg.map((x) => x.l), c: seg.map((x) => x.c), v: seg.map((x) => x.v), ema: I.E.map(cut), vwap: cut(I.vwap), bias: cut(I.bias), win: cut(I.inWin) },
  };
}

// Is the whole market helping or fighting? SPY and QQQ on the same 5-minute candles: above VWAP with the 9 EMA
// above the 20 EMA is "up", the mirror image is "down". Aziz's rule 4: know if the stock moves with the market.
export function marketSide(raws, userCfg = {}) {
  const cfg = { ...DEFAULTS, ...userCfg };
  const rows = Object.entries(raws).map(([sym, raw]) => {
    const bars = (raw?.bars || []).filter((b) => b.hm >= 570 && b.hm < 960);
    if (bars.length < 60) return { sym, dir: 0 };
    const I = indicators(bars, cfg), k = I.n - 1, day = bars.filter((b) => b.d === bars[k].d);
    const prevClose = bars.filter((b) => b.d < bars[k].d).at(-1)?.c;
    const dir = I.c[k] > I.vwap[k] && I.E[0][k] > I.E[1][k] ? 1 : I.c[k] < I.vwap[k] && I.E[0][k] < I.E[1][k] ? -1 : 0;
    return { sym, dir, price: I.c[k], chg: prevClose ? (I.c[k] / prevClose - 1) * 100 : null, spark: day.map((b) => b.c), vwap: I.vwap[k] };
  });
  const sum = rows.reduce((a, r) => a + r.dir, 0);
  return { side: sum >= 2 ? 1 : sum <= -2 ? -1 : 0, rows };
}
