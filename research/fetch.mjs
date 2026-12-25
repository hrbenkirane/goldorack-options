// Candles of every name in cache/uni.json: 5 min (6 months), 15 min (18 months), 30 min with extended hours (for the pre-market high), daily (3 years). Safe to stop and run again.
import fs from 'node:fs'; import { bars, close } from './tv.mjs';
const U = JSON.parse(fs.readFileSync(new URL('./cache/uni.json', import.meta.url))), D = new URL('./cache/c/', import.meta.url); fs.mkdirSync(D, { recursive: true });
let ok = 0, bad = 0; const t0 = Date.now();
for (const u of U) {
  const f = new URL(u.sym + '.json', D); if (fs.existsSync(f)) { ok++; continue; }
  try { const o = {}; for (const [k, ses, tf, n] of [['m5', 'regular', '5', 10000], ['m15', 'regular', '15', 10000], ['x30', 'extended', '30', 10000], ['d1', 'regular', '1D', 800]]) o[k] = await bars(u.tv, ses, tf, n); fs.writeFileSync(f, JSON.stringify(o)); ok++; } catch (e) { bad++; console.log('ERR', u.sym, e.message.slice(0, 120)); if (/refused/.test(e.message)) break; }
  if ((ok + bad) % 25 === 0) console.log(ok, 'ok', bad, 'bad', Math.round((Date.now() - t0) / 1000) + 's');
  await new Promise((r) => setTimeout(r, 300));
}
console.log('done', ok, 'ok', bad, 'failed', Math.round((Date.now() - t0) / 1000) + 's'); close(); process.exit(0);
