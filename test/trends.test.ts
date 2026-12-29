import { test, expect } from 'nsh/test';
import { sampleSeries } from '../src/core/board';
import { minuteId, readHistory, selectTrend, validHistory } from '../src/core/trends';
import type { FundView, StockView } from '../src/core/types';

const stock: StockView = { secid: '105.AAPL', code: 'AAPL', market: '美股', marketOpen: false, name: '苹果', ready: true, date: '2026-12-29' };
const fund: FundView = { code: '288001', name: '华夏经典混合', known: true, ready: true, date: '2026-12-29', kind: 'sina', time: '14:00', value: 2.5 };

test('分时按北京时间排序并保留跨午夜样本，读取每分钟收盘价', () => {
  const h = readHistory(['2026-12-29 05:00,343.840,343.760', '2026-12-28 22:30,346.890,346.610', '2026-12-28 22:31,0,-', 'broken'], true);
  expect(h).toEqual({ date: '2026-12-29', values: [346.61, 343.76] });
  expect(minuteId(stock)).toBe('105.AAPL');
  expect(selectTrend(stock, h)?.label).toBe('分时');
  expect(selectTrend({ ...stock, date: '2026-12-30' }, h)?.label).toBe('12-29');
  expect(readHistory(null, true)).toBe(undefined);
});

test('场外基金净值历史倒序、去重；有连续估值时优先使用真实采样', () => {
  const h = readHistory([{ FSRQ: '2026-12-28', DWJZ: '2.5100' }, { FSRQ: '2026-12-25', DWJZ: 2.49 },
    { FSRQ: '2026-12-25', DWJZ: 2.5 }, { FSRQ: '2026-12-24', DWJZ: null }], false);
  expect(h?.values).toEqual([2.5, 2.51]);
  expect(selectTrend(fund, h)?.label).toBe('近2期');
  const series = sampleSeries(undefined, fund);
  expect(sampleSeries(series, fund)).toBe(series);
  const next = sampleSeries(series, { ...fund, time: '14:01', value: 2.52 });
  expect(selectTrend(fund, h, next?.values)).toEqual({ label: '采样', values: [2.5, 2.52] });
  expect(sampleSeries(next, { ...fund, date: '2026-12-30' })?.values).toEqual([2.5]);
  expect(validHistory(h)).toBe(true);
  expect(validHistory({ ...h, values: ['a', 0] })).toBe(false);
});

test('ETF 自身分时和联接目标标识不同，历史缩减保留首尾点', () => {
  const etf: FundView = { ...fund, code: '510300', kind: 'etf' };
  const feeder: FundView = { ...fund, code: '008163', kind: 'etf' };
  expect(minuteId(etf)).toBe('1.510300');
  expect(minuteId(feeder, '159995')).toBe('0.159995');
  const h = readHistory(Array.from({ length: 120 }, (_, i) => `2026-12-29 ${i < 60 ? '10' : '11'}:${String(i % 60).padStart(2, '0')},1,${i+1}`), true)!;
  expect(h.values.length).toBe(80);
  expect(h.values[0]).toBe(1);
  expect(h.values[79]).toBe(120);
  expect(selectTrend(etf, h)?.label).toBe('分时');
  expect(selectTrend(feeder, h)?.label).toBe('关联ETF');
});
