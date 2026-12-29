import type { FundView, StockView } from './types';
import { isEtf } from './fundApi';

export type TrendQuote = FundView | StockView;
export type History = { date: string; values: number[] };
export type Trend = { label: string; values: number[] };

export function minuteId(q: TrendQuote, linked?: string | null) {
  if ('secid' in q) return q.secid;
  if (q.kind !== 'etf') return;
  const code = isEtf(q.code) ? q.code : linked;
  if (code && /^\d{6}$/.test(code)) return `${code.startsWith('5') ? 1 : 0}.${code}`;
}

const day = /^\d{4}-\d\d-\d\d$/;
const minute = /^\d{4}-\d\d-\d\d (?:[01]\d|2[0-3]):[0-5]\d$/;

// Eastmoney's ndays=1 session may straddle midnight in Beijing (US stocks).
// Sort by full timestamp, and use the minute close (f53), not the open (f52).
export function readHistory(rows: unknown, intraday: boolean): History | undefined {
  if (!Array.isArray(rows)) return;
  const points = new Map<string, number>();
  for (const row of rows) {
    const fields = typeof row === 'string' ? row.split(',') : [];
    const stamp = intraday ? fields[0] : row?.FSRQ;
    const value = Number(intraday ? fields[2] : row?.DWJZ);
    if (typeof stamp !== 'string' || !(intraday ? minute : day).test(stamp)) continue;
    if (Number.isFinite(value) && value > 0) points.set(stamp, value);
  }
  const keys = [...points.keys()].sort();
  if (keys.length < 2) return;
  const date = keys[keys.length - 1].slice(0, 10);
  // Limit geometry and persistence per tiny canvas while keeping both endpoints.
  const count = Math.min(keys.length, 80);
  const values = Array.from({ length: count }, (_, i) => points.get(keys[Math.round(i * (keys.length - 1) / (count - 1))])!);
  return { date, values };
}

export function validHistory(h: unknown): h is History {
  if (!h || typeof h !== 'object') return false;
  const { date, values } = h as History;
  return typeof date === 'string' && day.test(date) && Array.isArray(values) && values.length >= 2 && values.length <= 80 &&
    values.every(n => Number.isFinite(n) && n > 0);
}

export function selectTrend(q: TrendQuote, history?: History, samples?: number[], nav?: History): Trend | undefined {
  if (!q.ready) return;
  const stock = 'secid' in q;
  const intraday = stock || q.kind === 'etf';
  if (intraday && history && history.date === q.date) {
    return { label: stock || isEtf(q.code) ? '分时' : '关联ETF', values: history.values };
  }
  if (samples && samples.length > 1) return { label: '采样', values: samples };
  const fallback = intraday ? nav : history;
  if (!stock && fallback) return { label: `近${fallback.values.length}期`, values: fallback.values };
  if (history) return { label: history.date.slice(5), values: history.values };
}
