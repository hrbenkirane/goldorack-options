// GoldorackOptions: finds today's big, liquid stocks in play (gapped up or down on volume) and waits for the Goldorack
// setup on them. Long = buy CALLS, short = buy PUTS; the contract is chosen and sized for a fixed dollar risk.
// Options only: the stock side is its own app (GoldorackStocks, Projects\goldrackstockoptions, port 8788).
//   node server.js   ->  http://localhost:8791
// No dependencies. Data: TradingView screener (scan), Yahoo Finance (5-minute candles, headlines), Nasdaq (option chains).
// Real time: Yahoo's stock candles are one to two seconds behind, so the app asks for them the moment a 5-minute
// candle closes (a signal is on the page three to four seconds after the close), and a standing stream from
// TradingView's chart feed (lib/tvlive.js) keeps the prices of the tracked stocks live in between. The scanner
// numbers and the option quotes stay about 15 minutes late: their sources are.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { marketPhase, ny, getJSON } from './lib/net.js';
import { scan, score, forOption } from './lib/scan.js';
import { catalyst } from './lib/news.js';
import { candles, analyze, marketSide, DEFAULTS } from './lib/setup.js';
import { chain, pick } from './lib/options.js';
import { OPTIONS_FUNDING, DEFAULT_FIRM, firmOf, fitFirm, phaseRisk, firmsView } from './lib/firms.js';
import { levelsView } from './lib/levels.js';
import { levelBreak, lbStats, LB } from './lib/levelbreak.js';
import { bounce, FUNDS, dayVol } from './lib/bounce.js';
import { fundChain, pickPut } from './lib/contract.js';
import { bounceView } from './lib/bounceview.js';
import { accountView } from './lib/account.js';
import { makeTrade, journalView, tradesCsv } from './lib/journal.js';
import * as premarket from './lib/premarket.js';
import { openDb, stats, csv } from './lib/db.js';
import { TvStream } from './lib/tvlive.js';
import { deskStatus } from './lib/tvdesk.js';
// lib/aziz.js (the stock app's other entries) is not used here. It stays in lib/ and importable, for the second
// entry strategy ("Options setup", now the Level Break tab: lib/levelbreak.js) that is to come: the 5-minute candles of every option pick are in S.raw.

const DIR = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8791), HOST = process.env.HOST || '127.0.0.1';
const DATA = process.env.DATA_DIR || path.join(DIR, 'data');
fs.mkdirSync(DATA, { recursive: true });
const readJSON = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(DATA, f), 'utf8')); } catch { return d; } };
const writeJSON = (f, v) => { const p = path.join(DATA, f); fs.writeFileSync(p + '.tmp', JSON.stringify(v)); fs.renameSync(p + '.tmp', p); };

// ---------------------------------------------------------------- settings (editable on the page, kept in data/settings.json)
const SETTINGS = {
  optionFirm: DEFAULT_FIRM,         // the prop firm (lib/firms.js): Vanquish Trader, or Options Funding
  optionPlan: 'Basic',              // its plan
  bbTarget: 2,                      // Bounce Break: where you sell, 1 = 1:1, 2 = 1:2
  bbB: false,                       // Bounce Break: also trade the weaker version (grade B)
  bbSame: false,                    // Bounce Break: false = the put expires on the next trading day, true = today
  accBalance: 0, accPeak: 0,        // the account as you typed it on the Account page; 0 = counted from the journal
  accountOption: 50000,             // account size
  phase: 'Evaluation',              // Evaluation or Funded: decides which of the two risk sizes is the planned one
  risk1: 200, risk2: 400,           // $ risked per trade: risk1 on a funded account, risk2 in the evaluation
  atrMult: 2,                       // the stock's stop = this many 5-minute ATRs
  windowStart: '09:30', windowEnd: '11:00', // New York time
  optMinPrice: 15, optMinMcap: 2e9, optMinAvgVol: 2e6, // what a stock needs to carry tradable options
  optMinDte: 5, optMaxDte: 21, optDelta: 0.55,
  ethicalScreen: false,             // flag banks, alcohol, tobacco, gambling, weapons
};
let settings = fitFirm({ ...SETTINGS, ...readJSON('settings.json', {}) });
// 25 December 2026: the user trades options at Vanquish Trader now. Settings saved before that day are moved over once.
if (!settings.firm26) { settings = fitFirm({ ...settings, optionFirm: 'Vanquish Trader', optionPlan: 'Basic', accountOption: 50000, firm26: true }); writeJSON('settings.json', settings); }
const hm = (s) => { const [h, m] = String(s).split(':').map(Number); return h * 60 + (m || 0); };
const setupCfg = () => ({ ...DEFAULTS, risk1: settings.risk1, risk2: settings.risk2, atrMult: settings.atrMult, window: [hm(settings.windowStart), hm(settings.windowEnd)] });
const phaseNow = () => marketPhase(Date.now() / 1000, [hm(settings.windowStart), hm(settings.windowEnd)]);

// ---------------------------------------------------------------- state
// raw: the 5-minute candles of SPY, QQQ and every tracked option pick (lib/setup.js candles()), kept between passes
// lb: the Level Break state of every tracked pick (lib/levelbreak.js)
const S = { scan: null, lists: { option: [] }, raw: new Map(), an: new Map(), lb: new Map(), chains: new Map(), market: null, extra: [], errors: {}, busy: false, bb: new Map(), bbChain: new Map(), vol: null };
const db = await openDb(path.join(DATA, 'db')); // signals, scans and days: see lib/db.js
const PICKS = 4;

const note = (k, e) => { if (e) S.errors[k] = String(e.message || e); else delete S.errors[k]; };

