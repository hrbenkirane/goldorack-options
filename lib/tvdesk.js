// Real-time scanner numbers through the TradingView desktop app on this computer.
//
// TradingView's screener answers a request without a login with numbers about 15 minutes late. The same request made
// from inside the TradingView app, where the user is signed in and pays for real-time US data, gets real-time numbers.
// So this module asks the running TradingView app (its local debugging port, 9222, the one the tradingview-mcp bridge
// uses) to make the screener request itself and hand back the answer. The login never leaves TradingView: this code
// sees no cookie and no token, only the screener's answer.
//
// It needs the TradingView desktop app open with that port (see reference: Invoke-CommandInDesktopPackage). If it is
// closed or signed out, ask() returns null and the scanner falls back to the delayed request. Only the one screener
// address below can be asked for. TV_DESK=off switches it off; TV_DESK=host:port points it elsewhere.
import { lookup } from 'node:dns/promises';

const SCAN_URL = 'https://scanner.tradingview.com/america/scan';
const where = () => (process.env.TV_DESK || 'host.docker.internal:9222');
let last = { ok: false, at: 0, error: 'not tried yet' };
export const deskStatus = () => ({ ...last });

async function target() {
  const [host, port = '9222'] = where().split(':');
  // the debugging port refuses a request whose Host header is a name, so use the address
  const ip = /^[\d.]+$/.test(host) || host === 'localhost' ? host : (await lookup(host, 4)).address;
  const r = await fetch(`http://${ip}:${port}/json/list`, { signal: AbortSignal.timeout(3000) });
  const pages = (await r.json()).filter((t) => t.type === 'page' && /^https:\/\/www\.tradingview\.com\//.test(t.url || ''));
  const page = pages.find((t) => t.url.includes('/chart/')) || pages[0];
  if (!page) throw new Error('TradingView is open but shows no chart page');
  return `ws://${ip}:${port}/devtools/page/${page.id}`;
}

function evaluate(wsUrl, expression, ms = 9000) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    const done = (fn, v) => { clearTimeout(timer); try { ws.close(); } catch { /* closed */ } fn(v); };
    const timer = setTimeout(() => done(reject, new Error('no answer from TradingView in time')), ms);
    ws.addEventListener('open', () => ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression, awaitPromise: true, returnByValue: true } })));
    ws.addEventListener('message', (ev) => {
      let m; try { m = JSON.parse(String(ev.data)); } catch { return; }
      if (m.id !== 1) return;
      if (m.error || m.result?.exceptionDetails) return done(reject, new Error(m.error?.message || m.result.exceptionDetails.exception?.description || 'the request failed inside TradingView'));
      done(resolve, m.result?.result?.value);
    });
    ws.addEventListener('error', () => done(reject, new Error('could not open the connection to TradingView')));
  });
}

// body: the screener request as an object. Returns the screener's answer, or null when TradingView cannot be asked.
export async function deskScan(body) {
  if (where() === 'off') { last = { ok: false, at: Date.now(), error: 'switched off (TV_DESK=off)' }; return null; }
  try {
    const expr = `fetch(${JSON.stringify(SCAN_URL)},{method:'POST',credentials:'include',headers:{'Content-Type':'text/plain'},body:${JSON.stringify(JSON.stringify(body))}}).then(r=>r.ok?r.text():Promise.reject(new Error('screener answered '+r.status)))`;
    const j = JSON.parse(await evaluate(await target(), expr));
    last = { ok: true, at: Date.now(), error: null };
    return j;
  } catch (e) {
    last = { ok: false, at: Date.now(), error: String(e.cause?.code || e.message || e).slice(0, 140) };
    return null;
  }
}
