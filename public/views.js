// Tabs instead of one long page, and the "Today" board: every option pick with its two setups (Goldorack, Level Break).
// A section belongs to a tab through data-view in index.html; the tab is kept in the address (#/levels) and reopened next time.
const VIEWS = [
  ['today', 'Today'], ['goldorack', 'Goldorack'], ['levels', 'Levels'], ['levelbreak', 'Level Break'],
  ['scanner', 'Scanner'], ['journal', 'My trades'], ['account', 'Account'], ['learn', 'Learn'],
];
// old links (#statistics, #accounts ...) still open the right tab
const OLD = { optsetup: 'levelbreak', picks: 'goldorack', detail: 'goldorack', statistics: 'goldorack', scan: 'scanner', accounts: 'account' };
let view = 'today';

function setView(v, push = true) {
  if (!VIEWS.some(([id]) => id === v)) v = 'today';
  view = v;
  document.body.dataset.view = v;
  localStorage.setItem('gp.view', v);
  if (push && location.hash !== '#/' + v) history.replaceState(null, '', '#/' + v);
  document.querySelectorAll('#tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.v === v ? 'page' : 'false'));
  window.dispatchEvent(new Event('resize')); // charts measure their box: draw them again now that it is visible
  window.scrollTo({ top: 0 });
}
function viewFromHash() {
  const h = location.hash.replace(/^#\/?/, ''), kept = localStorage.getItem('gp.view');
  return VIEWS.some(([id]) => id === h) ? h : OLD[h] || (VIEWS.some(([id]) => id === kept) ? kept : 'today');
}
$('tabs').innerHTML = VIEWS.map(([id, name]) => `<a href="#/${id}" data-v="${id}">${name}<span class="tabdot" id="dot-${id}" hidden></span></a>`).join('');
$('tabs').addEventListener('click', (e) => { const a = e.target.closest('a[data-v]'); if (a) { e.preventDefault(); setView(a.dataset.v); } });
window.addEventListener('hashchange', () => setView(viewFromHash(), false));

// ---------------------------------------------------------------- the board
// One row per option pick. The columns are the setups: one entry in SETUPS and one cell in cellOf each.
const CHIP = { go: ['go', 'BUY now'], wait: ['wait', 'Waiting'], closed: ['off', 'Market closed'], skip: ['warn', 'Signal: skip'], late: ['warn', 'Too late'], over: ['off', 'Window over'], nodata: ['off', 'No candles'], loading: ['wait', 'Loading'] };
const SETUPS = [
  { key: 'gold', view: 'goldorack', method: 'Goldorack', name: '4 of 4', when: () => `${D.settings.windowStart}–${D.settings.windowEnd}` },
  { key: 'lb', view: 'levelbreak', method: 'Level Break', name: 'First close beyond', when: () => '09:45–10:30' },
];
const LBCHIP = { go: 'go', in: 'late', done: 'over', over: 'over', wait: 'wait', pre: 'wait', closed: 'closed' };
function cellOf(c, s) {
  if (s.key === 'lb') {
    const L = D.lb?.[c.sym]; if (!L) return { st: 'loading', note: '' };
    if (!L.ok) return { st: 'nodata', note: L.why || '' };
    const tr = L.trade, side = (d) => (d > 0 ? 'calls' : 'puts');
    const text = L.state === 'go' ? (tr.dir > 0 ? 'BUY CALLS now' : 'BUY PUTS now') : L.state === 'in' ? `${tr.dir > 0 ? 'Calls' : 'Puts'} since ${tr.at}` : L.state === 'done' ? `${tr.dir > 0 ? 'Calls' : 'Puts'} at ${tr.at}` : L.state === 'over' ? 'Over for today' : L.state === 'pre' ? 'Before the bell' : null;
    const best = tr ? tr.res[2] : null;
    const note = L.state === 'go' ? 'first close beyond the level' : L.state === 'in' ? 'do not chase' : L.state === 'done' ? (best >= 2 - 1e-9 ? 'reached 2R' : best <= -1 + 1e-9 ? 'stopped out' : (best >= 0 ? '+' : '') + best.toFixed(1) + 'R at 15:45')
      : L.state === 'over' ? (L.event ? `break ${L.event.dir > 0 ? 'up' : 'down'}: not traded` : 'no break in the window') : `${side(1)} > ${bMoney(L.up)} · ${side(-1)} < ${bMoney(L.dn)}`;
    return { st: LBCHIP[L.state] || 'wait', text, note, plan: tr };
  }
  const t = c.ticket; if (!t) return { st: 'loading', note: '' };
  if (s.key === 'gold') {
    const text = t.status === 'go' ? (t.dir > 0 ? 'BUY CALLS now' : 'BUY PUTS now') : null;
    return { st: t.status, text, note: t.status === 'go' ? `grade ${t.grade}` : t.status === 'wait' && D.phase.phase === 'open' ? `${t.count} of 4 ${t.dir > 0 ? 'long' : 'short'}` : t.status === 'nodata' ? (t.why || '') : '', plan: t.plan };
  }
  return { st: 'loading', note: '' };
}
const bMoney = (x) => (x == null ? '' : '$' + (x >= 100 ? x.toFixed(2) : x.toFixed(x < 10 ? 3 : 2)));
function board() {
  const el = $('board'); if (!el || !D) return;
  const picks = (D.option || []).filter((c) => c.pick), goes = Object.fromEntries(SETUPS.map((s) => [s.view, 0]));
  if (!picks.length) el.innerHTML = `<div class="empty">${D.scan ? 'No stock passes the scanner right now: no trade. The scanner looks again every two minutes.' : 'Scanning…'}</div>`;
  else {
    const head = `<tr><th>Stock</th>${SETUPS.map((s) => `<th><span class="bm bm-${s.view}">${s.method}</span><div>${s.name}</div><div class="muted small">${s.when()} NY</div></th>`).join('')}<th>Side</th><th>Contract</th><th>Size (${esc(D.settings.phase.toLowerCase())})</th><th>Levels</th></tr>`;
    const rows = picks.map((c) => {
      const t = c.ticket, o = t?.opt, funded = D.settings.phase === 'Funded';
      const tag = c.tier === 1 ? '<span class="rule t1">qualifies</span>' : '<span class="rule t3">does not qualify</span>';
      const cells = SETUPS.map((s) => {
        const k = cellOf(c, s), [cls, text] = CHIP[k.st] || ['off', k.st];
        if (k.st === 'go') goes[s.view]++;
        const plan = k.st === 'go' && k.plan ? `<div class="bplan">stock ${bMoney(k.plan.entry)} · stop ${bMoney(k.plan.stop)}</div>` : '';
        return `<td><button class="bcell ${cls}" data-go="${s.view}" data-gosym="${esc(c.sym)}" title="Open ${s.method} for ${esc(c.sym)}"><b>${esc(k.text || text)}</b>${k.note ? `<span>${esc(k.note)}</span>` : ''}${plan}</button></td>`;
      }).join('');
      const side = !t || !t.dir ? '' : t.dir > 0 ? '<b class="up">calls</b>' : '<b class="down">puts</b>';
      const z = o?.ok ? (funded ? o.size1 : o.size2) : null;
      const con = !o ? '' : !o.ok ? `<span class="muted small">${esc(o.why || '')}</span>` : `<b>${esc(o.label)}</b><div class="muted small">ask ${o.ask.toFixed(2)} · delta ${o.delta.toFixed(2)} · spread ${o.spreadPct.toFixed(0)}%</div>`;
      const size = c.tier === 3 ? '<span class="muted small">no trade</span>' : !z ? '' : o.stale ? '<span class="muted small">quotes not usable now</span>' : `<b>${z.contracts}</b> contract${z.contracts === 1 ? '' : 's'}<div class="muted small">risk $${t.risk} · costs $${int(z.cost)}</div>`;
      const L = D.levels?.[c.sym], lv = L?.ok ? `<button class="bcell ${L.side ? 'wait' : 'off'}" data-go="levels" data-gosym="${esc(c.sym)}" title="Open the levels of ${esc(c.sym)}"><b>${L.side > 0 ? 'Calls side' : L.side < 0 ? 'Puts side' : 'No side'}</b><span>${esc(L.where[0])} · ${esc(L.where[1].replace('yesterday\'s ', ''))}</span></button>` : '';
      return `<tr><th scope="row"><div class="bsym">${esc(c.sym)}</div><div class="muted small">${c.gap > 0 ? '+' : ''}${c.gap.toFixed(1)}% · ${bMoney(c.price)} · score ${c.score}</div>${tag}</th>${cells}<td>${side}</td><td>${con}</td><td>${size}</td><td>${lv}</td></tr>`;
    }).join('');
    el.innerHTML = `<div class="tablewrap"><table class="board"><thead>${head}</thead><tbody>${rows}</tbody></table></div>`;
  }
  for (const v of Object.keys(goes)) { const d = $('dot-' + v); if (d) d.hidden = !goes[v]; }
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  e.preventDefault();
  const sym = b.dataset.gosym, v = b.dataset.go;
  if (sym) {
    sel.option = sym;
    if (typeof lvSym !== 'undefined') { lvSym = sym; localStorage.setItem('gp.lvsym', sym); }
    if (typeof lbSym !== 'undefined') { lbSym = sym; localStorage.setItem('gp.lbsym', sym); }
  }
  setView(v);
  render();
});

const renderBase = render;
render = function () { renderBase(); board(); }; // eslint-disable-line no-global-assign
setView(viewFromHash(), false);
if (D) board();

// the tab row sticks right under the header, whatever height the header wraps to
const topEl = document.querySelector('header.top');
const setTop = () => document.documentElement.style.setProperty('--toph', topEl.offsetHeight + 'px');
new ResizeObserver(setTop).observe(topEl); setTop();
