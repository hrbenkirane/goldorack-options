// Small helpers shared by every data source: downloads with retries, and New York clock arithmetic.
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

// Where the US stock market is in its day. Exchange holidays are not known here: on a holiday the page simply
// shows the previous session's numbers.
export function marketPhase(ts = Date.now() / 1000, win = [570, 660]) {
  const { d, hm, dow } = ny(ts);
  const weekday = dow >= 1 && dow <= 5;
  let phase = 'closed';
  if (weekday && hm >= 240 && hm < 570) phase = 'pre';
  else if (weekday && hm >= 570 && hm < 960) phase = 'open';
  const inWindow = phase === 'open' && hm >= win[0] && hm < win[1];
  // minutes until the next opening bell
  let toOpen = null;
  if (phase !== 'open') {
    let days = 0, w = dow;
    if (!(weekday && hm < 570)) { do { days++; w = (w + 1) % 7; } while (w === 0 || w === 6); }
    toOpen = days * 1440 + 570 - hm;
  }
  return { phase, inWindow, date: d, hm, dow, toOpen, toWindowEnd: inWindow ? win[1] - hm : null };
}
