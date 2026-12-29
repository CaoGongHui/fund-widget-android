import { Scroll, Text, View, computed, signal } from 'nsh';
import { Button, Input } from 'nsh/base';
import { currency, currentPrice } from '../core/profit';
import type { FundView, StockView } from '../core/types';
import { IconButton } from './primitives';
import { dangerTint, goldAlpha, labelStyle, numStyle, palette } from './theme';

interface PositionProps {
  entry: FundView | StockView;
  units: number;
  onSave: (units: number) => void;
  onClose: () => void;
}

const unitText = (units: number) => String(Number(units.toFixed(6)));

export function PositionPanel(props: PositionProps) {
  // Freeze the conversion basis for this edit even if a background tick arrives.
  const q = props.entry;
  const stock = 'secid' in q;
  const unit = stock ? '股' : '份';
  const quantity = stock ? '股数' : '份额';
  const money = currency(q) === 'OTHER' ? '原币' : currency(q);
  const price = q.date ? currentPrice(q) : null;
  const source = stock ? `${q.market}现价` : q.kindLabel || (q.kind === 'nav' || q.kind === 'last' ? '单位净值' : '估算净值');
  const basis = price === null ? '暂无带日期的报价' : `${source} · ${q.date}${q.time ? ` ${q.time} 北京时间` : ''}`;
  const displayPrice = price === null ? '--' : price.toFixed(stock ? 4 : 6).replace(/(\.\d{2,}?)0+$/, '$1');
  const existing = props.units > 0;
  const byAmount = signal(false);
  const confirmClear = signal(false);
  // Separate drafts: switching tabs must not reinterpret shares as currency or round-trip a saved quantity.
  const unitsDraft = signal(existing ? unitText(props.units) : '');
  const amountDraft = signal('');
  const draft = computed(() => byAmount() ? amountDraft() : unitsDraft());
  const result = computed(() => {
    const amount = byAmount();
    const raw = draft().trim();
    const validFormat = amount ? /^\d+(?:\.\d{1,2})?$/ : /^\d+(?:\.\d{1,6})?$/;
    const value = Number(raw);
    const invalid = (error: string) => ({ units: 0, error, preview: '' });
    if (amount && !price) return invalid(`缺少换算价格，请按${quantity}录入。`);
    if (!raw) return invalid('');
    if (!validFormat.test(raw) || !Number.isFinite(value) || value <= 0) {
      return invalid(`请输入大于 0 的数字，最多 ${amount ? 2 : 6} 位小数。`);
    }
    if (amount && value > Number.MAX_SAFE_INTEGER / 100) return invalid('金额过大，请核对后重新输入。');
    const units = amount ? Number((value / price!).toFixed(6)) : value;
    if (units <= 0 || !Number.isFinite(units) || units > 1e12) return invalid(`持有${quantity}须在 0.000001 至 1 万亿之间。`);
    const preview = amount ? `折合约 ${unitText(units)} ${unit}`
      : price ? `参考市值 ${money} ${(units * price).toFixed(2)}` : `保存 ${unitText(units)} ${unit}，报价更新后计算市值`;
    return { units, error: '', preview };
  });

  function save() {
    if (!confirmClear() && result().units > 0) props.onSave(result().units);
  }

  return (
    <View testID="position-panel" style={{ flex: 1, minHeight: 0 }}>
      <View style={{ height: 60, flexShrink: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 12 }}>
        <IconButton testID="position-back" icon="arrowLeft" label="取消并返回" onPress={() => props.onClose()}
          color={palette().gold} background={goldAlpha(0.09)} style={{ borderRadius: 22 }} />
        <Text style={labelStyle(20, palette().ivory, 700, 28)}>编辑持仓</Text>
      </View>
      <Scroll style={{ flex: 1, minHeight: 0 }} contentStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ borderRadius: 20, padding: 16, gap: 6, backgroundImage: palette().summaryGradient,
          borderWidth: 1, borderColor: palette().surfaceBorder }}>
          <Text style={labelStyle(17, palette().name, 600, 24)}>{q.name || q.code}</Text>
          <Text style={labelStyle(13, palette().meta, 400, 18)}>{q.code} · {money}</Text>
          <Text style={{ ...numStyle(24, 600, palette().gold), marginTop: 6 }}>{displayPrice}</Text>
          <Text style={labelStyle(12, palette().meta, 400, 18)}>{basis}</Text>
        </View>
        <View style={{ padding: 14, gap: 12, borderRadius: 18, backgroundColor: palette().surface }}>
          <View style={{ flexDirection: 'row', borderRadius: 14, backgroundColor: goldAlpha(0.07), padding: 4 }}>
            <Each of={['units', 'amount']} key={(mode) => mode}>{(mode) => (
              <Button testID={`position-${mode()}`} role="tab" selected={byAmount() === (mode() === 'amount')}
                onPress={() => { confirmClear.set(false); byAmount.set(mode() === 'amount'); }}
                style={{ flex: 1, height: 44, borderRadius: 11, alignItems: 'center', justifyContent: 'center',
                  backgroundColor: byAmount() === (mode() === 'amount') ? palette().primaryBg : 'transparent' }}>
                <Text style={labelStyle(14, byAmount() === (mode() === 'amount') ? palette().primaryText : palette().muted, 600)}>
                  {mode() === 'amount' ? '按金额' : `按${quantity}`}
                </Text>
              </Button>
            )}</Each>
          </View>
          <Text style={labelStyle(14, palette().name, 600)}>{byAmount() ? '持仓市值' : `持有${quantity}`}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, gap: 8, borderRadius: 12,
            backgroundColor: palette().inputBg, borderWidth: 1, borderColor: result().error ? palette().danger : palette().inputBorder }}
            focusWithinStyle={{ borderColor: palette().inputFocusBorder }}>
            <Input testID="position-input" value={draft()} keyboardType="decimal-pad" returnKeyType="done" selectTextOnFocus
              autoComplete="off" autoCorrect={false} placeholder={byAmount() ? '0.00' : '0'}
              accessibilityLabel={byAmount() ? `持仓市值，${money}` : `持有${quantity}`}
              onChange={(e: { value: string }) => { confirmClear.set(false); (byAmount() ? amountDraft : unitsDraft).set(e.value); }}
              style={{ flex: 1, minWidth: 0, height: 52, padding: 0, borderWidth: 0, color: palette().inputText,
                backgroundColor: 'transparent', placeholderColor: palette().placeholder, caretColor: palette().gold, fontSize: 21 }} />
            <Text style={labelStyle(14, palette().muted, 500)}>{byAmount() ? money : unit}</Text>
          </View>
          <Text testID="position-preview" style={labelStyle(13, result().error ? palette().danger : palette().gold, 500, 20)}>
            {result().error || result().preview || `请输入${byAmount() ? '持仓市值' : `持有${quantity}`}`}
          </Text>
          <Text style={labelStyle(12.5, palette().muted, 400, 19)}>
            {byAmount() ? `请填上方报价对应的市值，不是买入成本。按该价格换算并保存${quantity}，之后不会随价格重新换算。` : `填写实际持有的${quantity}，可保留 6 位小数。持仓仅保存在本机。`}
          </Text>
        </View>
        <If when={confirmClear()} else={
          <View style={{ gap: 8 }}>
            <Button testID="position-save" disabled={!result().units} onPress={save} activeStyle={{ opacity: 0.8 }}
              style={{ height: 48, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: palette().primaryBg, opacity: result().units ? 1 : 0.45 }}>
              <Text style={labelStyle(16, palette().primaryText, 600)}>保存持仓</Text>
            </Button>
            <If when={existing}>
              <Button testID="position-clear" onPress={() => confirmClear.set(true)} style={{ height: 44, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={labelStyle(14, palette().danger, 500)}>清除持仓</Text>
              </Button>
            </If>
          </View>
        }>
          <View style={{ gap: 12, padding: 14, borderRadius: 16, backgroundColor: palette().surface }}>
            <Text style={labelStyle(14, palette().ivory, 500, 21)}>清除这笔持仓？该标的仍会保留在自选中。</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <Button testID="position-cancel-clear" onPress={() => confirmClear.set(false)} style={{ flex: 1, height: 44, justifyContent: 'center', alignItems: 'center' }}>
                <Text style={labelStyle(14, palette().gold, 600)}>取消</Text>
              </Button>
              <Button testID="position-confirm-clear" onPress={() => props.onSave(0)} style={{ flex: 1, height: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 12, backgroundColor: dangerTint(0.1) }}>
                <Text style={labelStyle(14, palette().danger, 600)}>确认清除</Text>
              </Button>
            </View>
          </View>
        </If>
      </Scroll>
    </View>
  );
}