// ---------------------------------------------------------------- real time
// rev counts the versions of the page data; open pages wait on /api/events and fetch the new state when it changes.
let rev = 0;
const watchers = new Set(), pxDirty = new Set(), px = new Map(), tvName = new Map(), lastT = new Map(), barNow = new Map(), barDirty = new Set(); let lastBar = 0;
const tell = (text) => { for (const w of watchers) w.write(text); };
function publish() { rev++; tell(`data: ${rev}\n\n`); }
const INDEX_TV = { SPY: 'AMEX:SPY', QQQ: 'NASDAQ:QQQ', IWM: 'AMEX:IWM' };
// live prices of the tracked stocks: TradingView's stream of 5-minute candles (Cboe One, real time, pre-market too).
// Only the price is taken from it; the candles the setup is judged on stay Yahoo's, which carry the full volume.
const stream = new TvStream({ resolution: '5', bars: 2, extended: true, log: (m) => console.log(new Date().toLocaleTimeString('en-GB'), m), onBar: (tv, b) => {
  const sym = tvName.get(tv);
  if (!sym || b.t < (lastT.get(sym) || 0)) return;
  lastT.set(sym, b.t); px.set(sym, { price: b.c, at: Date.now() }); pxDirty.add(sym);
  if (INDEX_TV[sym]) { barNow.set(sym, b); barDirty.add(sym); }
} });
function followStream() {
  tvName.clear();
  if (phaseNow().phase === 'closed') { px.clear(); return stream.setSymbols([]); } // nothing trades: no connection
  for (const [sym, tv] of Object.entries(INDEX_TV)) tvName.set(tv, sym);
  for (const sym of tracked()) { const c = S.lists.option.find((x) => x.sym === sym); if (c?.tv) tvName.set(c.tv, sym); }
  for (const sym of px.keys()) if (![...tvName.values()].includes(sym)) px.delete(sym);
  stream.setSymbols([...tvName.keys()]);
}
function liveView() {
  const st = stream.status(), syms = [...tvName].filter(([tv]) => st.symbols[tv]?.live).map(([, sym]) => sym);
  return { on: st.on && syms.length > 0, syms, all: tvName.size, error: st.on ? null : st.error };
}
const livePrices = () => { const now = Date.now(), o = {}; for (const [sym, p] of px) if (now - p.at < 120e3) o[sym] = p.price; return o; };

async function refreshScan() {
  const ph = phaseNow();
  try {
    const sc = await scan(settings);
    const mode = 'option';
    const pre = sc.rows.filter((c) => forOption(c, ph.phase, settings)).map((c) => score(c, mode, ph.phase, null, settings)).sort((a, b) => b.score - a.score).slice(0, 12);
    const withNews = await Promise.all(pre.map(async (c) => { const n = await catalyst(c.sym, c); return { ...score(c, mode, ph.phase, n.cat, settings), news: n.items }; }));
    // The rule: a stock that passes every rule of the Aziz gappers scan and scores 60 or more qualifies (tier 1);
    // anything else is not a trade (tier 3). There is no tier 2 here: that is the stock app's AtradeZ pick.
    const tier = (c) => (c.score >= 60 && c.aziz ? 1 : 3);
    S.lists = { option: withNews.map((c) => ({ ...c, tier: tier(c) })).sort((a, b) => a.tier - b.tier || b.score - a.score) };
    S.scan = { t: sc.t, found: sc.rows.length, live: sc.live, rtRows: sc.rtRows, desk: deskStatus() };
    await recordScan(ph);
    note('scan');
  } catch (e) { note('scan', e); }
  followStream();
}

const tracked = () => [...new Set(S.lists.option.slice(0, PICKS).map((c) => c.sym).concat(S.extra))];

// quick = the pass right after a candle closed: candles and signals only, the option chains keep their own pace
async function refreshSetups(quick = false) {
  const cfg = setupCfg();
  const syms = tracked();
  // the three funds need 60 days of candles (20-day average), the stocks one month
  await Promise.all(['SPY', 'QQQ', 'IWM', ...syms.filter((s) => !FUNDS.some((f) => f.sym === s))].map(async (sym) => {
    try { S.raw.set(sym, await candles(sym, S.raw.get(sym), FUNDS.some((f) => f.sym === sym) ? '60d' : '1mo')); note('candles ' + sym); } catch (e) { note('candles ' + sym, e); }
  }));
  S.market = marketSide({ SPY: S.raw.get('SPY'), QQQ: S.raw.get('QQQ') }, cfg);
  await refreshBounce(quick);
  for (const sym of syms) {
    try { S.an.set(sym, S.raw.has(sym) ? analyze(S.raw.get(sym), cfg) : { ok: false, why: 'No candles for this stock.' }); }
    catch (e) { S.an.set(sym, { ok: false, why: String(e.message || e) }); }
    try { const ph = phaseNow(); S.lb.set(sym, levelBreak(S.raw.get(sym), S.raw.get('SPY'), ph.date, ph.phase)); }
    catch (e) { S.lb.set(sym, { ok: false, why: String(e.message || e) }); }
  }
  // option chains for the option picks (and extras), at most every 3 minutes each
  const wantChain = quick ? [] : tracked();
  await Promise.all(wantChain.map(async (sym) => {
    const hit = S.chains.get(sym);
    if (hit && Date.now() - hit.t < 180e3) return;
    try { S.chains.set(sym, await chain(sym, settings.optMaxDte)); } catch (e) { S.chains.set(sym, { t: Date.now(), err: String(e.message || e) }); }
  }));
  await keep();
}

