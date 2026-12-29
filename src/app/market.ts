// Market service on nsh's native runtime. The data and valuation rules are ported
// from the original extension; this class owns polling, caching and snapshot updates.
import * as api from '../core/fundApi';
import { CANDIDATE_INDEXES, applyProxyModel, fitProxyModel } from '../core/proxyModel';
import { pickValuation } from '../core/valuation';
import { isMarketOpen, marketLabel } from '../core/markets';
import { NAV_POLL_MS, aShareStatus, expectedNavDate, isNavWindow, isTradingTime } from '../core/time';
import type {
  AppConfig,
  AppSnapshot,
  CachedSnapshot,
  CacheData,
  EtfQuote,
  FundView,
  IndexQuote,
  NavQuote,
  ProxyModelEntry,
  Quote,
  SinaQuote,
  StockView,
  Valuation,
  ValuationSources,
} from '../core/types';
import { cache as cacheSignal, config as configSignal, snapshot } from './state';
import { writeCacheFile, writeSnapshotFile } from './storage';

export const KIND_TEXT: Record<string, string> = {
  nav: '净值已公布',
  last: '上一交易日净值',
  etf: '按联接 ETF 实时涨跌估算',
  etfSelf: '按场内实时价格估算',
  sina: '按季报持仓估算',
  index: '按指数拟合估算',
};

export function badge(v: Valuation): string {
  if (v.kind === 'nav' || v.kind === 'last') return `净 ${v.date.slice(5)}`;
  if (v.kind === 'index') return `指数估 ${v.time.slice(0, 5)}`;
  return `估 ${v.time.slice(0, 5)}`;
}

export function errorText(err: unknown): string {
  if (!err) return '未知错误';
  const e = err as { name?: string; message?: string };
  if (e.name === 'AbortError') return '请求超时';
  return e.message || String(err);
}

function fixSignedZero(n: number): number {
  return Object.is(n, -0) ? 0 : n;
}

export class MarketService {
  private sina = new Map<string, SinaQuote | null>();
  private nav = new Map<string, NavQuote>();
  private etfQuotes = new Map<string, EtfQuote>();
  private indexQuotes = new Map<string, IndexQuote>();
  private stockQuotes = new Map<string, Quote>();
  private cache: CacheData;
  private cachedFunds = new Map<string, FundView>();
  private cachedStocks = new Map<string, StockView>();
  private etfLinks: Record<string, string | null>;
  private names: Record<string, string>;
  private models: Record<string, ProxyModelEntry>;

  loaded = false;
  refreshing = false;
  lastError: string | null = null;
  stockError: string | null = null;
  lastUpdatedAt: number | null = null;
  lastNavFetch = 0;
  lastTickAt = Date.now();

  private inFlight = false;
  private queued: Array<() => Promise<void> | void> | null = null;
  private drainPromise: Promise<void> | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private indexHistory: Record<string, Record<string, number>> | null = null;
  private indexHistoryAt = 0;

  constructor(initialCache: CacheData, cachedSnapshot?: CachedSnapshot | null) {
    this.cache = initialCache;
    this.etfLinks = {};
    for (const [code, target] of Object.entries(initialCache.etfLinks || {})) {
      // On-exchange funds have no target ETF; old bad links are never trusted.
      if (!api.isExchangeListed(code)) this.etfLinks[code] = target;
    }
    this.names = { ...(initialCache.fundNames || {}) };
    this.models = { ...(initialCache.proxyModels || {}) };
    for (const [code, quote] of Object.entries(initialCache.nav || {})) this.nav.set(code, quote);
    if (cachedSnapshot) {
      for (const f of cachedSnapshot.funds || []) if (f && f.ready && typeof f.code === 'string') this.cachedFunds.set(f.code, f);
      for (const st of cachedSnapshot.stocks || []) if (st && st.ready && typeof st.secid === 'string') this.cachedStocks.set(st.secid, st);
      this.loaded = this.cachedFunds.size > 0 || this.cachedStocks.size > 0;
      this.lastUpdatedAt = cachedSnapshot.updatedAt ?? null;
    }
    this.persistCacheNow();
  }

  private cfg(): AppConfig {
    return configSignal();
  }

