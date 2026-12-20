// The options prop firms this app is set up for, with the rules that matter for a day trade.
// Firms change their rules: check their pages and edit this file.
//   Options Funding  (default)   https://optionsfunding.co/rules  and the homepage https://optionsfunding.co/
//                                read on 20 December 2026
//   Vanquish Trader              https://www.vanquishtrader.com/  and  https://support.vanquishtrader.com/
//                                as read on 22 November 2026
export const CHECKED = '2026-12-20'; // Options Funding read on this day; Vanquish Trader as read on 22 November 2026

// ---------------------------------------------------------------- Options Funding (https://optionsfunding.co/rules, read 20 December 2026)
// Only the 50K account is written down here: it is the one the rules were read for (the $150 winning day and the
// prices below are the 50K numbers). Percentages are of the starting balance.
export const OPTIONS_FUNDING = {
  name: 'Options Funding', url: 'https://optionsfunding.co/rules', platform: 'RixTrade',
  sizes: [50000],
  plans: {
    // Express: the drawdown floor trails in real time; touching it closes the account
    Express: { label: 'Express 50K', target: 10, drawdown: 5, trailing: 'intraday', price: 309, activation: 149,
      drawdownNote: 'trails in real time: touching the floor closes the account' },
    // Growth: the floor moves at the end of the day; a breach is still watched during the day
    Growth: { label: 'Growth 50K', target: 12, drawdown: 6, trailing: 'end of day', price: null, activation: null,
      drawdownNote: 'the floor moves at the end of the day; a breach is still monitored during the day' },
  },
  buyOnly: true,                 // single-leg long calls and long puts only
  dailyLoss: null,               // no daily loss limit is published
  minDays: 0, timeLimit: null,   // no minimum days, no time limit
  overnight: true,               // holding overnight is allowed
  expiryClose: '15:55',          // New York, on the expiration day: positions that expire are closed automatically
  expiryCloseEtf: '16:10', expiryEtfs: ['SPY', 'QQQ', 'IWM', 'DIA'],
  whitelist: 288,                // tradable: options on a whitelist of 288 tickers (SPY, QQQ, IWM, SPX among them); the list itself is not in this app
  funded: { winDays: 8, winDayUsd: 150, split: '80/20' }, // payout: 8 qualifying winning days per cycle, each $150+ realised on a 50K account
  liquidityPct: 10,              // this app's own caution: keep the order under 10% of the contract's volume or open interest
  rules: [
    'Buy options only: single-leg long calls and long puts. No selling to open, no spreads.',
    'Express 50K: profit target 10% ($5,000). Trailing drawdown 5% ($2,500), intraday: the floor follows your equity in real time and touching it closes the account.',
    'Growth 50K: profit target 12% ($6,000). Trailing drawdown 6% ($3,000) with an end-of-day floor; breaches are still monitored during the day.',
    'No daily loss limit is published. No minimum number of days. No time limit.',
    'Funded: a payout needs 8 qualifying winning days in the cycle, each with at least $150 of realised profit (50K account). Profit split 80/20.',
    'Funded: the floor locks at the starting balance once the lock balance is reached or at the first payout. A breach of a funded account closes it for good.',
    'Positions that expire are closed automatically at 15:55 New York on the expiration day (16:10 for SPY, QQQ, IWM and DIA).',
    'Holding overnight is allowed.',
    'Platform: RixTrade. Tradable: options on a whitelist of 288 tickers, among them SPY, QQQ, IWM and SPX. Check that your ticker is on it.',
    'Express 50K costs $309 (list price) and has a $149 activation fee.',
  ],
};

