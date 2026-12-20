// Visual pieces of the page: the price ladder, the sparklines and the statistics drawn from the database.
// Loaded after app.js; record() here replaces the plain one there.

// A small line of today's price, drawn from the 5-minute closes.
function spark(ch, w = 150, h = 46) {
  if (!ch || !ch.c || ch.c.length < 5) return '';
  let a = ch.c.length - 1; while (a > 0 && ch.t[a] - ch.t[a - 1] <= 3600) a--; // start of the last session
  const v = ch.c.slice(a); if (v.length < 3) return '';
  return sparkOf(v, w, h);
}
function sparkOf(v, w, h) {
  const lo = Math.min(...v), hi = Math.max(...v), sp = hi - lo || 1, up = v[v.length - 1] >= v[0];
  const pts = v.map((x, i) => [(i / (v.length - 1)) * w, 3 + (1 - (x - lo) / sp) * (h - 6)]);
  const d = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const col = up ? css('--bull') : css('--bear'), id = 'sg' + Math.random().toString(36).slice(2, 8);
  return `<svg class="spark" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".28"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    <path d="${d} L${w} ${h} L0 ${h} Z" fill="url(#${id})"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2" stroke-linejoin="round"/><circle cx="${pts[pts.length - 1][0].toFixed(1)}" cy="${pts[pts.length - 1][1].toFixed(1)}" r="3" fill="${col}"/></svg>`;
}

// Stop, entry and the three targets on one scaled bar: red is what you risk, green is what you aim for.
function ladder(t) {
  const p = t.plan, dir = p.dir, lo = -1, hi = 1.5, W = 100, X = (r) => ((r - lo) / (hi - lo)) * W;
  const marks = [{ r: -1, k: 'Stop', v: p.stop, c: 'stop' }, { r: 0, k: t.live ? 'Entry' : 'If now', v: p.entry, c: 'entry' }, ...p.tps.map((x) => ({ r: x.r, k: x.r + 'R', v: x.price, c: 'tp' }))];
  return `<div class="ladder ${dir < 0 ? 'short' : ''}" role="img" aria-label="Stop ${px(p.stop)}, entry ${px(p.entry)}, targets ${p.tps.map((x) => px(x.price)).join(', ')}">
    <div class="ltrack"><span class="lrisk" style="width:${X(0)}%"></span><span class="lgain" style="left:${X(0)}%;width:${W - X(0)}%"></span>
      ${marks.map((m) => `<span class="ltick ${m.c}" style="left:${X(m.r)}%"></span>`).join('')}</div>
    <div class="llabels">${marks.map((m, i) => `<span class="ll ${m.c} ${i === 0 ? 'first' : i === marks.length - 1 ? 'last' : ''}" style="left:${X(m.r)}%"><b>${px(m.v)}</b><i>${m.k}</i></span>`).join('')}</div>
    <div class="lnote">${dir > 0 ? 'Price rises to the right' : 'Short: price FALLS to the right'} · stop is ${px(p.stopPts)} away = 1R</div></div>`;
}

// ---------------------------------------------------------------- statistics from the database
const statSel = { mode: 'option', tg: localStorage.getItem('gp.stg') || '1.5' };
const money = (v) => (v < 0 ? '-$' : '$') + int(Math.abs(v));