  private pushTimer(timer: ReturnType<typeof setInterval> | null): void {
    this.timer = timer;
  }

  getFunds(): string[] {
    return [...new Set((this.cfg().funds || []).filter((c) => /^\d{6}$/.test(c)))];
  }

  getStocks(): string[] {
    return [...new Set((this.cfg().stocks || []).filter((s) => /^\d+\.[A-Za-z0-9.]+$/.test(s)))];
  }

  private persistCacheNow(): void {
    const nav: Record<string, NavQuote> = {};
    for (const [code, quote] of this.nav) nav[code] = quote;
    const next: CacheData = { etfLinks: { ...this.etfLinks }, fundNames: { ...this.names }, proxyModels: { ...this.models }, nav };
    this.cache = next;
    cacheSignal.set(next);
    void writeCacheFile(next);
  }

  notify(): void {
    this.emitSnapshot();
  }

  /** Remember a name from search/add before quotes arrive (for funds without estimates). */
  rememberFundName(code: string, name: string): void {
    if (!name) return;
    this.names[code] = name.slice(0, 80);
    this.persistCacheNow();
  }

  private emitSnapshot(): void {
    snapshot.set(this.buildSnapshot());
  }

  // ───────────────────────── refreshers (ported logic) ─────────────────────────

  private async resolveEtfLinks(codes: string[]): Promise<void> {
    const unknown = codes.filter((c) => !(c in this.etfLinks));
    if (unknown.length === 0) return;
    const results = await Promise.allSettled(unknown.map((c) => api.findLinkedEtf(c)));
    let changed = false;
    results.forEach((r, i) => {
      if (r.status === 'fulfilled') {
        this.etfLinks[unknown[i]] = r.value;
        changed = true;
      }
    });
    if (changed) this.persistCacheNow();
  }

  private async refreshQuotes(): Promise<void> {
    const codes = this.getFunds();
    await this.resolveEtfLinks(codes).catch(() => {});
    const etfCodes = [...new Set([...codes.map((c) => this.etfLinks[c]), ...codes.filter((c) => api.isEtf(c))].filter(Boolean))] as string[];
    const [sina, etf] = await Promise.allSettled([api.fetchEstimates(codes), api.fetchEtfQuotes(etfCodes)]);
    if (etf.status === 'fulfilled') {
      const next = new Map<string, EtfQuote>();
      for (const [code, q] of etf.value) next.set(code, { ...q, code });
      this.etfQuotes = next;
    }
    if (sina.status === 'rejected') throw sina.reason;
    this.sina = sina.value;
    let namesChanged = false;
    for (const [code, d] of this.sina) {
      if (d && d.name && this.names[code] !== d.name) {
        this.names[code] = d.name;
        namesChanged = true;
      }
    }
    const missing = codes.filter((c) => !this.names[c]);
    if (missing.length) {
      const extra = await api.fetchFundNames(missing).catch(() => ({}) as Record<string, string>);
      if (extra && Object.keys(extra).length) {
        Object.assign(this.names, extra);
        namesChanged = true;
      }
    }
    if (namesChanged) this.persistCacheNow();
    await this.refreshIndexQuotes();
  }

  private async refreshIndexQuotes(): Promise<void> {
    const secids = [...new Set(this.getFunds().flatMap((c) => this.models[c]?.model?.indexes?.map((i) => i.secid) || []))];
    if (secids.length) {
      try {
        const quotes = await api.fetchQuotes(secids);
        const next = new Map<string, IndexQuote>();
        for (const [secid, q] of quotes) next.set(secid, { change: q.change, date: q.date, time: q.time });
        this.indexQuotes = next;
      } catch {
        // keep previous index quotes
      }
    }
  }

  private async getIndexHistory(): Promise<Record<string, Record<string, number>>> {
    if (this.indexHistory && Date.now() - this.indexHistoryAt < 12 * 3600 * 1000) return this.indexHistory;
    const secids = Object.keys(CANDIDATE_INDEXES);
    const all = await Promise.all(secids.map((s) => api.fetchDailyChanges(s)));
    this.indexHistory = Object.fromEntries(secids.map((s, i) => [s, all[i]]));
    this.indexHistoryAt = Date.now();
    return this.indexHistory;
  }