// ---------------------------------------------------------------- Bounce Break (lib/bounce.js): the put setup on QQQ, SPY and IWM
// The volatility of the day comes from the index options themselves (VIX9D, VIX, VXN, RVX of the last close), once an hour.
async function refreshVol() {
  if (S.vol && Date.now() - S.vol.t < 3600e3) return;
  const last = async (s) => { const j = await getJSON('https://query1.finance.yahoo.com/v8/finance/chart/' + encodeURIComponent(s) + '?range=5d&interval=1d', { tries: 2 }), q = j.chart.result[0].indicators.quote[0].close.filter((x) => x != null); return q.at(-1); };
  const [vix9d, vix, vxn, rvx] = await Promise.all(['^VIX9D', '^VIX', '^VXN', '^RVX'].map((s) => last(s).catch(() => null)));
  if (vix9d && vix) S.vol = { t: Date.now(), vix9d, vix, own: { QQQ: vxn, SPY: null, IWM: rvx } };
}
async function refreshBounce(quick) {
  const ph = phaseNow(); if (!quick) await refreshVol().then(() => note('volatility'), (e) => note('volatility', e));
  for (const f of FUNDS) {
    const vol = S.vol ? dayVol({ vix9d: S.vol.vix9d, vix: S.vol.vix, own: S.vol.own[f.sym] }) : null;
    // the session the page is about: today once it is a trading day, otherwise the next one
    try { S.bb.set(f.sym, bounce(S.raw.get(f.sym), ph.next, { hm: ph.date === ph.next ? ph.hm : 0, vol, sp: f.sp })); } catch (e) { S.bb.set(f.sym, { ok: false, why: String(e.message || e) }); }
  }
  if (!quick) await Promise.all(FUNDS.map(async (f) => { // option chains: every 2 minutes while the market is open
    const hit = S.bbChain.get(f.sym); if (hit && Date.now() - hit.t < (ph.phase === 'open' ? 120e3 : 1800e3) && hit.day === ph.next) return;
    try { S.bbChain.set(f.sym, { ...(await fundChain(f.sym, ph.next)), day: ph.next }); note('options ' + f.sym); } catch (e) { note('options ' + f.sym, e); if (hit) hit.t = Date.now() - 60e3; }
  }));
}
// the app's own record of the signals, from the day this version started: written once, the result filled in, then never changed
function bounceStats() {
  const L = db.bb.all().filter((r) => !r.live).sort((a, b) => a.t - b.t || (a.grade > b.grade) - (a.grade < b.grade)), one = new Map(); for (const r of L) if (!one.has(r.d) && (r.grade === 'A' || settings.bbB)) one.set(r.d, r);
  const T = [...one.values()], sum = (k, g) => { const v = T.map((r) => r.res?.[k]?.r).filter((x) => x != null); return { n: v.length, hit: v.filter((x) => x >= g - 1e-6).length, total: v.reduce((a, b) => a + b, 0) }; };
  return { n: T.length, one: sum('r1', 1), two: sum('r2', 2), recent: L.slice(-30).reverse() };
}

// ---------------------------------------------------------------- grade and tickets
// A and B = take it, C = skip. The size does not follow the grade here: it follows the phase of the account
// (Settings: $400 in the evaluation, $200 when funded). Judged from: is the signal with the gap, is the market
// (SPY and QQQ) with it, do the 15m / 30m / 1h trends agree, is there room before the next level.
function grade(a, cand, dir, plan) {
  if (!a.ok || a.bias !== dir) return { grade: '-', points: 0 };
  const withGap = Math.sign(cand?.gap ?? 0) === dir, mk = (S.market?.side ?? 0) * dir;
  const tr = a.trends.filter((t) => t.dir === dir).length, against = a.trends.filter((t) => t.dir === -dir).length;
  const room = !plan.next || plan.next.r >= 1;
  const points = (withGap ? 1 : 0) + (mk > 0 ? 1 : 0) + (tr >= 2 && !against ? 1 : 0) + (room ? 1 : 0);
  const g = mk < 0 || !withGap ? 'C' : points >= 3 ? 'A' : 'B';
  return { grade: g, points, withGap, market: mk, trends: tr, room };
}

