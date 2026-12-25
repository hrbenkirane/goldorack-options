// The navigation: sections, some with pages under them. A <section> belongs to a page through data-view in index.html.
// The page is kept in the address (#/scanner) and reopened next time; only the open page is drawn (PAGES in app.js).
const IC = { today: '<path d="M12 3v3M12 18v3M3 12h3M18 12h3"/><circle cx="12" cy="12" r="4"/>', scanner: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', results: '<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>', trades: '<path d="M6 3h12v18H6zM9 8h6M9 12h6M9 16h4"/>', account: '<path d="M3 9h18v11H3zM7 9V6a5 5 0 0 1 10 0v3"/>', guide: '<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2ZM12 6v14"/>', older: '<path d="M4 7h16M4 12h16M4 17h10"/>' };
const NAV = [
  ['today', 'Today', [['today', 'Today']]],
  ['scanner', 'Scanner', [['scanner', 'Scanner']]],
  ['results', 'What works', [['proof', 'The test'], ['live', 'Live signals']]],
  ['trades', 'My trades', [['journal', 'Journal']]],
  ['account', '50K account', [['account', '50K account']]],
  ['guide', 'Guide', [['howto', 'Step by step'], ['basics', 'Options for beginners'], ['platform', 'The platform']]],
  ['older', 'Older setups', [['board', 'All at a glance'], ['goldorack', 'Goldorack'], ['levelbreak', 'Level Break'], ['levels', 'Levels']]],
];
const VIEWS = NAV.flatMap(([, , pages]) => pages.map(([id]) => id));
const OLD = { optsetup: 'levelbreak', picks: 'goldorack', detail: 'goldorack', statistics: 'goldorack', scan: 'scanner', accounts: 'account', learn: 'howto' }; // old links still open the right page

function setView(v, push = true) {
  if (!VIEWS.includes(v)) v = 'today';
  document.body.dataset.view = v; localStorage.setItem('gp.view', v);
  if (push && location.hash !== '#/' + v) history.pushState(null, '', '#/' + v);
  document.querySelectorAll('main > section[data-view]').forEach((s) => s.classList.toggle('open', s.dataset.view === v));
  const G = NAV.find(([, , p]) => p.some(([id]) => id === v));
  document.querySelectorAll('#tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.g === G[0] ? 'page' : 'false'));
  $('subtabs').hidden = G[2].length < 2;
  $('subtabs').innerHTML = G[2].length < 2 ? '' : G[2].map(([id, n]) => `<a href="#/${id}" data-go="${id}" aria-current="${id === v ? 'page' : 'false'}">${n}</a>`).join('');
  document.title = G[1] + ' · GoldorackOptions'; hideTip(); window.scrollTo({ top: 0 }); render();
}
function viewFromHash() { const h = location.hash.replace(/^#\/?/, ''); return VIEWS.includes(h) ? h : OLD[h] || (h ? 'today' : localStorage.getItem('gp.view') || 'today'); }
$('tabs').innerHTML = NAV.map(([g, name, pages]) => `<a href="#/${pages[0][0]}" data-go="${pages[0][0]}" data-g="${g}"><svg viewBox="0 0 24 24" aria-hidden="true">${IC[g]}</svg>${name}</a>`).join('');
window.addEventListener('hashchange', () => setView(viewFromHash(), false));
window.addEventListener('popstate', () => setView(viewFromHash(), false));
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-go]'); if (!b) return;
  e.preventDefault();
  const sym = b.dataset.gosym; if (sym) { sel.option = sym; lvSym = sym; lbSym = sym; localStorage.setItem('gp.lvsym', sym); localStorage.setItem('gp.lbsym', sym); }
  setView(b.dataset.go);
});
// the signals this app has written down itself since it knows the setup
function livePage() {
  const s = D.bbStats, tile = (k, v, d) => `<div class="card tile"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`, R = (x) => (x ? sgnR(x.r, 1) : '');
  $('liveBody').innerHTML = `<p class="lead">Every signal is written down the moment it comes and never changed. Compare it with the test after 20 trades.</p><div class="grid tiles">${tile('Trades', s.n, 'first signal of each day')}${tile('At 1:1', s.one.n ? sgnR(s.one.total, 1) : '–', s.one.n ? `${s.one.hit} of ${s.one.n} won` : 'no trade yet')}${tile('At 1:2', s.two.n ? sgnR(s.two.total, 1) : '–', s.two.n ? `${s.two.hit} of ${s.two.n} won` : 'no trade yet')}</div>
    <div class="card" style="margin-top:14px"><div class="tablewrap"><table><thead><tr><th class="l">Day</th><th class="l">Fund</th><th class="l">Grade</th><th>Look (NY)</th><th>Fund price</th><th>Stop</th><th class="l">Put</th><th>1:1</th><th>1:2</th></tr></thead><tbody>${s.recent.map((r) => `<tr><td class="l">${esc(r.d)}</td><td class="l"><b>${esc(r.sym)}</b></td><td class="l">${r.grade}</td><td>${hhmm(r.hm)}</td><td>${px(r.entry)}</td><td>${px(r.stop)}</td><td class="l">${r.put ? esc(r.put.label) + ' at ' + prem(r.put.ask) : ''}</td><td>${R(r.res?.r1)}</td><td>${R(r.res?.r2)}</td></tr>`).join('') || '<tr><td colspan="9" class="l muted">No signal yet. The record starts on 28 December 2026.</td></tr>'}</tbody></table></div></div>`;
}
Object.assign(PAGES, { journal: [journal], live: [livePage] });
setView(viewFromHash(), false);
const topEl = document.querySelector('header.top'), setTop = () => { $('buybar').style.top = topEl.offsetHeight + 'px'; };
new ResizeObserver(setTop).observe(topEl); setTop();
