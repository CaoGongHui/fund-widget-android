// Persistence through nsh's device-wide Storage (key-value, no capability).
// Android keeps it next to the app's private data; the same code runs under
// the headless tests with the storage map `open()` seeds.
import { Storage } from 'nsh';
import type { AppConfig, CacheData, CachedSnapshot } from '../core/types';
import { defaultConfig, normalizeCache, normalizeConfig } from '../core/config';

export const CONFIG_KEY = 'fundwidget.android.config';
export const CACHE_KEY = 'fundwidget.android.cache';
export const SNAPSHOT_KEY = 'fundwidget.android.snapshot';

let writeChain: Promise<void> = Promise.resolve();

function enqueue(task: () => Promise<void>): Promise<void> {
  const next = writeChain.catch(() => {}).then(task);
  writeChain = next.catch(() => {});
  return next;
}

export async function readConfigFile(): Promise<Partial<AppConfig> | null> {
  try {
    const raw = await Storage.getItem(CONFIG_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    // A corrupt value cannot be backed up as a file here; drop it so the app
    // starts from the defaults instead of failing to boot.
    console.warn('配置损坏，已重置', err);
    await Storage.removeItem(CONFIG_KEY).catch(() => {});
    return null;
  }
}

export function writeConfigFile(c: AppConfig): Promise<void> {
  const text = JSON.stringify(c);
  return enqueue(async () => {
    await Storage.setItem(CONFIG_KEY, text);
  });
}

export async function readCacheFile(): Promise<CacheData> {
  try {
    const raw = await Storage.getItem(CACHE_KEY);
    if (!raw) return normalizeCache({});
    return normalizeCache(JSON.parse(raw));
  } catch {
    // Cache is only an optimisation; discard it and rebuild.
    await Storage.removeItem(CACHE_KEY).catch(() => {});
    return normalizeCache({});
  }
}

export function writeCacheFile(c: CacheData): Promise<void> {
  const text = JSON.stringify(c);
  return enqueue(async () => {
    await Storage.setItem(CACHE_KEY, text);
  }).catch(() => {
    // Failing to save cache must never break quotes.
  });
}

/** The last board snapshot (quotes), so a warm start shows data before the network answers. */
export async function readSnapshotFile(): Promise<CachedSnapshot | null> {
  try {
    const raw = await Storage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !Array.isArray(parsed.funds) || !Array.isArray(parsed.stocks)) return null;
    return {
      updatedAt: typeof parsed.updatedAt === 'number' ? parsed.updatedAt : null,
      funds: parsed.funds,
      stocks: parsed.stocks,
    };
  } catch {
    await Storage.removeItem(SNAPSHOT_KEY).catch(() => {});
    return null;
  }
}

export function writeSnapshotFile(s: CachedSnapshot): Promise<void> {
  const text = JSON.stringify(s);
  return enqueue(async () => {
    await Storage.setItem(SNAPSHOT_KEY, text);
  }).catch(() => {
    // The snapshot is only a warm-start optimisation.
  });
}

/** Initial configuration: reuse the stored one if present, otherwise the personal defaults. */
export async function loadConfig(): Promise<AppConfig> {
  const existing = await readConfigFile();
  if (existing) return normalizeConfig(existing);
  const preset = defaultConfig();
  const normalized = normalizeConfig(preset);
  await writeConfigFile(normalized).catch(() => {});
  return normalized;
}
