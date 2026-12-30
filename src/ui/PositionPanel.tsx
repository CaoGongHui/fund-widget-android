import { Scroll, Text, View, computed, signal } from 'nsh';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, Button, Field, FieldDescription, FieldError,
  FieldLabel, Input, InputGroup, InputGroupAddon, Tabs, TabsList, TabsTrigger,
} from 'nsh-ui';
import { currency, currentPrice } from '../core/profit';
import type { FundView, StockView } from '../core/types';
import { IconButton } from './primitives';
import { accentTint, labelStyle, numStyle, palette } from './theme';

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
    if (result().units > 0) props.onSave(result().units);
  }

  return (
    <View testID="position-panel" style={{ flex: 1, minHeight: 0 }}>
      <View style={{ height: 60, flexShrink: 0, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, gap: 12 }}>
        <IconButton testID="position-back" icon="arrowLeft" label="取消并返回" onPress={() => props.onClose()}
          color={palette().accentText} background={accentTint(0.09)} style={{ borderRadius: 22 }} />
        <Text style={labelStyle(20, palette().foreground, 700, 28)}>编辑持仓</Text>
      </View>
      <Scroll style={{ flex: 1, minHeight: 0 }} contentStyle={{ padding: 16, gap: 14, paddingBottom: 40 }}
        keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <View style={{ borderRadius: 20, padding: 16, gap: 6, backgroundImage: palette().summaryGradient,
          borderWidth: 1, borderColor: palette().surfaceBorder }}>
          <Text style={labelStyle(17, palette().name, 600, 24)}>{q.name || q.code}</Text>
          <Text style={labelStyle(13, palette().meta, 400, 18)}>{q.code} · {money}</Text>
          <Text style={{ ...numStyle(24, 600, palette().accentText), marginTop: 6 }}>{displayPrice}</Text>
          <Text style={labelStyle(12, palette().meta, 400, 18)}>{basis}</Text>
        </View>
        <View style={{ padding: 14, gap: 12, borderRadius: 18, backgroundColor: palette().surface }}>
          <Tabs value={byAmount() ? 'amount' : 'units'} onChange={({ value }) => byAmount.set(value === 'amount')}>
            <TabsList role="radiogroup" accessibilityLabel="持仓录入方式" size="lg" class="w-full">
              <TabsTrigger testID="position-units" value="units" class="flex-1">{`按${quantity}`}</TabsTrigger>
              <TabsTrigger testID="position-amount" value="amount" class="flex-1">按金额</TabsTrigger>
            </TabsList>
          </Tabs>
          <Field invalid={Boolean(result().error)}>
            <FieldLabel>{byAmount() ? '持仓市值' : `持有${quantity}`}</FieldLabel>
            <InputGroup size="lg">
              {/* A controlled string keeps the original decimals, even on blur. */}
              <Input testID="position-input" value={draft()} keyboardType="decimal-pad" returnKeyType="done" selectTextOnFocus
                autoComplete="off" autoCorrect={false} placeholder={byAmount() ? '0.00' : '0'}
                accessibilityLabel={byAmount() ? `持仓市值，${money}` : `持有${quantity}`}
                onChange={({ value }) => (byAmount() ? amountDraft : unitsDraft).set(value)} />
              <InputGroupAddon align="inlineEnd">{byAmount() ? money : unit}</InputGroupAddon>
            </InputGroup>
            <View testID="position-preview">
              <If when={result().error} else={
                <Text style={labelStyle(13, palette().accentText, 500, 20)}>
                  {result().preview || `请输入${byAmount() ? '持仓市值' : `持有${quantity}`}`}
                </Text>
              }><FieldError>{result().error}</FieldError></If>
            </View>
            <FieldDescription>
              {byAmount() ? `请填上方报价对应的市值，不是买入成本。按该价格换算并保存${quantity}，之后不会随价格重新换算。` : `填写实际持有的${quantity}，可保留 6 位小数。持仓仅保存在本机。`}
            </FieldDescription>
          </Field>
        </View>
        <Button testID="position-save" size="lg" class="w-full" disabled={!result().units} onPress={save}>保存持仓</Button>
        <If when={existing}>
          <AlertDialog trigger={<Button testID="position-clear" size="lg" variant="ghost" class="w-full text-destructive">清除持仓</Button>}>
            <AlertDialogContent size="sm">
              <AlertDialogHeader>
                <AlertDialogTitle>清除这笔持仓？</AlertDialogTitle>
                <AlertDialogDescription>{`「${q.name || q.code}」的持仓数量将被清除，该标的仍会保留在自选中。`}</AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel testID="position-cancel-clear">取消</AlertDialogCancel>
                <AlertDialogAction testID="position-confirm-clear" variant="destructive" onPress={() => props.onSave(0)}>确认清除</AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </If>
      </Scroll>
    </View>
  );
}