// The checks on the contract and the prop firm's own rules, for a bought call (dir 1) or put (dir -1).
// targets = the R targets of the setup: the first one is used for the funded qualifying day, the last for a consistency cap.
function contractChecks(sym, opt, dir, targets) {
  const list = [], fv = firmsView(settings), f = fv.option, firm = firmOf(settings), risk = phaseRisk(settings), usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const sz = opt.ok ? (settings.phase === 'Funded' ? opt.size1 : opt.size2) : null; // the size of the current phase
  if (opt.ok) list.push({ label: 'Option spread 10% or tighter', ok: opt.spreadPct <= 10, note: opt.spreadPct.toFixed(0) + '%' });
  // ---- the contract and the size (this app's own cautions, whatever the firm)
  if (opt.ok && !opt.stale) {
    list.push({ label: 'The premium fits the account (options are paid in full)', ok: !sz.capped, note: sz.capped ? `cut to ${sz.contracts} contracts` : `${usd(sz.cost)} of ${usd(f.account)}` });
    const room = Math.floor((firm.liquidityPct / 100) * opt.traded);
    list.push({ label: 'The contract is busy enough for your size', ok: sz.contracts <= Math.max(1, room), note: `${opt.traded.toLocaleString('en-US')} traded or open; keep under ${Math.max(1, room)} contracts` });
  }
  // ---- the prop firm's own rules
  const share = (risk / f.drawdown) * 100, lossesToFail = Math.floor(f.drawdown / risk);
  if (firm === OPTIONS_FUNDING) {
    list.push({ label: 'Options Funding: one leg, bought (a long call or a long put)', ok: true, note: dir > 0 ? 'you buy a call' : 'you buy a put' });
    list.push({ label: 'Options Funding: the ticker is on its whitelist of ' + firm.whitelist, ok: null, note: 'check it in ' + firm.platform + ': the list is not in this app' });
    list.push({ label: 'Options Funding: a full loss is a small part of the trailing drawdown', ok: risk * 4 <= f.drawdown, note: `a full loss of ${usd(risk)} is ${share.toFixed(0)}% of the ${usd(f.drawdown)} trailing drawdown (${f.trailing}): ${lossesToFail} in a row close the account` });
    if (opt.ok) {
      const today = opt.dte < 1, etf = firm.expiryEtfs.includes(sym), at = etf ? firm.expiryCloseEtf : firm.expiryClose;
      const day = new Date(opt.exp).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC' });
      list.push({ label: 'Options Funding: the contract does not expire today', ok: !today, note: `contract expires on ${day}: closed automatically at ${at} New York${today ? ' TODAY, be out before' : ' that day'}` });
    }
    if (settings.phase === 'Funded') {
      const first = risk * targets[0], w = firm.funded;
      list.push({ label: `Options Funding: a winner counts as a qualifying day (${usd(w.winDayUsd)} or more)`, ok: first >= w.winDayUsd, note: `${usd(first)} at the first target with ${usd(risk)} at risk; a payout needs ${w.winDays} such days` });
    }
  } else {
    list.push({ label: 'Vanquish: a full loss is a small part of the loss limit', ok: risk * 4 <= f.drawdown, note: `${usd(f.drawdown)} trailing: ${lossesToFail} losses of ${usd(risk)} end the account` });
    if (f.bestTrade) list.push({ label: 'Vanquish: best target stays under the consistency cap', ok: risk * targets.at(-1) < f.bestTrade, note: `one ${f.pct.consistencyPct === 30 && settings.optionPlan === 'Basic' ? 'trade' : 'day'} under ${usd(f.bestTrade)} when the target is reached` });
    list.push({ label: `Vanquish: flat by ${f.flatBefore} New York, nothing overnight`, ok: null, note: 'anything still open is closed at the market' });
  }
  return list;
}
const optionFor = (sym, dir, plan) => { const ch = S.chains.get(sym); return !ch ? { ok: false, why: 'Loading the option chain.' } : ch.err ? { ok: false, why: 'Option chain: ' + ch.err } : pick(ch, dir > 0 ? 'C' : 'P', plan, settings); };

// The Level Break of one pick as the page gets it: the rule's state (S.lb) and, once there is a signal, the contract,
// the two sizes and the same contract and firm checks as on the Goldorack card.
function lbCard(cand) {
  const L = S.lb.get(cand.sym);
  if (!L) return { ok: false, why: 'Loading candles…' };
  if (!L.ok || !L.trade) return { ...L, suggest: settings.phase === 'Funded' ? 1 : 2, risk: phaseRisk(settings) };
  const t = L.trade, opt = optionFor(cand.sym, t.dir, { entry: t.entry, stop: t.stop, tps: t.tps });
  return { ...L, opt, checklist: contractChecks(cand.sym, opt, t.dir, LB.targets), suggest: settings.phase === 'Funded' ? 1 : 2, risk: phaseRisk(settings) };
}

function ticket(cand) {
  const a = S.an.get(cand.sym);
  if (!a) return { status: 'loading' };
  if (!a.ok) return { status: 'nodata', why: a.why };
  const ph = phaseNow();
  // options follow the signal (long = calls, short = puts), or the gap while there is no signal yet
  const dir = a.bias || Math.sign(cand.gap) || 1;
  const plan = dir > 0 ? a.long : a.short;
  const live = a.bias === dir && a.inWindow && ph.inWindow;
  const g = grade(a, cand, dir, plan);
  const count = dir > 0 ? a.bull : a.bear;
  let status, headline;
  const tier = cand.tier ?? 3;
  if (live && tier === 3) { status = 'skip'; headline = 'Signal, but the stock does not qualify: skip'; }
  else if (live && g.grade !== 'C') { status = 'go'; headline = dir > 0 ? 'BUY CALLS signal' : 'BUY PUTS signal'; }
  else if (live) { status = 'skip'; headline = 'Signal, but grade C: skip'; }
  else if (a.bias === dir && ph.phase === 'open') { status = 'late'; headline = 'Setup is on, but outside the trade window'; }
  else if (ph.phase === 'pre') { status = 'wait'; headline = 'Wait for the opening bell'; }
  else if (ph.phase === 'closed') { status = 'closed'; headline = 'Market closed'; }
  else if (ph.inWindow) { status = 'wait'; headline = `Waiting: ${count} of 4 conditions`; }
  else { status = 'over'; headline = 'Trade window is over for today'; }

  const opt = optionFor(cand.sym, dir, plan), risk = phaseRisk(settings), usd = (v) => '$' + Math.round(v).toLocaleString('en-US');
  const stretched = Math.abs(a.vwapDist) > 4, mk = (S.market?.side ?? 0) * dir, movePct = (a.atr / a.close) * 100;
  const checklist = [
    { label: 'Stock in Play (scanner score 60+)', ok: cand.score >= 60, note: 'score ' + cand.score },
    { label: 'Qualifies: passes every scanner rule (Aziz ✓)', ok: tier < 3, note: tier === 1 ? `risk ${usd(risk)} (${settings.phase.toLowerCase()})` : 'does not pass the scanner fully at 60+: no trade' },
    { label: 'Has a catalyst', ok: !!cand.cat, note: cand.cat ? cand.cat.type : 'no news found: it may just follow the market' },
    { label: 'Relative volume 1.5x or more', ok: cand.relNow == null ? null : cand.relNow >= 1.5, note: cand.relNow == null ? 'known after the open' : cand.relNow.toFixed(1) + 'x' },
    { label: `Inside the trade window (${settings.windowStart} to ${settings.windowEnd} New York)`, ok: ph.inWindow, note: ph.inWindow ? ph.toWindowEnd + ' min left' : '' },
    { label: `Goldorack 4 of 4 ${dir > 0 ? 'long (calls)' : 'short (puts)'}`, ok: a.bias === dir, note: count + ' of 4' },
    { label: 'Market with you (SPY and QQQ)', ok: mk > 0 ? true : mk < 0 ? false : null, note: ['down', 'mixed', 'up'][(S.market?.side ?? 0) + 1] },
    { label: '15m, 30m and 1h trends agree', ok: a.trends.filter((t) => t.dir === dir).length >= 2 && !a.trends.some((t) => t.dir === -dir), note: a.trends.map((t) => t.tf + ' ' + (t.dir > 0 ? 'up' : t.dir < 0 ? 'down' : 'flat')).join(', ') },
    { label: 'Room for the first target', ok: !plan.next || plan.next.r >= 1, note: plan.next ? `${plan.next.name} $${plan.next.price.toFixed(2)} is ${plan.next.r.toFixed(1)}R away` : 'nothing in the way' },
    { label: 'The stock is actually moving (5-minute ATR 0.15%+ of price)', ok: movePct >= 0.15, note: movePct.toFixed(2) + '%' + (movePct < 0.15 ? ': pinned price, typical after a buyout offer' : '') },
    { label: 'Not chasing (within 4 ATR of VWAP)', ok: !stretched, note: Math.abs(a.vwapDist).toFixed(1) + ' ATR from VWAP' },
  ];
  checklist.push(...contractChecks(cand.sym, opt, dir, DEFAULTS.targets));
  return {
    status, headline, dir, live, ...g, tier,
    // which size box to use: 1 = the funded size (risk1), 2 = the evaluation size (risk2). It is the one of the current
    // phase whatever the signal says, so the page can mark it; take says whether today's signal is one to take.
    suggest: settings.phase === 'Funded' ? 1 : 2, take: tier < 3 && (g.grade === 'A' || g.grade === 'B'), phase: settings.phase, risk,
    count, checks: a.checks, dots: a.dots, rsi: a.rsi, trends: a.trends, since: a.since, fresh: a.fresh, barTime: a.barTime,
    plan, opt, checklist, levels: a.levels, atr: a.atr, vwap: a.vwap, close: a.close,
    history: a.history.all, historyFrom: a.history.from,
  };
}