  private async updateProxyModels(): Promise<void> {
    if (!this.cfg().useIndexModel) return;
    const need = this.getFunds().filter((c) => {
      const nav = this.nav.get(c);
      return nav && !this.etfLinks[c] && this.sina.get(c) == null && this.models[c]?.navDate !== nav.date;
    });
    if (need.length === 0) return;
    let history: Record<string, Record<string, number>>;
    try {
      history = await this.getIndexHistory();
    } catch {
      return; // try again on the next NAV refresh
    }
    let changed = false;
    for (const c of need) {
      try {
        const navHist = await api.fetchNavHistory(c);
        this.models[c] = { navDate: this.nav.get(c)!.date, model: fitProxyModel(navHist, history) };
        changed = true;
      } catch {
        // try again on the next NAV refresh
      }
    }
    if (changed) {
      this.persistCacheNow();
      await this.refreshIndexQuotes();
    }
  }

  private async refreshNav(): Promise<void> {
    const codes = this.getFunds();
    const results = await Promise.allSettled(codes.map((c) => api.fetchLatestNav(c)));
    let changed = false;
    results.forEach((r, i) => {
      if (r.status === 'fulfilled' && r.value) {
        const prev = this.nav.get(codes[i]);
        const next = r.value;
        if (!prev || prev.date !== next.date || prev.nav !== next.nav || prev.growth !== next.growth) changed = true;
        this.nav.set(codes[i], next);
      }
    });
    this.lastNavFetch = Date.now();
    if (changed) this.persistCacheNow();
  }

  /** Whether any fund's cached official NAV is behind the latest trading day's expected NAV. */
  private navStale(now: Date): boolean {
    const codes = this.getFunds();
    if (codes.length === 0) return false;
    const expected = expectedNavDate(now);
    return codes.some((c) => {
      const n = this.nav.get(c);
      return !n || n.date < expected;
    });
  }

  private async refreshStockQuotes(force: boolean, now: Date = new Date()): Promise<void> {
    this.stockError = null;
    try {
      const all = this.getStocks();
      const secids = force || !this.cfg().onlyRefreshInTradingHours ? all : all.filter((s) => isMarketOpen(s, now));
      if (secids.length === 0) return;
      for (const [secid, q] of await api.fetchQuotes(secids)) this.stockQuotes.set(secid, q);
    } catch (err) {
      this.stockError = errorText(err);
    }
  }

  private async refreshNavAndModels(): Promise<void> {
    await this.refreshNav();
    await this.updateProxyModels().catch(() => {});
  }

  refreshAll(): Promise<void> {
    // Coalesce: a pull or button press during a running refresh waits for it
    // instead of queueing a second full round of requests right after.
    if (this.inFlight) return this.drainPromise || Promise.resolve();
    return this.run([() => this.refreshAllBatch()]);
  }

  private async refreshAllBatch(): Promise<void> {
    const now = new Date();
    // allSettled waits for every source before deciding whether to report an error,
    // so a fund endpoint failure never leaves stock data half-written. The NAV
    // requests are skipped when the cached official NAV is already current.
    const work: Array<Promise<unknown>> = [this.refreshQuotes(), this.refreshStockQuotes(true, now)];
    if (this.navStale(now)) work.push(this.refreshNav());
    const results = await Promise.allSettled(work);
    const failed = results.find((r): r is PromiseRejectedResult => r.status === 'rejected');
    await this.updateProxyModels().catch(() => {});
    if (failed) throw failed.reason;
  }

  private run(tasks: Array<() => Promise<void> | void>): Promise<void> {
    if (this.inFlight) return this.drainPromise || Promise.resolve();
    const promise = this.drain(tasks).finally(() => {
      this.inFlight = false;
      this.drainPromise = null;
    });
    this.drainPromise = promise;
    return promise;
  }

