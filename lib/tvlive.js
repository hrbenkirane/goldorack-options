// A standing connection to TradingView's chart data feed: the stream a TradingView chart uses, read without a login
// (crypto is real time there, US stocks come in real time from Cboe One). One chart session per symbol; every change
// of a candle is handed to onBar the moment it arrives, so prices are live and a closed candle is known at once.
//
// It keeps itself alive: heartbeats are answered, a silent or closed connection is opened again (after 1, 2, 5, 10,
// then every 15 seconds), and the symbols can be changed while it runs.
//
// This feed is not a published API: TradingView can change it without notice. status() says whether it runs, so the
// app can fall back to asking for candles on a timer and can say on the page which of the two it is on.
const URL_WS = 'wss://data.tradingview.com/socket.io/websocket';
const WAIT = [1, 2, 5, 10, 15];   // seconds before the next try
const QUIET_MS = 45 * 1000;        // no message at all for this long (heartbeats come every few seconds): open it again
const FRESH_MS = 20 * 1000;        // "on" means: connected and heard from within this time
const frame = (obj) => { const s = JSON.stringify(obj); return `~m~${s.length}~m~${s}`; };
const unframe = (data) => { const out = []; let i = 0; while (i < data.length) { const m = /^~m~(\d+)~m~/.exec(data.slice(i)); if (!m) break; const len = Number(m[1]); out.push(data.slice(i + m[0].length, i + m[0].length + len)); i += m[0].length + len; } return out; };