// ---------------------------------------------------------------- database (data/db, see lib/db.js)
// Every window signal on a tracked stock is written down once, with everything known when it appeared (grade,
// scanner numbers, market, the option contract, the sizes); the outcome at each target is filled in as the candles
// come. A closed signal is never rewritten.
const plannedRisk = (g, tier) => (tier === 3 || g === 'C' || g === '-' ? 0 : phaseRisk(settings));
async function keep() {
  const now = Date.now() / 1000;
  for (const sym of tracked()) {
    const a = S.an.get(sym);
    if (!a?.ok) continue;
    const co = S.lists.option.find((c) => c.sym === sym);
    for (const s of a.signals) {
      const id = sym + ':' + s.t + ':' + (s.dir > 0 ? 'L' : 'S'), old = db.signals.get(id);
      if (old) { // only the outcome may still change
        if (old.live && (JSON.stringify(old.res) !== JSON.stringify(s.res) || !s.live)) db.signals.put({ ...old, res: s.res, live: s.live, ...(s.live ? {} : { closedAt: Date.now() }) });
        continue;
      }
      if (now - s.t > 6 * 3600) continue; // only signals seen as they happen get a grade and a context
      if (now < s.t + 300 + 8) continue;  // shown on the page at once; written down a few seconds later, when the candle's last trades are surely in
      if (!co) continue;
      const plan = s.dir > 0 ? a.long : a.short, as = { ...a, bias: s.dir }, c = co, modes = ['option'];
      const go = grade(as, co, s.dir, plan);
      const doc = {
        _id: id, sym, t: s.t, d: s.d, month: s.d.slice(0, 7), hm: ny(s.t).hm, dir: s.dir, modes,
        // the same shape as in the stock app's database (stock: null), so lib/db.js reads both
        grade: { stock: null, option: go.grade },
        tier: { stock: null, option: co.tier ?? 3 },
        risk: { stock: 0, option: plannedRisk(go.grade, co.tier ?? 3) }, phase: settings.phase, firm: settings.optionFirm,
        entry: s.entry, stop: s.stop, stopPts: s.stopPts, res: s.res, live: s.live, seen: Date.now(),
        ctx: {
          score: { stock: null, option: co.score ?? null }, gap: c.gap, relVol: c.relNow ?? null, pmVol: c.pmVol, float: c.float ?? null, mcap: c.mcap ?? null,
          price: c.price, sector: c.sector ?? null, cat: c.cat?.type ?? null, aziz: !!c.aziz, atradez: !!c.atradez,
          market: S.market?.side ?? 0, trendsWith: a.trends.filter((t) => t.dir === s.dir).length, roomR: plan.next?.r ?? null,
          vwapDist: a.vwapDist, rsi: a.rsi, atr: a.atr, lag: Math.round(now - s.t - 300),
        },
      };
      const ch = S.chains.get(sym);
      if (ch && !ch.err) {
        const o = pick(ch, s.dir > 0 ? 'C' : 'P', { entry: s.entry, stop: s.stop, tps: DEFAULTS.targets.map((r) => ({ r, price: s.entry + s.dir * s.stopPts * r })) }, settings);
        if (o.ok) doc.opt = { label: o.label, type: o.type, strike: o.strike, exp: o.exp, dte: o.dte, bid: o.bid, ask: o.ask, delta: o.delta, iv: o.iv, spreadPct: o.spreadPct, lossPer: o.lossPer, contracts: [o.size1.contracts, o.size2.contracts] };
      }
      db.signals.put(doc);
    }
  }
  // Level Break signals: their own collection (lvl), written a few seconds after the break candle closed, the
  // outcome at 1R, 1.5R and 2R filled in as the candles come. A closed one is never rewritten.
  for (const sym of tracked()) {
    const L = S.lb.get(sym), t = L?.ok ? L.trade : null;
    if (!t) continue;
    const id = 'lvl:' + sym + ':' + t.t, old = db.lvl.get(id);
    if (old) { if (old.live && (JSON.stringify(old.res) !== JSON.stringify(t.res) || !t.live)) db.lvl.put({ ...old, res: t.res, live: t.live, ...(t.live ? {} : { closedAt: Date.now() }) }); continue; }
    if (now - t.t > 6 * 3600 || now < t.t + 300 + 8) continue; // only signals seen as they happen
    const co = S.lists.option.find((c) => c.sym === sym), doc = {
      _id: id, setup: 'lvl', sym, t: t.t, d: t.d, month: t.d.slice(0, 7), hm: t.hm, dir: t.dir, entry: t.entry, stop: t.stop, stopPts: t.stopPts, res: t.res, live: t.live, seen: Date.now(),
      up: L.up, dn: L.dn, atr: t.atr, risk: phaseRisk(settings), phase: settings.phase, firm: settings.optionFirm,
      ctx: { score: co?.score ?? null, tier: co?.tier ?? null, gap: co?.gap ?? null, cat: co?.cat?.type ?? null, market: S.market?.side ?? 0, lag: Math.round(now - t.t - 300) },
    };
    const o = optionFor(sym, t.dir, { entry: t.entry, stop: t.stop, tps: t.tps });
    if (o.ok) doc.opt = { label: o.label, type: o.type, strike: o.strike, exp: o.exp, dte: o.dte, bid: o.bid, ask: o.ask, delta: o.delta, iv: o.iv, spreadPct: o.spreadPct, lossPer: o.lossPer, contracts: [o.size1.contracts, o.size2.contracts] };
    db.lvl.put(doc);
  }
  // Bounce Break signals: one document per fund and day
  for (const f of FUNDS) {
    const x = S.bb.get(f.sym), t = x?.ok ? x.trade : null; if (!t) continue;
    const id = 'bb:' + f.sym + ':' + t.t, old = db.bb.get(id);
    if (old) { if (old.live && (JSON.stringify(old.res) !== JSON.stringify(t.res) || !t.res?.live)) db.bb.put({ ...old, res: t.res, live: !!t.res?.live }); continue; }
    if (now - t.t > 6 * 3600 || now < t.t + 300 + 8) continue;
    const o = pickPut(S.bbChain.get(f.sym), { today: x.d, spot: t.entry, stop: t.stop, hm: t.hm, vol: x.vol, sp: f.sp, same: settings.bbSame, risks: [settings.risk1, settings.risk2], cash: settings.accountOption });
    db.bb.put({ _id: id, setup: 'bb', sym: f.sym, t: t.t, d: t.d, hm: t.hm, grade: x.plan.grade, entry: t.entry, stop: t.stop, stopPts: t.stopPts, vol: x.vol, res: t.res, live: !!t.res?.live, seen: Date.now(), risk: phaseRisk(settings), phase: settings.phase, firm: settings.optionFirm, put: o.ok ? { label: o.label, exp: o.exp, ask: o.ask, lossPer: o.lossPer, spread: o.spread } : null });
  }
  await db.flush();
}

