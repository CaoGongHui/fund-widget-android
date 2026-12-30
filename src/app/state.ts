// Reactive app state. The data core lives outside components; UI only reads signals.
import { signal } from 'nsh';
import { toast } from 'nsh-ui';
import type { AppConfig, AppSnapshot, CacheData } from '../core/types';
import { defaultConfig, emptyCache } from '../core/config';
import { aShareStatus } from '../core/time';

export type ToastKind = 'info' | 'error' | 'success';

/** The long-press action sheet for one watchlist row. */
export interface RowMenuTarget {
  details?: boolean;
  kind: 'fund' | 'stock';
  id: string;
  name: string;
}

export const config = signal<AppConfig>(defaultConfig());
export const configLoaded = signal(false);
export const cache = signal<CacheData>(emptyCache());
export const snapshot = signal<AppSnapshot>({
  loaded: false,
  refreshing: false,
  autoPaused: false,
  navWaiting: false,
  updatedAt: null,
  tickAt: Date.now(),
  refreshedAt: Date.now(),
  error: null,
  stockError: null,
  aShare: aShareStatus(),
  funds: [],
  stocks: [],
});

/** A one-second clock for the header clock and footer countdown. */
export const clock = signal(Date.now());
export const rowMenu = signal<RowMenuTarget | null>(null);
/** Whether a user-initiated refresh is running (drives the pull-to-refresh spinner). */
export const userRefreshing = signal(false);

export function showToast(message: string, kind: ToastKind = 'info', duration = 2400): void {
  void toast(message, { id: 'feedback', testID: 'toast', kind, duration });
}
