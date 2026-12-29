// Data-source calls ported from the original VS Code extension, now on nsh's native fetch.
// Sina and Tencent quote endpoints are GBK-encoded and decoded with our bundled table.
import { decodeGBK } from './gbk';
import type {
  FundSearchResult,
  NavQuote,
  Quote,
  SinaQuote,
  StockSearchResult,
} from './types';

const SINA_URL = 'https://hq.sinajs.cn/list=';
const SEARCH_URL = 'https://fundsuggest.eastmoney.com/FundSearch/api/FundSearchAPI.ashx?m=1&key=';
const TIMEOUT_MS = 8000;
const EM_REFERER = { Referer: 'https://fundf10.eastmoney.com/', 'User-Agent': 'Mozilla/5.0' };

async function fetchWithTimeout(url: string, headers: Record<string, string> = {}, timeoutMs = TIMEOUT_MS): Promise<Response> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res;
  } finally {
    clearTimeout(timer);
  }
}

/** Parse Sina's `var hq_str_fu_005827="名称,估值时间,..."` text. */
export function parseSina(text: string): Map<string, SinaQuote | null> {
  const result = new Map<string, SinaQuote | null>();
  const re = /hq_str_fu_(\d{6})="([^"]*)"/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text)) !== null) {
    const code = m[1];
    const body = m[2];
    if (!body) {
      result.set(code, null);
      continue;
    }
    const f = body.split(',');
    result.set(code, {
      code,
      name: f[0],
      time: `${f[7]} ${f[1]}`,
      estimate: Number(f[2]),
      lastNav: Number(f[3]),
      change: Number(f[6]),
    });
  }
  return result;
}

/** Batch fetch intraday fund estimates. Missing/invalid codes map to null. */
export async function fetchEstimates(codes: string[]): Promise<Map<string, SinaQuote | null>> {
  if (codes.length === 0) return new Map();
  const url = SINA_URL + codes.map((c) => `fu_${c}`).join(',');
  const res = await fetchWithTimeout(url, { Referer: 'https://finance.sina.com.cn/' });
  const text = decodeGBK(await res.arrayBuffer());
  return parseSina(text);
}

/** Latest published unit NAV (fund companies publish in the evening). */
export async function fetchLatestNav(code: string): Promise<NavQuote | null> {
  const url = `https://api.fund.eastmoney.com/f10/lsjz?fundCode=${code}&pageIndex=1&pageSize=2`;
  const json: any = await (await fetchWithTimeout(url, EM_REFERER)).json();
  const row = json?.Data?.LSJZList?.[0];
  if (!row || !row.DWJZ) return null;
  const prior = json?.Data?.LSJZList?.[1];
  const previousNav = Number(prior?.DWJZ);
  return {
    date: row.FSRQ,
    nav: Number(row.DWJZ),
    previousNav: prior?.FSRQ < row.FSRQ && Number.isFinite(previousNav) && previousNav > 0 ? previousNav : undefined,
    growth: row.JZZZL === '' || row.JZZZL === undefined || row.JZZZL === null ? null : Number(row.JZZZL),
  };
}

// 6-digit on-exchange code → Eastmoney secid (1=Shanghai, 0=Shenzhen)
function etfSecid(code: string): string {
  return (/^[56]/.test(code) ? '1.' : '0.') + code;
}

/**
 * On-exchange listed funds: Shanghai 5xxxxx (except 519) and Shenzhen 15xxxx/16xxxx.
 * 519 funds are open-ended OTC funds without an exchange price.
 */
export function isExchangeListed(code: string): boolean {
  return /^5(?!19)\d{5}$/.test(code) || /^1[56]\d{4}$/.test(code);
}

/**
 * On-exchange ETFs: Shanghai 510-518/52x/53x/56x/58x, Shenzhen 159xxx.
 * LOFs (16xxxx) carry premiums and are not treated as ETFs.
 */
export function isEtf(code: string): boolean {
  return /^(?:(?:51[0-8]|52\d|53\d|56\d|58\d)\d{3}|159\d{3})$/.test(code);
}

