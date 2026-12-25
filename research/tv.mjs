// Candles through the signed-in TradingView desktop app (port 9222), one hidden series at a time. Nothing on the user's charts changes.
const list = await (await fetch('http://127.0.0.1:9222/json/list')).json(), page = list.find((t) => t.type === 'page' && /tradingview\.com\/chart/i.test(t.url || ''));
if (!page) throw new Error('TradingView is not open with its data port');
const ws = new WebSocket(page.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
let seq = 0; const W = new Map();
ws.onmessage = (e) => { const m = JSON.parse(e.data), w = W.get(m.id); if (!w) return; W.delete(m.id); if (m.error || m.result?.exceptionDetails) w.j(new Error(m.error?.message || m.result.exceptionDetails.exception?.description)); else w.r(m.result?.result?.value); };
export const ev = (expression) => new Promise((r, j) => { const id = ++seq; W.set(id, { r, j }); ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression, returnByValue: true, awaitPromise: true } })); });
// runs inside the TradingView window; `more` asks for older candles until `want` are there or none come
function grab(sym, session, tf, count, want) {
  return new Promise((done) => {
    const ca = window.TradingViewApi.chart(0)._chartWidget.model().model().chartApi()._getChartApi(), id = 'cs_rs' + Math.random().toString(36).slice(2, 10), bars = new Map(); let over = false, last = 0;
    const fin = (err) => { if (over) return; over = true; clearTimeout(tm); for (const f of [() => ca.removeSeries(id, 'sds_1'), () => ca.chartDeleteSession(id), () => ca.removeSession(id)]) try { f(); } catch (e) { /* gone */ } done(JSON.stringify({ err, bars: [...bars.values()].sort((a, b) => a[0] - b[0]) })); };
    const tm = setTimeout(() => fin(bars.size ? null : 'timeout'), 40000);
    ca.createSession(id, { onMessage: (e) => {
      if (e.method === 'connected') {
        ca.chartCreateSession(id, '');
        ca.resolveSymbol(id, 'sym_1', '=' + JSON.stringify({ symbol: sym, adjustment: 'splits', session }), (x) => { if (x.method === 'symbol_error') fin('unknown symbol'); });
        ca.createSeries(id, 'sds_1', 's1', 'sym_1', tf, count, null, (m) => {
          if (m.method === 'data_update') { for (const p of m.params.plots || []) bars.set(p.value[0], p.value.slice(0, 6)); }
          else if (m.method === 'series_completed') { if (bars.size >= want || bars.size === last) fin(null); else { last = bars.size; try { ca.requestMoreData(id, 'sds_1', Math.min(10000, want - bars.size)); } catch (x) { fin(null); } } }
          else if (m.method === 'series_error') fin(bars.size ? null : 'no data');
        });
      } else if (e.method === 'critical_error') fin('refused: ' + JSON.stringify(e.params));
    } });
  });
}
export async function bars(sym, session, tf, want) { const o = JSON.parse(await ev(`(${grab})(${JSON.stringify(sym)},${JSON.stringify(session)},${JSON.stringify(tf)},${Math.min(10000, want)},${want})`)); if (o.err) throw new Error(o.err); return o.bars; }
export const close = () => ws.close();
