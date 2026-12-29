// User-facing operations on Android: config mutations, watchlist edits and
// opening quote pages. Window/tray/auto-launch actions of the desktop build do
// not exist on a phone, so they are left out.
import { openUrl, setColorScheme } from 'nsh';
import type { AppConfig } from '../core/types';
import { normalizeConfig } from '../core/config';
import { errorText, getMarket, initMarket } from './market';
import { loadConfig, readCacheFile, readSnapshotFile, writeConfigFile } from './storage';
import { cache, clock, config, configLoaded, rowMenu, showToast, userRefreshing } from './state';
import { autoCheckUpdate } from './update';

let booted = false;
let configWriteTimer: ReturnType<typeof setTimeout> | null = null;

function writeConfigSoon(next: AppConfig): void {
  if (configWriteTimer) clearTimeout(configWriteTimer);
  configWriteTimer = setTimeout(() => {
    configWriteTimer = null;
    void writeConfigFile(config()).catch((err) => console.warn('写入配置失败', errorText(err)));
  }, 60);
}

export function flushConfigWrite(): void {
  if (configWriteTimer) {
    clearTimeout(configWriteTimer);
    configWriteTimer = null;
  }
  return;
}

export function savePosition(key: string, units: number): void {
  const c = config();
  const next = normalizeConfig({ ...c, positions: { ...c.positions, [key]: units } });
  if (units !== 0 && next.positions[key] !== units) {
    showToast('持仓无效，请核对自选和数量', 'error');
    return;
  }
  flushConfigWrite();
  config.set(next);
  void writeConfigFile(next).then(() => showToast(units ? '已保存持仓' : '已清除持仓', 'success')).catch(() => {
    if (config() === next) config.set(c);
    showToast('持仓写入失败，请重试', 'error');
  });
}

export function updateConfig(patch: Partial<AppConfig>): AppConfig {
  const next = normalizeConfig({ ...config(), ...patch });
  config.set(next);
  writeConfigSoon(next);
  return next;
}

// ───────────────────────── market & preferences ─────────────────────────

/** Coming back to the foreground: refresh only if the market is open (or auto refresh is set to all day). */
export function refreshOnForeground(): void {
  try {
    void getMarket().tick().catch(() => {});
  } catch {
    // not initialised yet
  }
}

export function refreshNow(): void {
  try {
    void getMarket().refreshAll().catch(() => {});
  } catch {
    // not initialised yet
  }
}

/** Pull-to-refresh or the footer refresh button: shows the spinner until the refresh ends. */
export function refreshFromPull(): void {
  try {
    const market = getMarket();
    userRefreshing.set(true);
    void market
      .refreshAll()
      .catch(() => {})
      .finally(() => userRefreshing.set(false));
  } catch {
    userRefreshing.set(false);
  }
}

export async function setPreference(key: string, value: boolean | number | string): Promise<void> {
  switch (key) {
    case 'theme': {
      if (value !== 'light' && value !== 'dark') throw new Error('主题设置无效');
      updateConfig({ theme: value });
      setColorScheme(value === 'light' ? 'light' : 'dark');
      break;
    }
    case 'redUp':
    case 'onlyRefreshInTradingHours':
    case 'useLinkedEtf':
    case 'useIndexModel':
      updateConfig({ [key]: Boolean(value) });
      if (key === 'useLinkedEtf' || key === 'useIndexModel') {
        getMarket().notify();
        refreshNow();
      }
      break;
    case 'refreshInterval':
    case 'bigMoveThreshold':
    case 'etfRatio': {
      const n = Number(value);
      if (!Number.isFinite(n)) throw new Error('设置值类型错误');
      updateConfig({ [key]: n });
      if (key === 'refreshInterval') {
        const market = getMarket();
        market.restartTimer();
        market.lastTickAt = Date.now();
        market.notify();
      }
      break;
    }
    default:
      throw new Error('不支持的设置项');
  }
}

export function addFund(code: string, name: string = ''): { added: boolean } {
  if (!/^\d{6}$/.test(code)) throw new Error('基金代码应为 6 位数字');
  const c = config();
  if (c.funds.includes(code)) return { added: false };
  const market = getMarket();
  if (name) market.rememberFundName(code, name);
  updateConfig({ funds: [...c.funds, code] });
  market.notify();
  void market.refreshAll().catch(() => {});
  return { added: true };
}

export function addStock(secid: string): { added: boolean } {
  if (!/^\d+\.[A-Za-z0-9.]+$/.test(secid)) throw new Error('无效的股票代码');
  const c = config();
  if (c.stocks.includes(secid)) return { added: false };
  updateConfig({ stocks: [...c.stocks, secid] });
  const market = getMarket();
  market.notify();
  void market.refreshAll().catch(() => {});
  return { added: true };
}

export function removeFund(code: string): void {
  const c = config();
  if (!c.funds.includes(code)) return;
  updateConfig({ funds: c.funds.filter((f) => f !== code) });
  getMarket().notify();
}

export function removeStock(secid: string): void {
  const c = config();
  if (!c.stocks.includes(secid)) return;
  updateConfig({ stocks: c.stocks.filter((s) => s !== secid) });
  getMarket().notify();
}

export async function openDetail(type: 'fund' | 'stock', id: string): Promise<void> {
  let url: string;
  if (type === 'fund' && /^\d{6}$/.test(id)) url = `https://fund.eastmoney.com/${id}.html`;
  else if (type === 'stock' && /^\d+\.[A-Za-z0-9.]+$/.test(id)) url = `https://quote.eastmoney.com/unify/r/${id}`;
  else throw new Error('无效的详情页地址');
  await openUrl(url);
}

/** Long-press action: remove this row from the watchlist. */
export function removeFromMenu(target: { kind: 'fund' | 'stock'; id: string; name: string }): void {
  if (target.kind === 'fund') removeFund(target.id);
  else removeStock(target.id);
  rowMenu.set(null);
  showToast(`已移除「${target.name}」`);
}

// ───────────────────────── bootstrap ─────────────────────────

export async function bootstrap(): Promise<void> {
  if (booted) return;
  booted = true;

  let loaded: AppConfig;
  try {
    loaded = await loadConfig();
  } catch (err) {
    console.warn('读取配置失败，使用默认值', errorText(err));
    loaded = normalizeConfig({});
  }
  config.set(loaded);
  try {
    setColorScheme(loaded.theme === 'light' ? 'light' : 'dark');
  } catch {
    // hosts without color scheme control
  }

  // Cache and last snapshot are independent Storage reads: fetch both at once.
  const [cachedResult, snapshotResult] = await Promise.allSettled([readCacheFile(), readSnapshotFile()]);
  const cached = cachedResult.status === 'fulfilled' ? cachedResult.value : cache();
  cache.set(cached);
  initMarket(cached, snapshotResult.status === 'fulfilled' ? snapshotResult.value : null);
  configLoaded.set(true);

  const market = getMarket();
  market.start();
  market.notify();
  void market.refreshAll().catch(() => {});
  // One-second clock for the Beijing time in the header and the footer countdown.
  setInterval(() => {
    clock.set(Date.now());
  }, 1000);
  // Quiet update check a moment after launch (does nothing in development runs).
  autoCheckUpdate();
}
