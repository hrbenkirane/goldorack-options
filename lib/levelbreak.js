// The Level Break setup: the first 5-minute close of the day beyond yesterday's levels, on the UNDERLYING stock.
// A fixed rule, both directions:
//   up = max(value area high, Camarilla H3)      dn = min(value area low, Camarilla L3)     (yesterday's regular session)
//   The break: the first closed candle of the day (from the second one on) that
//     closes above `up` while the candle before closed at or below it, and closes above the session VWAP  -> CALLS
//     closes below `dn` while the candle before closed at or above it, and closes below the session VWAP  -> PUTS
//   Only the first break of the day counts, whichever direction. It is traded when
//     the candle STARTS between 09:40 and 10:25 New York (it closes 09:45 to 10:30), and
//     SPY's close of the same candle is on the same side of SPY's own session VWAP.
//   Otherwise the setup is over for the day for that stock.
//   Entry = the close of the break candle.
//   Stop  = calls: min(candle low, up) - 0.25 x ATR(14);  puts: max(candle high, dn) + 0.25 x ATR(14);  at least 0.5 x ATR away.
//   Targets 1R, 1.5R and 2R on the stock. Out at the close of the 15:45 candle if neither stop nor target came.
// Candles: lib/setup.js candles() (hm = the minute of the day the candle starts, 570 = 09:30). Levels: lib/aplus.js.
import { dayLevels } from './aplus.js';

export const LB = { from: 580, to: 625, stopAtr: 0.25, minAtr: 0.5, atrLen: 14, targets: [1, 1.5, 2], flat: 945 };
const RTH = (b) => b.hm >= 570 && b.hm < 960;
const clock = (hm) => String(Math.floor(hm / 60)).padStart(2, '0') + ':' + String(hm % 60).padStart(2, '0');
const usd = (v) => '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3));

// Wilder's ATR over the regular-session candles (true range against the candle before, also across the night)
function atrOf(bars, len) {
  const out = new Array(bars.length).fill(null); let a = null, sum = 0;
  for (let i = 0; i < bars.length; i++) {
    const b = bars[i], p = i ? bars[i - 1].c : b.c, tr = Math.max(b.h - b.l, Math.abs(b.h - p), Math.abs(b.l - p));
    if (i < len) { sum += tr; if (i === len - 1) a = sum / len; } else a = (a * (len - 1) + tr) / len;
    out[i] = a;
  }
  return out;
}
// candle time -> { c, vwap } of a symbol's regular session (SPY here)
function vwapMap(raw) {
  const m = new Map(); let d = null, pv = 0, vv = 0;
  for (const b of raw?.bars || []) { if (!RTH(b) || b.t + 300 > raw.time) continue; if (b.d !== d) { d = b.d; pv = 0; vv = 0; } pv += ((b.h + b.l + b.c) / 3) * b.v; vv += b.v; m.set(b.t, { c: b.c, vwap: vv ? pv / vv : b.c }); }
  return m;
}
// what happened after the entry, per target: the target (won), -1 (stopped; the stop counts first inside one candle),
// or the R at the close of the 15:45 candle. null while the day is still running.
function outcome(day, i, dir, entry, stop) {
  const risk = Math.abs(entry - stop), res = {}; let live = false, last = day.length - 1;
  for (const tg of LB.targets) {
    const tp = entry + dir * tg * risk; let r = null;
    for (let j = i + 1; j < day.length; j++) {
      if (dir > 0 ? day[j].l <= stop : day[j].h >= stop) { r = -1; break; }
      if (dir > 0 ? day[j].h >= tp : day[j].l <= tp) { r = tg; break; }
      if (day[j].hm >= LB.flat) { r = (dir * (day[j].c - entry)) / risk; break; }
    }
    if (r == null) { live = true; r = Math.max(-1, Math.min(tg, (dir * (day[last].c - entry)) / risk)); } // so far
    res[tg] = r;
  }
  return { res, live };
}

