// GoldorackOptions page (bought options only). Asks the server for its state every 15 seconds and redraws.
const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const px = (v) => (v == null ? 'n/a' : '$' + (v >= 5 ? v.toFixed(2) : v.toFixed(3)));
const int = (v) => Math.round(v).toLocaleString('en-US');
const big = (x) => (x == null ? 'n/a' : x >= 1e9 ? (x / 1e9).toFixed(1) + 'B' : x >= 1e6 ? (x / 1e6).toFixed(1) + 'M' : x >= 1e3 ? Math.round(x / 1e3) + 'K' : String(Math.round(x)));
const pct = (v, d = 1) => (v == null ? 'n/a' : (v > 0 ? '+' : '') + v.toFixed(d) + '%');
const nyTime = (t) => new Date(t * 1000).toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

let D = null;
const sel = { fund: null, option: null };
const focus = 'option'; // the only account of this app
const fundOf = (sym) => D.bb.funds.find((f) => f.sym === sym);
let alertsOn = localStorage.getItem('gp.alerts') !== '0'; // on, unless you switched it off yourself

// ---------------------------------------------------------------- data
// The live price stream as last heard from the server. "Real time" shows only while the server keeps confirming
// it: 20 seconds of silence count as not live.
let LIVE = { on: false, syms: [], all: 0, error: null, at: 0 };
const liveOn = () => LIVE.on && Date.now() - LIVE.at < 20000;
const setLive = (l) => { LIVE = { on: !!l.on, syms: l.syms || [], all: l.all || 0, error: l.error || null, at: Date.now() }; };
// a price that the live stream keeps current: the span is rewritten when a new price comes
const pxLive = (sym, v) => `<span data-px="${esc(sym)}">${px(D.px?.[sym] ?? v)}</span>`;

let loading = false, again = false;
async function load(url = '/api/state', opt) {
  if (url === '/api/state' && loading) { again = true; return; } // one at a time; the newest state is fetched right after
  loading = true;
  try {
    const r = await fetch(url, opt);
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || 'HTTP ' + r.status);
    D = await r.json();
    if (D.live) setLive(D.live);
    render();
  } catch (e) { $('asof').textContent = 'Cannot reach the GoldorackOptions server: ' + e.message; }
  finally { loading = false; if (again) { again = false; load(); } }
}
// the server says the moment there is something new: a new state (fetched and drawn at once), or live prices
function listen() {
  if (!('EventSource' in window)) return;
  const es = new EventSource('/api/events');
  es.onmessage = (e) => { if (!D || Number(e.data) !== D.rev) load(); };
  es.addEventListener('px', (e) => {
    if (!D) return;
    let o; try { o = JSON.parse(e.data); } catch { return; }
    D.px = D.px || {};
    for (const [sym, v] of Object.entries(o)) {
      if (v == null) continue;
      D.px[sym] = v;
      document.querySelectorAll(`[data-px="${sym}"]`).forEach((el) => { el.textContent = px(v); });
    }
  });
  es.addEventListener('bar', (e) => { // the forming candle: the last candle of the chart moves with the market
    if (!D) return; let o; try { o = JSON.parse(e.data); } catch { return; }
    let mine = false;
    for (const [sym, b] of Object.entries(o)) { const c = fundOf(sym)?.chart; if (c && mergeBar(c, b) && typeof heroOn === 'function' && heroOn(sym)) mine = true; }
    if (mine) heroTick();
  });
  es.addEventListener('live', (e) => { try { setLive(JSON.parse(e.data)); if (D) stampLive(); } catch { /* next one */ } });
}
// b = [t, o, h, l, c, v]; only the regular session belongs in the chart
function mergeBar(c, b) {
  const n = c.t.length - 1, [h, m] = nyTime(b[0]).split(':').map(Number), hm = h * 60 + m;
  if (hm < 570 || hm >= (D.phase.close || 960) || n < 0 || b[0] < c.t[n] || b[0] - c.t[n] > 3600) return false;
  if (b[0] === c.t[n]) { c.h[n] = Math.max(c.h[n], b[2]); c.l[n] = Math.min(c.l[n], b[3]); c.c[n] = b[4]; return true; }
  c.t.push(b[0]); c.o.push(b[1]); c.h.push(b[2]); c.l.push(b[3]); c.c.push(b[4]); c.v.push(b[5]); c.vwap.push(c.vwap[n]);
  return true;
}
// the line at the foot of the page and the dot in the header: are the prices live, and when was the last scan
function stampLive() {
  const p = D.phase, rt = liveOn(), scan = `Candles read ${new Date(D.now).toLocaleTimeString()}`;
  const tag = p.phase === 'closed' ? '' : rt ? '<span class="rt-tag on">REAL TIME</span> ' : `<span class="rt-tag off">PRICES UP TO ${p.phase === 'open' ? '45 S' : '2 MIN'} LATE</span> `;
  $('asof').innerHTML = tag + esc(scan);
  $('livedot').className = 'live ' + (p.phase === 'closed' ? '' : rt ? 'on' : 'part');
  $('livedot').textContent = p.phase === 'closed' ? 'Closed' : rt ? 'Live' : 'Delayed';
  $('livedot').dataset.tip = p.phase === 'closed' ? 'The market is closed|The page updates by itself' : `Prices of QQQ, SPY and IWM: ${rt ? 'live, every second' : 'up to 45 seconds late, reconnecting'}|Signals: 3 to 5 seconds after the candle closes|Option prices: worked out from the live price. Take the last word from your platform`;
}
const current = (mode) => (D[mode].find((c) => c.sym === sel[mode] && c.ticket) || D[mode].find((c) => c.ticket) || null);

