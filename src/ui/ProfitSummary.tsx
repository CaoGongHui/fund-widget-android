import { computed, Text, View } from 'nsh';
import { updateConfig } from '../app/actions';
import { clock, config, snapshot } from '../app/state';
import { summarize } from '../core/profit';
import { DeltaBadge, LedgerFigures, WeightBar } from 'fin-ui';
import { activeTab } from './ui-state';
import { IconButton } from './primitives';
import { labelStyle, priceConvention, palette } from './theme';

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
          onPress={() => updateConfig({ hideAmounts: !hidden() })} size={44} iconSize={20} color={palette().accentText} />
      </View>
      <If when={!totals().length}>
        <Text style={labelStyle(13, palette().muted, 400, 20)}>长按自选项，按金额或{activeTab() === 'funds' ? '份额' : '股数'}录入持仓</Text>
      </If>
      <Each of={totals()} key={(t) => t.currency}>{(t) => (
        <View testID={`profit-${t().currency}`} style={{ gap: 8, marginBottom: 5 }}>
          <LedgerFigures locale="zh-Hans" items={[
            { label: `损益 · ${t().currency}`, value: amount(t().profit, true) },
            { label: `参考市值 · ${t().currency}`, value: amount(t().value) },
          ]} />
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={labelStyle(12.5, palette().section, 400, 19)}>{t().covered === t().count ? `持仓 ${t().count} 只` : `收益已计 ${t().covered}/${t().count} 只`}</Text>
            <If when={!hidden() && t().rate != null}>
              <DeltaBadge value={Number(t().rate!.toFixed(2))} locale="zh-Hans" convention={priceConvention()} />
            </If>
          </View>
          <If when={t().covered < t().count}>
            <View style={{ flexDirection: 'row' }}>
              <WeightBar percent={100 * t().covered / t().count} />
            </View>
          </If>
        </View>
      )}</Each>
    </View>
  );
}
