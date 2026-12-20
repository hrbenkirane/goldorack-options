// Andrew Aziz's entries ("How to Day Trade for a Living", chapter 7) written as fixed rules on closed 5-minute
// candles, so they can be counted next to Goldorack on the same stocks and the same days.
//
// The book's entries are discretionary; this file is one mechanical reading of each. Six of the nine are here:
//   orb       Opening Range Breakout   first 5-minute candle smaller than 30% of the daily ATR; a close beyond it on
//                                      the right side of VWAP, before 11:00. Stop: VWAP.
//   vwap      VWAP                     from 09:45: two closes on one side of VWAP, a candle that comes back to VWAP
//                                      (within a quarter ATR) and closes away from it. Stop: beyond VWAP / the candle.
//   abcd      ABCD                     a run of 3 ATR or more to the high of the day (A to B), a pullback that keeps
//                                      at least 38% of the run (C), then a candle closing above the one before.
//                                      Stop: C. First target: B (point D).
//   ema9      Moving Average Trend     from 11:00: 9 EMA beyond the 20 EMA, six closes on its side, a pullback that
//                                      touches the 9 EMA and closes away. Stop: just through the 9 EMA.
//   r2g       Red-to-Green             opened below yesterday's close, above VWAP, a green candle on 1.5x the day's
//                                      average volume, before 12:00. Stop: VWAP. Target: yesterday's close, all out.
//   reversal  Top / Bottom Reversal    five or more candles in a row one way with RSI beyond 20 / 80, then a candle
//                                      that closes back over the one before. Stop: the extreme. Target: the nearest
//                                      of VWAP, 9 EMA and 20 EMA, all out.
// Two more entries come from Ahmed Zamzam's "Day Trading Roadmap" (AtradeZ), which trades the first minutes after
// the bell on small gappers. The book works on 1-minute and faster charts; here they are read on 5-minute candles:
//   atz2      Open pullback            the price runs up from the open, comes back toward the open (gives back half
//                                      the run or more, not under the open), then a green candle closes above the one
//                                      before on more volume. Stop: the pullback low.
//   atz4      Open reversal            first candle red, a weak drop (half an ATR to 3 ATR), a higher low that holds,
//                                      then a green candle closes above the high since the low on more volume.
//                                      Stop: the higher low.
// Both before 10:30, buys only. Their own exit: half at 1R, a quarter at 2R, the rest trails (stop to the entry
// after 1R, to 1R after 2R).
// Left out: Bull Flag (low-float stocks under $10 traded from the 1-minute chart) and Support or Resistance (the
// levels are drawn by eye on the daily chart).
//
// Each stop is at least half a 5-minute ATR away (a stop one cent behind VWAP would make every R number meaningless).
// One signal per strategy, side, stock and day: the first. Entry at the close of the signal candle.
//
// Two results per signal:
//   res      what Goldorack's fixed targets (1R, 1.2R, 1.5R) would have made with this entry and this stop
//   managed  Aziz's own exit: half off at the first target (1R unless the strategy names one), stop to break-even,
//            the rest out when a 5-minute candle closes through the 9 EMA or at the end of the day
import { DEFAULTS, indicators, goldorackSignals } from './setup.js';
import { winRange } from './db.js';
import { APLUS, aplusSignals, aplusChecks, aplusStock, dayLevels, spyMap } from './aplus.js';
import { AB2, ab2Signals, ab2Checks, ab2Stock } from './abcd2.js';

export const STRATS = [
  { id: 'aplus', name: 'A+ setup', short: 'a Goldorack or ABCD buy that passes the stock, stop, VWAP, level and market checks' },
  { id: 'abcd2', name: 'ABCD 2R setup', short: 'an ABCD buy before 11:00 with a 1 to 4% stop, a 5 to 30% gap and SPY above its open' },
  { id: 'goldorack', name: 'Goldorack', short: '4 of 4 conditions, stop 2 ATR' },
  { id: 'btb', name: 'B the Trader: Daily Breakout', short: 'a daily level that rested for days, a tight range under it, a close above it, stop under the range' },
  { id: 'sip', name: 'ORB on Stocks in Play (study)', short: 'first candle green on high relative volume, buy stop at its high, stop 10% of the daily ATR' },
  { id: 'hab', name: 'HAB Capital: momentum breakout', short: 'break of the 20-candle high on 1.5 x volume, above the 200 average, RSI rising under 70' },
  { id: 'orb', name: 'Aziz: Opening Range Breakout', short: 'break of the first 5-minute candle, stop VWAP' },
  { id: 'vwap', name: 'Aziz: VWAP', short: 'pullback to VWAP that holds' },
  { id: 'abcd', name: 'Aziz: ABCD', short: 'run, higher low, buy near C, stop C' },
  { id: 'ema9', name: 'Aziz: Moving Average Trend', short: 'pullback to the 9 EMA after 11:00' },
  { id: 'r2g', name: 'Aziz: Red-to-Green', short: 'move back to yesterday\'s close' },
  { id: 'reversal', name: 'Aziz: Reversal', short: '5+ candles one way, RSI extreme, turn' },
  { id: 'borb', name: 'Bootcamp: 5-minute ORB', short: 'candle 2 or 3 breaks the body of a small green first candle, stop VWAP' },
  { id: 'bolt', name: 'Bootcamp: Lightning Bolt', short: 'through VWAP, shallow dip back under it, through again' },
  { id: 'babcd', name: 'Bootcamp: ABCD at the 9 EMA', short: 'run, 40 to 70% pullback into the 9 EMA, new high' },
  { id: 'atz2', name: 'AtradeZ: Open pullback', short: 'up from the open, back toward the open, up again' },
  { id: 'atz4', name: 'AtradeZ: Open reversal', short: 'weak drop at the open, higher low, break of the last high' },
];
const TICK = 0.01;
export const BTB = { look: 10, rest: 2, vol: 3e6, cons: 6, wide: 4 }; // B the Trader, Daily Breakout: my fixed reading of the course
export const SIP = { price: 5, atr: 0.5, vol: 1e6, rvol: 1, stop: 0.1 }; // Zarattini, Barbon, Aziz (2024): 5-minute ORB on Stocks in Play
export const HAB = { vol: 1.5, rsiMax: 70, look: 20, sma: 200 };
const ORB_MAX = 0.3; // the first candle of an Opening Range Breakout, as a share of the daily ATR (0.5 until 20 Dec 2026; the bootcamp coaches use about 0.3, and it counted better)
const MANAGED_GOLDORACK = '1.2'; // Goldorack has no scaled exit: in the "own exit" column it is counted at 1.2R