function equitySvg(series, tg) {
  const w = 640, h = 230, pl = 54, pr = 14, pt = 14, pb = 26;
  if (!series.length) return `<div class="empty">No closed trade yet. The curve starts with the first signal of the next session.</div>`;
  let acc = 0; const pts = [0, ...series.map((x) => (acc += x.res[tg] * x.risk))];
  const lo = Math.min(0, ...pts), hi = Math.max(0, ...pts), sp = hi - lo || 1;
  const X = (i) => pl + (i / (pts.length - 1 || 1)) * (w - pl - pr), Y = (v) => pt + (1 - (v - lo) / sp) * (h - pt - pb);
  const d = pts.map((v, i) => (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1)).join(' ');
  const end = pts[pts.length - 1], col = end >= 0 ? css('--good') : css('--bear');
  const ticks = [lo, lo + sp / 2, hi].map((v) => `<line x1="${pl}" x2="${w - pr}" y1="${Y(v)}" y2="${Y(v)}" stroke="${css('--grid')}"/><text x="${pl - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="${css('--muted')}">${money(v)}</text>`).join('');
  const dots = series.map((x, i) => `<circle cx="${X(i + 1).toFixed(1)}" cy="${Y(pts[i + 1]).toFixed(1)}" r="3.5" fill="${x.res[tg] >= 0 ? css('--good') : css('--bear')}"><title>${esc(x.d)} ${esc(x.sym)} grade ${esc(x.grade)}: ${x.res[tg] >= 0 ? '+' : ''}${x.res[tg].toFixed(1)}R (${money(x.res[tg] * x.risk)})</title></circle>`).join('');
  return `<svg viewBox="0 0 ${w} ${h}" class="equity" role="img" aria-label="Running total in dollars, now ${money(end)}"><defs><linearGradient id="eqg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${col}" stop-opacity=".25"/><stop offset="1" stop-color="${col}" stop-opacity="0"/></linearGradient></defs>
    ${ticks}<line x1="${pl}" x2="${w - pr}" y1="${Y(0)}" y2="${Y(0)}" stroke="${css('--axis')}" stroke-dasharray="4 4"/>
    <path d="${d} L${X(pts.length - 1)} ${Y(0)} L${X(0)} ${Y(0)} Z" fill="url(#eqg)"/><path d="${d}" fill="none" stroke="${col}" stroke-width="2.5" stroke-linejoin="round"/>${dots}
    <text x="${pl}" y="${h - 6}" font-size="11" fill="${css('--muted')}">${esc(series[0].d)}</text><text x="${w - pr}" y="${h - 6}" font-size="11" text-anchor="end" fill="${css('--muted')}">${esc(series[series.length - 1].d)}</text></svg>`;
}

// One row per group: the win rate as a bar, the likely range as a bracket, the count on the right.
function rateRows(groups, tg, need) {
  return Object.entries(groups).map(([name, s]) => {
    const x = s.t[tg];
    if (!s.n) return `<div class="rrow"><span class="rn">${esc(name)}</span><span class="rtrack"></span><span class="rv muted">no signal yet</span></div>`;
    return `<div class="rrow"><span class="rn">${esc(name)}</span><span class="rtrack"><span class="rfill ${x.pct >= need ? 'ok' : 'low'}" style="width:${x.pct}%"></span><span class="rrange" style="left:${x.lo}%;width:${x.hi - x.lo}%"></span><span class="rneed" style="left:${need}%"></span></span>
      <span class="rv"><b>${x.pct.toFixed(0)}%</b> <span class="muted">${x.win}/${s.n} · ${x.totalR >= 0 ? '+' : ''}${x.totalR.toFixed(1)}R</span></span></div>`;
  }).join('');
}

