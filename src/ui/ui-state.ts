// UI-only signals: which overlay is showing and the selected watchlist tab.
import { signal } from 'nsh';
import type { FundView, StockView } from '../core/types';

export type Screen = 'main' | 'search' | 'settings' | 'position';
export const editing = signal<FundView | StockView | null>(null);
export type TabKey = 'funds' | 'stocks';
export type NoticeKind = 'info' | 'success' | 'error';

export const screen = signal<Screen>('main');
export const activeTab = signal<TabKey>('funds');
export const searchFor = signal<TabKey>('funds');
export const settingsNotice = signal<{ text: string; kind: NoticeKind } | null>(null);
/** Search rows whose add request is in flight (shared with result row components). */
export const searchAdding = signal<string[]>([]);

export function openSearchFor(tab: TabKey): void {
  searchFor.set(tab);
  settingsNotice.set(null);
  screen.set('search');
}

export function openSettings(): void {
  settingsNotice.set(null);
  screen.set('settings');
}

export function closeOverlay(): void {
  screen.set('main');
  editing.set(null);
  settingsNotice.set(null);
}
