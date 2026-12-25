import { chain } from '../lib/options.js';
for (const s of process.argv.slice(2)) { const t0 = Date.now(); try { const c = await chain(s, 45); const e = [...new Set(c.rows.map((r) => r.exp))]; console.log(s, c.rows.length, 'rows', e.length, 'expiries', Date.now() - t0 + 'ms', e.slice(0, 9).map((x) => new Date(x).toISOString().slice(5, 10)).join(' ')); } catch (x) { console.log(s, x.message.slice(0, 150), Date.now() - t0 + 'ms'); } }
process.exit(0);