function record() {
  const st = D.stats, m = st.modes[statSel.mode], tg = D.targets.map(String).includes(statSel.tg) ? statSel.tg : String(D.targets[D.targets.length - 1]);
  const need = 100 / (1 + Number(tg)); // win rate at which this target breaks even
  $('statsCtl').innerHTML = `<div class="seg" role="group" aria-label="Target">${D.targets.map((x) => `<button data-stg="${x}" class="${String(x) === tg ? 'on' : ''}">Target ${x}R</button>`).join('')}</div>`;
  const tk = m.taken, x = tk.t[tg];
  const tile = (k, v, d, cls = '') => `<div class="card tile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  $('stats').innerHTML = tile('Trades the plan took', tk.n, 'first qualifying signal of each day')
    + tile('Win rate', tk.n ? x.pct.toFixed(0) + '%' : 'n/a', tk.n ? `likely between ${x.lo.toFixed(0)}% and ${x.hi.toFixed(0)}% · needs ${need.toFixed(0)}% to break even` : `needs ${need.toFixed(0)}% to break even at ${tg}R`, tk.n ? (x.pct >= need ? 'good' : 'bad') : '')
    + tile('Result in R', tk.n ? (x.totalR >= 0 ? '+' : '') + x.totalR.toFixed(1) + 'R' : 'n/a', tk.n ? `${x.expR >= 0 ? '+' : ''}${x.expR.toFixed(2)}R per trade` : 'no trade yet', tk.n ? (x.totalR >= 0 ? 'good' : 'bad') : '')
    + tile('Result in dollars', tk.n ? money(x.usd) : 'n/a', 'at the risk planned for each trade (the size of the phase at that time)', tk.n ? (x.usd >= 0 ? 'good' : 'bad') : '');
  $('statCharts').innerHTML = `<div class="card"><h3>Running total <span class="muted">the plan's trades, target ${tg}R</span></h3>${equitySvg(m.series, tg)}</div>
    <div class="card"><h3>Does the grade matter? <span class="muted">every closed signal</span></h3><div class="rates">${rateRows(m.byGrade, tg, need)}</div>
      <h3 style="margin-top:14px">Does the scanner ✓ matter? <span class="muted">every closed signal</span></h3><div class="rates">${rateRows({ 'Qualifies (✓, 60+)': m.byTier.Aziz, 'Does not qualify': m.byTier['No tag'] }, tg, need)}</div>
      <div class="note">Bar = win rate. Bracket = likely range of the true rate. Line = break-even (${need.toFixed(0)}%).</div></div>`;
  const c = st.counts;
  $('dbinfo').innerHTML = `<span><b>${c.signals}</b> signal${c.signals === 1 ? '' : 's'} (${c.open} still open)</span><span><b>${c.scans}</b> scanner snapshots</span><span><b>${c.days}</b> trading day${c.days === 1 ? '' : 's'}${c.since ? ' since ' + esc(c.since) : ''}</span>
    <span class="grow"></span><a href="/api/export/signals.csv">Signals as CSV</a><a href="/api/export/scans.csv">Scanner history as CSV</a><a href="/api/export/signals.json">Signals as JSON</a>`;
  $('recent').innerHTML = st.recent.length ? `<table><thead><tr><th>Stock</th><th class="l">When (NY)</th><th class="l">Side</th><th class="l">Grade</th><th class="l">Contract</th><th>Entry</th><th>Stop</th>${D.targets.map((t) => `<th>${t}R</th>`).join('')}</tr></thead><tbody>${st.recent.map((r) => `<tr><td><b>${esc(r.sym)}</b></td><td class="l">${esc(r.d)} ${nyTime(r.t)}</td><td class="l ${r.dir > 0 ? 'up' : 'down'}">${r.dir > 0 ? 'calls' : 'puts'}</td><td class="l">${esc(r.grade?.option ?? '')}</td><td class="l">${esc(r.opt?.label || '')}</td><td>${px(r.entry)}</td><td>${px(r.stop)}</td>${D.targets.map((t) => `<td>${r.live ? 'open' : r.res[t] >= t - 1e-9 ? 'won' : r.res[t] <= -1 + 1e-9 ? 'lost' : r.res[t].toFixed(1) + 'R'}</td>`).join('')}</tr>`).join('')}</tbody></table>` : '<p class="muted">Signals are written to the database as they happen during the trade window.</p>';
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-stg]');
  if (b) { statSel.tg = b.dataset.stg; localStorage.setItem('gp.stg', statSel.tg); record(); }
});

// ---------------------------------------------------------------- the prop account
// What the firm's percentages mean in dollars for the account chosen in Settings, and its rules in plain words.
function accounts() {
  const F = D.firms, s = D.settings, op = F.option, risk = op.risk;
  const tile = (k, v, d, cls = '') => `<div class="ftile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  const toFail = Math.floor(op.drawdown / risk), share = (risk / op.drawdown) * 100;
  $('firmsnote').textContent = `Rules read on the firm's own pages on ${F.checked}. Change the firm, the plan and the phase in Settings.`;
  const common = tile('Profit target', money(op.target), `${op.pct.target}%${op.minTrades ? ' · at least ' + op.minTrades + ' trades' : ''}${op.minDays ? ' · at least ' + op.minDays + ' days' : ' · no minimum days'} · no time limit`)
    + tile('Trailing drawdown', money(op.drawdown), `${op.pct.drawdown}%, ${esc(op.trailing)}${op.drawdownNote ? ': ' + esc(op.drawdownNote) : ': it rises with your best equity'}`)
    + tile('Your phase', esc(op.phase), `risk ${money(risk)} a trade · ${money(op.riskEvaluation)} in the evaluation, ${money(op.riskFunded)} when funded`)
    + tile('A full loss', share.toFixed(0) + '%', `a full loss of ${money(risk)} is ${share.toFixed(0)}% of the ${money(op.drawdown)} trailing drawdown`, share > 25 ? 'bad' : '')
    + tile('Losses to fail at ' + money(risk), toFail, toFail < 5 ? 'very little room' : 'full losses in a row close the account', toFail < 5 ? 'bad' : '')
    + tile('Daily loss limit', 'none', op.key === 'of' ? 'none is published: only the trailing drawdown counts' : 'only the trailing loss limit counts');
  const own = op.key === 'of'
    ? tile('What you may trade', 'buy only', `one leg: a long call or a long put · whitelist of ${op.whitelist} tickers · ${esc(op.platform)}`)
      + tile('Expiry day', esc(op.expiryClose) + ' NY', `a contract that expires is closed automatically (${esc(op.expiryCloseEtf)} for ${op.expiryEtfs.map(esc).join(', ')})`)
      + tile('Overnight', 'allowed', 'this app still plans day trades: out at the stock\'s stop or target')
      + tile('Payout when funded', op.funded.winDays + ' days', `${op.funded.winDays} winning days of ${money(op.funded.winDayUsd)} or more in a cycle · split ${esc(op.funded.split)}`)
      + (op.price ? tile('Price', money(op.price), `list price${op.activation ? ' · activation fee ' + money(op.activation) : ''}`) : '')
    : (op.bestTrade ? tile('Consistency cap', money(op.bestTrade), esc(op.consistency) + ' (at the target)') : tile('Consistency', 'none', 'no consistency rule on this plan'))
      + tile('Flat by', esc(op.flatBefore) + ' NY', 'open positions are closed at the market');
  $('firmCards').innerHTML = `<div class="card firm">
      <div class="fhead"><h3>${esc(op.name)} <span class="muted">options · ${esc(op.planLabel)} · $${int(op.account)} · ${esc(op.phase)}</span></h3><a href="${esc(op.url)}" target="_blank" rel="noopener">firm's rules</a></div>
      <div class="ftiles">${common}${own}</div>
      <details open><summary>The rules that matter for a day trade</summary><ul class="frules">${op.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ul></details></div>`;
}
// the account choices at the top of the Settings dialog: firm, plan, size and phase. The plans and the sizes are the
// chosen firm's, so they are filled in again when the firm is changed (firmSelectsWire, called when the dialog opens).
function firmSelects() {
  const F = D.firms, op = F.option, opt = (list, cur, f) => list.map((x) => `<option value="${esc(x)}" ${String(x) === String(cur) ? 'selected' : ''}>${f(x)}</option>`).join('');
  const cat = F.catalog[op.name];
  return `<label>Prop firm<select name="optionFirm">${opt(Object.keys(F.catalog), op.name, (x) => esc(x))}</select></label>
    <label>Plan<select name="optionPlan">${opt(Object.keys(cat.plans), op.plan, (x) => esc(cat.plans[x]))}</select></label>
    <label>Account size<select name="accountOption">${opt(cat.sizes, op.account, (x) => '$' + int(x))}</select></label>
    <label>Phase (decides the risk per trade)<select name="phase">${opt(F.phases, op.phase, (x) => (x === 'Funded' ? 'Funded: risk $' + D.settings.risk1 : 'Evaluation: risk $' + D.settings.risk2))}</select></label>`;
}
function firmSelectsWire() {
  const form = $('settingsForm'), firm = form.elements.optionFirm; if (!firm) return;
  firm.onchange = () => {
    const cat = D.firms.catalog[firm.value]; if (!cat) return;
    form.elements.optionPlan.innerHTML = Object.entries(cat.plans).map(([k, l]) => `<option value="${esc(k)}">${esc(l)}</option>`).join('');
    form.elements.accountOption.innerHTML = cat.sizes.map((x) => `<option value="${x}" ${x === 50000 ? 'selected' : ''}>$${int(x)}</option>`).join('');
  };
}