// What the scanner said today: one document per day and stock (list: 'option'), refreshed when something changes
// (and at most every ten minutes otherwise). Nothing is written while the market is closed.
async function recordScan(ph) {
  if (ph.phase === 'closed') return;
  const now = Date.now();
  for (const list of ['option']) {
    S.lists[list].forEach((c, rank) => {
      const id = ph.date + ':' + list + ':' + c.sym, old = db.scans.get(id);
      if (old && old.score === c.score && old.rank === rank && old.tier === c.tier && now - old.updated < 600e3) return;
      db.scans.put({
        _id: id, d: ph.date, list, sym: c.sym, name: c.name, rank, score: c.score, tier: c.tier, aziz: !!c.aziz, atradez: !!c.atradez,
        price: c.price, gap: c.gap, pmVol: c.pmVol, avgVol: c.avgVol, relVol: c.relNow ?? null, float: c.float ?? null, mcap: c.mcap ?? null, atr: c.atr ?? null,
        sector: c.sector ?? null, catalyst: c.cat?.type ?? null, headline: c.cat?.title ?? null,
        firstSeen: old?.firstSeen ?? now, updated: now, best: Math.max(old?.best ?? 0, c.score),
      });
    });
  }
  const top = (list) => { const c = S.lists[list][0]; return c && c.tier < 3 ? c.sym : null; };
  const oldDay = db.days.get(ph.date), mk = Object.fromEntries((S.market?.rows || []).map((r) => [r.sym, r.chg ?? null]));
  const day = { _id: ph.date, d: ph.date, optionPick: top('option'), market: S.market?.side ?? 0, ...mk, candidates: S.lists.option.length, updated: now };
  if (!oldDay || oldDay.optionPick !== day.optionPick || now - oldDay.updated > 600e3) db.days.put(day);
  await db.flush();
}

