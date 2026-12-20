// The Edge tab: how to trade Trade The Pool's Edge evaluation with a fixed amount at risk per day, with Goldorack
// and with the Aziz entries. The dollar numbers come from lib/firms.js (plan "Edge") and the Settings.
function edgeTab() {
  const el = $('edgeBody'); if (!el) return;
  const E = D.firms.edge, s = D.settings, day = s.dayRisk, usd0 = (v) => '$' + int(v);
  const today = D.phase.date, done = D.journal.trades.filter((t) => t.account === 'stock' && t.d === today && t.pnl != null), pnl = done.reduce((a, t) => a + t.pnl, 0), left = Math.max(0, day + Math.min(0, pnl));
  const badDays = Math.floor(E.maxLoss / day), win12 = day * 1.2;
  // the smallest mix of winning and losing days at 1.2R that reaches the target with about 60% winning days
  let w = Math.ceil(E.target / win12), l = 0;
  while (w / (w + l) > 0.62) { l++; while (w * win12 - l * day < E.target) w++; }
  const tile = (k, v, d, cls = '') => `<div class="card tile ${cls}"><div class="k">${k}</div><div class="big">${v}</div><div class="d">${d}</div></div>`;
  const c = D.stock.find((x) => x.pick && x.ticket), t = c?.ticket, A = c ? D.aziz?.[c.sym] : null;
  const gNow = !c ? 'No stock pick right now.' : !t?.plan ? esc(t?.why || 'Loading…') : `<b>${esc(c.sym)}</b>: ${esc(t.headline)}${t.grade && t.grade !== '-' ? ', grade ' + esc(t.grade) : ''}. With $${int(s.risk2)}: <b>${int(t.plan.size2.shares)} shares</b>, stop ${px(t.plan.stop)}.`;
  const aLine = (id, name) => {
    const x = A?.ok ? A[id] : null; if (!x) return `${name}: loading.`;
    const txt = { go: 'BUY signal now', in: 'entry already happened, do not chase', done: 'finished for today', invalid: 'no setup today', pre: 'wait for the bell', over: 'time is over', wait: `waiting, ${x.steps.filter((k) => k.ok === true).length} of ${x.steps.length} steps` }[x.state];
    return `${name}: ${txt}. With $${int(s.risk2)}: <b>${int(x.plan.size2.shares)} shares</b>, stop ${px(x.plan.stop)}.`;
  };
  const aNow = !c ? 'No stock pick right now.' : `<b>${esc(c.sym)}</b>. ${aLine('orb', 'Breakout')} ${aLine('vwap', 'VWAP')}`;
  const shares40 = Math.floor(day / 0.41);
  const hard = [['Daily loss ' + usd0(E.dailyPause), `Your ${usd0(day)} limit keeps you at ${Math.round((day / E.dailyPause) * 100)}% of it. Never raise the limit during the day.`],
    ['Max loss ' + usd0(E.maxLoss) + ', trailing', `It follows your best end-of-day balance up. From any peak you have ${badDays} full losing days.`],
    ['Shares x price within $' + int(E.account), `With a 40-cent stop and ${usd0(day)} that is ${int(shares40)} shares, so a stock up to about $${int(E.account / shares40)}.`],
    ['Order within 5% of the last minute\'s volume', 'Split a bigger order over two or three minutes.'],
    ['Profit counts only at 10 cents a share and 30 seconds', 'A stop under 10 cents is not a trade here.'],
    ['Flat by 15:50 New York (21:50 Bern)', 'The firm closes everything at 15:50 at any price.']];
  el.innerHTML = `<div class="grid tiles">
      ${tile('Profit target', usd0(E.target), `${E.pct.target}% of $${int(E.account)} · no time limit · no minimum positions`)}
      ${tile('Daily loss', usd0(E.dailyPause), `${E.pct.dailyPause}% in one day <b>ends the account</b>. It is not a pause.`, 'bad')}
      ${tile('Max loss', usd0(E.maxLoss), `${E.pct.maxLoss}%, trailing your highest end-of-day balance`)}
      ${tile('Your limit a day', usd0(day), `${Math.round((day / E.dailyPause) * 100)}% of the daily loss · ${badDays} losing days in a row from a peak end the account`, badDays < 5 ? 'bad' : '')}
      ${tile('Left to risk today', usd0(left), done.length ? `${done.length} trade${done.length > 1 ? 's' : ''} logged today: ${money(pnl)}${left <= 0 ? ' · <b>stop for today</b>' : ''}` : 'nothing logged today in "My trades"', left <= 0 ? 'bad' : 'good')}
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="card"><h3>The day with Goldorack</h3><ol class="azsteps">
        <li>Before 09:30 New York: the stock pick must show Aziz ✓ or AtradeZ ✓ and score 60+. If not: no trade today.</li>
        <li>Between 09:30 and 11:00, wait for <b>BUY signal</b> with grade A or B on the stock card.</li>
        <li><b>Grade A: one trade at $${int(day)}.</b> Grade B: $${int(day / 2)}, and one more $${int(day / 2)} trade is allowed later.</li>
        <li>Buy, stop (2 x ATR) and target <b>1.2R</b> together. One target, all out.</li>
        <li>Down $${int(day)} on the day, or the target is hit: <b>finished for today.</b></li>
      </ol><div class="note">Now: ${gNow}</div></div>
      <div class="card"><h3>The day with the Aziz entries</h3><ol class="azsteps">
        <li>Same stock, same check before the bell.</li>
        <li>Open the Aziz tab. Wait for <b>BUY signal</b> on the Opening Range Breakout (until 11:00) or on VWAP.</li>
        <li><b>One trade at $${int(day)}</b>, or two tries at $${int(day / 2)}. The stop is VWAP: it must be 10 cents or more away.</li>
        <li>At <b>1R sell half</b> and move the stop to your entry. Rest out on a 5-minute close below the 9 EMA.</li>
        <li>Down $${int(day)} on the day: <b>finished for today.</b> After a winning trade: finished too.</li>
      </ol><div class="note">Now: ${aNow}</div></div>
    </div>
    <div class="grid two" style="margin-top:14px">
      <div class="card"><h3>Edge rules that can end the account</h3><ul class="checklist">${hard.map(([a, b]) => `<li><span class="mark">!</span><span>${a}<span class="nt">${b}</span></span></li>`).join('')}</ul></div>
      <div class="card"><h3>What passing looks like</h3><ul class="checklist">
        <li><span class="mark y">✓</span><span>A winning day at 1.2R makes about ${usd0(win12)}<span class="nt">A losing day costs ${usd0(day)}.</span></span></li>
        <li><span class="mark y">✓</span><span>${w} winning days and ${l} losing days = ${usd0(w * win12 - l * day)}<span class="nt">That is ${w + l} trading days, about ${Math.round(((w + l) / 21) * 10) / 10} months, with ${Math.round((w / (w + l)) * 100)}% winning days. Arithmetic, not a forecast.</span></span></li>
        <li><span class="mark n">✗</span><span>Break-even at 1.2R needs 45% winning trades<span class="nt">Check the statistics of your method on this page before you pay for the account.</span></span></li>
        <li><span class="mark">!</span><span>Funded (Pro) account<span class="nt">First withdrawal after 4% profit (${usd0(E.account * 0.04)}); $500 to ${usd0(E.account >= 100000 ? 2000 : 1500)} per withdrawal; best day at most 40% of the profit; you keep 80%; no scaling.</span></span></li>
      </ul><div class="note">Edge exists for $50,000 ($156) and $100,000 ($266). Prices and rules read on tradethepool.com on 18 December 2026; check them before you buy. Change your daily limit in Settings.</div></div>
    </div>`;
}
if (typeof D !== 'undefined' && D) edgeTab();
