// Valuation selection rules ported unchanged from the VS Code extension.
import type { Valuation, ValuationSources } from './types';

/**
 * Pick what a fund should display right now.
 * Latest date wins; on the same date official NAV beats any estimate.
 * Among estimates: linked ETF > Sina holdings estimate > fitted index model.
 */
export function pickValuation(sources: Partial<ValuationSources>, etfRatio = 0.95): Valuation | null {
  const { sina = null, nav = null, etf = null, index = null } = sources;
  const navDate = nav?.date || '';
  const base = nav ? nav.nav : sina?.lastNav;

  const estimates: Valuation[] = [];
  if (etf && base) {
    const change = etf.change * (etf.ratio ?? etfRatio);
    estimates.push({ kind: 'etf', change, value: base * (1 + change / 100), date: etf.date, time: etf.time });
  }
  if (sina) {
    estimates.push({
      kind: 'sina',
      change: sina.change,
      value: sina.estimate,
      date: sina.time.slice(0, 10),
      time: sina.time.slice(11),
    });
  }
  if (index && base) {
    estimates.push({
      kind: 'index',
      change: index.change,
      value: base * (1 + index.change / 100),
      date: index.date,
      time: index.time,
    });
  }

  // Latest date first; on the same date the array order above is the priority.
  let est: Valuation | null = null;
  for (const e of estimates) if (!est || e.date > est.date) est = e;

  if (nav && (!est || navDate >= est.date)) {
    return {
      kind: est && est.date === navDate ? 'nav' : 'last',
      value: nav.nav,
      change: nav.growth,
      date: navDate,
      time: '',
    };
  }
  return est;
}