// One day of one stock. day = its closed regular-session candles, atr = ATR at each of them, lv = yesterday's levels.
function evalDay(day, atr, lv, spy) {
  const up = Math.max(lv.vah, lv.h3), dn = Math.min(lv.val, lv.l3);
  let pv = 0, vv = 0; const vw = day.map((b) => { pv += ((b.h + b.l + b.c) / 3) * b.v; vv += b.v; return vv ? pv / vv : b.c; });
  let ev = null;
  for (let i = 1; i < day.length && !ev; i++) {
    const c = day[i].c, p = day[i - 1].c;
    if (c > up && p <= up && c > vw[i]) ev = { i, dir: 1 }; else if (c < dn && p >= dn && c < vw[i]) ev = { i, dir: -1 };
  }
  const out = { up, dn, vw, event: null, trade: null, why: null };
  if (!ev) return out;
  const b = day[ev.i], dir = ev.dir, s = spy.get(b.t), inTime = b.hm >= LB.from && b.hm <= LB.to;
  const spyOk = s ? (dir > 0 ? s.c > s.vwap : s.c < s.vwap) : null;
  out.event = { i: ev.i, t: b.t, hm: b.hm, dir, close: b.c, inTime, spyOk, spy: s || null, vwap: vw[ev.i] };
  if (!inTime) { out.why = `The first break (${dir > 0 ? 'up' : 'down'}) closed at ${clock(b.hm + 5)}: ${b.hm < LB.from ? 'too early, inside the first 15 minutes' : 'after 10:30'}. Not traded.`; return out; }
  if (spyOk !== true) { out.why = s ? `The break ${dir > 0 ? 'up' : 'down'} closed at ${clock(b.hm + 5)}, but SPY was ${dir > 0 ? 'below' : 'above'} its VWAP. Not traded.` : `The break closed at ${clock(b.hm + 5)}, but there was no SPY candle to check. Not traded.`; return out; }
  const a = atr[ev.i]; if (!(a > 0)) { out.why = 'No ATR on the break candle. Not traded.'; return out; }
  let stop = dir > 0 ? Math.min(b.l, up) - LB.stopAtr * a : Math.max(b.h, dn) + LB.stopAtr * a, widened = false;
  if (dir * (b.c - stop) < LB.minAtr * a) { stop = b.c - dir * LB.minAtr * a; widened = true; }
  const stopPts = Math.abs(b.c - stop), o = outcome(day, ev.i, dir, b.c, stop);
  out.trade = { t: b.t, d: b.d, hm: b.hm, dir, entry: b.c, stop, stopPts, atr: a, widened, tps: LB.targets.map((r) => ({ r, price: b.c + dir * r * stopPts })), res: o.res, live: o.live };
  return out;
}

