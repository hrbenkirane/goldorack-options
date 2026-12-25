import { bars, close } from './tv.mjs';
const day = (t) => new Date(t * 1000).toISOString().slice(0, 10);
for (const [s, ses, tf, w] of [['NASDAQ:NVDA', 'regular', '5', 10000], ['NASDAQ:NVDA', 'regular', '5', 40000], ['AMEX:SPY', 'regular', '15', 40000]]) { const t0 = Date.now(); try { const b = await bars(s, ses, tf, w); console.log(s, tf, 'want', w, 'got', b.length, day(b[0][0]), 'to', day(b.at(-1)[0]), Date.now() - t0 + 'ms'); } catch (e) { console.log(s, tf, w, e.message.slice(0, 200)); } }
close(); process.exit(0);
