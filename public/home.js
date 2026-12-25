// The Today page and the Scanner page. Today answers three questions in this order: can a put trade come today, what do I do now
// with it (Bounce Break, lib/bounce.js), and how do the three funds stand. One trade a day over all three.
const mark = (ok) => `<i class="mk3 ${ok === true ? 'y' : ok === false ? 'n' : 'q'}" aria-hidden="true">${ok === true ? '✓' : ok === false ? '✗' : '·'}</i>`;
const okWord = (ok) => (ok === true ? 'yes' : ok === false ? 'no' : 'not known yet');
const sgnR = (v, d = 2) => (v >= 0 ? '+' : '−') + Math.abs(v).toFixed(d) + 'R';
const hhmm = (m) => String(Math.floor((((m % 1440) + 1440) % 1440) / 60)).padStart(2, '0') + ':' + String(((m % 60) + 60) % 60).padStart(2, '0');
const minsIn = (tz) => { const [h, m] = new Date().toLocaleTimeString('en-GB', { timeZone: tz, hour: '2-digit', minute: '2-digit' }).split(':').map(Number); return h * 60 + m; };
let nyNow = () => minsIn('America/New_York'); // let: the replay test (research/replay.mjs) sets its own clock
const bernOf = (ny) => hhmm(ny + minsIn('Europe/Zurich') - minsIn('America/New_York'));
const dayName = (d, long) => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: long ? 'long' : 'short', timeZone: 'UTC' });
const inMins = (m) => (m >= 1440 ? Math.floor(m / 1440) + ' d ' : '') + (m >= 60 ? Math.floor((m % 1440) / 60) + ' h ' : '') + (m % 60) + ' min';
const prem = (v) => '$' + v.toFixed(2);
const LAST = () => (D.phase.close || 960) - 60, FLAT = () => (D.phase.close || 960) - 10;

const dayParts = (last, close) => [
  { a: 540, b: 600, id: 'scan', name: 'Check', tip: 'Is it a put day? Two checks on yesterday. The first half hour is never traded' },
  { a: 600, b: 660, id: 'open', name: 'Best looks', tip: 'The looks at 10:00 and 10:30 made most of the money in the test' },
  { a: 660, b: last, id: 'pm', name: 'Later looks', tip: 'Every full and half hour. The results were weaker here' },
  { a: last, b: close, id: 'flat', name: 'Close', tip: `No new trade. Everything sold by ${hhmm(close - 10)} New York` },
];
function dayBar() {
  const p = D.phase, now = nyNow(), closed = p.phase === 'closed', A = 540, B = p.close || 960, last = LAST(), P = dayParts(last, B), X = (m) => ((m - A) / (B - A)) * 100, g = D.bb.grade;
  const cur = !closed && P.find((d) => now >= d.a && now < d.b), look = D.bb.funds.map((f) => f.nextLook).filter(Boolean).sort((a, b) => a - b)[0];
  const head = closed ? 'Market closed' : p.phase === 'pre' ? 'Before the bell' : D.bb.first ? 'Signal of today is out' : !D.bb.funds.some((f) => f.plan?.grade && !f.weak) ? 'No put day' : look ? 'Next look ' + bernOf(look) + ' Bern' : 'Over for today';
  const sub = closed || p.phase === 'pre' ? (p.toOpen != null ? `opens in ${inMins(p.toOpen)} · ${bernOf(570)} Bern` : '') : g && look && !D.bb.first ? `in ${inMins(Math.max(0, look - now))}` : `flat by ${bernOf(FLAT())} Bern`;
  const mk = (D.market?.rows || []).map((r) => `<span class="mkt" data-tip="${r.sym} is ${r.dir > 0 ? 'above' : r.dir < 0 ? 'below' : 'near'} its VWAP and 9/20 averages"><b>${r.sym}</b>${r.spark ? sparkOf(r.spark, 52, 20) : ''}<span class="${r.chg >= 0 ? 'up' : 'down'}">${pct(r.chg)}</span></span>`).join('');
  $('daybar').innerHTML = `<div class="dstate ${cur?.id === 'open' && g ? 'go' : ''}"><b>${head}</b><span>${sub}</span>${B < 960 ? `<span class="shortday">Short day: New York closes at ${bernOf(B)} Bern</span>` : ''}</div>
    <div class="dline" role="img" aria-label="The trading day: check, best looks, later looks, close">${P.map((d) => `<span class="dp ${d.id} ${cur === d ? 'cur' : ''}" style="left:${X(d.a)}%;width:${X(d.b) - X(d.a)}%" data-tip="${esc(d.name)}|${hhmm(d.a)} to ${hhmm(d.b)} New York, ${bernOf(d.a)} to ${bernOf(d.b)} Bern|${esc(d.tip)}"><b>${d.name}</b><i>${bernOf(d.a)}</i></span>`).join('')}${!closed && now >= A && now <= B ? `<span class="dnow" style="left:${X(now)}%"></span>` : ''}</div>
    <div class="dmk">${mk}</div>`;
}