// What happened after an entry: at the fixed targets, and with Aziz's scaled exit.
function outcomes(bars, I, i, dir, entry, stop, targets, plan) {
  const n = bars.length, d = bars[i].d, sp = Math.abs(entry - stop), R = (p) => (dir * (p - entry)) / sp;
  const res = {}, open = new Set(targets);
  let j = i + 1;
  for (; j < n && bars[j].d === d && open.size; j++) {
    const hitSL = dir > 0 ? bars[j].l <= stop : bars[j].h >= stop;
    for (const tg of [...open]) {
      const tp = entry + dir * sp * tg, hitTP = dir > 0 ? bars[j].h >= tp : bars[j].l <= tp;
      if (hitSL) { res[tg] = -1; open.delete(tg); } else if (hitTP) { res[tg] = tg; open.delete(tg); }
    }
  }
  let last = Math.min(j, n) - 1;
  let live = open.size > 0 && j >= n && bars[last].hm < 955;
  for (const tg of open) res[tg] = Math.max(-1, Math.min(tg, R(bars[last].c)));

  if (plan.scale === 'atz') {
    let left = 1, got = 0, st = stop, one = false, two = false;
    for (j = i + 1; j < n && bars[j].d === d; j++) {
      const b = bars[j];
      if (dir > 0 ? b.l <= st : b.h >= st) { got += left * R(st); left = 0; break; }
      if (!one && dir * (b.h - (entry + dir * sp)) >= 0 && (dir > 0 ? b.h >= entry + sp : b.l <= entry - sp)) { got += 0.5; left -= 0.5; one = true; st = entry; }
      if (one && !two && (dir > 0 ? b.h >= entry + 2 * sp : b.l <= entry - 2 * sp)) { got += 0.5; left -= 0.25; two = true; st = entry + dir * sp; }
    }
    if (left > 0) { last = Math.min(j, n) - 1; if (j >= n && bars[last].hm < 955) live = true; got += left * R(bars[last].c); }
    return { res, managed: got, live };
  }
  const t1 = plan.t1 ?? entry + dir * sp;
  let first = null, rest = null, be = false;
  for (j = i + 1; j < n && bars[j].d === d; j++) {
    const b = bars[j], st = be ? entry : stop;
    const hitS = dir > 0 ? b.l <= st : b.h >= st, hitT = dir > 0 ? b.h >= t1 : b.l <= t1;
    if (first == null) {
      if (hitS) { first = rest = -1; break; }
      if (hitT) { first = R(t1); if (plan.full) { rest = first; break; } be = true; }
    } else {
      if (hitS) { rest = 0; break; }
      if (dir * (b.c - I.E[0][j]) < 0) { rest = Math.max(0, R(b.c)); break; }
    }
  }
  if (rest == null) {
    last = Math.min(j, n) - 1;
    if (j >= n && bars[last].hm < 955) live = true;
    const x = R(bars[last].c);
    if (first == null) first = Math.max(-1, x);
    rest = be ? Math.max(0, x) : Math.max(-1, x);
  }
  return { res, managed: (first + rest) / 2, live };
}

