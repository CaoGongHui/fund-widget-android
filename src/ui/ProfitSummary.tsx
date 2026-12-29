import { computed, Text, View } from 'nsh';
import { updateConfig } from '../app/actions';
import { clock, config, snapshot } from '../app/state';
import { summarize } from '../core/profit';
import { formatPercent } from '../core/format';
import { activeTab } from './ui-state';
import { IconButton } from './primitives';
import { changePalette, labelStyle, numStyle, palette } from './theme';

function amount(value: number | null, signed = false) {
  if (config().hideAmounts) return '••••••';
  if (value == null) return '--';
  const sign = Math.abs(value) < 0.005 ? '' : value < 0 ? '-' : signed ? '+' : '';
  const [whole, fraction] = Math.abs(value).toFixed(2).split('.');
  return sign + whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + fraction;
}

export function ProfitSummary() {
  const minute = computed(() => Math.floor(clock() / 60000));
  const totals = computed(() => summarize(activeTab() === 'funds' ? snapshot().funds : snapshot().stocks,
    config().positions, new Date(minute() * 60000)));
  const hidden = computed(() => config().hideAmounts);
  const title = computed(() => !totals().length || totals().some(t => t.estimated || !t.covered) ? '今日预估收益' : '今日收益');
  return (
    <View testID="profit-summary" style={{ gap: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={labelStyle(14, palette().section, 500)}>{title()}</Text>
        <IconButton testID="privacy-toggle" icon={hidden() ? 'eyeOff' : 'eye'} label={hidden() ? '显示金额' : '隐藏金额'}
          onPress={() => updateConfig({ hideAmounts: !hidden() })} size={44} iconSize={20} color={palette().gold} />
      </View>
      <If when={!totals().length}>
        <Text style={labelStyle(13, palette().muted, 400, 20)}>长按自选项，按金额或{activeTab() === 'funds' ? '份额' : '股数'}录入持仓</Text>
      </If>
      <Each of={totals()} key={(t) => t.currency}>{(t) => (
        <View style={{ gap: 3, marginBottom: 5 }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
            <Text style={labelStyle(13, palette().section, 600)}>{t().currency}</Text>
            <Text testID={`profit-${t().currency}`} style={numStyle(24, 700, hidden() ? palette().gold : changePalette(t().profit, config().redUp).color)}>{amount(t().profit, true)}</Text>
            <If when={!hidden() && t().rate != null}>
              <Text style={numStyle(14, 600, changePalette(t().rate, config().redUp).color)}>{formatPercent(t().rate)}</Text>
            </If>
          </View>
          <Text style={labelStyle(12.5, palette().section, 400, 19)}>参考市值 {amount(t().value)} · {t().covered === t().count ? `持仓 ${t().count} 只` : `收益已计 ${t().covered}/${t().count} 只`}</Text>
        </View>
      )}</Each>
    </View>
  );
}
