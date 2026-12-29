// Reactive app state. The data core lives outside components; UI only reads signals.
import { signal } from 'nsh';
import type { AppConfig, AppSnapshot, CacheData } from '../core/types';
import { defaultConfig, emptyCache } from '../core/config';
import { aShareStatus } from '../core/time';

export type ToastKind = 'info' | 'error' | 'success';
export interface ToastMessage {
  id: number;
  message: string;
  kind: ToastKind;
}

/** The long-press action sheet for one watchlist row. */
export interface RowMenuTarget {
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
export const toast = signal<ToastMessage | null>(null);
export const rowMenu = signal<RowMenuTarget | null>(null);
/** Whether a user-initiated refresh is running (drives the pull-to-refresh spinner). */
export const userRefreshing = signal(false);

let toastSeq = 0;
let toastTimer: ReturnType<typeof setTimeout> | null = null;

export function showToast(message: string, kind: ToastKind = 'info', duration = 2400): void {
  const id = ++toastSeq;
  toast.set({ id, message, kind });
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    if (toast()?.id === id) toast.set(null);
    toastTimer = null;
  }, duration);
}

export function clearToast(): void {
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = null;
  toast.set(null);
}