export function azizSignals(raw, userCfg = {}) {
  const cfg = { ...DEFAULTS, ...userCfg };
  const bars = (raw?.bars || []).filter((b) => b.hm >= 570 && b.hm < 960 && b.t + 300 <= raw.time);
  if (bars.length < 40) return [];
  const I = indicators(bars, cfg), { c, h, l, vwap, atr, rsi } = I, e9 = I.E[0], e20 = I.E[1], o = bars.map((b) => b.o);
  // the days, and the daily ATR known before each one (average true range of up to 14 earlier days)
  const days = [];
  for (let i = 0; i < bars.length; i++) {
    if (!i || bars[i].d !== bars[i - 1].d) days.push({ i0: i, i1: i, hi: -Infinity, lo: Infinity });
    const D = days.at(-1); D.i1 = i; D.hi = Math.max(D.hi, h[i]); D.lo = Math.min(D.lo, l[i]); D.close = c[i];
  }
  days.forEach((D, k) => {
    const pc = k ? days[k - 1].close : null;
    D.tr = pc == null ? D.hi - D.lo : Math.max(D.hi - D.lo, Math.abs(D.hi - pc), Math.abs(D.lo - pc));
    const before = days.slice(Math.max(0, k - 14), k).map((x) => x.tr);
    const pv = days.slice(Math.max(0, k - 14), k);
    D.fv = bars[D.i0].v; D.dv = 0; for (let j = D.i0; j <= D.i1; j++) D.dv += bars[j].v;
    D.rvol = pv.length >= 3 ? D.fv / (pv.reduce((a, x) => a + bars[x.i0].v, 0) / pv.length || 1) : null;
    D.avol = pv.length >= 3 ? pv.reduce((a, x) => a + x.dv, 0) / pv.length : null;
    if (k >= BTB.look) { const q = days.slice(k - BTB.look, k); D.btL = Math.max(...q.map((x) => x.hi)); D.btAge = BTB.look - q.findIndex((x) => x.hi === D.btL); }
    D.pdc = pc; D.datr = before.length >= 3 ? before.reduce((a, b) => a + b, 0) / before.length : null;
  });

  // HAB Capital momentum (my fixed reading of the course): the 200-candle simple average, the highest high and the average volume of the 20 candles before
  const vArr = bars.map((b) => b.v), s200 = new Array(bars.length).fill(null), hi20 = new Array(bars.length).fill(null), v20 = new Array(bars.length).fill(null);
  { let sum = 0; for (let i = 0; i < bars.length; i++) { sum += c[i]; if (i >= 200) sum -= c[i - 200]; if (i >= 199) s200[i] = sum / 200; if (i >= 20) { let m = -Infinity, vs = 0; for (let j = i - 20; j < i; j++) { m = Math.max(m, h[j]); vs += vArr[j]; } hi20[i] = m; v20[i] = vs / 20; } } }
  const out = [];
  for (const D of days) {
    const seen = new Set(), { i0, i1 } = D;
    const add = (strat, i, dir, stopAt, plan = {}) => {
      const key = strat + dir;
      if (seen.has(key) || atr[i] == null) return;
      const entry = plan.entry ?? c[i], min = 0.5 * atr[i]; // plan.entry: a buy stop filled inside the candle
      let sp = dir * (entry - stopAt), widened = false;
      if (!(sp >= min)) { sp = min; widened = true; }
      sp = Math.ceil(sp / TICK - 1e-6) * TICK;
      if (plan.t1 != null && dir * (plan.t1 - entry) < 0.5 * sp) return; // no room to the strategy's own target
      seen.add(key);
      const stop = entry - dir * sp;
      out.push({ strat, t: bars[i].t, d: bars[i].d, hm: bars[i].hm, dir, entry, stop, stopPts: sp, widened, t1: plan.t1 ?? null, ...outcomes(bars, I, i, dir, entry, stop, cfg.targets, plan) });
    };
    const orH = h[i0], orL = l[i0], orOk = D.datr != null && orH - orL < ORB_MAX * D.datr && bars[i0].hm === 570;
    const sipOk = bars[i0].hm === 570 && c[i0] > o[i0] && o[i0] >= SIP.price && D.datr != null && D.datr >= SIP.atr && D.rvol != null && D.rvol >= SIP.rvol && D.avol >= SIP.vol;
    const btOk = D.btL != null && D.btAge > BTB.rest && D.avol != null && D.avol >= BTB.vol && o[i0] < D.btL && bars[i0].hm === 570; let btDone = false;
    let hodI = i0, lodI = i0, vol = bars[i0].v;
    // Lightning Bolt (bootcamp tradebook), buys: 0 = under VWAP, 1 = pushed through it, 2 = dipped back under, 3 = closed above again
    const LB = { ph: 0, under: c[i0] < vwap[i0] ? 1 : 0, L0: l[i0], H1: null, P: null, j: null };
    const lowTo = [l[i0]], highTo = [h[i0]]; // lowest low / highest high from the open to each candle
    for (let i = i0 + 1; i <= i1; i++) {
      const hm = bars[i].hm, a = atr[i], k = i - i0;
      if (a != null && e9[i] != null && e20[i] != null) {
        for (const dir of [1, -1]) {
          const up = dir > 0, green = up ? c[i] > o[i] : c[i] < o[i], side = (x, y) => dir * (x - y) > 0;
          // ORB on Stocks in Play: a buy stop one cent above the first candle's high, filled inside the candle that trades there
          if (up && sipOk && hm < 900 && h[i] > orH) { const en = Math.max(orH + TICK, o[i]); add('sip', i, 1, en - SIP.stop * D.datr, { entry: en }); }
          // B the Trader, Daily Breakout: the first close above the daily level, out of a tight range pressed against it
          if (up && btOk && !btDone && k >= BTB.cons && hm < 900 && c[i] > D.btL && c[i - 1] <= D.btL) {
            btDone = true; let wh = -Infinity, wl = Infinity; for (let j = i - BTB.cons; j < i; j++) { wh = Math.max(wh, h[j]); wl = Math.min(wl, l[j]); }
            if (wh - wl <= BTB.wide * a && D.btL - wh <= a) add('btb', i, 1, wl - TICK);
          }
          // Opening Range Breakout
          if (orOk && hm < 660 && side(c[i], up ? orH : orL) && side(c[i], vwap[i])) add('orb', i, dir, vwap[i]);
          // HAB Capital momentum: break of the 20-candle high on 1.5 x the average volume, above the 200 average, RSI rising and not yet stretched
          if (up && hm >= 580 && hm < 900 && green && s200[i] != null && c[i] > s200[i] && c[i] > hi20[i] && vArr[i] >= HAB.vol * v20[i] && rsi[i] != null && rsi[i - 1] != null && rsi[i] > rsi[i - 1] && rsi[i] < (cfg.habRsiMax ?? HAB.rsiMax)) add('hab', i, 1, l[i] - TICK);
          // VWAP
          if (hm >= 585 && hm < 900 && k >= 2 && side(c[i - 1], vwap[i - 1]) && side(c[i - 2], vwap[i - 2]) && side(c[i], vwap[i]) && green
            && dir * ((up ? l[i] : h[i]) - vwap[i]) <= 0.25 * a) add('vwap', i, dir, (up ? Math.min(l[i], vwap[i]) : Math.max(h[i], vwap[i])) - dir * TICK);
          // ABCD
          const b = up ? hodI : lodI;
          if (hm >= 580 && hm < 900 && b <= i - 2 && green && side(c[i], up ? h[i - 1] : l[i - 1])) {
            const B = up ? h[b] : l[b], A = up ? lowTo[b - i0] : highTo[b - i0], move = dir * (B - A);
            let C = up ? Infinity : -Infinity;
            for (let j = b + 1; j <= i; j++) C = up ? Math.min(C, l[j]) : Math.max(C, h[j]);
            if (move >= 3 * a && dir * (C - A) >= 0.382 * move && dir * (B - C) >= 0.236 * move && dir * (B - (up ? h[i] : l[i])) > 0) add('abcd', i, dir, C - dir * TICK, { t1: B });
          }
          // Moving Average Trend (9 EMA)
          if (hm >= 660 && hm < 900 && k >= 6 && side(e9[i], e20[i]) && green && side(c[i], e9[i]) && dir * ((up ? l[i] : h[i]) - e9[i]) <= 0.1 * a) {
            let held = true;
            for (let j = i - 6; j < i; j++) if (!side(c[j], e9[j])) { held = false; break; }
            if (held) add('ema9', i, dir, e9[i] - dir * 0.1 * a);
          }
          // Red-to-Green (and Green-to-Red)
          if (D.pdc != null && hm < 720 && side(D.pdc, o[i0]) && side(D.pdc, c[i]) && side(c[i], vwap[i]) && green && bars[i].v >= 1.5 * (vol / k)) add('r2g', i, dir, vwap[i], { t1: D.pdc, full: true });
          // Bottom reversal (dir 1) and top reversal (dir -1)
          if (hm >= 585 && hm < 900 && green && side(c[i], up ? h[i - 1] : l[i - 1])) {
            let run = 0, ext = up ? l[i] : h[i], rx = up ? Infinity : -Infinity;
            for (let j = i - 1; j >= i0 && (up ? c[j] < o[j] : c[j] > o[j]); j--) { run++; ext = up ? Math.min(ext, l[j]) : Math.max(ext, h[j]); if (rsi[j] != null) rx = up ? Math.min(rx, rsi[j]) : Math.max(rx, rsi[j]); }
            if (run >= 5 && (up ? rx < 20 : rx > 80)) {
              const sp = Math.max(dir * (c[i] - ext) + TICK, 0.5 * a);
              const t1 = [vwap[i], e9[i], e20[i]].filter((p) => dir * (p - c[i]) >= 0.5 * sp).sort((x, y) => dir * (x - y))[0];
              if (t1 != null) add('reversal', i, dir, ext - dir * TICK, { t1, full: true });
            }
          }
        }
      }
      // ---- Peak Capital bootcamp tradebook entries, buys only, read on 5-minute candles (the course reads 1-minute too)
      if (a != null) {
        // 5-minute ORB: the first candle is small (a third of the daily ATR at most), green, with a real body and no
        // rejection wick; candle 2 or 3 trades above its BODY (not its wick); not far from VWAP; stop just under VWAP
        if (k <= 2 && D.datr != null && bars[i0].hm === 570 && vwap[i - 1] != null) {
          const r0 = h[i0] - l[i0], body0 = c[i0] - o[i0], level = c[i0] + TICK, st = vwap[i - 1] - TICK;
          if (r0 > 0 && r0 <= 0.33 * D.datr && body0 >= 0.4 * r0 && h[i0] - c[i0] <= 0.25 * r0 && h[i] >= level && level > vwap[i - 1]) {
            const entry = Math.max(o[i], level);
            if (entry - vwap[i - 1] <= 1.5 * a && !(o[i] >= level && l[i] <= st)) add('borb', i, 1, st, { entry });
          }
        }
        // Lightning Bolt: a move up through VWAP, a dip back through it that gives back less than half the move,
        // then a close above VWAP and a higher close on the next candle; stop under the low of the dip
        if (LB.ph === 0) { if (c[i] < vwap[i]) { LB.under++; LB.L0 = Math.min(LB.L0, l[i]); } else if (LB.under >= 2) { LB.ph = 1; LB.H1 = h[i]; } else { LB.under = 0; LB.L0 = l[i]; } }
        else if (LB.ph === 1) { if (c[i] >= vwap[i]) LB.H1 = Math.max(LB.H1, h[i]); else { LB.ph = 2; LB.P = l[i]; } }
        else if (LB.ph === 2) {
          LB.P = Math.min(LB.P, l[i]);
          if (LB.H1 - LB.P >= 0.5 * (LB.H1 - LB.L0)) { LB.ph = 0; LB.under = c[i] < vwap[i] ? 2 : 0; LB.L0 = LB.P; } // too deep: it is a new fall, not a dip
          else if (c[i] > vwap[i]) { LB.ph = 3; LB.j = i; }
        } else if (LB.ph === 3) {
          if (c[i] > c[LB.j] && c[i] > vwap[i]) { if (hm >= 580 && hm < 900 && LB.H1 - LB.L0 >= 2 * a) add('bolt', i, 1, LB.P - TICK); LB.ph = 1; LB.H1 = Math.max(LB.H1, h[i]); }
          else if (c[i] < vwap[i]) { LB.ph = 2; LB.P = Math.min(LB.P, l[i]); }
          else LB.j = i;
        }
        // ABCD at the 9 EMA: a run of 3 ATR or more to the high of the day, a pullback of 40 to 70% whose low
        // reaches the 9 EMA, then a green candle closing above the high of the one before, still under B
        if (e9[i] != null && hm >= 585 && hm < 900 && hodI <= i - 2 && c[i] > o[i] && c[i] > h[i - 1] && h[i] < h[hodI]) {
          const B = h[hodI], A = lowTo[hodI - i0], move = B - A;
          let C = Infinity, cj = i; for (let j = hodI + 1; j <= i; j++) if (l[j] < C) { C = l[j]; cj = j; }
          const back = (B - C) / move;
          if (move >= 3 * a && back >= 0.4 && back <= 0.7 && e9[cj] != null && C <= e9[cj] + 0.25 * a && C >= e9[cj] - a) add('babcd', i, 1, C - TICK);
        }
      }
      // AtradeZ, first hour, buys only (Day Trading Roadmap: scenarios 2 and 4 of the market open)
      if (a != null && hm < 630 && c[i] > o[i] && c[i] > h[i - 1] && bars[i].v > bars[i - 1].v) {
        const open = o[i0], run = h[hodI] - open;
        if (hodI <= i - 2 && run >= a) { // scenario 2: up from the open, back toward the open, up again
          let P = Infinity; for (let j = hodI + 1; j <= i; j++) P = Math.min(P, l[j]);
          if (P <= open + 0.5 * run && P >= open - 0.25 * a) add('atz2', i, 1, P - TICK, { scale: 'atz' });
        }
        const drop = open - l[lodI];
        if (lodI <= i - 2 && c[i0] < open && drop >= 0.5 * a && drop <= 3 * a) { // scenario 4: weak drop, higher low, break of the last high
          let HL = Infinity, top = -Infinity;
          for (let j = lodI + 1; j <= i; j++) { HL = Math.min(HL, l[j]); if (j < i) top = Math.max(top, h[j]); }
          if (HL > l[lodI] && c[i] > top) add('atz4', i, 1, HL - TICK, { scale: 'atz' });
        }
      }
      if (h[i] > h[hodI]) hodI = i;
      if (l[i] < l[lodI]) lodI = i;
      lowTo.push(Math.min(lowTo.at(-1), l[i])); highTo.push(Math.max(highTo.at(-1), h[i]));
      vol += bars[i].v;
    }
  }
  return out;
}

