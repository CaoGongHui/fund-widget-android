import { FUND_RE, STOCK_RE } from './config';

export interface DetailOption { key: string; label: string; url: string }

function snowballCode(secid: string) {
  const market = secid.split('.')[0];
  const code = secid.slice(market.length + 1);
  if (market === '116' && /^\d{1,5}$/.test(code)) return code.padStart(5, '0');
  if (['105', '106', '107'].includes(market) && /^[A-Za-z][A-Za-z0-9.]*$/.test(code)) return code.toUpperCase();
  if (!/^\d{6}$/.test(code)) return;
  if (market === '1') return 'SH' + code;
  if (market === '0') return (/^[48]|^92/.test(code) ? 'BJ' : 'SZ') + code;
}

export function detailOptions(kind: 'fund' | 'stock', id: string): DetailOption[] {
  if (kind === 'fund') {
    if (!FUND_RE.test(id)) return [];
    return [
      { key: 'eastmoney', label: '天天基金', url: `https://fund.eastmoney.com/${id}.html` },
      { key: 'ths', label: '同花顺爱基金', url: `https://fund.10jqka.com.cn/${id}/` },
      { key: 'nav', label: '历史净值 · 天天基金', url: `https://fundf10.eastmoney.com/jjjz_${id}.html` },
    ];
  }
  if (!STOCK_RE.test(id)) return [];
  const options = [{ key: 'eastmoney', label: '东方财富', url: `https://quote.eastmoney.com/unify/r/${id}` }];
  const code = snowballCode(id);
  if (code) options.push({ key: 'xueqiu', label: '雪球', url: `https://xueqiu.com/S/${code}` });
  return options;
}
