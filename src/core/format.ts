// Display formatting shared by the TSX views (pure functions, easy to unit test).

export type ChangeDirection = 'positive' | 'negative' | 'flat';

export const isNum = (value: unknown): value is number =>
  value !== null && value !== undefined && Number.isFinite(Number(value));

export function direction(change: number | null | undefined): ChangeDirection {
  if (!isNum(change)) return 'flat';
  const n = Number(change);
  if (Math.abs(n) < 0.005) return 'flat';
  return n > 0 ? 'positive' : 'negative';
}

/** fin-ui accepts percentage points, not a formatted string. */
export function displayPercent(change: number | null | undefined): number | undefined {
  if (!isNum(change)) return undefined;
  return direction(change) === 'flat' ? 0 : Number(Number(change).toFixed(2));
}

export function formatPercent(change: number | null | undefined): string {
  const value = displayPercent(change);
  if (value === undefined) return '--';
  return `${value > 0 ? '+' : ''}${value.toFixed(2)}%`;
}

export function formatNumber(value: number | null | undefined, digits: number): string {
  return isNum(value) ? Number(value).toFixed(digits) : '--';
}

/** Keep at least 2 decimals, preserve a third/fourth decimal when the quote carries one. */
export function formatPrice(value: number | null | undefined): string {
  if (!isNum(value)) return '--';
  const n = Number(value);
  const s = String(n);
  const decimals = s.includes('e') || s.includes('E') ? 4 : (s.split('.')[1] || '').length;
  return n.toFixed(Math.min(4, Math.max(2, decimals)));
}

export function isBigMove(change: number | null | undefined, threshold = 2): boolean {
  if (!isNum(change) || direction(change) === 'flat') return false;
  return Math.abs(Number(change)) >= Number(threshold ?? 2);
}

/** Beijing time (UTC+8, no DST) independent of the system timezone. */
export function formatBJT(ms: number | null | undefined, withSeconds = true): string {
  if (!isNum(ms)) return '--:--:--';
  const d = new Date(Number(ms) + 8 * 3600 * 1000);
  const iso = d.toISOString();
  return withSeconds ? iso.slice(11, 19) : iso.slice(11, 16);
}

export function shortName(name: string, max = 12): string {
  const s = String(name || '');
  return s.length > max ? `${s.slice(0, max)}…` : s;
}
