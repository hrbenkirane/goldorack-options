// Why is the stock moving? Both books insist on a fundamental catalyst. This reads the stock's headline feed
// (Yahoo Finance, public RSS) and puts the newest headline that names a catalyst into one of the books' categories.
import { getText } from './net.js';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const unxml = (x) => String(x ?? '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, '')
  .replace(/&#(x?)([0-9a-f]+);/gi, (_, h, n) => String.fromCodePoint(parseInt(n, h ? 16 : 10)))
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, e) => ENT[e]).replace(/\s+/g, ' ').trim();

const TYPES = [
  ['Share offering', /\b(offering|private placement|registered direct|at-the-market|prices? \$[\d.]+ ?(m|million)|warrants?)\b/i],
  ['Earnings', /\b(earnings|quarter(ly)? results|q[1-4] (20\d\d )?(results|earnings|revenue)|fiscal (20\d\d|q[1-4]|year)|guidance|outlook|beats?|misses|revenue (rises|falls|jumps|drops))\b/i],
  ['FDA / clinical', /\b(fda|clinical|phase [123i]+|trial|approval|clearance|complete response|breakthrough designation|topline|nda|bla)\b/i],
  ['Merger / acquisition', /\b(merger|acqui(re|res|red|sition)|buyout|takeover|to be acquired|tender offer|go(ing)? private)\b/i],
  ['Contract / partnership', /\b(contract|partnership|agreement|collaboration|order from|awarded|selected by|alliance|launch(es)?)\b/i],
  ['Analyst rating', /\b(upgrade[sd]?|downgrade[sd]?|price target|initiates?|coverage|outperform|overweight|underweight)\b/i],
  ['Corporate action', /\b(split|buyback|repurchase|dividend|restructuring|layoffs|ceo|bankruptcy|delist)\b/i],
];

const cache = new Map(); // sym -> { t, data }
export async function catalyst(sym, c, ttl = 600e3) {
  const hit = cache.get(sym);
  if (hit && Date.now() - hit.t < ttl) return hit.data;
  let items = [];
  try {
    const xml = await getText(`https://feeds.finance.yahoo.com/rss/2.0/headline?s=${encodeURIComponent(sym)}&region=US&lang=en-US`, { tries: 2 });
    const tag = (it, t) => unxml(it.match(new RegExp('<' + t + '[^>]*>([\\s\\S]*?)</' + t + '>'))?.[1]);
    items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, it]) => ({ title: tag(it, 'title'), link: tag(it, 'link'), t: Date.parse(tag(it, 'pubDate')) }))
      .filter((n) => n.title && Number.isFinite(n.t) && /^https?:\/\//.test(n.link) && Date.now() - n.t < 4 * 86400e3)
      .sort((a, b) => b.t - a.t).slice(0, 8);
  } catch { /* no feed: the earnings date below can still explain the move */ }
  for (const n of items) n.type = TYPES.find(([, rx]) => rx.test(n.title))?.[0] || null;
  let cat = null;
  // an earnings report within the last day and a half is the catalyst, whatever the headlines say
  const e = c?.earnings ? c.earnings * 1000 : null;
  if (e && Date.now() - e < 36 * 3600e3 && e - Date.now() < 12 * 3600e3) cat = { type: 'Earnings', title: 'Earnings report ' + new Date(e).toISOString().slice(0, 10), t: e };
  const fresh = items.find((n) => n.type && Date.now() - n.t < 72 * 3600e3);
  if (!cat && fresh) cat = { type: fresh.type, title: fresh.title, link: fresh.link, t: fresh.t };
  const data = { cat, items };
  cache.set(sym, { t: Date.now(), data });
  return data;
}