// ---------------------------------------------------------------- Vanquish Trader (options, calls and puts bought here)
// Percentages are of the starting equity. There is NO daily loss limit; only the loss limit below counts.
export const VANQUISH = {
  name: 'Vanquish Trader', url: 'https://www.vanquishtrader.com/',
  sizes: [10000, 50000, 75000, 100000, 150000],
  plans: {
    Basic: { label: 'Options Evaluation', target: 10, drawdown: 5, trailing: 'intraday', consistency: 'best trade under 30% of total profit', consistencyPct: 30, minTrades: 10 },
    'Rapid Express': { label: 'Rapid Express', target: 9, drawdown: 3, trailing: 'intraday', consistency: 'none', consistencyPct: null, minTrades: 0 },
    'Rapid Elite': { label: 'Rapid Elite', target: 9, drawdown: 3, trailing: 'end of day', consistency: 'best day under 50% of total profit', consistencyPct: 50, minTrades: 0 },
    Advanced: { label: 'Advanced Options', target: 10, drawdown: 5, trailing: 'end of day', consistency: 'best day under 30% of total profit', consistencyPct: 30, minTrades: 0, minDays: 4 },
  },
  flatBefore: '15:59',     // New York: anything still open is closed at the market
  liquidityPct: 10,        // this app's own caution: keep the order under 10% of the contract's volume or open interest
  rules: [
    'Long calls and long puts only on the Options Evaluation and the Rapid plans: no selling to open, no spreads, no margin.',
    'The loss limit trails: it rises with the highest equity reached and never comes down. On the Options Evaluation and Rapid Express it rises in real time, open profits included.',
    'There is no daily loss limit: only the trailing loss limit ends the account.',
    'All positions must be closed by 15:59 New York; anything open is closed at the market. No overnight positions.',
    'Options Evaluation: 10% target, at least 10 trades, best trade under 30% of the total profit.',
    'Do not trade thin contracts in size: fills the real market could not give (far out-of-the-money, little volume) are treated as exploiting the simulation.',
    'Profit split 100%; a monthly fee is paid while the account is active.',
  ],
};

export const FIRMS = { 'Options Funding': OPTIONS_FUNDING, 'Vanquish Trader': VANQUISH };
export const DEFAULT_FIRM = 'Options Funding';
export const PHASES = ['Evaluation', 'Funded'];
export const firmOf = (s) => FIRMS[s.optionFirm] || OPTIONS_FUNDING;
// The risk planned for one trade: the full size ($400) in the evaluation, the base size ($200) on a funded account.
export const phaseRisk = (s) => (s.phase === 'Funded' ? s.risk1 : s.risk2);

// Makes the firm, the plan and the account size in the settings fit together (a plan of one firm does not exist at the other).
export function fitFirm(s) {
  const name = s.optionFirm in FIRMS ? s.optionFirm : DEFAULT_FIRM, f = FIRMS[name];
  return {
    ...s, optionFirm: name,
    optionPlan: s.optionPlan in f.plans ? s.optionPlan : Object.keys(f.plans)[0],
    accountOption: f.sizes.includes(s.accountOption) ? s.accountOption : f.sizes.includes(50000) ? 50000 : f.sizes[0],
    phase: PHASES.includes(s.phase) ? s.phase : PHASES[0],
  };
}

// The dollars behind the percentages for the account chosen in Settings.
export function firmsView(s0) {
  const s = fitFirm(s0), f = FIRMS[s.optionFirm], vp = f.plans[s.optionPlan], b = s.accountOption, of = f === OPTIONS_FUNDING;
  return {
    checked: CHECKED,
    // every firm with its plans and sizes, for the Settings dialog
    catalog: Object.fromEntries(Object.entries(FIRMS).map(([k, v]) => [k, { plans: Object.fromEntries(Object.entries(v.plans).map(([p, x]) => [p, x.label])), sizes: v.sizes }])),
    phases: PHASES,
    option: {
      key: of ? 'of' : 'vanquish', name: f.name, url: f.url, plan: s.optionPlan, planLabel: vp.label, account: b, sizes: f.sizes, plans: Object.keys(f.plans),
      phase: s.phase, risk: phaseRisk(s), riskEvaluation: s.risk2, riskFunded: s.risk1,
      target: (b * vp.target) / 100, drawdown: (b * vp.drawdown) / 100, trailing: vp.trailing, drawdownNote: vp.drawdownNote ?? null,
      consistency: vp.consistency ?? 'none', minTrades: vp.minTrades ?? 0, minDays: vp.minDays ?? null,
      bestTrade: vp.consistencyPct ? (b * vp.target * vp.consistencyPct) / 1e4 : null, pct: vp, rules: f.rules,
      flatBefore: f.flatBefore ?? null, overnight: !!f.overnight,
      expiryClose: f.expiryClose ?? null, expiryCloseEtf: f.expiryCloseEtf ?? null, expiryEtfs: f.expiryEtfs ?? [],
      funded: f.funded ?? null, whitelist: f.whitelist ?? null, platform: f.platform ?? null, price: vp.price ?? null, activation: vp.activation ?? null,
    },
  };
}