// What the page shows for one stock. raw = its candles, spyRaw = SPY's, today = New York date, phase = pre | open | closed.
export function levelBreak(raw, spyRaw, today, phase) {
  const bars = (raw?.bars || []).filter((b) => RTH(b) && b.t + 300 <= raw.time);
  if (!bars.length) return { ok: false, why: 'No candles for this stock yet.' };
  const lastDay = bars.at(-1).d, all = dayLevels({ ...raw, bars }), ahead = phase !== 'closed' && lastDay < today;
  const lv = ahead ? all.get('next') : all.get(lastDay);
  if (!lv) return { ok: false, why: 'Not enough candles of the day before to work out the levels.' };
  const up = Math.max(lv.vah, lv.h3), dn = Math.min(lv.val, lv.l3), price = bars.at(-1).c;
  const base = { ok: true, day: lastDay, from: lv.from, ahead, up, dn, lv: { vah: lv.vah, val: lv.val, h3: lv.h3, l3: lv.l3, poc: lv.poc }, price, targets: LB.targets, window: [clock(LB.from + 5), clock(LB.to + 5)] };
  const nearer = up - price <= price - dn ? 1 : -1, trig = `calls above ${usd(up)}, puts below ${usd(dn)}`;
  if (ahead) return { ...base, state: 'pre', dir: nearer, headline: 'Wait for the opening bell', why: `Today's triggers: ${trig}.`, steps: steps(null, base, null), trade: null, sessionOver: false };

  const atr = atrOf(bars, LB.atrLen), i0 = bars.findIndex((b) => b.d === lastDay), day = bars.slice(i0);
  const E = evalDay(day, atr.slice(i0), lv, vwapMap(spyRaw)), lastHm = day.at(-1).hm, sessionOver = phase === 'closed' || lastHm >= 955;
  const out = { ...base, vwapNow: E.vw.at(-1), atr: atr.at(-1), sessionOver, event: E.event ? { t: E.event.t, hm: E.event.hm, dir: E.event.dir } : null };
  if (E.trade) {
    const t = E.trade; if (sessionOver) t.live = false; // a short session: what the last candle says is final
    const fresh = t.t === day.at(-1).t && !sessionOver, nowR = (t.dir * (price - t.entry)) / t.stopPts, at = clock(t.hm + 5);
    const state = fresh ? 'go' : t.live ? 'in' : 'done', best = t.res[LB.targets.at(-1)];
    const headline = fresh ? (t.dir > 0 ? 'CALLS signal' : 'PUTS signal') : t.live ? `Entry was at ${at} New York: do not chase` : `${t.dir > 0 ? 'Calls' : 'Puts'} signal at ${at}: ${best >= LB.targets.at(-1) - 1e-9 ? 'reached 2R' : best <= -1 + 1e-9 ? 'stopped out' : 'out at 15:45, ' + (best >= 0 ? '+' : '') + best.toFixed(1) + 'R'}`;
    return { ...out, state, dir: t.dir, headline, why: null, steps: steps(E.event, base, t), trade: { ...t, nowR, at } };
  }
  if (E.event) return { ...out, state: 'over', dir: E.event.dir, headline: 'Over for today', why: E.why, steps: steps(E.event, base, null), trade: null };
  if (lastHm >= LB.to) return { ...out, state: 'over', dir: nearer, headline: 'Over for today', why: (day[0].c > up ? `The stock opened above the calls trigger (${usd(up)}), so no candle crossed it. ` : day[0].c < dn ? `The stock opened below the puts trigger (${usd(dn)}), so no candle crossed it. ` : '') + `No break closed between 09:45 and 10:30 (${trig}).`, steps: steps(null, { ...base, vwapNow: E.vw.at(-1), late: true }, null), trade: null };
  if (phase === 'closed') return { ...out, state: 'closed', dir: nearer, headline: 'Market closed', why: `Triggers: ${trig}.`, steps: steps(null, { ...base, vwapNow: E.vw.at(-1) }, null), trade: null };
  const dist = nearer > 0 ? up - price : price - dn;
  return { ...out, state: 'wait', dir: nearer, headline: `Waiting: ${nearer > 0 ? 'calls' : 'puts'} side is nearer`, why: `${trig}. ${dist > 0 ? usd(dist) + ' to go' : 'The price is already beyond the level without a break candle: it must come back and cross again'}.`, steps: steps(null, { ...base, vwapNow: E.vw.at(-1), nextHm: lastHm + 5 }, null), trade: null };
}

