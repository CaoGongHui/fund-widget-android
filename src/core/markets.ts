// Market tables ported from the original VS Code extension.
// secid numeric prefix → label and trading sessions (Beijing time, minutes from midnight).
// Sessions are [open, close]; close < open means it crosses midnight.
export interface MarketInfo {
  label: string;
  sessions: ReadonlyArray<readonly [number, number]>;
}

const A_SHARE: MarketInfo = { label: 'A股', sessions: [[565, 695], [780, 905]] }; // 9:25-11:35, 13:00-15:05
const HK: MarketInfo = { label: '港股', sessions: [[570, 720], [780, 970]] }; // 9:30-12:00, 13:00-16:10
const US: MarketInfo = { label: '美股', sessions: [[1290, 305]] }; // 21:30-次日 05:05

export const MARKETS = new Map<string, MarketInfo>([
  ['0', A_SHARE],
  ['1', A_SHARE],
  ['116', HK],
  ['105', US],
  ['106', US],
  ['107', US],
]);

export function bjClock(now: Date = new Date()): { day: number; min: number } {
  const bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
  return { day: bj.getDay(), min: bj.getHours() * 60 + bj.getMinutes() };
}

export function marketOf(secid: string): MarketInfo | null {
  return MARKETS.get(String(secid).split('.')[0]) || null;
}

export function marketLabel(secid: string): string {
  return marketOf(secid)?.label || '其他';
}

/** Pure check: day is weekday (0=Sunday), min is minutes since midnight. */
export function isOpenAt(sessions: ReadonlyArray<readonly [number, number]>, day: number, min: number): boolean {
  return sessions.some(([open, close]) => {
    if (close >= open) return day >= 1 && day <= 5 && min >= open && min <= close;
    if (min <= close) return day >= 2 && day <= 6;
    return day >= 1 && day <= 5 && min >= open;
  });
}

export function isMarketOpen(secid: string, now: Date = new Date()): boolean {
  const market = marketOf(secid);
  if (!market) return true; // unknown secid: keep polling rather than miss updates
  const { day, min } = bjClock(now);
  return isOpenAt(market.sessions, day, min);
}
