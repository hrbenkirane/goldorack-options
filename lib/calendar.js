// Days on which the US stock market is closed, and days on which it closes at 13:00 New York instead of 16:00.
// Source: the NYSE holiday and early-closings calendar (nyse.com/markets/hours-calendars), read on 23 December 2026.
// Add the next year here when it starts; a missing date is treated as a normal day.
export const HOLIDAYS = new Set(['2026-11-26', '2026-12-25', '2027-01-01', '2027-01-18', '2027-02-15', '2027-03-26', '2027-05-31', '2027-06-18', '2027-07-05', '2027-09-06', '2027-11-25', '2027-12-24']);
export const SHORT_DAYS = new Set(['2026-11-27', '2026-12-24', '2027-11-26']);
// closing bell in New York minutes of the day; null = closed all day
export const closeOf = (d) => (HOLIDAYS.has(d) ? null : SHORT_DAYS.has(d) ? 780 : 960);
// the last entry is half an hour before the bell, and the account is flat ten minutes before it
export const lastEntryOf = (d) => (closeOf(d) ?? 960) - 30;
export const flatOf = (d) => (closeOf(d) ?? 960) - 10;
export const isTradingDay = (d) => { const w = new Date(d + 'T12:00:00Z').getUTCDay(); return w > 0 && w < 6 && closeOf(d) != null; };
export const nextDay = (d) => { const t = new Date(d + 'T12:00:00Z'); do t.setUTCDate(t.getUTCDate() + 1); while (!isTradingDay(t.toISOString().slice(0, 10))); return t.toISOString().slice(0, 10); };