// ---- which fund the page is about: the trade of the day, then your choice, then the fund with the best grade
const RANK = { go: 9, in: 8, wait: 5, pre: 5, done: 4, over: 2, no: 1 };
function focusFund() {
  const L = D.bb.funds.filter((f) => f.ok), sig = L.find((f) => f.sym === D.bb.first && f.state === 'go');
  return sig || L.find((f) => f.sym === sel.fund) || L.slice().sort((a, b) => (b.sym === D.bb.first) - (a.sym === D.bb.first) || (a.weak === true) - (b.weak === true) || (RANK[b.state] || 0) - (RANK[a.state] || 0) || (b.plan.grade === 'A') - (a.plan.grade === 'A'))[0] || null;
}
// the checks of one fund, in the order in which they are known
function checksOf(f) {
  const P = f.plan, t = f.trade, n = f.now, live = D.phase.phase !== 'closed' || t, at = t ? { price: t.entry, line: f.chart.line[t.k], vwap: f.chart.vwap[t.k] } : live && n && n.hm >= 575 ? n : null, o = f.put;
  return [
    { g: 0, name: 'Closed up', ok: P.up > 0, note: `${dayName(P.yday)}: ${pct(P.up, 2)}, close ${px(P.yclose)}`, label: 'Yesterday closed above the day before' },
    { g: 0, name: 'Below 20-day average', ok: P.below, note: `Close ${px(P.yclose)}, average ${px(P.avg20)}${!P.below && P.grade === 'B' ? '. Weaker version: yesterday\'s range was wide, ' + P.range.toFixed(2) + ' x the usual' : ''}`, label: 'Yesterday\'s close is still below its 20-day average: the market is weak' },
    { g: 1, name: 'Below the break line', ok: at ? at.price < at.line : null, note: at ? `${px(at.price)} against the line ${px(at.line)}` : `Known from ${bernOf(600)} Bern`, label: 'The candle that closes at the full or half hour closes below the break line' },
    { g: 1, name: 'Below VWAP', ok: at ? at.price < at.vwap : null, note: at ? `${px(at.price)} against VWAP ${px(at.vwap)}` : `Known from ${bernOf(600)} Bern`, label: 'The same candle closes below VWAP, the average price of the day' },
    { g: 2, name: 'Small spread', ok: !o?.ok || !o.live || D.phase.phase !== 'open' ? null : o.spread <= 0.06, note: o?.ok ? `Bid to ask is ${(o.spread * 100).toFixed(1)}% of the price. The test used ${(f.sp * 100).toFixed(1)}%` : 'No quote yet', label: 'The distance between bid and ask is 6% of the option price or less' },
    { g: 2, name: 'Fits your risk', ok: !o?.ok ? null : o.sizes[D.settings.phase === 'Funded' ? 0 : 1].contracts > 0, note: o?.ok ? `One contract loses about $${int(o.lossPer)} at the stop` : 'No quote yet', label: 'At least one contract fits into the money you risk' },
  ];
}
const G3 = ['Before the bell', 'At the look', 'The contract'];
const isNoDay = (f) => f.state === 'no';
const WEAK = 'Only the weaker version (grade B) is possible here: it made about half as much per trade at 1:2 and nearly nothing at 1:1. The plan skips it. You can switch it on in Settings.';