// Goldorack and the Aziz entries of one stock, in the same shape
export function allSignals(raw, cfg) {
  const base = [...goldorackSignals(raw, cfg).map((s) => ({ strat: 'goldorack', ...s, managed: null, widened: false, t1: null })), ...azizSignals(raw, cfg)];
  // the A+ setup (lib/aplus.js) needs SPY's candles; its two stock checks (✓, gap) are applied in counted() below
  if (!cfg.spy) return base;
  const sm = cfg.spy instanceof Map ? cfg.spy : spyMap(cfg.spy); // the ABCD 2R setup (lib/abcd2.js) needs SPY too; its gap check is applied in counted()
  return [...base, ...aplusSignals(raw, base, sm), ...ab2Signals(raw, base, sm)];
}

// ---------------------------------------------------------------- the comparison for the page
const counted = (db) => db.strat.all().filter((r) => (r.strat !== 'aplus' || aplusStock(r.ctx)) && (r.strat !== 'abcd2' || ab2Stock(r.ctx)));
const has = (r, key) => key === 'm' || r.res?.[key] != null; // an entry frozen before a target was added has no result for it
const valueOf = (r, key) => (key === 'm' ? (r.strat === 'goldorack' ? r.res[MANAGED_GOLDORACK] : r.managed) : r.res[key]);
const wonAt = (r, key) => (key === 'm' ? (r.strat === 'goldorack' ? r.res[MANAGED_GOLDORACK] >= Number(MANAGED_GOLDORACK) - 1e-9 : r.managed > 1e-9) : r.res[key] >= Number(key) - 1e-9);
function sum(rows, keys) {
  const o = { n: rows.length, t: {} };
  for (const key of keys) {
    const rs = rows.filter((r) => has(r, key)), win = rs.filter((r) => wonAt(r, key)).length, totalR = rs.reduce((a, r) => a + valueOf(r, key), 0);
    o.t[key] = { n: rs.length, win, pct: rs.length ? (win / rs.length) * 100 : null, ...winRange(win, rs.length), totalR, expR: rs.length ? totalR / rs.length : null, needPct: key === 'm' ? null : 100 / (1 + Number(key)) };
  }
  return o;
}
// Would a strategy have passed Trade The Pool's Edge evaluation in this stretch? Buys on stocks with a ✓ only, taken
// in the order they came, under a day plan (how many trades, how much at risk). Each trading day is tried as a start
// day: the run ends when the profit target is reached (passed), when the balance falls the max loss below its best
// end of day or a day loses the daily loss (failed), or when the data ends (still open).
// Simplifications: a trade's result is booked on its entry day in entry order (exits are not timed, so two trades of
// one day may in truth overlap), and no commission or slippage is taken off.
function edgeRuns(rows, key, plan, edge, allDays) {
  const byDay = new Map();
  for (const r of rows) { if (!byDay.has(r.d)) byDay.set(r.d, []); byDay.get(r.d).push(r); }
  const pnl = allDays.map((d) => {
    let p = 0, k = 0;
    for (const r of byDay.get(d) || []) { if (k >= plan.perDay || p <= -plan.dayLimit + 1e-9) break; p += valueOf(r, key) * plan.risk; k++; }
    return { p, k };
  });
  const run = (from) => {
    let bal = 0, peak = 0;
    for (let i = from; i < pnl.length; i++) {
      bal += pnl[i].p;
      if (pnl[i].p <= -edge.dailyLoss || bal <= peak - edge.maxLoss) return { out: 'failed', days: i - from + 1, bal };
      if (bal >= edge.target) return { out: 'passed', days: i - from + 1, bal };
      peak = Math.max(peak, bal);
    }
    return { out: 'open', days: pnl.length - from, bal };
  };
  const runs = allDays.map((_, i) => run(i)), passed = runs.filter((x) => x.out === 'passed'), failed = runs.filter((x) => x.out === 'failed');
  const med = (a) => { if (!a.length) return null; const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  let bal = 0, peak = 0, low = 0; const curve = pnl.map((x) => { bal += x.p; low = Math.min(low, bal - peak); peak = Math.max(peak, bal); return Math.round(bal); });
  return { trades: pnl.reduce((a, x) => a + x.k, 0), total: Math.round(bal), deepest: Math.round(low), first: runs[0] || null, passed: passed.length, failed: failed.length, open: runs.length - passed.length - failed.length, medPass: med(passed.map((x) => x.days)), medFail: med(failed.map((x) => x.days)), curve };
}
export function stratView(db, targets, edge = null) {
  const keys = [...targets.map(String), 'm'];
  const all = counted(db), closed = all.filter((r) => !r.live).sort((a, b) => a.t - b.t);
  const days = [...new Set(closed.map((r) => r.d))].sort();
  const sides = {}, curves = {};
  // long = buys on every stock pick, all = shorts too, atz = buys on stocks with the AtradeZ tag only
  for (const [side, test] of [['long', (r) => r.dir > 0], ['all', () => true], ['atz', (r) => r.dir > 0 && !!r.ctx?.atradez]]) {
    sides[side] = {}; curves[side] = {};
    for (const s of STRATS) {
      const rows = closed.filter((r) => r.strat === s.id && test(r));
      sides[side][s.id] = sum(rows, keys);
      curves[side][s.id] = Object.fromEntries(keys.map((key) => { let acc = 0; return [key, days.map((d) => { for (const r of rows) if (r.d === d && has(r, key)) acc += valueOf(r, key); return Math.round(acc * 100) / 100; })]; }));
    }
  }
  // ---- deeper looks, buys only: how rough the ride was, week by week, by time of day, by kind of stock, by source
  const longs = closed.filter((r) => r.dir > 0), r2 = (x) => Math.round(x * 100) / 100;
  const monday = (d) => { const t = new Date(d + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() - ((t.getUTCDay() + 6) % 7)); return t.toISOString().slice(0, 10); };
  const weeks = [...new Set(days.map(monday))].sort();
  const SLOTS = [['09:35 to 10:00', 570, 600], ['10:00 to 10:30', 600, 630], ['10:30 to 11:00', 630, 660], ['11:00 to 13:00', 660, 780], ['13:00 to 16:00', 780, 960]];
  const KINDS = [['Aziz ✓ stocks', (r) => r.ctx?.tier === 1], ['AtradeZ ✓ stocks', (r) => r.ctx?.tier === 2], ['Top four, no ✓', (r) => (r.ctx?.tier ?? 3) === 3]];
  const SRC = [['Days the app saw live', (r) => !r.ctx?.rebuilt], ['Days rebuilt from candles', (r) => !!r.ctx?.rebuilt]];
  const mini = (rows, key) => { const rs = rows.filter((r) => has(r, key)); return { n: rs.length, win: rs.filter((r) => wonAt(r, key)).length, R: r2(rs.reduce((a, r) => a + valueOf(r, key), 0)) }; };
  const deep = {};
  for (const st of STRATS) {
    const rows = longs.filter((r) => r.strat === st.id), o = { risk: {}, weekly: {}, slots: {}, kinds: {}, src: {} };
    for (const key of keys) {
      const rs = rows.filter((r) => has(r, key));
      let acc = 0, peak = 0, dd = 0, streak = 0, worstStreak = 0;
      for (const r of rs) { const v = valueOf(r, key); acc += v; peak = Math.max(peak, acc); dd = Math.max(dd, peak - acc); if (wonAt(r, key)) streak = 0; else { streak++; worstStreak = Math.max(worstStreak, streak); } }
      const byDay = new Map(); for (const r of rs) byDay.set(r.d, (byDay.get(r.d) || 0) + valueOf(r, key));
      const dv = [...byDay.values()];
      o.risk[key] = { dd: r2(dd), streak: worstStreak, worstDay: dv.length ? r2(Math.min(...dv)) : 0, bestDay: dv.length ? r2(Math.max(...dv)) : 0, greenDays: dv.filter((v) => v > 0).length, days: dv.length };
      o.weekly[key] = weeks.map((w) => r2(rs.filter((r) => monday(r.d) === w).reduce((a, r) => a + valueOf(r, key), 0)));
      o.slots[key] = SLOTS.map(([, a, b]) => mini(rows.filter((r) => r.hm >= a && r.hm < b), key));
      o.kinds[key] = KINDS.map(([, f]) => mini(rows.filter(f), key));
      o.src[key] = SRC.map(([, f]) => mini(rows.filter(f), key));
    }
    deep[st.id] = o;
  }
  let sim = null;
  if (edge) {
    const plans = [{ name: `One trade a day at $${edge.dayRisk}`, perDay: 1, risk: edge.dayRisk, dayLimit: edge.dayRisk }, { name: `Up to two trades a day at $${edge.dayRisk / 2}`, perDay: 2, risk: edge.dayRisk / 2, dayLimit: edge.dayRisk }, { name: `One trade a day at $${edge.dayRisk / 2}`, perDay: 1, risk: edge.dayRisk / 2, dayLimit: edge.dayRisk / 2 }];
    sim = { edge, plans: plans.map((p) => p.name), by: {} };
    for (const st of STRATS) {
      const rows = longs.filter((r) => r.strat === st.id && (r.ctx?.tier ?? 3) < 3);
      if (rows.length < 20) continue;
      sim.by[st.id] = Object.fromEntries(keys.map((key) => [key, plans.map((p) => edgeRuns(rows.filter((r) => has(r, key)), key, p, edge, days))]));
    }
  }
  return {
    strats: STRATS, keys, managedGoldorack: MANAGED_GOLDORACK, days, sides, curves, sim,
    weeks, slotNames: SLOTS.map((x) => x[0]), kindNames: KINDS.map((x) => x[0]), srcNames: SRC.map((x) => x[0]), deep,
    liveDays: new Set(closed.filter((r) => !r.ctx?.rebuilt).map((r) => r.d)).size, rebuiltDays: new Set(closed.filter((r) => r.ctx?.rebuilt).map((r) => r.d)).size,
    counts: { rows: all.length, open: all.length - closed.length, stockDays: db.stratdays.size, stocks: new Set(all.map((r) => r.sym)).size, since: days[0] ?? null, until: days.at(-1) ?? null },
    recent: all.sort((a, b) => b.t - a.t).slice(0, 80).map((r) => ({ strat: r.strat, sym: r.sym, t: r.t, d: r.d, dir: r.dir, entry: r.entry, stop: r.stop, res: r.res, managed: r.managed, live: r.live })),
  };
}

export function stratCsv(db, targets) {
  const q = (v) => { if (v == null) return ''; const s = String(typeof v === 'number' ? Math.round(v * 1e4) / 1e4 : v); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  const hhmm = (m) => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
  const cols = ['strategy', 'date', 'timeNY', 'sym', 'side', 'entry', 'stop', 'stopDistance', 'stopWidened', 'firstTarget', ...targets.map((t) => 'result' + t + 'R'), 'resultOwnExitR', 'open', 'scannerScore', 'scannerTier', 'gap'];
  const rows = counted(db).sort((a, b) => a.t - b.t || (a.strat < b.strat ? -1 : 1)).map((r) => [r.strat, r.d, hhmm(r.hm), r.sym, r.dir > 0 ? 'long' : 'short', r.entry, r.stop, r.stopPts, r.widened ? 1 : 0, r.t1,
    ...targets.map((t) => (r.live ? '' : r.res[t])), r.live ? '' : r.managed, r.live ? 1 : 0, r.ctx?.score, r.ctx?.tier, r.ctx?.gap].map(q).join(','));
  return [cols.join(','), ...rows].join('\r\n') + '\r\n';
}

// ---------------------------------------------------------------- live cards
// What an entry looks like on a stock right now, long side only (shares are bought only): the steps of its rule on
// the last closed candle, the plan (entry, stop, shares) and, once the entry happened, how the trade stands.
// cfg: risk1, risk2, buyingPower, commission, commissionMin.
function liveKit(raw, userCfg, extra = []) {
  const cfg = { ...DEFAULTS, ...userCfg };
  const all = raw?.bars || [], bars = all.filter((b) => b.hm >= 570 && b.hm < 960 && b.t + 300 <= raw.time);
  if (bars.length < 40) return { err: { ok: false, why: 'Not enough 5-minute candles for this stock yet.' } };
  const I = indicators(bars, cfg), { c, h, l, atr } = I, k = bars.length - 1, day = bars[k].d;
  if (atr[k] == null) return { err: { ok: false, why: 'Indicators are not ready on this stock yet.' } };
  const sessionOpen = day === all.at(-1).d; // false before the bell: the last regular candle is still yesterday's
  let i0 = k; while (i0 > 0 && bars[i0 - 1].d === day) i0--;
  const trs = []; let pc = null, hi = -Infinity, lo = Infinity; // daily ATR from the days before
  for (let i = 0; i < i0; i++) {
    hi = Math.max(hi, h[i]); lo = Math.min(lo, l[i]);
    if (i === i0 - 1 || bars[i + 1].d !== bars[i].d) { trs.push(pc == null ? hi - lo : Math.max(hi - lo, Math.abs(hi - pc), Math.abs(lo - pc))); pc = c[i]; hi = -Infinity; lo = Infinity; }
  }
  const before = trs.slice(-14), datr = before.length >= 3 ? before.reduce((x, y) => x + y, 0) / before.length : null;
  const a = atr[k];
  const fees = (q) => (q > 0 ? 2 * Math.max(cfg.commissionMin, q * cfg.commission) : 0);
  const size = (risk, entry, sp) => {
    const cap = cfg.buyingPower > 0 ? Math.floor(cfg.buyingPower / entry) : Infinity;
    let q = Math.floor(risk / (sp + 2 * cfg.commission) + 1e-9);
    while (q > 0 && q * sp + fees(q) > risk + 1e-6) q--;
    const sh = Math.min(q, cap);
    return { shares: sh, capped: q > cap, value: sh * entry, fees: fees(sh), risk: sh * sp + fees(sh) };
  };
  const sigs = sessionOpen ? [...azizSignals(raw, cfg), ...extra].filter((s) => s.d === day && s.dir === 1) : [];
  const build = (id, stopNow, steps, state, halfR = 1) => {
    const s = sigs.find((x) => x.strat === id);
    let entry = c[k], sp = Math.max(entry - stopNow, 0.5 * a), widened = !(entry - stopNow >= 0.5 * a), trade = null;
    sp = Math.ceil(sp / TICK - 1e-6) * TICK;
    if (s) {
      entry = s.entry; sp = s.stopPts; widened = s.widened;
      let top = -Infinity; for (let j = k; j >= 0 && bars[j].t > s.t; j--) top = Math.max(top, h[j]);
      const half = top >= entry + sp * halfR;
      trade = { t: s.t, fresh: s.t === bars[k].t, open: s.live, half, nowR: (c[k] - entry) / sp, result: s.live ? null : s.managed, res: s.res,
        stage: s.live ? (half ? 'half' : 'open') : s.managed <= -1 + 1e-9 ? 'stopped' : 'closed' };
    }
    return {
      id, state: s ? (trade.fresh ? 'go' : trade.open ? 'in' : 'done') : state, steps, trade, widened,
      plan: { dir: 1, entry, stop: entry - sp, stopPts: sp, tps: cfg.targets.map((r) => ({ r, price: entry + sp * r })), size1: size(cfg.risk1, entry, sp), size2: size(cfg.risk2, entry, sp) },
    };
  };
  return { cfg, bars, I, k, i0, n: k - i0, hm: bars[k].hm, a, datr, sessionOpen, build };
}
const usd = (v) => '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3));

// Aziz: the Opening Range Breakout and the VWAP entry
export function azizLive(raw, userCfg = {}) {
  const K = liveKit(raw, userCfg);
  if (K.err) return K.err;
  const { bars, I, k, i0, n, hm, a, datr, sessionOpen, build } = K, { c, h, l, vwap } = I;
  const orH = h[i0], orL = l[i0], range = orH - orL, small = datr == null ? null : range < ORB_MAX * datr;
  const two = n >= 1 && c[k] > vwap[k] && c[k - 1] > vwap[k - 1];
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: a, datr,
    levels: { orh: sessionOpen ? orH : null, orl: sessionOpen ? orL : null, vwap: vwap[k], ema9: I.E[0][k], ema20: I.E[1][k] },
    orb: build('orb', vwap[k], [
      { label: 'The first 5-minute candle is small (under 30% of the daily ATR)', ok: sessionOpen ? small : null, note: sessionOpen ? `range ${usd(range)}${datr != null ? ', daily ATR ' + usd(datr) : ', daily ATR not known yet'}` : 'known at 09:35' },
      { label: 'A 5-minute candle closed above its high', ok: sessionOpen && n >= 1 ? c[k] > orH : null, note: sessionOpen ? `high ${usd(orH)}, last close ${usd(c[k])}` : '' },
      { label: 'The price is above VWAP', ok: sessionOpen ? c[k] > vwap[k] : null, note: `VWAP ${usd(vwap[k])}` },
      { label: 'Before 11:00 New York', ok: sessionOpen ? hm + 5 < 660 : null, note: '' },
    ], !sessionOpen ? 'pre' : small === false ? 'invalid' : hm + 5 >= 660 ? 'over' : 'wait'),
    vwap: build('vwap', Math.min(l[k], vwap[k]) - TICK, [
      { label: 'After 09:45 New York', ok: sessionOpen ? hm + 5 >= 585 : null, note: '' },
      { label: 'Two closes above VWAP (it holds)', ok: sessionOpen ? two : null, note: `VWAP ${usd(vwap[k])}, last close ${usd(c[k])}` },
      { label: 'A candle came back to VWAP (within a quarter ATR)', ok: sessionOpen ? two && l[k] - vwap[k] <= 0.25 * a : null, note: `last low ${usd(l[k])} is ${usd(Math.abs(l[k] - vwap[k]))} ${l[k] >= vwap[k] ? 'above' : 'below'} VWAP` },
      { label: 'That candle closed green above VWAP', ok: sessionOpen ? c[k] > bars[k].o && c[k] > vwap[k] : null, note: '' },
    ], !sessionOpen ? 'pre' : hm + 5 >= 900 ? 'over' : 'wait'),
  };
}

// AtradeZ: the two tradable scenarios of the market open (Day Trading Roadmap)
export function atradezLive(raw, userCfg = {}) {
  const K = liveKit(raw, userCfg);
  if (K.err) return K.err;
  const { bars, I, k, i0, n, hm, a, sessionOpen, build } = K, { c, h, l, vwap } = I, open = bars[i0].o;
  let hodI = i0, lodI = i0;
  for (let i = i0; i < k; i++) { if (h[i] > h[hodI]) hodI = i; if (l[i] < l[lodI]) lodI = i; }
  const mn = (from) => { let x = Infinity; for (let j = from; j <= k; j++) x = Math.min(x, l[j]); return x; };
  const run = h[hodI] - open, P = hodI < k ? mn(hodI + 1) : l[k];
  const drop = open - l[lodI], HL = lodI < k ? mn(lodI + 1) : l[k];
  let since = -Infinity; for (let j = lodI + 1; j < k; j++) since = Math.max(since, h[j]);
  const green = c[k] > bars[k].o, vol = n >= 1 && bars[k].v > bars[k - 1].v, early = hm + 5 < 630;
  const strong = n >= 2 && bars[i0].c > open && c[k] >= h[hodI] && l[k] > open && hodI >= k - 1 && P > open + 0.5 * run; // straight up, no pullback
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: a,
    levels: { open: sessionOpen ? open : null, hod: sessionOpen ? Math.max(h[hodI], h[k]) : null, lod: sessionOpen ? Math.min(l[lodI], l[k]) : null, vwap: vwap[k], ema9: I.E[0][k], ema20: I.E[1][k] },
    scene: !sessionOpen ? null : drop > 3 * a ? 3 : strong ? 1 : bars[i0].c < open || drop >= 0.5 * a ? 4 : 2,
    atz2: build('atz2', P - TICK, [
      { label: 'The price ran up from the open (1 ATR or more)', ok: sessionOpen ? run >= a : null, note: sessionOpen ? `open ${usd(open)}, high ${usd(h[hodI])}` : '' },
      { label: 'It pulled back toward the open (gave back half the run or more, not under the open)', ok: sessionOpen ? run >= a && hodI <= k - 2 && P <= open + 0.5 * run && P >= open - 0.25 * a : null, note: sessionOpen && hodI < k ? `pullback low ${usd(P)}` : '' },
      { label: 'A green candle closed above the high of the candle before', ok: sessionOpen && n >= 1 ? green && c[k] > h[k - 1] : null, note: '' },
      { label: 'On more volume than the candle before', ok: sessionOpen ? vol : null, note: '' },
      { label: 'Before 10:30 New York (first hour only)', ok: sessionOpen ? early : null, note: '' },
    ], !sessionOpen ? 'pre' : !early ? 'over' : 'wait'),
    atz4: build('atz4', HL - TICK, [
      { label: 'The stock opened down: first candle red', ok: sessionOpen ? bars[i0].c < open : null, note: sessionOpen ? `open ${usd(open)}, low of day ${usd(l[lodI])}` : '' },
      { label: 'The drop is weak (between half an ATR and 3 ATR)', ok: sessionOpen ? drop >= 0.5 * a && drop <= 3 * a : null, note: sessionOpen ? `dropped ${usd(Math.max(0, drop))}, ATR ${usd(a)}` : '' },
      { label: 'A higher low held for two candles', ok: sessionOpen ? lodI <= k - 2 && HL > l[lodI] : null, note: sessionOpen && lodI < k ? `higher low ${usd(HL)}` : '' },
      { label: 'A green candle closed above the high since the low, on more volume', ok: sessionOpen && lodI <= k - 2 ? green && c[k] > since && vol : sessionOpen ? false : null, note: Number.isFinite(since) ? `high to beat ${usd(since)}` : '' },
      { label: 'Before 10:30 New York (first hour only)', ok: sessionOpen ? early : null, note: '' },
    ], !sessionOpen ? 'pre' : drop > 3 * a ? 'invalid' : !early ? 'over' : 'wait'),
  };
}

