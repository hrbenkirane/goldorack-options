// The "ABCD 2R" setup: the Aziz ABCD buy (lib/aziz.js) taken only when four checks hold, found on the 60 days of the
// comparison (research/sixty: the most stable rule set for a full 2R target):
//   1. the entry candle closes between 09:45 and 11:00 New York,
//   2. the stop is 1 to 4% of the price,
//   3. the stock gapped 5 to 30% at the open (applied where the scanner's gap is known: ab2Stock),
//   4. SPY is above its own open of the day.
// Target: all out at 2R. Own exit for the "Own exit" button: half at 1R, stop of the rest to the entry, rest at 2R or the close.
const RTH = (b) => b.hm >= 570 && b.hm < 960;
export const AB2 = { from: 585, to: 660, stopMin: 1, stopMax: 4, gapMin: 5, gapMax: 30, halfR: 1, restR: 2 };
export const ab2Stock = (ctx) => (ctx?.gap ?? -1) >= AB2.gapMin && ctx.gap < AB2.gapMax;

// the checks of one candle (hm = the minute of the day the candle starts): [{ id, label, ok, note }]
export function ab2Checks({ hm, price, stopPts, spy }) {
  const pct = (stopPts / price) * 100, f = (v) => '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3)), end = hm + 5;
  return [
    { id: 'time', label: 'The candle closes between 09:45 and 11:00 New York', ok: end >= AB2.from && end <= AB2.to, note: '' },
    { id: 'spy', label: 'The market is with you: SPY is above its open of the day', ok: spy && spy.o != null ? spy.c > spy.o : null, note: spy && spy.o != null ? `SPY ${spy.c.toFixed(2)}, its open ${spy.o.toFixed(2)}` : 'no SPY candle yet' },
    { id: 'stop', label: 'The stop is between 1% and 4% of the price', ok: pct >= AB2.stopMin && pct <= AB2.stopMax, note: `${f(stopPts)} a share = ${pct.toFixed(1)}%` },
  ];
}

// From the ABCD buys of a stock (base), the ones that pass the checks, with the result of the own exit.
export function ab2Signals(raw, base, spyM) {
  const bars = (raw?.bars || []).filter((b) => RTH(b) && b.t + 300 <= raw.time), at = new Map(bars.map((b, i) => [b.t, i])), out = [];
  for (const s of base) {
    if (s.dir !== 1 || s.strat !== 'abcd') continue;
    const i = at.get(s.t); if (i == null) continue;
    if (!ab2Checks({ hm: bars[i].hm, price: s.entry, stopPts: s.stopPts, spy: spyM.get(s.t) }).every((k) => k.ok === true)) continue;
    const R = s.stopPts, px = s.entry, t1 = px + AB2.halfR * R, t2 = px + AB2.restR * R, both = (AB2.halfR + AB2.restR) / 2;
    let got = null, half = false, j = i + 1;
    for (; j < bars.length && bars[j].d === s.d; j++) {
      const b = bars[j];
      if (!half) { if (b.l <= s.stop) { got = -1; break; } if (b.h >= t1) { half = true; if (b.h >= t2) { got = both; break; } } }
      else { if (b.l <= px) { got = AB2.halfR / 2; break; } if (b.h >= t2) { got = both; break; } }
    }
    let live = false;
    if (got == null) { const last = bars[j - 1], x = (last.c - px) / R; live = j >= bars.length && last.hm < 955; got = half ? AB2.halfR / 2 + Math.max(0, Math.min(AB2.restR, x)) / 2 : Math.max(-1, x); }
    out.push({ ...s, strat: 'abcd2', via: 'abcd', managed: got, live: live || s.live, t1 });
  }
  return out;
}
