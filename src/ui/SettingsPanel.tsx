// Settings page on Android: a back-led page with grouped cards for appearance,
// refresh behavior, estimate sources and watchlist management.
import { Scroll, Text, View, computed } from 'nsh';
import type { ViewStyle, TextStyle } from 'nsh';
import { Button } from 'nsh/base';
import { Haptics } from 'nsh/mobile';
import appInfo from '../app/info';
import { config, snapshot } from '../app/state';
import { positionKey } from '../core/profit';
import { removeFund, removeStock, setPreference } from '../app/actions';
import { checkUpdate, currentVersion, installUpdate, updateState } from '../app/update';
import type { FundView, StockView } from '../core/types';
import { closeOverlay, settingsNotice } from './ui-state';
import { Icon, IconButton } from './primitives';
import { dangerTint, goldAlpha, ink, labelStyle, numStyle, palette, successTint } from './theme';

type TogglePref = 'redUp' | 'onlyRefreshInTradingHours' | 'useLinkedEtf' | 'useIndexModel';
type ThemeChoice = 'dark' | 'light';

function tapHaptic(): void {
  try { Haptics.selection(); } catch { /* no haptics on this device */ }
}

function toggleState(pref: TogglePref) {
  const p = palette();
  const on = Boolean((config() as any)[pref]);
  return {
    on,
    rowStyle: {
      width: '100%',
      minHeight: 56,
      paddingVertical: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: 'transparent',
      cursor: 'pointer',
      borderRadius: 10,
    } as ViewStyle,
    hoverStyle: { backgroundColor: ink(0.028) } as ViewStyle,
    trackStyle: {
      width: 46,
      height: 27,
      borderRadius: 14,
      paddingHorizontal: 3.5,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: on ? 'flex-end' : 'flex-start',
      backgroundColor: on ? undefined : p.toggleOffBg,
      backgroundImage: on ? p.toggleOnGradient : undefined,
      boxShadow: p.isLight ? 'inset 0 1px 2px rgba(47,55,70,0.16)' : 'inset 0 1px 2px rgba(0,0,0,0.24)',
      flexShrink: 0,
      transitionProperty: 'background-color',
      transitionDuration: 180,
    } as ViewStyle,
    thumbStyle: {
      width: 20,
      height: 20,
      borderRadius: 10,
      backgroundColor: on ? p.toggleThumbOn : p.toggleThumbOff,
      boxShadow: p.isLight && !on ? '0 1px 3px rgba(47,55,70,0.25)' : '0 1px 3px rgba(0,0,0,0.28)',
    } as ViewStyle,
    aria: `${on ? '已开启' : '已关闭'}`,
    titleColor: p.ivory,
    focusColor: p.goldSoft,
  };
}

function ToggleRow(props: { id: string; pref: TogglePref; title: string }) {
  const s = computed(() => toggleState(props.pref));
  return (
    <Button
      testID={props.id}
      role="switch"
      accessibilityLabel={`${props.title}，${s().aria}`}
      accessibilityState={{ checked: s().on }}
      onPress={() => {
        tapHaptic();
        void setPreference(props.pref, !s().on);
      }}
      style={s().rowStyle}
      hoverStyle={s().hoverStyle}
      activeStyle={{ opacity: 0.82 }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
    >
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(15.5, s().titleColor, 500, 23), letterSpacing: 0.1 }}>{props.title}</Text>
      </View>
      <View style={s().trackStyle}>
        <View style={s().thumbStyle} />
      </View>
    </Button>
  );
}

function themeChoiceState(value: ThemeChoice) {
  const p = palette();
  const selected = (config().theme === 'light' ? 'light' : 'dark') === value;
  return {
    selected,
    buttonStyle: {
      height: 38,
      paddingHorizontal: 16,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: selected ? goldAlpha(0.32) : 'transparent',
      backgroundColor: selected ? goldAlpha(0.16) : ink(0.055),
      cursor: 'pointer',
    } as ViewStyle,
    hoverStyle: selected ? undefined : ({ backgroundColor: ink(0.09) } as ViewStyle),
    textStyle: { ...labelStyle(14, selected ? p.gold : p.tabInactive, selected ? 600 : 500, 20), letterSpacing: 0.1 },
    focusColor: p.goldSoft,
  };
}

