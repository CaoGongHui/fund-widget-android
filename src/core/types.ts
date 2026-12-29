// Shared data shapes for the data core, the app store and the TSX views.

export interface SinaQuote {
  code: string;
  name: string;
  /** `YYYY-MM-DD hh:mm:ss` */
  time: string;
  estimate: number;
  lastNav: number;
  change: number;
}

export interface NavQuote {
  date: string;
  nav: number;
  previousNav?: number;
  growth: number | null;
}

export interface Quote {
  price: number;
  change: number;
  changeAmt: number | null;
  name: string;
  date: string;
  time: string;
}

export interface EtfQuote extends Quote {
  code: string;
  /** 联接基金用目标 ETF 涨跌的估算比例；场内 ETF 自己的价格取 1。 */
  ratio?: number;
  /** 场内 ETF 用自己的场内价估算。 */
  self?: boolean;
}

export interface IndexQuote {
  change: number;
  date: string;
  time: string;
}

export interface ValuationSources {
  sina: SinaQuote | null;
  nav: NavQuote | null;
  etf: EtfQuote | null;
  index: IndexQuote | null;
}

export interface Valuation {
  kind: 'nav' | 'last' | 'etf' | 'sina' | 'index';
  value: number;
  change: number | null;
  date: string;
  time: string;
}

export interface IndexWeight {
  secid: string;
  name: string;
  weight: number;
}

export interface ProxyModel {
  indexes: IndexWeight[];
  testError: number;
  naiveError: number;
  days: number;
  lastNavDate: string;
}

export interface ProxyModelEntry {
  navDate: string;
  model: ProxyModel | null;
}

export interface FundSearchResult {
  code: string;
  name: string;
  type: string;
}

export interface StockSearchResult {
  secid: string;
  code: string;
  name: string;
  type: string;
}

export interface AppConfig {
  funds: string[];
  stocks: string[];
  positions: Record<string, number>;
  hideAmounts: boolean;
  pinned: string;
  refreshInterval: number;
  onlyRefreshInTradingHours: boolean;
  useLinkedEtf: boolean;
  etfRatio: number;
  useIndexModel: boolean;
  redUp: boolean;
  bigMoveThreshold: number;
  alwaysOnTop: boolean;
  compact: boolean;
  autoLaunch: boolean;
  theme: 'dark' | 'light';
  bounds: { x: number; y: number } | null;
  [extra: string]: unknown;
}

export interface CacheData {
  etfLinks: Record<string, string | null>;
  fundNames: Record<string, string>;
  proxyModels: Record<string, ProxyModelEntry>;
  /** Latest published NAV per fund code, kept on the device so a warm start skips the NAV requests. */
  nav?: Record<string, NavQuote>;
}

/** Last built board snapshot, persisted so the next cold start paints quotes at once. */
export interface CachedSnapshot {
  updatedAt: number | null;
  funds: FundView[];
  stocks: StockView[];
}

export interface FundView {
  code: string;
  name: string;
  known: boolean;
  ready: boolean;
  kind?: Valuation['kind'];
  selfEtf?: boolean;
  value?: number | null;
  previousNav?: number;
  change?: number | null;
  date?: string;
  time?: string;
  badge?: string;
  kindLabel?: string;
  title?: string;
}

export interface StockView {
  secid: string;
  code: string;
  market: string;
  marketOpen: boolean;
  name: string;
  ready: boolean;
  price?: number | null;
  change?: number | null;
  changeAmt?: number | null;
  date?: string;
  time?: string;
  title?: string;
}

export interface AShareStatus {
  code: string;
  label: string;
  open: boolean;
}

export interface AppSnapshot {
  loaded: boolean;
  refreshing: boolean;
  /** `onlyRefreshInTradingHours` is on and every followed market is closed: the timer sends no requests. */
  autoPaused: boolean;
  /** Weekday evening: funds still show an estimate while the official NAV is being published. */
  navWaiting: boolean;
  updatedAt: number | null;
  tickAt: number;
  refreshedAt: number;
  error: string | null;
  stockError: string | null;
  aShare: AShareStatus;
  funds: FundView[];
  stocks: StockView[];
}