async function choose(mode, sym) { // one of the older pages: look at this stock; one that is not followed yet gets its candles first
  sel.option = sym; const c = D.option.find((x) => x.sym === sym);
  if (c && !c.ticket) await load('/api/track?sym=' + encodeURIComponent(sym), { method: 'POST' }); else render();
}

// ---------------------------------------------------------------- header
function header() {
  stampLive();
  const errs = Object.entries(D.errors || {});
  $('errors').hidden = !errs.length;
  $('errors').textContent = errs.length ? 'Some data did not load: ' + errs.map(([k, v]) => k + ' (' + v + ')').join('; ') : '';
}
// the clocks: New York with seconds (the market's own time), and the time in Bern and in Dubai
const HOME = [['Bern', 'Europe/Zurich'], ['Dubai', 'Asia/Dubai']].map(([n, tz]) => [n, new Intl.DateTimeFormat('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit', hour12: false })]);
function clocks() {
  const d = new Date();
  $('nyclock').textContent = d.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' NY';
  $('zones').textContent = HOME.map(([n, f]) => n + ' ' + f.format(d)).join(' · ');
}
clocks();
setInterval(clocks, 1000);

// The alert for a BUY signal: 30 seconds long, two beeps a second, so it is heard from across the room. A click on the green
// signal bar stops it. The test is 5 seconds. One sound at a time: a second signal while it rings starts the 30 seconds again.
// A browser plays no sound on a page until you have clicked or typed on it once after loading. So one audio channel is kept
// for the whole visit, the first click opens it, and until then the page says so. A signal that comes before rings then.
const RING = 30; // seconds
let toneUntil = 0, ring = null, AC = null, waiting = null, wasBlocked = false;
const soundOk = () => AC?.state === 'running';
function openSound() {
  try { if (!AC) { AC = new AudioContext(); AC.onstatechange = soundState; } if (AC.state !== 'running') AC.resume().catch(() => {}); } catch { /* this browser has no sound */ }
}
function soundState() {
  if (soundOk() && waiting) { const w = waiting; waiting = null; if (Date.now() - w.at < 300e3) signalTone(w.hz, w.seconds); }
  alertButton();
}
function stopTone() { ring?.disconnect(); ring = null; toneUntil = 0; waiting = null; }
function signalTone(hz = 880, seconds = RING) {
  openSound();
  if (!soundOk()) { if (!waiting || waiting.seconds <= seconds) waiting = { hz, seconds, at: Date.now() }; alertButton(); return; }
  if (Date.now() < toneUntil && seconds < RING) return; // a test never cuts off a signal; a new signal starts the 30 seconds again
  toneUntil = Date.now() + seconds * 1000;
  ring?.disconnect(); ring = AC.createGain(); ring.connect(AC.destination);
  const t0 = AC.currentTime + 0.05;
  for (let i = 0; i < seconds * 2; i++) {
    const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * 0.5;
    o.type = 'triangle'; o.connect(g); g.connect(ring); o.frequency.value = i % 2 ? hz * 1.25 : hz;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.7, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
    o.start(t); o.stop(t + 0.44);
  }
}
for (const ev of ['pointerdown', 'keydown']) document.addEventListener(ev, () => { wasBlocked = alertsOn && !soundOk(); openSound(); }, true);
const askNotify = () => { if (window.Notification && Notification.permission === 'default') Notification.requestPermission().catch(() => {}); };
window.signalTone = signalTone;

