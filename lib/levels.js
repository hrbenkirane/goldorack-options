// The Levels tab: where the price of an option pick stands against the levels known before the open.
//   yesterday's Camarilla levels  H3 H4 H5 / L3 L4 L5, from yesterday's regular-session high, low and close
//   yesterday's volume profile    point of control, value area high and low (70% of the volume), from 5-minute candles
//   today's VWAP                  from the open of the regular session
// The Camarilla and volume-profile numbers come from lib/aplus.js (sessionLevels / dayLevels), the same functions the
// stock app's A+ setup uses.
import { dayLevels } from './aplus.js';

const RTH = (b) => b.hm >= 570 && b.hm < 960;

// raw = the 5-minute candles of lib/setup.js (candles()); today = New York date; phase = 'pre' | 'open' | 'closed'
export function levelsView(raw, today, phase) {
  const bars = (raw?.bars || []).filter((b) => RTH(b) && b.t + 300 <= raw.time);
  if (!bars.length) return { ok: false, why: 'No candles for this stock yet.' };
  const lastDay = bars.at(-1).d, all = dayLevels({ ...raw, bars });
  // Before the bell the session shown is yesterday's, but the levels that matter are the ones for today.
  const ahead = phase !== 'closed' && lastDay < today;
  const lv = ahead ? all.get('next') : all.get(lastDay);
  if (!lv) return { ok: false, why: 'Not enough candles of the day before to work out the levels.' };
  const day = bars.filter((b) => b.d === lastDay);
  let pv = 0, vv = 0;
  const vwap = day.map((b) => { pv += ((b.h + b.l + b.c) / 3) * b.v; vv += b.v; return vv ? pv / vv : b.c; });
  const price = day.at(-1).c, vw = vwap.at(-1);

  // where the price is now
  const cam = [['L5', lv.l5], ['L4', lv.l4], ['L3', lv.l3], ['H3', lv.h3], ['H4', lv.h4], ['H5', lv.h5]].filter((x) => x[1] != null);
  const below = cam.filter((x) => x[1] <= price).at(-1), above = cam.find((x) => x[1] > price);
  const camWhere = !below ? 'below ' + above[0] : !above ? 'above ' + below[0] : below[0] === 'L3' && above[0] === 'H3' ? 'between L3 and H3 (the quiet middle)' : below[0][0] === 'H' ? 'above ' + below[0] + ', under ' + above[0] : 'below ' + above[0] + ', over ' + below[0];
  const vaWhere = price > lv.vah ? 'above yesterday\'s value area' : price < lv.val ? 'below yesterday\'s value area' : 'inside yesterday\'s value area';
  const where = [price > vw ? 'above VWAP' : price < vw ? 'below VWAP' : 'at VWAP', vaWhere, camWhere];
  const callSide = price > vw && price > lv.vah && price > lv.h3, putSide = price < vw && price < lv.val && price < lv.l3;
  const side = ahead ? 0 : callSide ? 1 : putSide ? -1 : 0;
  const verdict = ahead ? 'Before the bell: the candles are the last session\'s. Judge the side once today\'s first candles have closed.'
    : side > 0 ? 'Calls side: above VWAP, above the value area high and above H3.'
      : side < 0 ? 'Puts side: below VWAP, below the value area low and below L3.'
        : 'No side: the price is between the levels. Wait, or trade only a very clear signal.';

  const rows = [
    ['Camarilla H5', lv.h5, 'cam'], ['Camarilla H4', lv.h4, 'cam'], ['Camarilla H3', lv.h3, 'cam'], ['Value area high', lv.vah, 'vp'], ['Point of control', lv.poc, 'vp'],
    ['Value area low', lv.val, 'vp'], ['Camarilla L3', lv.l3, 'cam'], ['Camarilla L4', lv.l4, 'cam'], ['Camarilla L5', lv.l5, 'cam'],
    ['Yesterday\'s high', lv.yhigh, 'y'], ['Yesterday\'s low', lv.ylow, 'y'], ['Yesterday\'s close', lv.yclose, 'y'], [ahead ? 'VWAP (last session)' : 'VWAP now', vw, 'vwap'],
  ].filter((r) => r[1] != null).map(([name, p, kind]) => ({ name, price: p, kind, pct: ((p - price) / price) * 100 })).sort((a, b) => b.price - a.price);

  return {
    ok: true, day: lastDay, from: lv.from, ahead, price, vwapNow: vw, where, side, verdict, rows,
    lv: { h3: lv.h3, h4: lv.h4, h5: lv.h5, l3: lv.l3, l4: lv.l4, l5: lv.l5, poc: lv.poc, vah: lv.vah, val: lv.val, yhigh: lv.yhigh, ylow: lv.ylow, yclose: lv.yclose },
    chart: { t: day.map((b) => b.t), o: day.map((b) => b.o), h: day.map((b) => b.h), l: day.map((b) => b.l), c: day.map((b) => b.c), v: day.map((b) => b.v), vwap },
  };
}
