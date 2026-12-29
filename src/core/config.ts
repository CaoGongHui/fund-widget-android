// Configuration shape, validation and default values (pure, unit-testable).
import type { AppConfig, CacheData } from './types';

// The watchlist seeds are the user's own desktop configuration (fund-widget
// %APPDATA%/FundWidget/config.json), so the phone app opens with the same
// personal list instead of an empty board.
export const PERSONAL_FUNDS: readonly string[] = ['288001', '008163', '001438', '519674', '510300', '002849'];
export const PERSONAL_STOCKS: readonly string[] = ['1.600619', '0.002714', '1.600406', '1.518680', '0.159558', '0.159995'];

export const DEFAULT_PREFS: Readonly<AppConfig> = Object.freeze({
  funds: [...PERSONAL_FUNDS],
  stocks: [...PERSONAL_STOCKS],
  pinned: 'stock:1.600619',
  refreshInterval: 30,
  onlyRefreshInTradingHours: true,
  useLinkedEtf: true,
  etfRatio: 0.95,
  useIndexModel: true,
  redUp: true,
  bigMoveThreshold: 2,
  alwaysOnTop: false,
  compact: false,
  autoLaunch: false,
  theme: 'light',
  positions: {},
  hideAmounts: false,
  bounds: null,
});

export const FUND_RE = /^\d{6}$/;
export const STOCK_RE = /^\d+\.[A-Za-z0-9.]+$/;
const MAX_ITEMS = 50;

function cleanList(list: unknown, re: RegExp): string[] {
  if (!Array.isArray(list)) return [];
  return [...new Set(list.filter((v): v is string => typeof v === 'string' && re.test(v)))].slice(0, MAX_ITEMS);
}

function clampNumber(n: unknown, min: number, max: number, fallback: number): number {
  const v = Number(n);
  return Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

export function defaultConfig(): AppConfig {
  return { ...DEFAULT_PREFS, positions: {}, funds: [...DEFAULT_PREFS.funds], stocks: [...DEFAULT_PREFS.stocks] };
}

/** Normalize user/imported config and correct the pinned item to one still in the lists. */
export function normalizeConfig(raw: Partial<AppConfig> | Record<string, unknown> = {}): AppConfig {
  const input = raw as Record<string, unknown>;
  const c: any = { ...DEFAULT_PREFS, ...input };
  c.funds = cleanList(c.funds, FUND_RE);
  c.stocks = cleanList(c.stocks, STOCK_RE);
  c.hideAmounts = input.hideAmounts === true;
  c.positions = {};
  const saved = input.positions;
  if (saved && typeof saved === 'object' && !Array.isArray(saved)) {
    const keys = [...c.funds.map((code: string) => `fund:${code}`), ...c.stocks.map((id: string) => `stock:${id}`)];
    for (const key of keys) {
      const units = (saved as Record<string, unknown>)[key];
      if (typeof units === 'number' && units > 0 && units <= 1e12) c.positions[key] = units;
    }
  }
  c.refreshInterval = Math.round(clampNumber(c.refreshInterval, 5, 3600, 30));
  c.etfRatio = clampNumber(c.etfRatio, 0, 1, 0.95);
  c.bigMoveThreshold = clampNumber(c.bigMoveThreshold, 0, 100, 2);
  for (const key of ['onlyRefreshInTradingHours', 'useLinkedEtf', 'useIndexModel', 'redUp', 'alwaysOnTop', 'compact', 'autoLaunch']) {
    c[key] = typeof c[key] === 'boolean' ? c[key] : (DEFAULT_PREFS as any)[key];
  }
  if (c.theme !== 'light' && c.theme !== 'dark') c.theme = DEFAULT_PREFS.theme;
  const validPinned = (p: unknown): string | null => {
    if (typeof p !== 'string') return null;
    if (p.startsWith('fund:')) {
      const code = p.slice(5);
      return c.funds.includes(code) ? `fund:${code}` : null;
    }
    if (p.startsWith('stock:')) {
      const secid = p.slice(6);
      return c.stocks.includes(secid) ? `stock:${secid}` : null;
    }
    if (c.funds.includes(p)) return `fund:${p}`;
    if (c.stocks.includes(p)) return `stock:${p}`;
    return null;
  };
  c.pinned = validPinned(c.pinned) || (c.funds[0] ? `fund:${c.funds[0]}` : c.stocks[0] ? `stock:${c.stocks[0]}` : '');
  if (c.bounds && ['x', 'y'].every((k) => Number.isFinite(c.bounds[k]))) {
    c.bounds = { x: Math.round(c.bounds.x), y: Math.round(c.bounds.y) };
  } else {
    c.bounds = null;
  }
  return c as AppConfig;
}

export function normalizeCache(raw: unknown): CacheData {
  const source = raw && typeof raw === 'object' ? (raw as any) : {};
  const isRecord = (v: unknown) => Boolean(v) && typeof v === 'object' && !Array.isArray(v);
  return {
    etfLinks: isRecord(source.etfLinks) ? { ...source.etfLinks } : {},
    fundNames: isRecord(source.fundNames) ? { ...source.fundNames } : {},
    proxyModels: isRecord(source.proxyModels) ? { ...source.proxyModels } : {},
    nav: isRecord(source.nav) ? { ...source.nav } : {},
  };
}

export function emptyCache(): CacheData {
  return { etfLinks: {}, fundNames: {}, proxyModels: {}, nav: {} };
}
