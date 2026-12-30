// Settings page on Android: a back-led page with grouped cards for appearance,
// refresh behavior, estimate sources and watchlist management.
import { Scroll, Text, View, computed } from 'nsh';
import type { ViewStyle, TextStyle } from 'nsh';
import { Button, Progress, RadioGroup, RadioGroupItem, Switch } from 'nsh-ui';
import { Haptics } from 'nsh/mobile';
import appInfo from '../app/info';
import { config, snapshot } from '../app/state';
import { positionKey } from '../core/profit';
import { removeFund, removeStock, setPreference } from '../app/actions';
import { checkUpdate, currentVersion, installUpdate, updateState } from '../app/update';
import type { FundView, StockView } from '../core/types';
import { closeOverlay, settingsNotice } from './ui-state';
import { Icon, IconButton } from './primitives';
import { dangerTint, accentTint, ink, labelStyle, numStyle, palette, successTint } from './theme';

type TogglePref = 'redUp' | 'onlyRefreshInTradingHours' | 'useLinkedEtf' | 'useIndexModel';

function tapHaptic(): void {
  try { Haptics.selection(); } catch { /* no haptics on this device */ }
}

function ToggleRow(props: { id: string; pref: TogglePref; title: string }) {
  return (
    <Switch
      testID={props.id}
      accessibilityLabel={props.title}
      checked={config()[props.pref]}
      onChange={({ checked }) => {
        tapHaptic();
        void setPreference(props.pref, checked);
      }}
      style={{ width: '100%', flexDirection: 'row-reverse', alignItems: 'center', minHeight: 56, paddingVertical: 10 }}
      labelStyle={{ flex: 1, minWidth: 0 }}
    >
      <Text style={labelStyle(15, palette().foreground, 500, 22)}>{props.title}</Text>
    </Switch>
  );
}

const choiceStyle: ViewStyle = { minHeight: 44, alignItems: 'center', minWidth: 72 };

function ThemeRow() {
  return (
    <View style={{ minHeight: 56, paddingVertical: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
      <Text style={labelStyle(15, palette().foreground, 500, 22)}>主题</Text>
      <RadioGroup accessibilityLabel="主题" value={config().theme} style={{ flexDirection: 'row', gap: 8 }}
        onChange={({ value }) => { tapHaptic(); void setPreference('theme', value); }}>
        <RadioGroupItem testID="theme-light" value="light" style={choiceStyle}>浅色</RadioGroupItem>
        <RadioGroupItem testID="theme-dark" value="dark" style={choiceStyle}>深色</RadioGroupItem>
      </RadioGroup>
    </View>
  );
}

function RefreshIntervalRow() {
  const intervals = computed(() => [...new Set([15, 30, 60, config().refreshInterval])].sort((a, b) => a - b));
  return (
    <View style={{ paddingTop: 13, paddingBottom: 6, gap: 4, borderTopWidth: 1, borderColor: ink(0.055) }}>
      <Text style={labelStyle(15, palette().foreground, 500, 22)}>自动刷新间隔</Text>
      <RadioGroup accessibilityLabel="自动刷新间隔" value={String(config().refreshInterval)}
        style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 6 }}
        onChange={({ value }) => { tapHaptic(); void setPreference('refreshInterval', Number(value)); }}>
        <Each of={intervals()} key={(v: number) => v}>{(item) => (
          <RadioGroupItem testID={`interval-${item()}`} value={String(item())} style={choiceStyle}>{`${item()} 秒`}</RadioGroupItem>
        )}</Each>
      </RadioGroup>
    </View>
  );
}

function manageRowState(kind: 'fund' | 'stock', entry: FundView | StockView) {
  const p = palette();
  const code = entry.code;
  const secid = (entry as StockView).secid;
  const name = entry.name || code;
  const display = kind === 'fund' ? code : `${(entry as StockView).market || ''} ${code}`.trim();
  return { name, display, code, secid, id: `manage-${kind}-${code}`, nameColor: p.manageName, codeColor: p.manageCode, borderColor: ink(0.055) };
}