// ---------------------------------------------------------------- what the page gets
function payload() {
  const ph = phaseNow();
  const on = (c, i) => i < PICKS || S.extra.includes(c.sym);
  const card = (c, i) => ({ ...c, pick: on(c, i), ticket: on(c, i) ? ticket(c) : null });
  const charts = {}, levels = {}, lb = {};
  S.lists.option.forEach((c, i) => { if (on(c, i)) { try { lb[c.sym] = lbCard(c); } catch (e) { lb[c.sym] = { ok: false, why: String(e.message || e) }; } } });
  for (const sym of tracked()) {
    const a = S.an.get(sym); if (a?.ok) charts[sym] = a.chart;
    try { levels[sym] = levelsView(S.raw.get(sym), ph.date, ph.phase); } catch (e) { levels[sym] = { ok: false, why: String(e.message || e) }; }
  }
  return {
    now: Date.now(), rev, live: liveView(), px: livePrices(), phase: ph, scan: S.scan, market: S.market, settings,
    option: S.lists.option.map(card), charts, levels, lb, lbStats: lbStats(db.lvl),
    stats: stats(db, DEFAULTS.targets, 'option'), errors: S.errors, targets: DEFAULTS.targets, firms: firmsView(settings), journal: journalView(db.trades),
    bb: bounceView(ph, { bb: S.bb, chains: S.bbChain, settings, vol: S.vol, spotOf: (s) => px.get(s)?.price ?? null }), bbStats: bounceStats(), account: accountView(settings, db.trades),
  };
}

// ---------------------------------------------------------------- the pre-market sheet
// Today's picks with the levels to draw, for the download buttons (lib/premarket.js).
function premarketData() {
  const ph = phaseNow(), now = new Date();
  const nyClock = now.toLocaleTimeString('en-GB', { timeZone: 'America/New_York', hour: '2-digit', minute: '2-digit' });
  const row = (c, i) => ({ rank: i + 1, sym: c.sym, tv: c.tv, name: c.name, tier: c.tier ?? 3, score: c.score, price: c.price, gap: c.gap, pmVol: c.pmVol, avgVol: c.avgVol, relNow: c.relNow ?? null, float: c.float ?? null, mcap: c.mcap ?? null, atr: c.atr ?? null, cat: c.cat, levels: S.an.get(c.sym)?.ok ? S.an.get(c.sym).levels : null });
  const mk = (sym) => { const r = S.market?.rows.find((x) => x.sym === sym); return r?.chg != null ? (r.chg > 0 ? '+' : '') + r.chg.toFixed(1) + '%' : 'n/a'; };
  return {
    date: ph.date, madeNY: nyClock, phase: ph.phase === 'pre' ? 'in pre-market' : ph.phase === 'open' ? 'open' : 'closed (last session shown)', spy: mk('SPY'), qqq: mk('QQQ'),
    risk: phaseRisk(settings), phaseName: settings.phase === 'Funded' ? 'funded account' : 'evaluation', atrMult: settings.atrMult, windowEnd: settings.windowEnd, firms: firmsView(settings),
    lists: { option: S.lists.option.slice(0, 12).map(row) },
  };
}

// ---------------------------------------------------------------- refresh loop (runs whether or not a page is open)
let lastScan = 0, lastSetups = 0, lastBackup = '';
async function tick(force = false) {
  if (S.busy) return;
  S.busy = true;
  try {
    const ph = phaseNow(), now = Date.now();
    const scanEvery = ph.phase === 'closed' ? 30 * 60e3 : S.scan?.live ? 60e3 : 2 * 60e3, setupEvery = ph.phase === 'closed' ? 15 * 60e3 : ph.phase === 'open' ? 45e3 : 2 * 60e3;
    // while the market is open nothing slow is started just before a 5-minute candle closes: the pass at the close
    // (see "the clock" below) must not wait behind a scan
    const toClose = 300 - ((now / 1000) % 300), busyClose = !force && ph.phase === 'open';
    let did = false;
    if (force || (now - lastScan >= scanEvery && !(busyClose && toClose < 25))) { await refreshScan(); lastScan = Date.now(); lastSetups = 0; did = true; }
    if (force || (now - lastSetups >= setupEvery && !(busyClose && toClose < 8))) { await refreshSetups(); lastSetups = Date.now(); did = true; }
    if (did) publish();
    const today = new Date().toISOString().slice(0, 10);
    if (today !== lastBackup) { lastBackup = today; const made = await db.backup(today); if (made.length) console.log('database backup:', made.join(', ')); }
  } catch (e) { note('refresh', e); } finally { S.busy = false; }
}
setInterval(tick, 15e3);
tick(true);

// The clock: a 5-minute candle closes on the clock. 2.5 seconds later the candles are fetched and the signals worked
// out (Yahoo is one to two seconds behind), and once more 10 seconds after that: the pass that takes in late trades
// and writes new signals to the database.
let slotSeen = Math.floor((Date.now() / 1000 - 2.5) / 300), lastLiveWord = 0, quickBusy = false;
async function quickPass() {
  if (quickBusy) return;
  quickBusy = true;
  try {
    while (S.busy) await new Promise((r) => setTimeout(r, 100));
    S.busy = true;
    try { await refreshSetups(true); lastSetups = Date.now(); } catch (e) { note('refresh', e); } finally { S.busy = false; }
    publish();
  } finally { quickBusy = false; }
}
setInterval(() => {
  const now = Date.now(), slot = Math.floor((now / 1000 - 2.5) / 300);
  if (slot > slotSeen) {
    slotSeen = slot;
    if (phaseNow().phase === 'open') { quickPass(); setTimeout(quickPass, 10e3).unref(); }
  }
  if (pxDirty.size) { // prices to the open pages, at most four times a second
    if (watchers.size) { const o = {}; for (const s of pxDirty) o[s] = px.get(s)?.price; tell(`event: px\ndata: ${JSON.stringify(o)}\n\n`); }
    pxDirty.clear();
  }
  if (barDirty.size && now - lastBar >= 1000) { // the candle that is forming on the three funds, once a second: the last candle of the chart moves
    lastBar = now; if (watchers.size) { const o = {}; for (const s of barDirty) { const b = barNow.get(s); o[s] = [b.t, b.o, b.h, b.l, b.c, b.v]; } tell(`event: bar\ndata: ${JSON.stringify(o)}\n\n`); }
    barDirty.clear();
  }
  if (now - lastLiveWord >= 5000) { lastLiveWord = now; tell(`event: live\ndata: ${JSON.stringify(liveView())}\n\n`); } // also keeps the connection open
}, 250);

