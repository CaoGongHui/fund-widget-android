// Index-proxy fitting ported unchanged from the VS Code extension.
import type { IndexQuote, ProxyModel } from './types';

// Candidate indexes used by the fit. Eastmoney secid → display name.
export const CANDIDATE_INDEXES: Record<string, string> = {
  '1.000300': '沪深300',
  '1.000905': '中证500',
  '1.000852': '中证1000',
  '0.399006': '创业板指',
  '1.000688': '科创50',
  '1.000832': '中证转债',
  '1.000922': '中证红利',
};

/** Non-negative least squares without intercept; null when the matrix is singular. */
export function ols(X: number[][], y: number[]): number[] | null {
  const k = X[0].length;
  const A: number[][] = Array.from({ length: k }, () => Array<number>(k + 1).fill(0));
  X.forEach((x, i) => {
    for (let a = 0; a < k; a++) {
      A[a][k] += x[a] * y[i];
      for (let c = 0; c < k; c++) A[a][c] += x[a] * x[c];
    }
  });
  for (let i = 0; i < k; i++) {
    const p = A[i][i];
    if (Math.abs(p) < 1e-12) return null;
    for (let j = i; j <= k; j++) A[i][j] /= p;
    for (let r = 0; r < k; r++) {
      if (r === i) continue;
      const f = A[r][i];
      for (let j = i; j <= k; j++) A[r][j] -= f * A[i][j];
    }
  }
  return A.map((row) => row[k]);
}

const dot = (w: number[], x: number[]) => w.reduce((s, v, i) => s + v * x[i], 0);
const mae = (pred: number[], y: number[]) => pred.reduce((s, p, i) => s + Math.abs(p - y[i]), 0) / y.length;

function subsets<T>(items: T[], maxSize: number): T[][] {
  const out: T[][] = [];
  const walk = (start: number, cur: T[]) => {
    if (cur.length) out.push([...cur]);
    if (cur.length === maxSize) return;
    for (let i = start; i < items.length; i++) walk(i + 1, [...cur, items[i]]);
  };
  walk(0, []);
  return out;
}

/**
 * Fit 1–2 indexes to a fund's historical daily returns.
 * Fit on first 60%, validate on remaining 40%; choose lowest validation error.
 * Disabled when validation error is not at least 30% better than guessing zero.
 */
export function fitProxyModel(
  navChanges: Record<string, number>,
  indexChanges: Record<string, Record<string, number>>,
  { minDays = 30 }: { minDays?: number } = {}
): ProxyModel | null {
  const secids = Object.keys(indexChanges);
  const days = Object.keys(navChanges)
    .filter((d) => secids.every((s) => indexChanges[s][d] !== undefined))
    .sort();
  if (days.length < minDays) return null;

  const y = days.map((d) => navChanges[d]);
  const cut = Math.floor(days.length * 0.6);
  const yTest = y.slice(cut);
  const naive = yTest.reduce((s, v) => s + Math.abs(v), 0) / yTest.length;

  let best: { combo: string[]; err: number; X: number[][] } | null = null;
  for (const combo of subsets(secids, 2)) {
    const X = days.map((d) => combo.map((s) => indexChanges[s][d]));
    const w = ols(X.slice(0, cut), y.slice(0, cut));
    if (!w || w.some((v) => v < 0)) continue;
    const err = mae(X.slice(cut).map((x) => dot(w, x)), yTest);
    if (!best || err < best.err) best = { combo, err, X };
  }
  if (!best || best.err > naive * 0.7) return null;

  const weights = ols(best.X, y);
  if (!weights || weights.some((v) => v < 0)) return null;
  return {
    indexes: best.combo.map((secid, i) => ({ secid, name: CANDIDATE_INDEXES[secid] || secid, weight: weights[i] })),
    testError: best.err,
    naiveError: naive,
    days: days.length,
    lastNavDate: days[days.length - 1],
  };
}

/** Apply a model to live index quotes; null if any needed index quote is missing. */
export function applyProxyModel(model: ProxyModel, quotes: Map<string, QuoteLike>): IndexQuote | null {
  let change = 0;
  let date = '';
  let time = '';
  for (const { secid, weight } of model.indexes) {
    const q = quotes.get(secid);
    if (!q) return null;
    change += weight * q.change;
    if (q.date > date || (q.date === date && q.time > time)) {
      date = q.date;
      time = q.time;
    }
  }
  return { change, date, time };
}

interface QuoteLike {
  change: number;
  date: string;
  time: string;
}