function ManageRow(props: { kind: 'fund' | 'stock'; entry: FundView | StockView }) {
  const s = computed(() => manageRowState(props.kind, props.entry));
  function remove(): void {
    if (config().positions[positionKey(props.entry)]) {
      settingsNotice.set({ text: '请先在自选列表长按该项，进入编辑持仓清除持仓。', kind: 'error' });
      return;
    }
    const info = manageRowState(props.kind, props.entry);
    if (props.kind === 'fund') removeFund(info.code);
    else removeStock(info.secid);
    settingsNotice.set({ text: `已移除「${info.name}」。`, kind: 'success' });
  }
  return (
    <View style={{ minHeight: 50, flexDirection: 'row', alignItems: 'center', gap: 8, borderTopWidth: 1, borderColor: s().borderColor }}>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(14.5, s().nameColor, 500, 20), flexShrink: 1, numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().name}</Text>
        <Text allowFontScaling={false} style={{ ...numStyle(12, 400, s().codeColor), letterSpacing: 0.3, lineHeight: 18, flexShrink: 0 }}>{s().display}</Text>
      </View>
      <IconButton testID={s().id} icon="trash" iconSize={18} color={palette().danger}
        label={`移除 ${s().name}`} onPress={remove} />
    </View>
  );
}

function manageCardState(kind: 'fund' | 'stock') {
  const p = palette();
  const snap = snapshot();
  return {
    label: kind === 'fund' ? '基金' : '股票',
    count: kind === 'fund' ? snap.funds.length : snap.stocks.length,
    cardStyle: settingsCardStyle(),
    headerText: { ...labelStyle(13, p.soft, 500, 20), letterSpacing: 0.25 },
    countText: { ...numStyle(12.5, 400, p.meta), lineHeight: 18 },
    emptyText: { paddingBottom: 14, paddingTop: 8, borderTopWidth: 1, borderColor: ink(0.055), ...labelStyle(13, p.muted, 400, 20) },
  };
}