// ---------------------------------------------------------------- alerts
function alertButton() {
  const b = $('notify'), st = !alertsOn ? 'off' : soundOk() ? 'on' : 'blocked', w = { off: 'Sound off', on: 'Sound on', blocked: 'Allow sound' }[st];
  b.className = 'ico snd ' + st; b.setAttribute('aria-pressed', alertsOn); b.setAttribute('aria-label', w);
  b.innerHTML = `<svg viewBox="0 0 24 24"><path d="M6 10a6 6 0 0 1 12 0c0 5 2 6 2 6H4s2-1 2-6M10 20h4"/>${st === 'on' ? '' : '<path d="M4 4l16 16"/>'}</svg><span>${w}</span>`;
  const bar = $('soundbar'); bar.hidden = st === 'on';
  bar.innerHTML = st === 'on' ? '' : `<span>${st === 'off' ? 'The signal sound is off. You will not hear a buy signal.' : 'Your browser blocks the signal sound until you click once on this page.'}</span><button data-sound>${st === 'off' ? 'Switch the sound on' : 'Allow the sound'}</button>`;
}
function setAlerts(on) { alertsOn = on; localStorage.setItem('gp.alerts', on ? '1' : '0'); if (on) { askNotify(); signalTone(880, 5); } else stopTone(); alertButton(); } // you hear the alert when you switch it on
$('notify').onclick = () => { if (wasBlocked) { wasBlocked = false; setAlerts(true); } else setAlerts(!alertsOn); };
document.addEventListener('click', (e) => { if (e.target.closest('[data-sound]')) setAlerts(true); if (e.target.closest('#buybar')) stopTone(); }, true);
openSound();

// ---------------------------------------------------------------- settings
const FIELDS = [
  ['risk2', 'Risk per trade in the evaluation, $'], ['risk1', 'Risk per trade when funded, $'],
  ['atrMult', 'Older setups: stop distance, in 5-minute ATRs'],
  ['windowStart', 'Older setups: window starts (New York)'], ['windowEnd', 'Older setups: window ends (New York)'],
  ['optMinPrice', 'Older setups: lowest stock price, $'], ['optDelta', 'Older setups: option delta'],
  ['optMinDte', 'Older setups: fewest days to expiry'], ['optMaxDte', 'Older setups: most days to expiry'],
];
$('openSettings').onclick = () => {
  if (!D) return;
  const s = D.settings, opt = (o, cur) => o.map(([v, t]) => `<option value="${v}" ${String(v) === String(cur) ? 'selected' : ''}>${t}</option>`).join('');
  $('settingsFields').innerHTML = firmSelects()
    + `<label>Your target<select name="bbTarget">${opt([[1, '1:1 (wins more often)'], [2, '1:2 (made more in the test)']], s.bbTarget)}</select></label>
    <label>The put expires<select name="bbSame">${opt([['', 'on the next trading day'], ['1', 'today (0DTE, moves faster)']], s.bbSame ? '1' : '')}</select></label>`
    + FIELDS.map(([k, label]) => `<label>${label}<input name="${k}" value="${esc(s[k])}" ${typeof s[k] === 'number' ? 'inputmode="decimal"' : ''}></label>`).join('')
    + `<label class="chk"><input type="checkbox" name="bbB" ${s.bbB ? 'checked' : ''}> Also trade and ring for the weaker version (grade B), with half the risk</label>`
    + `<label class="chk"><input type="checkbox" name="ethicalScreen" ${s.ethicalScreen ? 'checked' : ''}> Flag banks, alcohol, tobacco, gambling and weapons makers (ethical screen)</label>`;
  firmSelectsWire();
  $('settings').showModal();
};
const saveSettings = (body) => load('/api/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
$('settings').addEventListener('close', async () => {
  if ($('settings').returnValue !== 'save') return;
  const f = new FormData($('settingsForm')), body = { ethicalScreen: f.get('ethicalScreen') === 'on', bbTarget: f.get('bbTarget'), bbSame: f.get('bbSame') === '1', bbB: f.get('bbB') === 'on' };
  for (const [k] of FIELDS) body[k] = f.get(k);
  for (const k of ['optionFirm', 'optionPlan', 'accountOption', 'phase']) body[k] = f.get(k);
  await saveSettings(body);
});

// ---------------------------------------------------------------- wiring
// Only the open page is drawn: each page registers its function in PAGES (views.js).
const PAGES = {};
function render() { if (!D) return; header(); if (typeof buyBar === 'function') buyBar(); for (const f of PAGES[document.body.dataset.view] || []) f(); }
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-sym][data-mode]'); if (b) choose(b.dataset.mode, b.dataset.sym);
});
$('refresh').onclick = async () => { const b = $('refresh'); b.disabled = true; b.classList.add('spin'); await load('/api/refresh', { method: 'POST' }); b.disabled = false; b.classList.remove('spin'); };
$('theme').onclick = () => { const dark = getComputedStyle(document.documentElement).colorScheme === 'dark'; document.documentElement.dataset.theme = dark ? 'light' : 'dark'; localStorage.setItem('gp.theme', document.documentElement.dataset.theme); if (D) render(); };
if (localStorage.getItem('gp.theme')) document.documentElement.dataset.theme = localStorage.getItem('gp.theme');
let rz = 0; window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(render, 120); });
alertButton();
load();
listen();
setInterval(() => load(), 15000);
setInterval(() => { if (D) stampLive(); }, 5000); // the REAL TIME tag must fall away by itself when the server goes quiet