function ThemeChip(props: { value: ThemeChoice; label: string }) {
  const s = computed(() => themeChoiceState(props.value));
  return (
    <Button
      testID={`theme-${props.value}`}
      role="radio"
      accessibilityLabel={props.label}
      accessibilityState={{ checked: s().selected }}
      onPress={() => {
        tapHaptic();
        void setPreference('theme', props.value);
      }}
      style={s().buttonStyle}
      hoverStyle={s().hoverStyle}
      activeStyle={{ opacity: 0.8 }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: 2, outlineStyle: 'solid' }}
    >
      <Text allowFontScaling={false} style={s().textStyle}>{props.label}</Text>
    </Button>
  );
}

function ThemeRow() {
  const s = computed(() => ({ title: '主题', titleColor: palette().ivory }));
  return (
    <View style={{ minHeight: 58, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(15.5, s().titleColor, 500, 23), letterSpacing: 0.1 }}>{s().title}</Text>
      </View>
      <View role="radiogroup" style={{ flexDirection: 'row', gap: 8, flexShrink: 0 }}>
        <ThemeChip value="dark" label="深色" />
        <ThemeChip value="light" label="浅色" />
      </View>
    </View>
  );
}

function intervalChipState(value: number) {
  const p = palette();
  const selected = config().refreshInterval === value;
  return {
    selected,
    buttonStyle: {
      flex: 1,
      height: 42,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: selected ? goldAlpha(0.32) : 'transparent',
      backgroundColor: selected ? goldAlpha(0.15) : ink(0.055),
      cursor: 'pointer',
    } as ViewStyle,
    hoverStyle: selected ? undefined : ({ backgroundColor: ink(0.09) } as ViewStyle),
    textStyle: { ...labelStyle(14, selected ? p.gold : p.tabInactive, selected ? 600 : 500, 20), letterSpacing: 0.1 },
    focusColor: p.goldSoft,
  };
}

function IntervalChip(props: { value: number }) {
  const s = computed(() => intervalChipState(props.value));
  return (
    <Button
      testID={`interval-${props.value}`}
      role="radio"
      accessibilityLabel={`${props.value} 秒`}
      accessibilityState={{ checked: s().selected }}
      onPress={() => {
        tapHaptic();
        void setPreference('refreshInterval', props.value);
      }}
      style={s().buttonStyle}
      hoverStyle={s().hoverStyle}
      activeStyle={{ opacity: 0.8 }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: 2, outlineStyle: 'solid' }}
    >
      <Text allowFontScaling={false} style={s().textStyle}>{props.value} 秒</Text>
    </Button>
  );
}

function refreshRowState() {
  const p = palette();
  const list = [15, 30, 60];
  const current = config().refreshInterval;
  if (!list.includes(current)) list.push(current);
  return {
    intervals: list.sort((a, b) => a - b),
    titleColor: p.ivory,
    borderColor: ink(0.055),
  };
}

function RefreshIntervalRow() {
  const s = computed(refreshRowState);
  return (
    <View style={{ paddingTop: 13, paddingBottom: 15, gap: 11, borderTopWidth: 1, borderColor: s().borderColor }}>
      <Text allowFontScaling={false} style={{ ...labelStyle(15.5, s().titleColor, 500, 23), letterSpacing: 0.1 }}>自动刷新间隔</Text>
      <View role="radiogroup" style={{ flexDirection: 'row', gap: 9 }}>
        <Each of={s().intervals} key={(v: number) => v}>{(item) => <IntervalChip value={item()} />}</Each>
      </View>
    </View>
  );
}

function manageRowState(kind: 'fund' | 'stock', entry: FundView | StockView) {
  const p = palette();
  const code = entry.code;
  const secid = (entry as StockView).secid;
  const name = entry.name || code;
  const display = kind === 'fund' ? code : `${(entry as StockView).market || ''} ${code}`.trim();
  return { name, display, code, secid, id: `manage-${kind}-${code}`, nameColor: p.manageName, codeColor: p.manageCode, borderColor: ink(0.055), removeBgHover: dangerTint(0.11) };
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
      <IconButton
        testID={s().id}
        icon="trash"
        label={`移除 ${s().name}`}
        onPress={remove}
        size={40}
        iconSize={17}
        color={s().codeColor}
        hoverBackground={s().removeBgHover}
        style={{ borderRadius: 12 }}
      />
    </View>
  );
}