// The A+ setup, live: one card for the Goldorack signal and one for the ABCD entry, each with the checks of lib/aplus.js
export function aplusLive(raw, spy, userCfg = {}, pick = {}) {
  const cfg = { ...DEFAULTS, ...userCfg }, stockOk = aplusStock(pick);
  const base = stockOk ? [...goldorackSignals(raw, cfg).map((s) => ({ strat: 'goldorack', ...s, managed: null, widened: false, t1: null })), ...azizSignals(raw, cfg).filter((s) => s.strat === 'abcd')] : [];
  const sm = spyMap(spy), extra = aplusSignals(raw, base, sm).map((s) => ({ ...s, strat: s.via === 'goldorack' ? 'apg' : 'apa' }));
  const K = liveKit(raw, userCfg, extra);
  if (K.err) return K.err;
  const { bars, I, k, i0, hm, a, sessionOpen, build } = K, { c, l, vwap } = I, day = bars[k].d, L = dayLevels(raw), lv = sessionOpen ? L.get(day) : L.get('next');
  let cLow = l[k]; for (let j = k; j >= Math.max(i0, k - 5); j--) cLow = Math.min(cLow, l[j]);
  const stock = { label: 'The stock has a ✓ on the scanner and gapped less than ' + APLUS.gapMax + '%', ok: stockOk, note: pick.gap != null ? 'gap ' + (pick.gap > 0 ? '+' : '') + pick.gap.toFixed(1) + '%' : '' };
  const steps = (stopNow, entry) => {
    const sp = Math.max(c[k] - stopNow, 0.5 * a);
    return [stock, ...aplusChecks({ price: c[k], stopPts: sp, vwap: vwap[k], lv, spy: sm.get(bars[k].t) }).map((x) => ({ label: x.label, ok: sessionOpen ? x.ok : null, note: x.note })), entry];
  };
  const got = (id) => sessionOpen && extra.some((s) => s.strat === id && s.d === day);
  const state = (end) => (!sessionOpen ? 'pre' : !stockOk ? 'invalid' : hm + 5 >= end ? 'over' : 'wait');
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: a,
    levels: { vwap: vwap[k], ema9: I.E[0][k], ema20: I.E[1][k], vah: lv?.vah ?? null, poc: lv?.poc ?? null, val: lv?.val ?? null, h3: lv?.h3 ?? null, h4: lv?.h4 ?? null, yhigh: lv?.yhigh ?? null },
    apg: build('apg', c[k] - cfg.atrMult * a, steps(c[k] - cfg.atrMult * a, { label: 'A Goldorack signal (4 of 4) on a closed candle, with every check above passed', ok: sessionOpen ? got('apg') : null, note: '09:30 to 11:00 New York' }), state(660), APLUS.halfR),
    apa: build('apa', cLow - TICK, steps(cLow - TICK, { label: 'An ABCD entry (run, higher low, close above the prior candle\'s high), with every check above passed', ok: sessionOpen ? got('apa') : null, note: 'stop one cent under the pullback low' }), state(900), APLUS.halfR),
  };
}