  private async drain(tasks: Array<() => Promise<void> | void>): Promise<void> {
    this.inFlight = true;
    this.refreshing = true;
    this.emitSnapshot();
    try {
      try {
        await Promise.all(tasks.map((t) => t()));
        this.lastError = null;
      } catch (err) {
        this.lastError = errorText(err);
      }
      this.loaded = true;
      this.lastUpdatedAt = Date.now();
      this.emitSnapshot();
    } finally {
      this.refreshing = false;
      const snap = this.buildSnapshot();
      snapshot.set(snap);
      this.persistSnapshot(snap);
    }
  }

  /** Keep the computed rows for a warm start; only ready rows are worth keeping. */
  private persistSnapshot(snap: AppSnapshot): void {
    if (!snap.loaded) return;
    const funds = snap.funds.filter((f) => f.ready);
    const stocks = snap.stocks.filter((s) => s.ready);
    if (funds.length === 0 && stocks.length === 0) return;
    void writeSnapshotFile({ updatedAt: snap.updatedAt, funds, stocks });
  }

  waitingForNav(): boolean {
    return this.getFunds().some((c) => {
      const k = this.valuation(c)?.kind;
      return k === 'etf' || k === 'sina' || k === 'index';
    });
  }

  tick(now: Date = new Date()): Promise<void> {
    if (this.inFlight) return this.drainPromise || Promise.resolve();
    const tasks: Array<() => Promise<void> | void> = [];
    const allDay = !this.cfg().onlyRefreshInTradingHours;
    const fundsTrading = allDay || isTradingTime(now);
    const stocksOpen = allDay || this.getStocks().some((s) => isMarketOpen(s, now));
    if (fundsTrading) tasks.push(() => this.refreshQuotes());
    if (stocksOpen) tasks.push(() => this.refreshStockQuotes(false, now));
    if (isNavWindow(now) && this.waitingForNav() && Date.now() - this.lastNavFetch >= NAV_POLL_MS) {
      tasks.push(() => this.refreshNavAndModels());
    }
    if (tasks.length) {
      // Only a tick that really goes to the network restarts the countdown.
      this.lastTickAt = now.getTime();
      return this.run(tasks);
    }
    // Idle (closed, lunch break or weekend): no requests, only refresh the
    // status line (the footer shows that auto refresh is paused).
    this.emitSnapshot();
    return Promise.resolve();
  }

  start(): void {
    this.restartTimer();
  }

  restartTimer(): void {
    if (this.timer !== null) clearInterval(this.timer);
    const sec = Math.max(5, Number(this.cfg().refreshInterval) || 30);
    const timer = setInterval(() => {
      this.tick().catch(() => {});
    }, sec * 1000);
    this.pushTimer(timer);
  }

  stop(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.pushTimer(null);
  }

  // ───────────────────────── presentation snapshot ─────────────────────────

  sources(code: string): ValuationSources {
    const linked = this.etfLinks[code];
    const self = !linked && api.isEtf(code);
    const etfCode = linked || (self ? code : null);
    const quote = etfCode ? this.etfQuotes.get(etfCode) : undefined;
    return {
      sina: this.sina.get(code) || null,
      nav: this.nav.get(code) || null,
      etf: quote ? { ...quote, code: etfCode as string, ...(self ? { ratio: 1, self: true } : {}) } : null,
      index: this.models[code]?.model ? applyProxyModel(this.models[code].model!, this.indexQuotes) : null,
    };
  }

  private valuationFor(code: string, src: ValuationSources): Valuation | null {
    const ratio = this.cfg().useLinkedEtf !== false ? this.cfg().etfRatio ?? 0.95 : null;
    if (ratio === null) src.etf = null;
    if (!this.cfg().useIndexModel) src.index = null;
    return pickValuation(src, ratio ?? 0.95);
  }

  valuation(code: string): Valuation | null {
    return this.valuationFor(code, this.sources(code));
  }

  name(code: string): string {
    return this.sina.get(code)?.name || this.names[code] || '';
  }

