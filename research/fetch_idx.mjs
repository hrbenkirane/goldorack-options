// Five years of the indexes behind SPY, QQQ and IWM: every quarterly futures contract (ES, NQ, RTY), 5 min of the stock-market session + 30 min of the whole night,
// and the volatility indexes per day (option prices follow them).  -> cache/f/
import fs from 'node:fs'; import { bars, close } from './tv.mjs'; const D = new URL('./cache/f/', import.meta.url), t0 = Date.now(); let ok = 0;
for (const v of ['CBOE:VIX', 'CBOE:VXN', 'CBOE:RVX', 'CBOE:VIX9D', 'CBOE:VIX1D']) { try { fs.writeFileSync(new URL(v.split(':')[1] + '.json', D), JSON.stringify(await bars(v, 'regular', '1D', 1700))); ok++; } catch (e) { console.log('ERR', v, e.message); } }
const C = []; for (let y = 2027; y >= 2021; y--) for (const m of ['Z', 'U', 'M', 'H']) if (y < 2027 || m === 'H') C.push(m + y);
for (const c of C) for (const r of ['ES', 'NQ', 'RTY']) { const f = new URL(r + c + '.json', D); if (fs.existsSync(f)) { ok++; continue; } try { const o = { m5: await bars('CME_MINI:' + r + c, 'us_regular', '5', 10000), x30: await bars('CME_MINI:' + r + c, 'regular', '30', 10000) }; fs.writeFileSync(f, JSON.stringify(o)); ok++; } catch (e) { console.log('ERR', r + c, e.message.slice(0, 80)); } await new Promise((q) => setTimeout(q, 150)); }
console.log('done', ok, Math.round((Date.now() - t0) / 1000) + 's'); close(); process.exit(0);