// ---------------------------------------------------------------- the journal: the trades you actually took
let editing = null; // the trade being changed in the dialog, or null for a new one
function journal() {
  const J = D.journal, a = J.all;
  const tile = (k, v, d, cls = '') => `<div class="card tile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  $('jtiles').innerHTML = tile('Trades you took', J.count, J.open ? `${J.open} still open` : `${J.calls.n} in calls, ${J.puts.n} in puts`)
    + tile('Your win rate', a.n ? a.pct.toFixed(0) + '%' : 'n/a', a.n ? `${a.win} of ${a.n} · likely between ${a.lo.toFixed(0)}% and ${a.hi.toFixed(0)}%` : 'log your first closed trade', a.n ? (a.pct >= 50 ? 'good' : 'bad') : '')
    + tile('Your result', a.n ? money(a.usd) : 'n/a', a.n ? `${a.totalR >= 0 ? '+' : ''}${a.totalR.toFixed(1)}R · ${a.avgR >= 0 ? '+' : ''}${a.avgR.toFixed(2)}R a trade` : '', a.n ? (a.usd >= 0 ? 'good' : 'bad') : '')
    + tile('Best and worst', a.n ? money(a.best) : 'n/a', a.n ? `worst ${money(a.worst)}` : '');
  const row = (name, s) => (s.n ? `<div class="rrow"><span class="rn">${esc(name)}</span><span class="rtrack"><span class="rfill ${s.pct >= 50 ? 'ok' : 'low'}" style="width:${s.pct}%"></span><span class="rrange" style="left:${s.lo}%;width:${s.hi - s.lo}%"></span></span><span class="rv"><b>${s.pct.toFixed(0)}%</b> <span class="muted">${s.win}/${s.n} · ${money(s.usd)}</span></span></div>` : `<div class="rrow"><span class="rn">${esc(name)}</span><span class="rtrack"></span><span class="rv muted">no trade yet</span></div>`);
  $('jcharts').innerHTML = `<div class="card"><h3>Your running total <span class="muted">closed trades, in dollars</span></h3>${J.series.length ? equitySvg(J.series.map((x) => ({ d: x.d, sym: x.sym, grade: x.grade || '-', risk: 1, res: { pnl: x.pnl } })), 'pnl') : '<div class="empty">Nothing logged yet. Use "Log a trade" after each trade you take.</div>'}</div>
    <div class="card"><h3>Where your results come from</h3><div class="rates">${row('Calls', J.calls)}${row('Puts', J.puts)}${row('Grade A', J.byGrade.A)}${row('Grade B', J.byGrade.B)}${row('No grade', J.byGrade['No grade'])}${row('Plan followed', J.followed)}${row('Plan broken', J.broke)}</div>
      <div class="note">Bar = your win rate. Bracket = likely range of the true rate. Compare "Plan followed" with "Plan broken".</div>
      <div class="dbinfo" style="margin-top:10px;padding:0"><a href="/api/export/trades.csv">My trades as CSV</a><span class="muted small">Stored in ${esc(D.stats.kind || 'the database')}</span></div></div>`;
  $('jtable').innerHTML = J.trades.length ? `<table><thead><tr><th>Stock</th><th class="l">When (NY)</th><th class="l">Contract</th><th class="l">Grade</th><th>Contracts</th><th>Entry</th><th>Exit</th><th>Result</th><th>R</th><th class="l">Plan</th><th class="l">Notes</th><th></th></tr></thead><tbody>${J.trades.map((r) => `<tr><td><b>${esc(r.sym)}</b></td><td class="l">${esc(r.d)} ${nyTime(r.t / 1000)}</td><td class="l">${esc(r.contract || r.side)}</td><td class="l">${esc(r.grade || '')}</td><td>${r.qty}</td><td>${r.entry}</td><td>${r.exit ?? ''}</td><td class="${r.pnl > 0 ? 'up' : r.pnl < 0 ? 'down' : ''}">${r.open ? 'open' : money(r.pnl)}</td><td>${r.r != null ? (r.r >= 0 ? '+' : '') + r.r.toFixed(2) : ''}</td><td class="l">${r.followed ? 'followed' : 'broken'}</td><td class="l">${esc(r.notes)}</td><td><button class="mini" data-edit="${esc(r._id)}">Edit</button> <button class="mini" data-del="${esc(r._id)}">Delete</button></td></tr>`).join('')}</tbody></table>` : '<p class="muted">No trade logged yet.</p>';
}

// The dialog. A new trade starts from the pick you are looking at (symbol, grade, size, entry); change anything.
function tradeDialog(t) {
  editing = t && t._id ? t : null;
  const s = D.settings, c = !editing ? current(focus) : null, tk = c?.ticket, funded = s.phase === 'Funded';
  const v = editing || { account: 'option', sym: c?.sym || '', side: tk && tk.dir < 0 ? 'put' : 'call', contract: tk?.opt?.ok ? c.sym + ' ' + tk.opt.label : '', grade: tk && /[ABC]/.test(tk.grade) ? tk.grade : '',
    qty: tk?.opt?.ok ? (funded ? tk.opt.size1.contracts : tk.opt.size2.contracts) || '' : '',
    entry: tk?.opt?.ok ? tk.opt.ask : '', exit: '', pnl: '', risk: funded ? s.risk1 : s.risk2, followed: true, notes: '', t: Date.now() };
  const local = new Date(v.t - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  const sel = (name, opts, cur) => `<select name="${name}">${opts.map(([val, lab]) => `<option value="${esc(val)}" ${String(val) === String(cur) ? 'selected' : ''}>${esc(lab)}</option>`).join('')}</select>`;
  $('tradeTitle').textContent = editing ? 'Change a trade' : 'Log a trade you took';
  $('tradeErr').textContent = '';
  $('tradeFields').innerHTML = `<label>Stock symbol<input name="sym" value="${esc(v.sym)}" autocomplete="off"></label>
    <label>Call or put${sel('side', [['call', 'Call'], ['put', 'Put']], v.side === 'put' ? 'put' : 'call')}</label>
    <label>Contract<input name="contract" value="${esc(v.contract || '')}" placeholder="HPE Dec 4 $41 put"></label>
    <label>When you entered (your time)<input name="when" type="datetime-local" value="${local}"></label>
    <label>Grade of the signal${sel('grade', [['', 'none / not a signal'], ['A', 'A'], ['B', 'B'], ['C', 'C']], v.grade || '')}</label>
    <label>Contracts<input name="qty" value="${esc(v.qty)}" inputmode="decimal"></label>
    <label>Risk you planned, $${sel('risk', [[s.risk2, '$' + s.risk2 + ' (evaluation)'], [s.risk1, '$' + s.risk1 + ' (funded)']], v.risk)}</label>
    <label>Entry premium (per share, as quoted)<input name="entry" value="${esc(v.entry)}" inputmode="decimal"></label>
    <label>Exit premium (leave empty if still open)<input name="exit" value="${esc(v.exit ?? '')}" inputmode="decimal"></label>
    <label>Result in $ from your platform (optional: overrides the calculation)<input name="pnl" value="${editing && editing.pnl != null ? editing.pnl : ''}" inputmode="decimal"></label>
    <label>Did you follow the plan?${sel('followed', [['yes', 'Yes: signal, size and stop as planned'], ['no', 'No: I broke a rule']], v.followed === false ? 'no' : 'yes')}</label>
    <label class="wide">Notes<textarea name="notes">${esc(v.notes || '')}</textarea></label>`;
  $('tradeDlg').showModal();
}
$('logTrade').onclick = () => tradeDialog(null);
$('tradeDlg').addEventListener('close', async () => {
  if ($('tradeDlg').returnValue !== 'save') return;
  const body = Object.fromEntries(new FormData($('tradeForm')).entries());
  if (editing) body._id = editing._id;
  const r = await fetch('/api/trades', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) { tradeDialog(editing || { ...body, t: Date.parse(body.when) || Date.now(), followed: body.followed !== 'no' }); $('tradeErr').textContent = j.error || 'Could not save the trade.'; return; }
  D = j; render();
});
document.addEventListener('click', async (e) => {
  const ed = e.target.closest('[data-edit]'), del = e.target.closest('[data-del]');
  if (ed) { const t = D.journal.trades.find((x) => x._id === ed.dataset.edit); if (t) tradeDialog(t); }
  if (del && confirm('Delete this trade from your journal?')) { await load('/api/trades/delete?id=' + encodeURIComponent(del.dataset.del), { method: 'POST' }); }
});