function orderBar(f) { // the fund's price between the stop and the two targets; the put wins when the fund falls
  const o = f.put, s = f.stopNow, e = f.entryNow, a = o.targets[1].level ?? e - 2.4 * (s - e), v = D.px?.[f.sym], X = (q) => ((s - q) / (s - a)) * 100, t1 = o.targets[0].level;
  return `<div class="obar pbar" role="img" aria-label="Stop when ${f.sym} is at ${px(s)}, buy at ${px(e)}, second target near ${px(a)}"><span class="orisk" style="width:${X(e)}%"></span><span class="ogain"></span>${t1 ? `<span class="otick" style="left:${X(t1)}%"></span>` : ''}${v != null && X(v) > -4 && X(v) < 104 ? `<span class="oprice" style="left:${Math.min(100, Math.max(0, X(v)))}%" data-tip="${f.sym} now ${px(v)}"></span>` : ''}</div>
    <div class="plab"><span>${f.sym} rises to <b class="bad">${px(s)}</b>: sell, stop</span>${o.targets[0].level ? `<span>falls to about <b class="good">${px(o.targets[0].level)}</b>: 1:1</span>` : ''}${o.targets[1].level ? `<span>about <b class="good">${px(o.targets[1].level)}</b>: 1:2</span>` : ''}</div>`;
}
const orderText = (f, z, tg) => { const o = f.put; return `BUY TO OPEN ${z.contracts} ${f.sym} ${o.label}, limit ${o.ask.toFixed(2)}. SELL TO CLOSE at ${o.targets[tg - 1].premium.toFixed(2)} (1:${tg}), or when ${f.sym} is at ${f.stopNow.toFixed(2)} (stop, option near ${o.stopPremium.toFixed(2)}), or at ${hhmm(FLAT())} New York`; };

