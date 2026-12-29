import { effect, signal, Storage } from 'nsh';
import { sampleSeries, type Series } from '../core/board';
import { minuteId, readHistory, selectTrend, validHistory, type History, type TrendQuote, type Trend } from '../core/trends';
import { cache, snapshot } from './state';

const KEY = 'fundwidget.android.trends.v1';
const history = new Map<string, History>();
const samples = new Map<string, Series>();
const attempted = new Map<string, number>();
const revision = signal(0);
let version = 0;
const keyOf = (q: TrendQuote) => 'secid' in q ? q.secid : q.code;
const sourceOf = (q: TrendQuote) => minuteId(q, cache().etfLinks[q.code]) ?? q.code;

export function trendFor(q: TrendQuote): Trend | undefined {
  revision();
  const sample = samples.get(keyOf(q));
  const source = q.date + ':' + ('secid' in q ? q.secid : q.kind);
  const id = minuteId(q, cache().etfLinks[q.code]);
  const nav = 'secid' in q ? undefined : history.get(q.code);
  return selectTrend(q, id ? history.get(id) : nav, sample?.source === source ? sample.values : undefined, nav);
}

async function fetchSeries(id: string) {
  const intraday = id.includes('.');
  const url = intraday
    ? `https://push2his.eastmoney.com/api/qt/stock/trends2/get?secid=${encodeURIComponent(id)}&fields1=f1,f2,f3,f4,f5,f6,f7,f8&fields2=f51,f52,f53,f54,f55,f56,f57,f58&ndays=1&iscr=0&iscca=0`
    : `https://api.fund.eastmoney.com/f10/lsjz?fundCode=${encodeURIComponent(id)}&pageIndex=1&pageSize=20`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5500);
  try {
    const response = await fetch(url, { signal: controller.signal, headers: {
      Referer: intraday ? 'https://quote.eastmoney.com/' : 'https://fundf10.eastmoney.com/', 'User-Agent': 'Mozilla/5.0',
    } });
    if (!response.ok) return;
    const json = await response.json() as { data?: { trends?: unknown }; Data?: { LSJZList?: unknown } };
    return readHistory(intraday ? json.data?.trends : json.Data?.LSJZList, intraday);
  } catch {
    // Charts are optional. A missing endpoint must not invalidate a quote.
    return;
  } finally {
    clearTimeout(timeout);
  }
}

async function restore() {
  try {
    const data = JSON.parse((await Storage.getItem(KEY)) || '{}');
    for (const [id, h] of Object.entries(data.history ?? {})) if (validHistory(h)) history.set(id, h);
    for (const [id, s] of Object.entries<Series>(data.samples ?? {})) {
      if (typeof s?.source !== 'string' || typeof s.time !== 'string' || !Array.isArray(s.values)) continue;
      if (s.values.length <= 30 && s.values.every(v => Number.isFinite(v) && v > 0)) samples.set(id, s);
    }
    revision.set(++version);
  } catch { /* discard a corrupt optional cache */ }
}

// A single three-worker queue, even when the user repeatedly refreshes. The
// market service owns the clock: a paused market never starts another batch.
const queue = new Set<string>();
let wanted = new Set<string>();
let draining = false;
async function drain() {
  if (draining) return;
  draining = true;
  try {
    while (queue.size) {
      const ids = [...queue].slice(0, 3);
      for (const id of ids) queue.delete(id);
      await Promise.all(ids.map(async id => {
        const h = await fetchSeries(id);
        if (!h || !wanted.has(id) || h.date < (history.get(id)?.date ?? '')) return;
        history.set(id, h);
        revision.set(++version);
      }));
    }
  } finally {
    draining = false;
  }
  const raw = JSON.stringify({ history: Object.fromEntries(history), samples: Object.fromEntries(samples) });
  await Storage.setItem(KEY, raw).catch(() => {});
}

export function startTrends() {
  const restored = restore();
  let updating = false;
  effect(() => {
    const snap = snapshot();
    if (snap.refreshing) { updating = true; return; }
    if (!updating || !snap.loaded) return;
    updating = false;
    void restored.then(() => {
      const quotes = [...snap.funds, ...snap.stocks];
      const current = new Set(quotes.map(keyOf));
      wanted = new Set([...current, ...quotes.map(sourceOf)]);
      for (const key of samples.keys()) if (!current.has(key)) samples.delete(key);
      for (const map of [history, attempted, queue]) for (const id of map.keys()) if (!wanted.has(id)) map.delete(id);
      const now = Date.now();
      let dirty = false;
      const request = (id: string) => {
        if (now - (attempted.get(id) ?? -Infinity) < (id.includes('.') ? 60000 : 900000)) return;
        attempted.set(id, now);
        queue.add(id);
      };
      for (const q of quotes) {
        if (!q.ready) continue;
        const key = keyOf(q);
        const prior = samples.get(key);
        const next = sampleSeries(prior, q);
        if (next && next !== prior) { samples.set(key, next); dirty = true; }
        const id = sourceOf(q);
        const intraday = id.includes('.');
        const open = 'secid' in q ? q.marketOpen : snap.aShare.open;
        if (intraday && (open || !attempted.has(id) || history.get(id)?.date !== q.date)) request(id);
        if (!('secid' in q) && (!intraday || !history.has(id)) && (!q.date || history.get(q.code)?.date !== q.date)) request(q.code);
      }
      if (dirty) revision.set(++version);
      if (dirty || queue.size) void drain();
    });
  });
}