function manageCardState(kind: 'fund' | 'stock') {
  const p = palette();
  const snap = snapshot();
  return {
    label: kind === 'fund' ? '基金' : '股票',
    count: kind === 'fund' ? snap.funds.length : snap.stocks.length,
    cardStyle: {
      paddingTop: 3,
      paddingBottom: 3,
      paddingHorizontal: 14,
      borderRadius: 18,
      backgroundColor: ink(0.032),
      borderWidth: 1,
      borderColor: ink(p.isLight ? 0.09 : 0.055),
    } as ViewStyle,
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
        ? <Text allowFontScaling={false} style={s().emptyText}>还没有自选{s().label}，回到列表点右上角的「+」即可加入。</Text>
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
    borderRadius: 18,
    backgroundColor: p.isLight ? 'rgba(255,255,255,0.56)' : 'rgba(255,255,255,0.03)',
    borderWidth: 1,
    borderColor: ink(p.isLight ? 0.09 : 0.055),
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
    barTrack: { height: 6, borderRadius: 3, backgroundColor: ink(p.isLight ? 0.09 : 0.1), overflow: 'hidden' } as ViewStyle,
    barFill: { height: 6, width: `${pct >= 0 ? pct : 30}%`, borderRadius: 3, backgroundColor: p.gold } as ViewStyle,
    availableBox: {
      gap: 9,
      padding: 12,
      borderRadius: 14,
      backgroundColor: goldAlpha(0.08),
      borderWidth: 1,
      borderColor: goldAlpha(0.2),
    } as ViewStyle,
    availTitle: { ...labelStyle(15, p.ivory, 600, 22), letterSpacing: 0.1 },
    availNotes: { ...labelStyle(12.5, p.soft, 400, 19) },
    installLabel: u.canInstall === false ? `前往下载 v${u.version}` : `下载并安装 v${u.version}`,
    actionStyle: {
      width: '100%',
      height: 42,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      backgroundColor: p.primaryBg,
      backgroundImage: p.primaryGradient,
      cursor: 'pointer',
    } as ViewStyle,
    actionText: { ...labelStyle(14.5, p.primaryText, 600, 20), letterSpacing: 0.2 },
    actionIcon: p.primaryText,
    checkStyle: {
      width: '100%',
      minHeight: 46,
      borderRadius: 12,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 7,
      backgroundColor: ink(0.04),
      borderWidth: 1,
      borderColor: ink(p.isLight ? 0.1 : 0.065),
      cursor: 'pointer',
    } as ViewStyle,
    checkHover: { backgroundColor: ink(0.08) } as ViewStyle,
    checkText: { ...labelStyle(14.5, p.ivory, 500, 20), letterSpacing: 0.2 },
    checkIcon: p.gold,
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
            disabled={s().checkBusy || s().phase === 'downloading' || s().phase === 'installing'}
            onPress={() => { tapHaptic(); void checkUpdate(true); }}
            style={s().checkStyle}
            hoverStyle={s().checkHover}
            activeStyle={{ opacity: 0.8 }}
          >
            <Icon
              name="refresh"
              size={17}
              color={s().checkIcon}
              style={s().checkBusy ? { animationName: 'spin', animationDuration: 900, animationIterationCount: 'infinite', animationTimingFunction: 'linear' } : undefined}
            />
            <Text allowFontScaling={false} style={s().checkText}>{s().checkBusy ? '正在检查更新…' : '检查更新'}</Text>
          </Button>

          <If when={s().phase === 'available'}>
            <View testID="update-available" style={s().availableBox}>
              <Text allowFontScaling={false} style={s().availTitle}>发现新版本 v{s().version}</Text>
              {s().notes ? <Text allowFontScaling={false} style={s().availNotes}>{s().notes}</Text> : null}
              <Button
                testID="install-update-btn"
                accessibilityLabel={s().installLabel}
                onPress={() => { tapHaptic(); void installUpdate(); }}
                style={s().actionStyle}
                activeStyle={{ opacity: 0.82 }}
              >
                <Icon name="plus" size={16} color={s().actionIcon} />
                <Text allowFontScaling={false} style={s().actionText}>{s().installLabel}</Text>
              </Button>
            </View>
          </If>

          <If when={s().phase === 'downloading'}>
            <View style={{ gap: 8 }}>
              <Text testID="update-status" allowFontScaling={false} style={{ ...labelStyle(13, s().statusColor, 400, 20) }}>{s().statusText}</Text>
              <View style={s().barTrack}><View style={s().barFill} /></View>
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
    backHover: ink(0.09),
    backBorder: ink(p.isLight ? 0.09 : 0.055),
    titleColor: p.ivory,
    divider: ink(0.06),
    versionColor: p.versionText,
    focusColor: p.goldSoft,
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
          size={42}
          iconSize={20}
          background={s().backBg}
          hoverBackground={s().backHover}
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