// The ABCD 2R setup, live: one card with the pattern (run, pullback, entry) and the four checks of lib/abcd2.js
export function abcd2Live(raw, spy, userCfg = {}, pick = {}) {
  const cfg = { ...DEFAULTS, ...userCfg }, stockOk = ab2Stock(pick);
  const base = azizSignals(raw, cfg).filter((s) => s.strat === 'abcd' && s.dir === 1);
  const sm = spyMap(spy), extra = stockOk ? ab2Signals(raw, base, sm).map((s) => ({ ...s, strat: 'ab2' })) : [];
  const K = liveKit(raw, userCfg, extra);
  if (K.err) return K.err;
  const { bars, I, k, i0, hm, a, sessionOpen, build } = K, { c, h, l, vwap } = I, day = bars[k].d;
  let bI = i0; for (let j = i0; j <= k; j++) if (h[j] > h[bI]) bI = j;
  let A = l[i0]; for (let j = i0; j <= bI; j++) A = Math.min(A, l[j]);
  let C = null; for (let j = bI + 1; j <= k; j++) C = C == null ? l[j] : Math.min(C, l[j]);
  const B = h[bI], run = B - A, pull = C != null && run > 0 ? (B - C) / run : null;
  const stopNow = (C ?? l[k]) - TICK, sp = Math.max(c[k] - stopNow, 0.5 * a);
  const fired = sessionOpen && base.some((s) => s.d === day), got = sessionOpen && extra.some((s) => s.d === day);
  const on = (v) => (sessionOpen ? v : null), pc = (v) => (v * 100).toFixed(0) + '%';
  const checks = ab2Checks({ hm, price: c[k], stopPts: sp, spy: sm.get(bars[k].t) });
  const steps = [
    { label: 'The stock gapped between ' + AB2.gapMin + '% and ' + AB2.gapMax + '% at the open', ok: pick.gap != null ? stockOk : null, note: pick.gap != null ? 'gap ' + (pick.gap > 0 ? '+' : '') + pick.gap.toFixed(1) + '%' : '' },
    { label: 'A to B: the run from the low to the high of the day is 3 ATR or more', ok: on(run >= 3 * a), note: sessionOpen ? `A ${usd(A)}, B ${usd(B)}: ${(run / a).toFixed(1)} ATR` : '' },
    { label: 'B to C: the pullback gives back between 24% and 62% of the run', ok: on(pull == null ? false : pull >= 0.236 && pull <= 0.618), note: sessionOpen ? (C == null ? 'no pullback yet: the high of the day is this candle' : `C ${usd(C)}: ${pc(pull)} of the run`) : '' },
    ...checks.map((x) => ({ label: x.label, ok: on(x.ok), note: x.note })),
    { label: 'D: a green candle closes above the high of the candle before it, still below B', ok: on(got), note: fired && !got ? 'today\'s ABCD entry came without every check: no trade' : 'stop one cent under C' },
  ];
  const state = !sessionOpen ? 'pre' : !stockOk ? 'invalid' : (fired && !got) || hm + 5 >= AB2.to ? 'over' : 'wait';
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: a,
    levels: { vwap: vwap[k], ema9: I.E[0][k], ema20: I.E[1][k], a: sessionOpen ? A : null, b: sessionOpen ? B : null, c: sessionOpen ? C : null },
    ab2: build('ab2', stopNow, steps, state, AB2.halfR),
  };
}

