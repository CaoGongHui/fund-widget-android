// Beijing-time market windows, ported from the original extension's polling logic.
import type { AShareStatus } from './types';

export const NAV_POLL_MS = 5 * 60 * 1000;

export function bjDayMinutes(now: Date): { day: number; min: number } {
  const bj = new Date(now.getTime() + (now.getTimezoneOffset() + 480) * 60000);
  return { day: bj.getDay(), min: bj.getHours() * 60 + bj.getMinutes() };
}

/** Polling window for A-share fund estimates (a few minutes buffer around sessions). */
export function isTradingTime(now: Date): boolean {
  const { day, min } = bjDayMinutes(now);
  if (day === 0 || day === 6) return false;
  return (min >= 9 * 60 + 25 && min <= 11 * 60 + 35) || (min >= 13 * 60 && min <= 15 * 60 + 5);
}

/** Weekday after close until midnight: fund companies publish official NAVs. */
export function isNavWindow(now: Date): boolean {
  const { day, min } = bjDayMinutes(now);
  return day >= 1 && day <= 5 && min >= 15 * 60;
}

/**
 * Beijing date (YYYY-MM-DD) of the latest trading day whose official NAV
 * should be published by `now`: today after 15:00 on a weekday, else the
 * previous weekday. Used to skip NAV requests when the cached NAV is current.
 */
export function expectedNavDate(now: Date = new Date()): string {
  let d = new Date(now.getTime() + 8 * 3600 * 1000);
  const back = (n: number) => { d = new Date(d.getTime() - n * 86400000); };
  const { day, min } = bjDayMinutes(now);
  if (day === 0) back(2);
  else if (day === 6) back(1);
  else if (min < 15 * 60) back(1);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) back(1);
  return d.toISOString().slice(0, 10);
}

/** A-share status label for the header (closed at 11:30 / 15:00 sharp). */
export function aShareStatus(now: Date = new Date()): AShareStatus {
  const { day, min } = bjDayMinutes(now);
  if (day === 0 || day === 6) return { code: 'weekend', label: '周末休市', open: false };
  if (min < 9 * 60 + 25) return { code: 'preopen', label: '未开盘', open: false };
  if (min <= 11 * 60 + 29) return { code: 'open', label: '交易中', open: true };
  if (min < 13 * 60) return { code: 'break', label: '午间休市', open: false };
  if (min < 15 * 60) return { code: 'open', label: '交易中', open: true };
  return { code: 'closed', label: '已收盘', open: false };
}
