import { expect, test } from 'nsh/test';
import { currentPrice, dailyProfit, positionKey, summarize } from '../src/core/profit';
import type { FundView, StockView } from '../src/core/types';

const today = new Date('2026-12-29T10:00:00+08:00');
const fund: FundView = { code: '123456', ready: true, known: true, name: '测试', kind: 'sina', date: '2026-12-29', value: 2.1, previousNav: 2, change: 5 };
const stock: StockView = { secid: '1.123456', code: '123456', ready: true, name: '测试', date: fund.date, price: 20, changeAmt: -1, market: 'A股', marketOpen: true };

test('真实基准、同码不同持仓、按昨市值计算收益率', () => {
  const positions = { 'stock:1.123456': 10, 'fund:123456': 200 };
  const [r] = summarize([fund, stock], positions, today);
  expect(r.currency).toBe('CNY');
  expect(r.value).toBe(620);
  expect(r.profit?.toFixed(2)).toBe('10.00');
  expect(r.rate?.toFixed(2)).toBe('1.64');
  expect(r.estimated).toBe(true);
  expect(summarize([{ ...fund, kind: 'nav' }], positions, today)[0].estimated).toBe(false);
  expect(dailyProfit({ ...fund, previousNav: undefined }, 200, today)?.toFixed(2)).toBe('20.00');
});

test('分红净值不能误计成下跌，收益率以分红前净值为基准', () => {
  const [r] = summarize([{ ...fund, kind: 'nav', value: 1.9, change: 1 }], { 'fund:123456': 100 }, today);
  expect(r.profit).toBe(2);
  expect(r.rate).toBe(1);
  expect(r.estimated).toBe(true);
});

test('缺失、旧报价、零份额和部分覆盖均不伪造收益', () => {
  const stale = { ...fund, date: '2026-12-28' };
  expect(currentPrice(stale)).toBe(2.1);
  expect(dailyProfit(stale, 5, today)).toBe(null);
  expect(dailyProfit({ ...stock, changeAmt: null, change: -100 }, 5, today)).toBe(null);
  expect(summarize([fund], { 'fund:123456': 0 }, today).length).toBe(0);
  const [r] = summarize([{ ...fund, ready: false }, stock], { 'fund:123456': 10, 'stock:1.123456': 1 }, today);
  expect([r.count, r.covered, r.value, r.profit, r.rate]).toEqual([2, 1, null, -1, null]);
  expect(summarize([stale], { 'fund:123456': 5 }, today)[0].profit).toBe(null);
});

test('美股以美东交易日为准，跨北京时间午夜仍有效，币种不相加', () => {
  const us = { ...stock, secid: '105.AAPL', date: '2026-12-28', time: '23:00:00' };
  const hk = { ...stock, secid: '116.00700' };
  const rows = summarize([stock, hk, us], { [positionKey(stock)]: 1, [positionKey(hk)]: 2, [positionKey(us)]: 3 }, today);
  expect(rows.map(r => [r.currency, r.profit])).toEqual([['CNY', -1], ['HKD', -2], ['USD', -3]]);
  expect(dailyProfit(us, 3, new Date('2026-12-29T17:00:00+08:00'))).toBe(null);
  expect(dailyProfit({ ...us, date: '2026-08-01', time: '03:00:00' }, 3, new Date('2026-08-01T04:00:00+08:00'))).toBe(-3);
});
