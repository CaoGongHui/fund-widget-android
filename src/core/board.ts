import { direction, isNum, type ChangeDirection } from './format';
import type { FundView, StockView } from './types';

type Entry = FundView | StockView;
export type Group = ChangeDirection | 'pending';
export const groups: Group[] = ['positive', 'negative', 'flat', 'pending'];
export const groupNames = { positive: '上涨', negative: '下跌', flat: '持平', pending: '待更新' };

export function splitQuotes<T extends Entry>(quotes: T[]) {
  const result: Record<Group, T[]> = { positive: [], negative: [], flat: [], pending: [] };
  for (const q of quotes) {
    const group = q.ready && isNum(q.change) ? direction(q.change) : 'pending';
    result[group].push(q);
  }
  return result;
}

// Keep only actual observations, not synthetic intraday data or repeated clock ticks.
export type Series = { source: string; time: string; values: number[] };
export function sampleSeries(previous: Series | undefined, q: Entry): Series | undefined {
  const price = 'secid' in q ? q.price : q.value;
  if (!q.ready || !isNum(price) || !q.time || !q.date) return;
  const source = q.date + ':' + ('secid' in q ? q.secid : q.kind);
  const prior = previous?.source === source ? previous : undefined;
  const values = prior?.values ?? [];
  if (prior?.time === q.time && values[values.length - 1] === price) return prior;
  return { source, time: q.time, values: [...(prior?.time === q.time ? values.slice(0, -1) : values.slice(-29)), price] };
}
