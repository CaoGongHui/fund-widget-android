import { marketLabel } from './markets';
import type { FundView, StockView } from './types';

type Entry = FundView | StockView;

export function positionKey(q: Entry): string {
  return 'secid' in q ? `stock:${q.secid}` : `fund:${q.code}`;
}

export function currency(q: Entry) {
  if (!('secid' in q)) return 'CNY';
  switch (marketLabel(q.secid)) {
    case 'A股': return 'CNY';
    case '港股': return 'HKD';
    case '美股': return 'USD';
    default: return 'OTHER';
  }
}

function positive(x: number | null | undefined): x is number {
  return typeof x === 'number' && Number.isFinite(x) && x > 0;
}

export function currentPrice(q: Entry): number | null {
  const price = 'secid' in q ? q.price : q.value;
  return q.ready && positive(price) ? price : null;
}

// The API stores even US quote timestamps in Beijing time. QuickJS doesn't
// require Intl time zones, so apply the US Eastern DST rules in UTC.
function marketDay(ms: number, us: boolean): string {
  let offset = 8;
  if (us) {
    const year = new Date(ms).getUTCFullYear();
    const sunday = (month: number, start: number) => start + (7 - new Date(Date.UTC(year, month, start)).getUTCDay()) % 7;
    const spring = Date.UTC(year, 2, sunday(2, 8), 7);
    const fall = Date.UTC(year, 10, sunday(10, 1), 6);
    offset = ms >= spring && ms < fall ? -4 : -5;
  }
  const date = new Date(ms + offset * 3600000);
  return date.getUTCDay() === 0 || date.getUTCDay() === 6 ? '' : date.toISOString().slice(0, 10);
}

function dailyMove(q: Entry, units: number, now: Date) {
  const price = currentPrice(q);
  if (!positive(units) || !price || !q.date || !Number.isFinite(now.getTime())) return null;
  const us = currency(q) === 'USD';
  const today = marketDay(now.getTime(), us);
  if (!today) return null;
  if (us) {
    const timestamp = Date.parse(`${q.date}T${q.time}+08:00`);
    if (!Number.isFinite(timestamp) || marketDay(timestamp, true) !== today) return null;
  } else if (q.date !== today) return null;

  let diff: number;
  let base: number;
  let estimated = false;
  if ('secid' in q && q.changeAmt != null && Number.isFinite(q.changeAmt)) {
    diff = q.changeAmt;
    base = price - diff;
  } else if ('previousNav' in q && positive(q.previousNav)) {
    base = q.previousNav;
    diff = price - base;
    estimated = q.kind !== 'nav' && q.kind !== 'last';
    // On distributions or splits raw NAV subtraction is not a total return.
    // Allow for official growth rounding to two decimal percentage points.
    if (!estimated && q.change != null && Number.isFinite(q.change) && Math.abs(diff / base * 100 - q.change) > 0.005001) {
      diff = base * q.change / 100;
      estimated = true;
    }
  } else {
    // Rounded percentage from old snapshots or quotes without a previous NAV.
    if (q.change == null || !Number.isFinite(q.change) || q.change <= -100) return null;
    diff = price * (q.change / (100 + q.change));
    base = price - diff;
    estimated = true;
  }
  const profit = diff * units;
  return positive(base * units) && Number.isFinite(profit) ? { profit, base: base * units, estimated } : null;
}

export function dailyProfit(q: Entry, units: number, now: Date): number | null {
  return dailyMove(q, units, now)?.profit ?? null;
}

export function summarize(entries: readonly Entry[], positions: Record<string, number>, now: Date) {
  const totals = new Map<string, { count: number; covered: number; value: number | null; profit: number; base: number; estimated: boolean }>();
  for (const q of entries) {
    const units = positions[positionKey(q)];
    const code = currency(q);
    if (!positive(units) || code === 'OTHER') continue;
    const row = totals.get(code) ?? { count: 0, covered: 0, value: 0, profit: 0, base: 0, estimated: false };
    row.count++;
    const price = currentPrice(q);
    row.value = row.value !== null && price !== null ? row.value + price * units : null;
    const move = dailyMove(q, units, now);
    if (move) {
      row.covered++;
      row.profit += move.profit;
      row.base += move.base;
      row.estimated ||= move.estimated;
    }
    totals.set(code, row);
  }
  return Array.from(totals, ([currency, row]) => {
    const value = Number.isFinite(row.value) ? row.value : null;
    const profit = row.covered && Number.isFinite(row.profit) ? row.profit : null;
    const rate = row.covered === row.count && profit != null && value != null && positive(row.base)
      ? profit / row.base * 100 : null;
    return { count: row.count, covered: row.covered, estimated: row.estimated, currency, value, profit, rate };
  });
}