// the five checks of the card. With a break: the facts of the break candle. Without: where the price stands now, for the nearer side.
function steps(ev, B, trade) {
  const f = usd;
  if (ev) {
    const d = ev.dir, c = ev.close, lv = B.lv;
    return [
      { label: 'Time: the break candle closes between 09:45 and 10:30 New York', ok: ev.inTime, note: 'closed at ' + clock(ev.hm + 5) },
      { label: `Close beyond yesterday's value area (${d > 0 ? 'above its high' : 'below its low'})`, ok: d > 0 ? c > lv.vah : c < lv.val, note: `close ${f(c)}, value area ${d > 0 ? 'high ' + f(lv.vah) : 'low ' + f(lv.val)}` },
      { label: `Close beyond Camarilla ${d > 0 ? 'H3' : 'L3'}`, ok: d > 0 ? c > lv.h3 : c < lv.l3, note: `${d > 0 ? 'H3 ' + f(lv.h3) : 'L3 ' + f(lv.l3)}` },
      { label: `Right side of VWAP (${d > 0 ? 'above' : 'below'})`, ok: d > 0 ? c > ev.vwap : c < ev.vwap, note: 'VWAP ' + f(ev.vwap) },
      { label: `SPY on the same side of its own VWAP (${d > 0 ? 'above' : 'below'})`, ok: ev.spyOk, note: ev.spy ? `SPY ${ev.spy.c.toFixed(2)}, its VWAP ${ev.spy.vwap.toFixed(2)}` : 'no SPY candle' },
    ];
  }
  const p = B.price, lv = B.lv, d = B.up - p <= p - B.dn ? 1 : -1, vw = B.vwapNow;
  const inTime = B.nextHm != null ? B.nextHm >= LB.from && B.nextHm <= LB.to : null;
  return [
    { label: 'Time: the break candle closes between 09:45 and 10:30 New York', ok: B.late ? false : inTime, note: B.late ? 'the window is over' : B.nextHm == null ? '' : inTime ? 'the next candle is inside the window' : B.nextHm < LB.from ? 'not yet: wait 15 minutes after the open' : 'the window is over' },
    { label: `Close beyond yesterday's value area (${d > 0 ? 'above its high' : 'below its low'})`, ok: d > 0 ? p > lv.vah : p < lv.val, note: `price ${f(p)}, value area ${d > 0 ? 'high ' + f(lv.vah) : 'low ' + f(lv.val)}` },
    { label: `Close beyond Camarilla ${d > 0 ? 'H3' : 'L3'}`, ok: d > 0 ? p > lv.h3 : p < lv.l3, note: `${d > 0 ? 'H3 ' + f(lv.h3) : 'L3 ' + f(lv.l3)}` },
    { label: `Right side of VWAP (${d > 0 ? 'above' : 'below'})`, ok: vw == null ? null : d > 0 ? p > vw : p < vw, note: vw == null ? 'after the open' : 'VWAP ' + f(vw) },
    { label: `SPY on the same side of its own VWAP (${d > 0 ? 'above' : 'below'})`, ok: null, note: 'checked on the break candle' },
  ];
}

// Every Level Break of every day in the candles of one stock (for a look back; the app records live signals itself).
export function levelBreakHistory(raw, spyRaw) {
  const bars = (raw?.bars || []).filter((b) => RTH(b) && b.t + 300 <= raw.time), all = dayLevels({ ...raw, bars }), atr = atrOf(bars, LB.atrLen), spy = vwapMap(spyRaw), out = [];
  for (let i = 0; i < bars.length;) {
    let j = i; while (j < bars.length && bars[j].d === bars[i].d) j++;
    const lv = all.get(bars[i].d);
    if (lv) { const E = evalDay(bars.slice(i, j), atr.slice(i, j), lv, spy); out.push({ d: bars[i].d, up: E.up, dn: E.dn, event: E.event, trade: E.trade, why: E.why }); }
    i = j;
  }
  return out;
}

// The statistics block of the tab, from the app's own record (collection lvl).
export function lbStats(col) {
  const all = col.all().sort((a, b) => a.t - b.t), closed = all.filter((r) => !r.live), t = {};
  for (const tg of LB.targets) {
    const win = closed.filter((r) => r.res[tg] >= tg - 1e-9).length, totalR = closed.reduce((a, r) => a + r.res[tg], 0);
    t[tg] = { win, pct: closed.length ? (win / closed.length) * 100 : null, totalR, expR: closed.length ? totalR / closed.length : null };
  }
  return { n: all.length, closed: closed.length, open: all.length - closed.length, calls: closed.filter((r) => r.dir > 0).length, puts: closed.filter((r) => r.dir < 0).length, since: all[0]?.d ?? null, t, recent: [...all].reverse().slice(0, 30) };
}
