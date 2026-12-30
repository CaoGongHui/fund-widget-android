import { effect, signal, Text, View } from 'nsh';
import { Button, Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from 'nsh-ui';
import { openDetail, removeFromMenu } from '../app/actions';
import { config, rowMenu, showToast, snapshot, type RowMenuTarget } from '../app/state';
import { marketLabel } from '../core/markets';
import { Icon } from './primitives';
import { labelStyle, palette } from './theme';
import { editing, screen } from './ui-state';

function description(item: RowMenuTarget | null) {
  if (!item) return '';
  if (item.kind === 'fund') return `基金 · ${item.id}`;
  return `股票 · ${marketLabel(item.id)} ${item.id.slice(item.id.indexOf('.') + 1)}`;
}

function viewDetails() {
  const item = rowMenu();
  if (!item) return;
  rowMenu.set(null);
  void openDetail(item.kind, item.id).catch(err => showToast(`打开失败：${err?.message || err}`, 'error'));
}

function editPosition() {
  const item = rowMenu();
  if (!item) return;
  const quote = item.kind === 'fund'
    ? snapshot().funds.find(f => f.code === item.id)
    : snapshot().stocks.find(s => s.secid === item.id);
  rowMenu.set(null);
  if (!quote) return showToast('自选项已失效', 'error');
  editing.set({ ...quote });
  screen.set('position');
}

function remove() {
  const item = rowMenu();
  if (!item) return;
  if (config().positions[`${item.kind}:${item.id}`]) {
    rowMenu.set(null);
    return showToast('请先在编辑持仓中清除持仓', 'error');
  }
  removeFromMenu(item);
}

export function RowSheet() {
  // The modal stays mounted during its slide out. Keep the title, never the action target.
  const displayed = signal<RowMenuTarget | null>(null);
  effect(() => {
    const item = rowMenu();
    if (item) displayed.set(item);
  });
  return (
    <Sheet open={rowMenu() !== null} closeOnSwipe
      onOpenChange={({ open }) => { if (!open) rowMenu.set(null); }}
      onClose={() => { if (!rowMenu()) displayed.set(null); }}>
      <SheetContent testID="sheet-backdrop" side="bottom" grabber closeButton={false}>
        <SheetHeader testID="row-sheet">
          <SheetTitle>{displayed()?.name ?? ''}</SheetTitle>
          <SheetDescription>{description(displayed())}</SheetDescription>
        </SheetHeader>
        <View class="px-4 gap-1">
          <Button testID="sheet-open" variant="ghost" size="lg" class="justify-start gap-3" accessibilityLabel="查看详情" onPress={viewDetails}>
            <Icon name="external" size={20} color={palette().icon} />
            <Text style={labelStyle(15, palette().foreground, 500, 22)}>查看详情</Text>
          </Button>
          <Button testID="sheet-position" variant="ghost" size="lg" class="justify-start gap-3" accessibilityLabel="编辑持仓" onPress={editPosition}>
            <Icon name="wallet" size={20} color={palette().accentText} />
            <Text style={labelStyle(15, palette().foreground, 500, 22)}>编辑持仓</Text>
          </Button>
          <Button testID="sheet-remove" variant="ghost" size="lg" class="justify-start gap-3" accessibilityLabel="移出自选" onPress={remove}>
            <Icon name="trash" size={20} color={palette().danger} />
            <Text style={labelStyle(15, palette().danger, 500, 22)}>移出自选</Text>
          </Button>
        </View>
        <SheetFooter>
          <SheetClose testID="sheet-cancel" variant="secondary" size="lg">取消</SheetClose>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  );
}