  buildSnapshot(now: Date = new Date()): AppSnapshot {
    const funds: FundView[] = this.getFunds().map((code) => {
      const known = this.name(code);
      const name = known || code;
      const src = this.sources(code);
      const v = this.valuationFor(code, src);
      if (!v) {
        // Until live data arrives (or when a source fails), show the last known quote.
        const cached = this.cachedFunds.get(code);
        return cached ? cached : { code, name, known: Boolean(known), ready: false };
      }
      const selfEtf = v.kind === 'etf' && Boolean(src.etf?.self);
      // Use the same base as pickValuation; a published NAV must never be
      // compared with itself after it replaces the intraday estimate.
      const previousNav = v.kind === 'nav' || v.kind === 'last'
        ? src.nav?.previousNav ?? (src.sina?.time.slice(0, 10) === v.date ? src.sina.lastNav : undefined)
        : v.kind === 'sina' ? src.sina?.lastNav : src.nav?.nav ?? src.sina?.lastNav;
      const kindLabel = KIND_TEXT[selfEtf ? 'etfSelf' : v.kind] || '';
      const valueText = Number.isFinite(v.value) ? v.value.toFixed(4) : '--';
      const timeText = `${v.date || ''} ${v.time || ''}`.trim();
      return {
        code,
        name,
        known: Boolean(known),
        ready: true,
        kind: v.kind,
        selfEtf,
        previousNav,
        value: Number.isFinite(v.value) ? fixSignedZero(v.value) : null,
        change: v.change === null || v.change === undefined || !Number.isFinite(v.change) ? null : fixSignedZero(v.change),
        date: v.date || '',
        time: v.time || '',
        badge: badge(v),
        kindLabel,
        title: `${name} (${code})\n${kindLabel}${timeText ? `\n${timeText}` : ''}\n${v.kind === 'nav' || v.kind === 'last' ? '单位净值' : '估算净值'} ${valueText}`,
      };
    });

    const stocks: StockView[] = this.getStocks().map((secid) => {
      const q = this.stockQuotes.get(secid);
      const code = secid.slice(secid.indexOf('.') + 1);
      const market = marketLabel(secid);
      const marketOpen = isMarketOpen(secid, now);
      if (!q) {
        const cached = this.cachedStocks.get(secid);
        return cached ? { ...cached, market, marketOpen } : { secid, code, market, marketOpen, name: code, ready: false };
      }
      const name = q.name || code;
      const change = q.change === null || q.change === undefined || !Number.isFinite(q.change) ? null : fixSignedZero(q.change);
      const changeAmt = q.changeAmt === null || q.changeAmt === undefined || !Number.isFinite(q.changeAmt) ? null : fixSignedZero(q.changeAmt);
      const fmtChange = change === null ? '--' : `${change > 0 ? '+' : ''}${change.toFixed(2)}%`;
      const fmtAmt = changeAmt === null ? '--' : `${changeAmt > 0 ? '+' : ''}${changeAmt.toFixed(2)}`;
      return {
        secid,
        code,
        market,
        marketOpen,
        name,
        ready: true,
        price: Number.isFinite(q.price) ? q.price : null,
        change,
        changeAmt,
        date: q.date || '',
        time: q.time || '',
        title: `${name} (${secid})\n现价 ${q.price}\n涨跌额 ${fmtAmt}\n涨跌幅 ${fmtChange}\n行情时间 ${q.date} ${q.time}`,
      };
    });

    const allDay = !this.cfg().onlyRefreshInTradingHours;
    const stocksOpen = this.getStocks().some((s) => isMarketOpen(s, now));
    const navWaiting = isNavWindow(now) && this.getFunds().length > 0 && this.waitingForNav();
    const autoPaused = !allDay && !isTradingTime(now) && !stocksOpen;
    return {
      loaded: this.loaded,
      refreshing: this.refreshing,
      autoPaused,
      navWaiting,
      updatedAt: this.lastUpdatedAt,
      tickAt: this.lastTickAt,
      refreshedAt: now.getTime(),
      error: this.lastError,
      stockError: this.stockError,
      aShare: aShareStatus(now),
      funds,
      stocks,
    };
  }
}

let instance: MarketService | null = null;

export function initMarket(cacheData: CacheData, cachedSnapshot?: CachedSnapshot | null): MarketService {
  if (instance) instance.stop();
  instance = new MarketService(cacheData, cachedSnapshot);
  snapshot.set(instance.buildSnapshot());
  return instance;
}

export function getMarket(): MarketService {
  if (!instance) throw new Error('MarketService 尚未初始化');
  return instance;
}
