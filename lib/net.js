// Small helpers shared by every data source: downloads with retries, and New York clock arithmetic.
import { closeOf, lastEntryOf, flatOf, isTradingDay, nextDay } from './calendar.js';
const UA = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36',
  Accept: 'application/json,text/xml,text/csv,*/*',
};

export async function getText(url, { tries = 3, headers = {}, method = 'GET', body } = {}) {
  let lastErr;
  for (let i = 0; i < tries; i++) {
    try {
      const u = i % 2 ? url.replace('://query1.', '://query2.') : url; // Yahoo throttles its two hosts separately
      const r = await fetch(u, { method, body, headers: { ...UA, ...headers }, signal: AbortSignal.timeout(25000) });
      if (!r.ok) { const e = new Error(`HTTP ${r.status} from ${new URL(url).host}`); e.status = r.status; throw e; }
      return await r.text();
    } catch (e) {
      lastErr = e;
      if (e.status === 401 || e.status === 403 || e.status === 404) break; // refused or unknown: asking again does not help
      await new Promise((res) => setTimeout(res, 800 * (i + 1)));
    }
  }
  throw lastErr;
}
export const getJSON = async (url, opt) => JSON.parse(await getText(url, opt));

// UTC offset (minutes) of New York, cached per UTC day
const offCache = new Map();
export function nyOffsetMin(ts) {
  const day = Math.floor(ts / 86400);
  if (offCache.has(day)) return offCache.get(day);
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date(day * 86400e3 + 17 * 3600e3));
  const off = Number(parts.find((p) => p.type === 'hour').value) * 60 + Number(parts.find((p) => p.type === 'minute').value) - 17 * 60;
  offCache.set(day, off);
  return off;
}
// New York wall clock of a unix time: date, minutes since midnight, weekday (0 = Sunday)
export function ny(ts) {
  const local = new Date((ts + nyOffsetMin(ts) * 60) * 1000);
  return { d: local.toISOString().slice(0, 10), hm: local.getUTCHours() * 60 + local.getUTCMinutes(), dow: local.getUTCDay() };
}

// Where the US stock market is in its day. Holidays and short days: lib/calendar.js.
export function marketPhase(ts = Date.now() / 1000, win = [570, 930]) {
  const { d, hm, dow } = ny(ts);
  const weekday = isTradingDay(d), close = closeOf(d) ?? 960, end = Math.min(win[1], lastEntryOf(d));
  let phase = 'closed';
  if (weekday && hm >= 240 && hm < 570) phase = 'pre';
  else if (weekday && hm >= 570 && hm < close) phase = 'open';
  const inWindow = phase === 'open' && hm >= win[0] && hm < end;
  const session = phase !== 'open' ? null : hm < end ? 'open' : 'end'; // one session, the whole day (lib/sessions.js)
  // minutes until the next opening bell
  let toOpen = null, next = d;
  if (phase !== 'open') {
    next = weekday && hm < 570 ? d : nextDay(d);
    toOpen = Math.round((Date.parse(next) - Date.parse(d)) / 86400e3) * 1440 + 570 - hm;
  }
  return { phase, inWindow, date: d, hm, dow, toOpen, toWindowEnd: inWindow ? end - hm : null, session, next, close: closeOf(next) ?? 960, lastEntry: lastEntryOf(next), flat: flatOf(next) }; // next = the session the page is about: today, or the next trading day
}