// HAB Capital, live: the momentum breakout (a fixed 5-minute reading of the course's "momentum" checklist)
export function habLive(raw, userCfg = {}) {
  const K = liveKit(raw, userCfg);
  if (K.err) return K.err;
  const { bars, I, k, hm, sessionOpen, build } = K, { c, h, l, vwap, rsi } = I;
  let s200 = null; if (k >= HAB.sma - 1) { let s = 0; for (let j = k - HAB.sma + 1; j <= k; j++) s += c[j]; s200 = s / HAB.sma; }
  let res = -Infinity, vs = 0; for (let j = k - HAB.look; j < k; j++) { res = Math.max(res, h[j]); vs += bars[j].v; }
  const v20 = vs / HAB.look, on = (v) => (sessionOpen ? v : null), o = bars[k].o;
  const steps = [
    { label: 'Trend: the price is above the 200-candle average (SMA 200)', ok: on(s200 == null ? null : c[k] > s200), note: s200 == null ? 'not enough candles yet' : 'SMA 200 ' + usd(s200) },
    { label: 'Breakout: the candle closes above the highest high of the 20 candles before it', ok: on(c[k] > res), note: 'resistance ' + usd(res) + ', last close ' + usd(c[k]) },
    { label: 'Volume: the candle trades 1.5 times the average of the 20 before it, or more', ok: on(bars[k].v >= HAB.vol * v20), note: v20 > 0 ? (bars[k].v / v20).toFixed(1) + ' x the average' : '' },
    { label: 'RSI is rising and under ' + HAB.rsiMax + ' (not stretched yet)', ok: on(rsi[k] != null && rsi[k - 1] != null && rsi[k] > rsi[k - 1] && rsi[k] < HAB.rsiMax), note: rsi[k] != null ? 'RSI ' + rsi[k].toFixed(0) + (rsi[k - 1] != null ? ', before ' + rsi[k - 1].toFixed(0) : '') : '' },
    { label: 'A green candle that closes between 09:45 and 15:00 New York', ok: on(c[k] > o && hm >= 580 && hm < 900), note: 'stop one cent under this candle\'s low' },
  ];
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: K.a,
    levels: { vwap: vwap[k], ema9: I.E[0][k], ema20: I.E[1][k], sma200: s200, res: sessionOpen ? res : null },
    hab: build('hab', l[k] - TICK, steps, !sessionOpen ? 'pre' : hm + 5 >= 900 ? 'over' : 'wait', 1),
  };
}