function hero() {
  const el = $('hero'), f = focusFund(), tg = D.settings.bbTarget === 1 ? 1 : 2;
  if (!f) { el.className = 'card now'; el.innerHTML = `<div class="kick">Bounce Break</div><h2 class="say">Loading</h2><p class="do">${esc(D.bb.funds[0]?.why || 'The candles of QQQ, SPY and IWM are on their way.')}</p>`; heroChart(null); return; }
  const C = checksOf(f), P = f.plan, st = f.state, t = f.trade, closed = D.phase.phase === 'closed', day = D.bb.today ? 'today' : 'on ' + dayName(D.bb.day), B = P.grade === 'B', other = D.bb.first && D.bb.first !== f.sym;
  let cls = 'wait', say, todo;
  const res = t?.res, r = res && (tg === 1 ? res.r1 : res.r2);
  if (st === 'no') { cls = 'off'; say = 'No put day'; todo = `${P.up <= 0 ? `${f.name} did not close up yesterday, so there is no bounce that can break.` : `${f.name} bounced, but it is above its 20-day average. The market is not weak enough.`} No trade on ${f.sym} ${day}.`; }
  else if (st === 'pre') { say = B ? 'Weaker put day' : 'Put day possible'; todo = f.weak ? WEAK : `First look ${day} at ${bernOf(600)} Bern. ${f.sym} must then be below its break line and below VWAP.`; }
  else if (st === 'wait') { say = f.weak ? 'Weaker put day' : 'Wait'; todo = f.weak ? WEAK : `Next look at ${bernOf(f.nextLook)} Bern. Buy only if ${f.sym} closes below ${px(Math.min(f.nextLine ?? 1e9, f.now?.vwap ?? 1e9))} at that minute.`; }
  else if (st === 'go') { cls = other || f.weak ? 'off' : 'go'; say = f.weak ? 'Weak signal: skip it' : other ? 'Second signal: skip it' : `Buy the ${f.sym} put`; todo = f.weak ? WEAK : other ? `One trade a day. The first signal came on ${D.bb.first}.` : `${B ? 'Weaker version: use half your risk. ' : ''}Send the order below now. Not filled within a few minutes? Let it go.`; }
  else if (st === 'in') { cls = 'in'; say = 'Trade is running'; todo = `The entry was at ${bernOf(t.hm)} Bern. Too late to buy. If you are in: sell at the target, at the stop or at ${bernOf(FLAT())}.`; }
  else if (st === 'done') { cls = r && r.r > 0 ? 'in' : 'off'; say = r ? `Finished: ${sgnR(r.r, 1)}` : 'Finished'; todo = r ? `${r.how === 'target' ? `The 1:${tg} target was reached at ${bernOf(r.hm)} Bern.` : r.how === 'stop' ? `${f.sym} went back to the stop at ${bernOf(r.hm)} Bern.` : 'Sold ten minutes before the bell.'} No second trade today.` : 'The trade of this fund is over for today.'; }
  else { cls = 'off'; say = 'No signal today'; todo = `${f.sym} never closed below its break line at a look. No signal, no trade.`; }
  const s = D.settings, o = f.put, show = o?.ok && !isNoDay(f) && st !== 'over', funded = s.phase === 'Funded', head = st === 'go' ? 'Your order now' : t ? 'The order of the signal' : D.phase.phase === 'open' ? `Your order, if ${f.sym} closes at ${px(f.entryNow)} at the look` : 'How the order would look, with the usual stop of 0.45%';
  el.className = 'card now ' + cls;
  el.innerHTML = `<div class="kick"><span>Bounce Break</span><span class="muted">buy a put when yesterday's bounce breaks${B ? ' · weaker version (grade B)' : P.grade === 'A' ? ' · grade A' : ''}</span></div>
    <div class="nowhead"><div><h2 class="say">${say}</h2><p class="do">${todo}</p></div>
      <div class="nowsym"><b>${esc(f.sym)}</b><span>${pxLive(f.sym, f.price)}</span><i>${esc(f.name)}</i></div></div>
    <div class="groups g3">${G3.map((g, i) => { const K = C.filter((c) => c.g === i); return `<div class="g4 ${K.every((k) => k.ok === true) ? 'all' : ''}"><div class="g4h">${g}<span>${K.filter((k) => k.ok === true).length}/${K.length}</span></div>${K.map((k) => `<span class="chk ${k.ok === true ? 'y' : k.ok === false ? 'n' : ''}" tabindex="0" data-tip="${esc(k.label)}|${esc(k.note)}">${mark(k.ok)}${k.name}<span class="sr">: ${okWord(k.ok)}</span></span>`).join('')}</div>`; }).join('')}</div>
    ${show ? `<div class="order"><div class="oh">${head}<span class="seg tsel" role="group" aria-label="Your target">${[1, 2].map((k) => `<button data-tg="${k}" class="${tg === k ? 'on' : ''}">Target 1:${k}</button>`).join('')}</span></div>
      <div class="cname">Buy to open <b>${esc(f.sym)} ${esc(o.label)}</b><span>${o.same ? 'expires today' : `expires ${o.weekday}`}, you still sell it the same day</span></div>
      <div class="onums"><div><i>Buy, limit</i><b>${prem(o.ask)}</b></div><div><i>Stop, option near</i><b class="bad">${prem(o.stopPremium)}</b></div><div class="${tg === 1 ? 'pickt' : 'dimt'}"><i>Sell at 1:1</i><b class="good">${prem(o.targets[0].premium)}</b></div><div class="${tg === 2 ? 'pickt' : 'dimt'}"><i>Sell at 1:2</i><b class="good">${prem(o.targets[1].premium)}</b></div></div>
      ${orderBar(f)}
      <div class="rboxes">${o.sizes.map((z, i) => { const mine = funded ? i === 0 : i === 1, off = z.contracts < 1; return `<div class="rbox ${mine ? 'mine' : ''}"><div class="rbh">Risk <b>$${int(z.risk)}</b><span>${i === 0 ? 'funded, or half size' : 'evaluation'}</span></div><div class="rbn">${z.contracts} <small>contract${z.contracts === 1 ? '' : 's'}</small></div>${off ? `<div class="rbd"><b class="bad">Too big:</b> one contract already risks $${int(o.lossPer)}. Skip it or take another fund.</div>` : `<div class="rbd">costs $${int(z.cost)}</div><div class="rbd"><b class="bad">−$${int(z.loss)}</b> at the stop</div><div class="rbd"><b class="good">+$${int(z.win1)}</b> at 1:1, <b class="good">+$${int(z.win2)}</b> at 1:2</div>${st === 'go' && !other && !f.weak ? `<button class="copy" data-copy="${esc(orderText(f, z, tg))}">Copy order</button>` : ''}`}</div>`; }).join('')}</div>
      <div class="oform">Contracts = risk ÷ $${int(o.lossPer)}, the loss of one contract at the stop. ${st === 'wait' ? `An estimate: the further ${f.sym} closes below the line, the wider the stop and the fewer contracts.` : 'A stop late in the day costs a little more, because the option loses time value.'} ${o.live ? '' : 'No live quote: prices from the model.'}</div></div>` : ''}
    ${!show || st === 'pre' ? nextBox(f) : ''}`;
  heroChart(f);
}
function nextBox(f) {
  const g = D.bb.grade, F = D.bb.funds.filter((x) => x.ok && x.plan.grade && !x.weak).map((x) => x.sym), d = D.bb.today ? 'Today' : dayName(D.bb.day, 1);
  if (!F.length) return `<div class="next"><b>${d}: nothing to do</b><p class="nx">${g ? 'Only the weaker version is possible.' : 'None of the three funds passes the check of yesterday.'} The next check comes after tonight's close, at ${bernOf(960)} Bern.</p></div>`;
  return `<div class="next"><b>${d}</b><ol><li><i>${bernOf(540)}</i>Put day possible on ${F.join(' and ')}. Open DXtrade and this page</li><li><i>${bernOf(570)}</i>New York opens. Do nothing for 30 minutes</li><li><i>${bernOf(600)}</i>First look, then every half hour. Keep the sound on: it rings for a buy</li><li><i>${bernOf(LAST())}</i>Last look</li><li><i>${bernOf(FLAT())}</i>Everything sold</li></ol><span class="muted small">Bern time</span></div>`;
}
const heroOn = (sym) => document.body.dataset.view === 'today' && focusFund()?.sym === sym;
const heroTick = () => heroChart(focusFund());
function heroChart(f) {
  const t = f?.trade, L = [];
  $('heroTitle').textContent = f ? `${f.sym} · ${f.name}, 5-minute candles` : '';
  $('heroLegend').innerHTML = `<span><i style="background:${css('--ink')}"></i>VWAP</span><span><i style="background:${css('--s4')}"></i>break line</span><span><i class="box"></i>a look</span>`;
  if (f?.ok) { L.push(['Yesterday\'s close', f.plan.yclose, css('--axis')]); if (t) L.push(['Stop', t.stop, css('--badtext'), true], ['Entry', t.entry, css('--ink'), true]); if (t && f.put?.ok) L.push(...f.put.targets.filter((q) => q.level).map((q) => ['1:' + q.n, q.level, css('--good'), true])); }
  const has = f?.chart?.t?.length;
  $('heroChart').hidden = !has; $('heroPic').hidden = !!has;
  if (has) drawCandles($('heroChart'), f.chart, { lines: L, marks: t ? [{ t: t.t, text: 'BUY PUT' }] : [], height: innerWidth > 1080 ? 480 : 340, looks: [600, LAST()] });
  else if (f) { $('heroPic').innerHTML = daysPic(f); }
  $('heroNews').innerHTML = f ? `<div class="why"><b>${has ? 'The idea' : 'Before the bell'}</b> The market is weak, bounced yesterday, and today the bounce breaks. The break line is the lower of today's open and yesterday's close, minus 1.2 times the normal move of that minute. <a class="tvl" href="https://www.tradingview.com/chart/?symbol=${encodeURIComponent(f.tv)}&interval=5" target="_blank" rel="noopener">Open in TradingView</a></div>` : '';
}
// before the bell there are no candles: show how far yesterday's close is from the 20-day average on each fund
function daysPic(f) {
  const F = D.bb.funds.filter((x) => x.ok), mx = Math.max(1, ...F.map((x) => Math.abs(x.plan.yclose / x.plan.avg20 - 1) * 100)), w = 620, h = 64 + F.length * 78, X = (v) => 330 + (v / mx) * 210;
  return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="Distance of yesterday's close from the 20-day average">${`<rect x="${X(-mx)}" y="46" width="${330 - X(-mx)}" height="${h - 62}" rx="10" fill="${css('--goldsoft')}"/><text x="${X(-mx) + 8}" y="32" font-size="13" font-weight="700" fill="${css('--ink')}">below: put side</text><text x="${X(mx)}" y="32" font-size="13" text-anchor="end" fill="${css('--ink-2')}">above: no trade</text><line x1="330" x2="330" y1="40" y2="${h - 12}" stroke="${css('--axis')}" stroke-width="2"/><text x="330" y="16" font-size="12.5" text-anchor="middle" fill="${css('--ink-2')}">20-day average</text>`}${F.map((x, i) => { const v = (x.plan.yclose / x.plan.avg20 - 1) * 100, y = 82 + i * 78; return `<text x="12" y="${y}" font-size="19" font-weight="750" fill="${css('--ink')}">${x.sym}</text><text x="12" y="${y + 20}" font-size="12.5" fill="${css('--ink-2')}">${x.plan.up > 0 ? 'closed up' : 'closed down'} ${pct(x.plan.up)}</text><line x1="330" x2="${X(v)}" y1="${y}" y2="${y}" stroke="${css(v < 0 ? '--accent' : '--axis')}" stroke-width="4"/><circle cx="${X(v)}" cy="${y}" r="9" fill="${css(v < 0 ? '--accent' : '--axis')}"/><text x="${X(v) + (v < 0 ? -14 : 14)}" y="${y + (v < 0 && X(v) < 200 ? 26 : 5)}" font-size="14" font-weight="700" text-anchor="${v < 0 ? 'end' : 'start'}" fill="${css('--ink')}">${pct(v, 2)}</text>`; }).join('')}</svg>`;
}

// ---- the three funds
const FST = { go: ['go', 'BUY the put now'], in: ['in', 'Running'], done: ['', 'Finished'], wait: ['wait', 'Waiting for a look'], pre: ['ready', 'Put day possible'], no: ['', 'No put day'], over: ['', 'No signal today'] };
function fundCard(f, on) {
  if (!f.ok) return `<div class="wcard"><span class="wtop"><b>${f.sym}</b></span><span class="muted small">${esc(f.why || '')}</span></div>`;
  let [k, t] = FST[f.state] || ['', f.state]; const C = checksOf(f).slice(0, 4), o = f.put, B = f.plan.grade === 'B', r = f.trade?.res && (D.settings.bbTarget === 1 ? f.trade.res.r1 : f.trade.res.r2);
  if (f.extra) { k = ''; t = 'Second signal: skip'; } if (f.state === 'done' && r) t = `Finished ${sgnR(r.r, 1)}`; if (f.state === 'pre' && B) { k = 'wait'; t = 'Weaker put day'; } if (f.state === 'wait') t = `Next look ${bernOf(f.nextLook)} Bern`; if (f.weak && ['pre', 'wait', 'go', 'in', 'done'].includes(f.state)) { k = ''; t = 'Weaker version: skip'; }
  return `<button class="wcard fund ${k} ${on ? 'on' : ''}" data-fund="${f.sym}" aria-pressed="${on}"><span class="wtop"><b>${f.sym}</b><span>${pxLive(f.sym, f.price)}</span></span><span class="fname">${esc(f.name)}</span>
    <span class="flist">${C.map((c) => `<span class="chk ${c.ok === true ? 'y' : c.ok === false ? 'n' : ''}" data-tip="${esc(c.label)}|${esc(c.note)}">${mark(c.ok)}${c.name}</span>`).join('')}</span>
    ${o?.ok ? `<div class="rsz ${o.sizes[1].contracts < 1 ? 'bad' : ''}">${o.sizes.map((z) => `<div><span>Risk <b>$${int(z.risk)}</b></span><span><b>${z.contracts}</b> contract${z.contracts === 1 ? '' : 's'}</span></div>`).join('')}<em>${esc(o.label)}, about ${prem(o.ask)}</em></div>` : ''}<span class="wst">${t}</span></button>`;
}
function watchList() { const f = focusFund(); $('watch').innerHTML = D.bb.funds.map((x) => fundCard(x, f?.sym === x.sym)).join(''); }
function proofLine() {
  const E = window.EVID; if (!E) { $('proofline').innerHTML = ''; return; } const a = E.A.all;
  $('proofline').innerHTML = `<a class="card pline" href="#/proof" data-go="proof"><span><b>${a.n}</b> trades since 2014</span><span>1:1 <b>${a.one.hit}%</b> won, <b class="good">${sgnR(a.one.avg)}</b> a trade</span><span>1:2 <b>${a.two.hit}%</b> won, <b class="good">${sgnR(a.two.avg)}</b> a trade</span><span class="muted">after costs, about ${Math.round(a.n / 13)} trades a year</span><span class="more">What works</span></a>`;
}

// ---- a strip on every page while a signal is fresh, and when an open trade reaches its stop
const goAlerted = new Set();
function buyBar() {
  const el = $('buybar'), base = document.title.replace(/^(BUY|SELL) .*? · /, ''), f = D.bb.funds.find((x) => x.sym === D.bb.first), tg = D.settings.bbTarget === 1 ? 1 : 2, live = D.px?.[f?.sym];
  const go = f?.state === 'go' && !f.weak, out = f?.state === 'in' && live != null && live >= f.trade.stop, o = f?.put; el.hidden = !(go || out); el.classList.toggle('sell', !!out);
  document.title = (go ? `BUY ${f.sym} put · ` : out ? `SELL ${f.sym} put · ` : '') + base;
  if (go) el.innerHTML = `<button data-go="today" data-fund="${f.sym}"><b>BUY THE ${f.sym} PUT</b>${o?.ok ? `<span>${esc(o.label)}, limit ${prem(o.ask)}</span><span>stop ${f.sym} ${px(f.trade.stop)} · 1:1 ${prem(o.targets[0].premium)} · 1:2 ${prem(o.targets[1].premium)}</span><span>${o.sizes.map((z) => `$${int(z.risk)}: ${z.contracts}`).join(' · ')} contracts</span>` : ''}${f.plan.grade === 'B' ? '<span>weaker version: half size</span>' : ''}<em>Open, and stop the sound</em></button>`;
  else if (out) el.innerHTML = `<button data-go="today" data-fund="${f.sym}"><b>STOP REACHED: SELL THE ${f.sym} PUT</b><span>${f.sym} is at ${px(live)}, the stop is ${px(f.trade.stop)}</span><em>Stop the sound</em></button>`;
  const key = go ? 'go' + f.sym + f.trade.t : out ? 'out' + f.sym + f.trade.t : null; if (!key || goAlerted.has(key)) return; goAlerted.add(key); if (!alertsOn) return;
  signalTone(go ? 1320 : 660);
  if (window.Notification?.permission === 'granted') new Notification(go ? `Buy the ${f.sym} put` : `Sell the ${f.sym} put`, { body: go ? `${o?.ok ? o.label + ', limit ' + prem(o.ask) + '. ' : ''}Stop when ${f.sym} is at ${px(f.trade.stop)}.` : `${f.sym} reached the stop ${px(f.trade.stop)}.` });
}

// ---------------------------------------------------------------- the scanner page: the three funds first, then what options on stocks cost
function scanPage() {
  $('scanfunds').innerHTML = D.bb.funds.map((f) => { if (!f.ok) return `<article class="card scard"><b class="ssym">${f.sym}</b><p class="muted">${esc(f.why || '')}</p></article>`; let [k, t] = FST[f.state] || ['', '']; if (f.weak && ['pre', 'wait', 'go', 'in', 'done'].includes(f.state)) { k = ''; t = 'weaker version, skip'; } const C = checksOf(f), n = C.filter((c) => c.ok === true).length, o = f.put, gap = (f.price / f.plan.avg20 - 1) * 100;
    return `<article class="card scard ${f.plan.grade === 'A' ? 'ready' : ''}"><div class="shead"><div><b class="ssym">${f.sym}</b><div class="co">${esc(f.name)}</div></div><div class="sgap">${pxLive(f.sym, f.price)}<span>${pct(gap, 2)} to the average</span></div></div>
      <div class="meter" style="grid-template-columns:repeat(${C.length},1fr)" role="img" aria-label="${n} of ${C.length} checks">${C.map((r) => `<i class="${r.ok === true ? 'y' : r.ok === false ? 'n' : ''}"></i>`).join('')}</div>
      <ul class="srules">${C.map((r) => `<li class="${r.ok === true ? 'y' : r.ok === false ? 'n' : ''}" data-tip="${esc(r.label)}|${esc(r.note)}">${mark(r.ok)}<span>${r.name}<span class="sr">: ${okWord(r.ok)}</span></span></li>`).join('')}</ul>
      ${o?.ok ? `<div class="rsz">${o.sizes.map((z) => `<div><span>Risk <b>$${int(z.risk)}</b></span><span><b>${z.contracts}</b> contract${z.contracts === 1 ? '' : 's'}</span></div>`).join('')}<em>${esc(o.label)}, about ${prem(o.ask)}, loses $${int(o.lossPer)} at the stop</em></div>` : ''}
      <div class="sfoot"><span class="wst ${k}">${f.plan.grade ? 'Grade ' + f.plan.grade + ' · ' : ''}${t}</span><button data-fund="${f.sym}" data-go="today">Open</button></div></article>`; }).join('');
  // tonight: what must happen for a put day tomorrow
  const F = D.bb.funds.filter((f) => f.ok);
  $('scannext').innerHTML = `<h3>How far each fund is from a put day</h3><p class="muted small">A fund must close up and still end below its 20-day average. Then a put trade is possible on the next trading day.</p><div class="nextrow">${F.map((f) => { const v = (f.price / f.plan.avg20 - 1) * 100; return `<div><b>${f.sym}</b><span>average ${px(f.plan.avg20)}</span><span class="${v < 0 ? 'on' : ''}">${v < 0 ? `${Math.abs(v).toFixed(2)}% below it: possible after an up day` : `${v.toFixed(2)}% above it: it must fall first`}</span></div>`; }).join('')}</div>`;
  const E = window.EVID, mine = D.option.filter((c) => c.ticket?.opt?.ok).map((c) => ({ sym: c.sym, spread: c.ticket.opt.spreadPct, today: true, gap: c.gap }));
  if (E) { const L = E.cost.slice().sort((a, b) => a.spread - b.spread), mx = Math.max(...L.map((c) => c.spread)); $('scancost').innerHTML = `<h3>What it costs to buy and sell an option</h3><p class="muted small">The gap between bid and ask, as a part of the option's price. Puts and calls near the price, few days to expiry, quotes of 24 December 2026. You pay it on every trade.</p><div class="costs">${L.map((c) => `<div class="crow ${['SPY', 'QQQ', 'IWM'].includes(c.sym) ? 'fundrow' : ''}"><b>${c.sym}</b><span class="ctr"><i style="width:${Math.min(100, (c.spread / mx) * 100)}%"></i></span><em>${c.spread.toFixed(1)}%</em></div>`).join('')}</div>`; }
  $('scanstocks').innerHTML = `<h3>Stocks that move today</h3><p class="muted small">For your information. More than 600,000 entries on 210 big stocks were tested: after option costs no setup made money. So no stock gets a buy signal here.</p><div class="tablewrap"><table><thead><tr><th>Stock</th><th>Price</th><th>Gap</th><th>Pre-market volume</th><th>Option spread</th><th class="l">News</th></tr></thead><tbody>${D.option.slice(0, 12).map((c) => { const m = mine.find((x) => x.sym === c.sym); return `<tr><td><b>${esc(c.sym)}</b></td><td>${px(c.price)}</td><td class="${c.gap >= 0 ? 'up' : 'down'}">${pct(c.gap)}</td><td>${big(c.pmVol)}</td><td>${m ? m.spread.toFixed(0) + '%' : ''}</td><td class="l">${esc(c.cat?.title || '')}</td></tr>`; }).join('') || '<tr><td colspan="6" class="l muted">Nothing found right now.</td></tr>'}</tbody></table></div>`;
}
document.addEventListener('click', async (e) => {
  const t = e.target, fu = t.closest('[data-fund]'), cp = t.closest('[data-copy]'), tg = t.closest('[data-tg]');
  if (fu) { sel.fund = fu.dataset.fund; if (!fu.dataset.go) render(); }
  if (tg) { D.settings.bbTarget = +tg.dataset.tg; render(); saveSettings({ bbTarget: +tg.dataset.tg }); }
  if (cp) { try { await navigator.clipboard.writeText(cp.dataset.copy); cp.textContent = 'Copied'; } catch { cp.textContent = cp.dataset.copy; } }
}, true);
PAGES.today = [dayBar, hero, watchList, proofLine];
PAGES.scanner = [scanPage];
setInterval(() => { if (D && document.body.dataset.view === 'today') dayBar(); }, 30000);