/** Target on-exchange ETF of a feeder fund; null for non-feeders / listed funds. */
export async function findLinkedEtf(code: string): Promise<string | null> {
  if (isExchangeListed(code)) return null;
  const html = await (await fetchWithTimeout(`https://fund.eastmoney.com/${code}.html`, EM_REFERER)).text();
  const m = html.match(/fund\.eastmoney\.com\/(\d{6})\.html">查看相关ETF/);
  return m ? m[1] : null;
}

export function bjDate(ms: number): string {
  return new Date(ms + 8 * 3600 * 1000).toISOString().slice(0, 10);
}

/** Live A-share ETF quotes. */
export async function fetchEtfQuotes(etfCodes: string[]): Promise<Map<string, Quote>> {
  const bySecid = await fetchQuotes(etfCodes.map(etfSecid));
  const result = new Map<string, Quote>();
  etfCodes.forEach((c) => {
    const q = bySecid.get(etfSecid(c));
    if (q) result.set(c, q);
  });
  return result;
}

/** Live quotes by Eastmoney secid, keyed by secid. */
export async function fetchQuotes(secids: string[]): Promise<Map<string, Quote>> {
  const result = new Map<string, Quote>();
  if (secids.length === 0) return result;
  const url = `https://push2.eastmoney.com/api/qt/ulist.np/get?fltt=2&fields=f2,f3,f4,f12,f13,f14,f124&secids=${secids.join(',')}`;
  const json: any = await (await fetchWithTimeout(url, EM_REFERER)).json();
  for (const q of json?.data?.diff || []) {
    if (typeof q.f3 !== 'number') continue; // suspended etc. return "-"
    const ms = q.f124 * 1000;
    result.set(`${q.f13}.${q.f12}`, {
      price: q.f2,
      change: q.f3,
      changeAmt: typeof q.f4 === 'number' ? q.f4 : null,
      name: q.f14 || '',
      date: bjDate(ms),
      time: new Date(ms + 8 * 3600 * 1000).toISOString().slice(11, 19),
    });
  }
  return result;
}

const STOCK_SEARCH_URL =
  'https://searchapi.eastmoney.com/api/suggest/get?type=14&token=D43BF722C8E33BDC906FB84D85E326E8&count=10&input=';
const STOCK_CLASSES = new Set(['AStock', 'HK', 'UsStock']);

/** Search A-shares, HK and US stocks (also on-exchange funds) by code, name or pinyin initials. */
export async function searchStocks(keyword: string): Promise<StockSearchResult[]> {
  const url = STOCK_SEARCH_URL + encodeURIComponent(keyword);
  const json: any = await (
    await fetchWithTimeout(url, { Referer: 'https://quote.eastmoney.com/', 'User-Agent': 'Mozilla/5.0' })
  ).json();
  return (json?.QuotationCodeTable?.Data || [])
    .filter((d: any) => STOCK_CLASSES.has(d.Classify) || (d.Classify === 'Fund' && /^[01]\./.test(d.QuoteID || '')))
    .filter((d: any) => /^\d+\.[A-Za-z0-9.]+$/.test(d.QuoteID || ''))
    .map((d: any) => ({
      secid: d.QuoteID,
      code: d.Code || String(d.QuoteID).split('.')[1],
      name: d.Name,
      type: d.SecurityTypeName || '',
    }));
}

/** Historical daily change of an index (or any secid): date → percent. */
export async function fetchDailyChanges(secid: string, days = 120): Promise<Record<string, number>> {
  const url =
    `https://push2his.eastmoney.com/api/qt/stock/kline/get?secid=${secid}&fields1=f1&fields2=f51,f59` +
    `&klt=101&fqt=1&end=20500101&lmt=${days}&ut=fa5fd1943c7b386f172d6893dbfba10b`;
  const json: any = await (await fetchWithTimeout(url, EM_REFERER)).json();
  const out: Record<string, number> = {};
  for (const line of json?.data?.klines || []) {
    const [d, p] = String(line).split(',');
    out[d] = Number(p);
  }
  return out;
}

/** Recent daily NAV changes of a fund; Eastmoney returns at most 20 rows per page. */
export async function fetchNavHistory(code: string, pages = 4): Promise<Record<string, number>> {
  const reqs = Array.from({ length: pages }, (_, i) =>
    fetchWithTimeout(`https://api.fund.eastmoney.com/f10/lsjz?fundCode=${code}&pageIndex=${i + 1}&pageSize=20`, EM_REFERER).then(
      (r) => r.json() as Promise<any>
    )
  );
  const out: Record<string, number> = {};
  for (const json of await Promise.all(reqs)) {
    for (const row of json?.Data?.LSJZList || []) {
      if (row.JZZZL !== '' && row.JZZZL !== undefined && row.JZZZL !== null) out[row.FSRQ] = Number(row.JZZZL);
    }
  }
  return out;
}

/** Fund short names (Tencent, GBK); works even without an intraday estimate. */
export async function fetchFundNames(codes: string[]): Promise<Record<string, string>> {
  const out: Record<string, string> = {};
  if (codes.length === 0) return out;
  const res = await fetchWithTimeout(`https://qt.gtimg.cn/q=${codes.map((c) => 'jj' + c).join(',')}`, {});
  const text = decodeGBK(await res.arrayBuffer());
  for (const m of text.matchAll(/v_jj(\d{6})="(\d{6})~([^~"]+)/g)) out[m[1]] = m[3];
  return out;
}

/** Search funds by code, name or pinyin initials. */
export async function searchFunds(keyword: string): Promise<FundSearchResult[]> {
  const res = await fetchWithTimeout(SEARCH_URL + encodeURIComponent(keyword), { Referer: 'https://fund.eastmoney.com/' });
  const json: any = await res.json();
  return (json.Datas || [])
    .filter((d: any) => d.CATEGORYDESC === '基金' && /^\d{6}$/.test(d.CODE))
    .map((d: any) => ({ code: d.CODE, name: d.NAME, type: d.FundBaseInfo?.FTYPE || '' }));
}