export class TvStream {
  // resolution: candle length in minutes as TradingView names it ('5', '60'); bars: how many of the newest candles to
  // get when a symbol is added (they cover a short break in the connection); extended: pre-market and after-hours too
  // onBar(symbol, { t, o, h, l, c, v }): a candle is new or has changed
  constructor({ resolution = '60', bars = 5, extended = false, onBar = () => {}, log = () => {} } = {}) {
    Object.assign(this, { resolution, nBars: bars, extended, onBar, log });
    this.want = new Set();     // symbols asked for
    this.sess = new Map();     // chart session id -> symbol
    this.info = new Map();     // symbol -> { upd, err, at }
    this.ws = null; this.open = false; this.lastMsg = 0; this.tries = 0; this.timer = null; this.error = null; this.n = 0;
    this.watch = setInterval(() => { if (this.open && Date.now() - this.lastMsg > QUIET_MS) this.#drop('went silent'); }, 10000);
    this.watch.unref?.();
  }

  // the symbols to follow from now on, e.g. ['BINANCE:BTCUSDT.P']; an empty list closes the connection
  setSymbols(list) {
    this.want = new Set(list);
    if (!this.want.size) { this.#close(); return; }
    if (this.open) this.#match(); else this.#connect();
  }

  status(now = Date.now()) {
    const on = this.open && now - this.lastMsg < FRESH_MS, symbols = {};
    for (const s of this.want) { const i = this.info.get(s) || {}; symbols[s] = { live: on && i.upd === 'streaming' && !i.err, upd: i.upd || null, err: i.err || null, age: i.at ? Math.round((now - i.at) / 1000) : null }; }
    return { on: on && Object.values(symbols).some((x) => x.live), connected: on, error: on ? null : this.error || 'not connected', symbols };
  }
  isLive(sym) { return this.status().symbols[sym]?.live === true; }

  #send(m, p) { try { this.ws.send(frame({ m, p })); } catch { /* the close handler takes over */ } }
  #add(sym) {
    const cs = 'cs_' + (++this.n).toString(36) + Math.random().toString(36).slice(2, 10);
    this.sess.set(cs, sym);
    this.info.set(sym, { upd: null, err: null, at: 0 });
    this.#send('chart_create_session', [cs, '']);
    this.#send('resolve_symbol', [cs, 'sym_1', '=' + JSON.stringify({ symbol: sym, adjustment: 'splits', ...(this.extended ? { session: 'extended' } : {}) })]);
    this.#send('create_series', [cs, 's1', 's1', 'sym_1', this.resolution, this.nBars]);
  }
  // bring the sessions in line with the symbols asked for
  #match() {
    const have = new Set(this.sess.values());
    for (const [cs, sym] of this.sess) if (!this.want.has(sym)) { this.#send('chart_delete_session', [cs]); this.sess.delete(cs); this.info.delete(sym); }
    for (const sym of this.want) if (!have.has(sym)) this.#add(sym);
  }

  #connect() {
    if (this.ws || !this.want.size) return;
    clearTimeout(this.timer); this.timer = null;
    let ws;
    try { ws = new WebSocket(URL_WS, { headers: { Origin: 'https://www.tradingview.com', 'User-Agent': 'Mozilla/5.0' } }); }
    catch (e) { this.error = String(e.message || e); return this.#again(); }
    this.ws = ws;
    ws.addEventListener('open', () => {
      if (this.ws !== ws) return;
      this.open = true; this.lastMsg = Date.now(); this.error = null; this.sess.clear();
      this.#send('set_auth_token', ['unauthorized_user_token']);
      for (const sym of this.want) this.#add(sym);
      this.log(`TradingView stream: connected, ${this.want.size} symbols`);
    });
    ws.addEventListener('message', (ev) => {
      if (this.ws !== ws) return;
      this.lastMsg = Date.now();
      for (const part of unframe(String(ev.data))) {
        if (part.startsWith('~h~')) { try { ws.send(`~m~${part.length}~m~${part}`); } catch { /* closing */ } continue; } // heartbeat: echo it
        let msg; try { msg = JSON.parse(part); } catch { continue; }
        if (msg.m === 'protocol_error') { this.error = 'TradingView refused the connection'; this.#drop(this.error); return; }
        const sym = this.sess.get(msg.p?.[0]);
        if (!sym) continue;
        const i = this.info.get(sym);
        if (msg.m === 'symbol_resolved') { i.upd = msg.p[2]?.update_mode || null; this.tries = 0; }
        else if (msg.m === 'timescale_update' || msg.m === 'du') {
          for (const b of msg.p[1]?.s1?.s || []) {
            const v = b.v;
            if (!v || v.length < 5 || !v.slice(0, 5).every(Number.isFinite)) continue;
            i.at = Date.now();
            try { this.onBar(sym, { t: Math.round(v[0]), o: v[1], h: v[2], l: v[3], c: v[4], v: v[5] || 0 }); } catch (e) { this.log('TradingView stream: ' + (e.message || e)); }
          }
        } else if (msg.m === 'symbol_error' || msg.m === 'series_error' || msg.m === 'critical_error') i.err = msg.m === 'symbol_error' ? 'TradingView does not know this symbol' : 'TradingView gave no data';
      }
    });
    const gone = (why) => { if (this.ws !== ws) return; this.ws = null; this.open = false; this.error = why; this.sess.clear(); this.log('TradingView stream: ' + why); this.#again(); };
    ws.addEventListener('error', () => gone('connection failed'));
    ws.addEventListener('close', () => gone('connection closed'));
  }
  #again() {
    if (this.timer || !this.want.size) return;
    const wait = WAIT[Math.min(this.tries++, WAIT.length - 1)];
    this.timer = setTimeout(() => { this.timer = null; this.#connect(); }, wait * 1000);
    this.timer.unref?.();
  }
  // close it and let it come back
  #drop(why) { const ws = this.ws; if (!ws) return; this.ws = null; this.open = false; this.error = why; this.sess.clear(); try { ws.close(); } catch { /* gone */ } this.log('TradingView stream: ' + why); this.#again(); }
  // close it for good (until symbols are asked for again)
  #close() { clearTimeout(this.timer); this.timer = null; const ws = this.ws; this.ws = null; this.open = false; this.sess.clear(); this.info.clear(); this.tries = 0; if (ws) { try { ws.close(); } catch { /* gone */ } } }
}