// ---------------------------------------------------------------- web server
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const send = (res, code, body, type = 'application/json; charset=utf-8') => { res.writeHead(code, { 'Content-Type': type, 'Cache-Control': 'no-store' }); res.end(body); };
const readBody = (req) => new Promise((ok, bad) => { let s = ''; req.on('data', (d) => { s += d; if (s.length > 1e5) req.destroy(); }).on('end', () => ok(s)).on('error', bad); });

http.createServer(async (req, res) => {
  try {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/api/state') return send(res, 200, JSON.stringify(payload()));
    if (u.pathname === '/api/events') { // tells an open page the moment there is something new: a version number, live prices, the state of the stream
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', Connection: 'keep-alive', 'X-Accel-Buffering': 'no' });
      res.write(`retry: 3000\ndata: ${rev}\n\n`);
      watchers.add(res);
      req.on('close', () => watchers.delete(res));
      return;
    }
    if (u.pathname === '/api/export/signals.csv' || u.pathname === '/api/export/scans.csv') {
      const what = u.pathname.includes('scans') ? 'scans' : 'signals';
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="goldorack-options-${what}-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
      return res.end('\ufeff' + csv(db, what, DEFAULTS.targets));
    }
    if (u.pathname === '/api/export/signals.json') return send(res, 200, JSON.stringify(db.signals.all().sort((a, b) => a.t - b.t)));
    if (u.pathname === '/premarket') return send(res, 200, premarket.sheet(premarketData()), 'text/html; charset=utf-8');
    if (u.pathname === '/api/premarket.csv' || u.pathname === '/api/premarket.txt') {
      const d = premarketData(), txt = u.pathname.endsWith('.txt');
      res.writeHead(200, { 'Content-Type': (txt ? 'text/plain' : 'text/csv') + '; charset=utf-8', 'Content-Disposition': `attachment; filename="goldorack-options-${txt ? 'watchlist' : 'premarket'}-${d.date}.${txt ? 'txt' : 'csv'}"`, 'Cache-Control': 'no-store' });
      return res.end(txt ? premarket.watchlist(d) : '\ufeff' + premarket.csv(d));
    }
    if (u.pathname === '/api/export/trades.csv') {
      res.writeHead(200, { 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="goldorack-options-trades-${new Date().toISOString().slice(0, 10)}.csv"`, 'Cache-Control': 'no-store' });
      return res.end('\ufeff' + tradesCsv(db.trades));
    }
    if (u.pathname === '/api/trades' && req.method === 'POST') { // the journal: add or change a trade you took
      const inp = JSON.parse(await readBody(req) || '{}');
      let doc;
      try { doc = makeTrade(inp, inp._id ? db.trades.get(String(inp._id)) : null, settings); } catch (e) { return send(res, 400, JSON.stringify({ error: e.message })); }
      db.trades.put(doc); await db.flush();
      return send(res, 200, JSON.stringify(payload()));
    }
    if (u.pathname === '/api/trades/delete' && req.method === 'POST') {
      db.trades.delete(String(u.searchParams.get('id') || '')); await db.flush();
      return send(res, 200, JSON.stringify(payload()));
    }
    if (u.pathname === '/api/refresh' && req.method === 'POST') { await tick(true); return send(res, 200, JSON.stringify(payload())); }
    if (u.pathname === '/api/track' && req.method === 'POST') { // analyse one more stock from the lists on request
      const sym = String(u.searchParams.get('sym') || '').toUpperCase();
      if (!S.lists.option.some((c) => c.sym === sym)) return send(res, 404, '{"error":"not on today\'s list"}');
      S.extra = [sym, ...S.extra.filter((x) => x !== sym)].slice(0, 4);
      while (S.busy) await new Promise((r) => setTimeout(r, 200));
      S.busy = true;
      followStream();
      try { await refreshSetups(); lastSetups = Date.now(); } finally { S.busy = false; }
      publish();
      return send(res, 200, JSON.stringify(payload()));
    }
    if (u.pathname === '/api/settings' && req.method === 'POST') {
      const inp = JSON.parse(await readBody(req) || '{}'), next = { ...settings };
      for (const [k, def] of Object.entries(SETTINGS)) {
        if (!(k in inp)) continue;
        if (typeof def === 'number') { const v = Number(inp[k]); if (Number.isFinite(v) && v >= 0) next[k] = v; }
        else if (typeof def === 'boolean') next[k] = !!inp[k];
        else if (/^window/.test(k)) { if (/^\d{1,2}:\d{2}$/.test(inp[k])) next[k] = inp[k]; }
        else next[k] = String(inp[k]).slice(0, 40);
      }
      const fit = fitFirm(next); // the plan and the size must exist at the chosen firm; the phase is Evaluation or Funded
            if (!(next.risk1 > 0) || !(next.risk2 > 0) || !(next.atrMult > 0)) return send(res, 400, '{"error":"risk and stop must be above zero"}');
      settings = fit; writeJSON('settings.json', settings);
      await tick(true);
      return send(res, 200, JSON.stringify(payload()));
    }
    const rel = u.pathname === '/' ? 'index.html' : u.pathname.slice(1);
    const file = path.join(DIR, 'public', path.normalize(rel));
    if (!file.startsWith(path.join(DIR, 'public')) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return send(res, 404, 'Not found', 'text/plain');
    send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
  } catch (e) { send(res, 500, JSON.stringify({ error: String(e.message || e) })); }
}).listen(PORT, HOST, () => console.log(`GoldorackOptions on http://localhost:${PORT}`));