function ManageCard(props: { kind: 'fund' | 'stock' }) {
  const s = computed(() => manageCardState(props.kind));
  return (
    <View style={s().cardStyle}>
      <View style={{ height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text allowFontScaling={false} style={s().headerText}>自选{s().label}</Text>
        <Text allowFontScaling={false} style={s().countText}>{s().count} 只</Text>
      </View>
      {s().count === 0
        ? <Text style={s().emptyText}>还没有自选{s().label}，回到行情页搜索添加。</Text>
        : (
          <If
            when={props.kind === 'fund'}
            else={<Each of={snapshot().stocks} key={(st: StockView) => st.secid}>{(item) => <ManageRow kind="stock" entry={item()} />}</Each>}
          >
            <Each of={snapshot().funds} key={(f: FundView) => f.code}>{(item) => <ManageRow kind="fund" entry={item()} />}</Each>
          </If>
        )}
    </View>
  );
}

function noticeState() {
  const n = settingsNotice();
  if (!n) return null;
  const p = palette();
  const success = n.kind === 'success';
  const error = n.kind === 'error';
  return {
    text: n.text,
    viewStyle: {
      marginTop: 10,
      paddingVertical: 9,
      paddingHorizontal: 12,
      borderRadius: 12,
      backgroundColor: success ? successTint(0.08) : error ? dangerTint(0.09) : ink(0.05),
      borderWidth: 1,
      borderColor: success ? successTint(0.16) : error ? dangerTint(0.18) : ink(0.07),
    } as ViewStyle,
    textStyle: { ...labelStyle(13, success ? p.success : error ? (p.isLight ? p.danger : p.toastErrorText) : p.soft, 400, 20) },
  };
}

function groupTitleStyle(): TextStyle {
  return { ...labelStyle(12.5, palette().section, 500, 18), letterSpacing: 0.65, marginBottom: 8, paddingLeft: 4 };
}

function settingsCardStyle(): ViewStyle {
  const p = palette();
  return {
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 16,
    backgroundColor: p.surface,
    borderWidth: 1,
    borderColor: p.surfaceBorder,
  };
}

function updateBoxState() {
  const p = palette();
  const u = updateState();
  const phase = u.phase;
  const pct = u.progress !== undefined && u.progress >= 0 ? Math.round(u.progress * 100) : -1;
  return {
    phase,
    version: u.version || '',
    notes: (u.notes || '').trim(),
    pct,
    show: phase !== 'idle',
    statusText:
      phase === 'checking' ? '正在检查更新…'
        : phase === 'uptodate' ? `已是最新版本 v${currentVersion()}`
          : phase === 'available' ? ''
            : phase === 'downloading' ? (pct >= 0 ? `正在下载 v${u.version}… ${pct}%` : `正在下载 v${u.version}…`)
              : phase === 'installing' ? '下载完成，正在打开系统安装器…'
                : phase === 'installed' ? '已打开系统安装器，请按系统提示完成更新。'
                  : phase === 'error' ? `更新失败：${u.error || '未知错误'}`
                    : '',
    statusColor: phase === 'error' ? (p.isLight ? p.danger : p.toastErrorText) : phase === 'uptodate' || phase === 'installed' ? p.success : p.soft,
    statusBg: phase === 'error' ? dangerTint(0.08) : phase === 'uptodate' || phase === 'installed' ? successTint(0.08) : ink(0.045),
    statusBorder: phase === 'error' ? dangerTint(0.18) : phase === 'uptodate' || phase === 'installed' ? successTint(0.16) : ink(0.07),
    availableBox: {
      gap: 9,
      padding: 12,
      borderRadius: 14,
      backgroundColor: accentTint(0.08),
      borderWidth: 1,
      borderColor: accentTint(0.2),
    } as ViewStyle,
    availTitle: { ...labelStyle(15, p.foreground, 600, 22), letterSpacing: 0.1 },
    availNotes: { ...labelStyle(12.5, p.soft, 400, 19) },
    installLabel: u.canInstall === false ? `前往下载 v${u.version}` : `下载并安装 v${u.version}`,
    checkBusy: phase === 'checking',
    versionColor: p.manageName,
    versionValue: p.code,
  };
}

function UpdateSection() {
  const s = computed(updateBoxState);
  const chrome = computed(settingsChrome);
  return (
    <View>
      <Text allowFontScaling={false} style={groupTitleStyle()}>关于与更新</Text>
      <View style={settingsCardStyle()}>
        <View style={{ minHeight: 54, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(15.5, s().versionColor, 500, 23), letterSpacing: 0.1 }}>当前版本</Text>
          <Text allowFontScaling={false} style={{ ...numStyle(13, 400, s().versionValue), letterSpacing: 0.2 }}>v{currentVersion()}（build {appInfo.build ?? 0}）</Text>
        </View>
        <View style={{ height: 1, backgroundColor: chrome().divider }} />
        <View style={{ paddingVertical: 12, gap: 10 }}>
          <Button
            testID="check-update-btn"
            accessibilityLabel="检查更新"
            variant="outline" size="lg" class="w-full"
            loading={s().checkBusy}
            disabled={s().phase === 'downloading' || s().phase === 'installing'}
            onPress={() => { tapHaptic(); void checkUpdate(true); }}
          >
            检查更新
          </Button>

          <If when={s().phase === 'available'}>
            <View testID="update-available" style={s().availableBox}>
              <Text allowFontScaling={false} style={s().availTitle}>发现新版本 v{s().version}</Text>
              {s().notes ? <Text allowFontScaling={false} style={s().availNotes}>{s().notes}</Text> : null}
              <Button
                testID="install-update-btn"
                accessibilityLabel={s().installLabel}
                onPress={() => { tapHaptic(); void installUpdate(); }}
                size="lg" class="w-full"
              >
                <Icon name="download" size={19} color={palette().primaryText} />
                {s().installLabel}
              </Button>
            </View>
          </If>

          <If when={s().phase === 'downloading'}>
            <View style={{ gap: 8 }}>
              <Text testID="update-status" allowFontScaling={false} style={{ ...labelStyle(13, s().statusColor, 400, 20) }}>{s().statusText}</Text>
              <Progress value={Math.max(0, s().pct)} indeterminate={s().pct < 0} accessibilityLabel="下载更新" />
            </View>
          </If>

          <If when={s().show && s().phase !== 'available' && s().phase !== 'downloading'}>
            <View testID="update-status" style={{ paddingVertical: 9, paddingHorizontal: 11, borderRadius: 11, backgroundColor: s().statusBg, borderWidth: 1, borderColor: s().statusBorder }}>
              <Text allowFontScaling={false} style={{ ...labelStyle(13, s().statusColor, 400, 20) }}>{s().statusText}</Text>
            </View>
          </If>
        </View>
      </View>
    </View>
  );
}

function settingsChrome() {
  const p = palette();
  return {
    backColor: p.iconStrong,
    backBg: ink(0.048),
    backBorder: ink(p.isLight ? 0.09 : 0.055),
    titleColor: p.foreground,
    divider: ink(0.06),
    versionColor: p.versionText,
  };
}

export function SettingsPanel() {
  const s = computed(settingsChrome);
  const notice = computed(noticeState);
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <View style={{ flexShrink: 0, height: 62, paddingTop: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton
          testID="settings-back"
          icon="arrowLeft"
          label="返回行情列表"
          onPress={() => closeOverlay()}
          size={44}
          iconSize={20}
          background={s().backBg}
          color={s().backColor}
          style={{ borderRadius: 14, borderWidth: 1, borderColor: s().backBorder }}
        />
        <View style={{ minWidth: 0, flex: 1 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(20, s().titleColor, 700, 26), letterSpacing: 0.3 }}>设置</Text>
        </View>
      </View>

      {notice() ? (
        <View testID="settings-notice" style={[notice()!.viewStyle, { marginHorizontal: 16 }]}>
          <Text allowFontScaling={false} style={notice()!.textStyle}>{notice()!.text}</Text>
        </View>
      ) : null}

      <Scroll testID="settings-scroll" style={{ flex: 1, minHeight: 0, marginTop: 6 }} contentStyle={{ gap: 20, paddingHorizontal: 16, paddingBottom: 24 }} scrollbar={false}>
        <View>
          <Text allowFontScaling={false} style={groupTitleStyle()}>外观</Text>
          <View style={settingsCardStyle()}>
            <ThemeRow />
          </View>
        </View>

        <View>
          <Text allowFontScaling={false} style={groupTitleStyle()}>行情与刷新</Text>
          <View style={settingsCardStyle()}>
            <ToggleRow id="pref-redUp" pref="redUp" title="红涨绿跌" />
            <View style={{ height: 1, backgroundColor: s().divider }} />
            <ToggleRow id="pref-onlyTrading" pref="onlyRefreshInTradingHours" title="仅交易时段自动刷新" />
            <RefreshIntervalRow />
          </View>
        </View>

        <View>
          <Text allowFontScaling={false} style={groupTitleStyle()}>估值来源</Text>
          <View style={settingsCardStyle()}>
            <ToggleRow id="pref-useLinkedEtf" pref="useLinkedEtf" title="联接基金按目标 ETF 估算" />
            <View style={{ height: 1, backgroundColor: s().divider }} />
            <ToggleRow id="pref-useIndexModel" pref="useIndexModel" title="无估值时按指数拟合估算" />
          </View>
        </View>

        <View>
          <Text allowFontScaling={false} style={groupTitleStyle()}>自选管理</Text>
          <ManageCard kind="fund" />
          <View style={{ height: 10 }} />
          <ManageCard kind="stock" />
        </View>

        <UpdateSection />

        <View style={{ alignItems: 'center', paddingHorizontal: 4, paddingBottom: 2 }}>
          <Text allowFontScaling={false} style={{ ...numStyle(11.5, 400, s().versionColor), lineHeight: 17, letterSpacing: 0.55 }}>自选行情 · v{appInfo.version ?? '1.0.0'}</Text>
        </View>
      </Scroll>
    </View>
  );
}