// ORB on Stocks in Play, live: the published 5-minute opening range breakout (Zarattini, Barbon, Aziz 2024), buys only
export function sipLive(raw, userCfg = {}) {
  const K = liveKit(raw, userCfg);
  if (K.err) return K.err;
  const { bars, I, k, i0, hm, datr, sessionOpen, build } = K, { c, h, l, vwap } = I;
  const firsts = [], vols = []; let dv = 0;
  for (let j = 0; j < i0; j++) { if (!j || bars[j].d !== bars[j - 1].d) { firsts.push(bars[j].v); if (j) vols.push(dv); dv = 0; } dv += bars[j].v; }
  if (i0 > 0) vols.push(dv);
  const f14 = firsts.slice(-14), v14 = vols.slice(-14), avgF = f14.length >= 3 ? f14.reduce((a, b) => a + b, 0) / f14.length : null, avgV = v14.length >= 3 ? v14.reduce((a, b) => a + b, 0) / v14.length : null;
  const o0 = bars[i0].o, orH = h[i0], rvol = avgF ? bars[i0].v / avgF : null, on = (v) => (sessionOpen ? v : null);
  let brokeAt = null; for (let j = i0 + 1; j <= k; j++) if (h[j] > orH) { brokeAt = j; break; }
  const M = (v) => (v == null ? 'not known' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K');
  const steps = [
    { label: 'Price of $5 or more, and about 1 million shares a day or more', ok: on(o0 >= SIP.price && avgV != null && avgV >= SIP.vol), note: 'open ' + usd(o0) + ', average volume ' + M(avgV) + ' (regular hours)' },
    { label: 'The stock moves: daily ATR of 50 cents or more', ok: on(datr == null ? null : datr >= SIP.atr), note: datr == null ? '' : 'daily ATR ' + usd(datr) },
    { label: 'In play: the first 5 minutes trade at least their own 14-day average volume', ok: on(rvol == null ? null : rvol >= SIP.rvol), note: rvol == null ? 'not enough days of candles' : rvol.toFixed(1) + ' x the average first candle' },
    { label: 'The first 5-minute candle is green', ok: on(c[i0] > o0), note: sessionOpen ? usd(o0) + ' to ' + usd(c[i0]) : '' },
    { label: 'The price trades above the first candle\'s high: the buy stop is filled', ok: on(k > i0 ? brokeAt != null : null), note: 'buy stop at ' + usd(orH + TICK) + (brokeAt != null ? ', filled at ' + new Date(bars[brokeAt].t * 1000).toLocaleTimeString('en-US', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }) : '') },
  ];
  const stopNow = Math.max(orH + TICK, c[k]) - SIP.stop * (datr || 0);
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: K.a,
    levels: { vwap: vwap[k], ema9: I.E[0][k], orh: sessionOpen ? orH : null, orl: sessionOpen ? l[i0] : null, buy: sessionOpen ? orH + TICK : null },
    sip: build('sip', stopNow, steps, !sessionOpen ? 'pre' : hm + 5 >= 900 ? 'over' : 'wait', 1),
  };
}

// B the Trader, live: the Daily Breakout (the only buy among his four setups)
export function btLive(raw, userCfg = {}) {
  const K = liveKit(raw, userCfg);
  if (K.err) return K.err;
  const { bars, I, k, i0, hm, sessionOpen, build } = K, { c, h, l, vwap } = I;
  const ds = []; for (let j = 0; j < i0; j++) { if (!j || bars[j].d !== bars[j - 1].d) ds.push({ hi: -Infinity, v: 0 }); const X = ds.at(-1); X.hi = Math.max(X.hi, h[j]); X.v += bars[j].v; }
  const q = ds.slice(-BTB.look), L = q.length >= BTB.look ? Math.max(...q.map((x) => x.hi)) : null, age = L == null ? null : q.length - q.findIndex((x) => x.hi === L);
  const v14 = ds.slice(-14), avgV = v14.length >= 3 ? v14.reduce((a, x) => a + x.v, 0) / v14.length : null, on = (v) => (sessionOpen ? v : null), n = k - i0;
  let wh = -Infinity, wl = Infinity; for (let j = Math.max(i0, k - BTB.cons); j < k; j++) { wh = Math.max(wh, h[j]); wl = Math.min(wl, l[j]); }
  let broke = null; if (L != null) for (let j = i0 + 1; j <= k; j++) if (c[j] > L && c[j - 1] <= L) { broke = j; break; }
  const M = (v) => (v == null ? 'not known' : v >= 1e6 ? (v / 1e6).toFixed(1) + 'M' : Math.round(v / 1e3) + 'K'), tight = n >= BTB.cons && L != null && wh - wl <= BTB.wide * K.a && L - wh <= K.a && wl <= L;
  const steps = [
    { label: 'Volume: about 3 million shares a day or more', ok: on(avgV == null ? null : avgV >= BTB.vol), note: 'average volume ' + M(avgV) + ' (regular hours)' },
    { label: 'A daily level: the high of the last 10 days, made 3 or more days ago', ok: on(L == null ? null : age > BTB.rest), note: L == null ? 'not enough days of candles' : 'level ' + usd(L) + ', made ' + age + ' day' + (age === 1 ? '' : 's') + ' ago' },
    { label: 'Today opened under the level', ok: on(L == null ? null : bars[i0].o < L), note: 'open ' + usd(bars[i0].o) },
    { label: 'Structure: the last 30 minutes are a tight range pressed against the level', ok: on(broke != null && broke < k ? null : n >= BTB.cons ? tight : null), note: n >= BTB.cons && L != null ? 'range ' + usd(wl) + ' to ' + usd(wh) : 'needs 6 candles' },
    { label: 'A 5-minute candle closes above the level, before 15:00 New York', ok: on(L == null ? null : c[k] > L && c[k - 1] <= L && hm < 900), note: L == null ? '' : 'level ' + usd(L) + ', last close ' + usd(c[k]) },
  ];
  return {
    ok: true, sessionOpen, barTime: bars[k].t, close: c[k], atr: K.a,
    levels: { vwap: vwap[k], ema9: I.E[0][k], level: L, rangeLow: sessionOpen && n >= BTB.cons ? wl : null },
    btb: build('btb', wl - TICK, steps, !sessionOpen ? 'pre' : hm + 5 >= 900 ? 'over' : broke != null && broke < k ? 'over' : 'wait', 1),
  };
}
