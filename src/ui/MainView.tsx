// The mobile board: a compact top bar, underline tabs, a full-bleed quote
// list with pull-to-refresh, and a slim status strip. Designed for a phone
// first (44dp touch targets, no hover-only affordances, long-press actions).
import { Scroll, Text, View, computed, effect, signal, createAnimatedValue } from 'nsh';
import type { ViewStyle, TextStyle, ImageStyle } from 'nsh';
import { Button } from 'nsh/base';
import { Haptics } from 'nsh/mobile';
import { snapshot, config, clock, showToast, rowMenu, userRefreshing } from '../app/state';
import { refreshFromPull, refreshNow, openDetail, removeFromMenu } from '../app/actions';
import { formatBJT, formatNumber, formatPercent, formatPrice } from '../core/format';
import { marketLabel } from '../core/markets';
import type { FundView, StockView } from '../core/types';
import { activeTab, openSearchFor, openSettings, type TabKey } from './ui-state';
import { dismissedVersion, dismissUpdate, updateState } from '../app/update';
import { Badge, ChangePill, Dot, Icon, IconButton } from './primitives';
import { FONT_NUM, FONT_UI, dangerTint, goldAlpha, ink, labelStyle, numStyle, palette } from './theme';

const ROW_HEIGHT = 72;
const PAGE_PAD = 16;

function statusInfo(): { text: string; open: boolean } {
  const snap = snapshot();
  const tab = activeTab();
  const time = formatBJT(clock());
  if (!snap.loaded) {
    return { text: snap.error ? `连接行情失败 · ${time}` : '正在连接行情…', open: false };
  }
  if (tab === 'funds' || snap.stocks.length === 0) {
    return { text: `A股${snap.aShare.label} · ${time}`, open: snap.aShare.open };
  }
  const openMarkets = [...new Set(snap.stocks.filter((s) => s.marketOpen).map((s) => s.market))];
  return openMarkets.length ? { text: `${openMarkets.join('、')}交易中 · ${time}`, open: true } : { text: `已休市 · ${time}`, open: false };
}

function headerState() {
  const p = palette();
  const status = statusInfo();
  const tab = activeTab();
  return {
    statusText: status.text,
    statusOpen: status.open,
    titleColor: p.ivory,
    dotColor: status.open ? p.liveDot : p.liveDotClosed,
    statusColor: status.open ? p.statusOpen : p.statusClosed,
    addLabel: tab === 'funds' ? '添加基金' : '添加股票',
    addColor: p.gold,
    addBg: ink(p.isLight ? 0.05 : 0.045),
    iconColor: p.icon,
    iconBg: ink(p.isLight ? 0.05 : 0.045),
  };
}

function Header() {
  const s = computed(headerState);
  return (
    <View style={{ height: 64, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(23, s().titleColor, 700, 29), letterSpacing: 0.2 }}>自选行情</Text>
        <View style={{ marginTop: 2, height: 18, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot color={s().dotColor} size={6} glow={s().statusOpen} pulse={s().statusOpen} />
          <Text
            allowFontScaling={false}
            style={{ ...labelStyle(12, s().statusColor, 400, 17), letterSpacing: 0.15, fontVariant: ['tabular-nums'], numberOfLines: 1, textOverflow: 'ellipsis' }}
          >
            {s().statusText}
          </Text>
        </View>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 }}>
        <IconButton
          testID="add-btn"
          icon="plus"
          label={s().addLabel}
          onPress={() => openSearchFor(activeTab())}
          size={42}
          iconSize={20}
          color={s().addColor}
          background={s().addBg}
          style={{ borderRadius: 14 }}
        />
        <IconButton
          testID="settings-btn"
          icon="sliders"
          label="打开设置"
          onPress={() => openSettings()}
          size={42}
          iconSize={19}
          color={s().iconColor}
          background={s().iconBg}
          style={{ borderRadius: 14 }}
        />
      </View>
    </View>
  );
}

function tabState(tab: TabKey, label: string, count: number) {
  const p = palette();
  const selected = activeTab() === tab;
  return {
    selected,
    label,
    count,
    labelStyle: {
      ...labelStyle(15.5, selected ? p.ivory : p.tabInactive, selected ? 700 : 500, 21),
      letterSpacing: 0.2,
      transitionProperty: 'color',
      transitionDuration: 180,
      transitionTimingFunction: 'ease-out',
    } as TextStyle,
    countStyle: {
      fontFamily: FONT_UI,
      fontSize: 13,
      fontWeight: 500,
      color: selected ? p.gold : p.faint,
      fontVariant: ['tabular-nums'],
      transitionProperty: 'color',
      transitionDuration: 180,
    } as TextStyle,
    buttonStyle: {
      flex: 1,
      height: 46,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'transparent',
      cursor: 'pointer',
    } as ViewStyle,
    focusColor: p.goldSoft,
  };
}

function TabButton(props: { tab: TabKey; label: string; count: number }) {
  const s = computed(() => tabState(props.tab, props.label, props.count));
  return (
    <Button
      testID={`tab-${props.tab}`}
      role="tab"
      selected={s().selected}
      accessibilityLabel={`${s().label}，${s().count} 只`}
      onPress={() => {
        if (activeTab() !== props.tab) {
          try { Haptics.selection(); } catch { /* no haptics on this device */ }
        }
        activeTab.set(props.tab);
      }}
      style={s().buttonStyle}
      activeStyle={{ opacity: 0.7 }}
      focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
    >
      <Text testID={`tab-${props.tab}-label`} allowFontScaling={false} style={s().labelStyle}>
        {s().label}
        <Text testID={`tab-${props.tab}-count`} allowFontScaling={false} style={s().countStyle}> · {s().count}</Text>
      </Text>
    </Button>
  );
}

/** A slim strip above the list when a newer release is available. */
function UpdateBanner() {
  const s = computed(() => {
    const p = palette();
    const u = updateState();
    const visible = u.phase === 'available' && Boolean(u.version) && dismissedVersion() !== u.version;
    return {
      visible,
      text: `发现新版本 v${u.version || ''}`,
      action: '去更新',
      bg: goldAlpha(0.11),
      border: goldAlpha(0.22),
      fg: p.gold,
      textColor: p.ivory,
      closeColor: p.iconMuted,
    };
  });
  return (
    <If when={s().visible}>
      <View style={{ marginTop: 8, marginHorizontal: PAGE_PAD, height: 40, borderRadius: 12, backgroundColor: s().bg, borderWidth: 1, borderColor: s().border, flexDirection: 'row', alignItems: 'center', paddingLeft: 12, paddingRight: 4 }}>
        <View testID="update-banner" role="button" accessibilityLabel={s().text + '，去更新'} onPress={() => openSettings()} style={{ flex: 1, height: 40, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot color={s().fg} size={5} />
          <Text allowFontScaling={false} style={{ ...labelStyle(13.5, s().textColor, 600, 20), flex: 1, numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().text}</Text>
          <Text allowFontScaling={false} style={{ ...labelStyle(13, s().fg, 600, 20) }}>{s().action} ›</Text>
        </View>
        <IconButton testID="update-dismiss" icon="x" label="稍后再说" onPress={() => dismissUpdate()} size={34} iconSize={14} color={s().closeColor} style={{ borderRadius: 10 }} />
      </View>
    </If>
  );
}

const TAB_INDICATOR_W = 26;

function Tabs() {
  const hairline = computed(() => (palette().isLight ? 'rgba(42,62,88,0.10)' : 'rgba(255,255,255,0.07)'));
  const rowW = signal(0);
  const indicator = computed(() => {
    const w = rowW();
    const index = activeTab() === 'funds' ? 0 : 1;
    // Two equal flex tabs: the indicator centers under the selected label.
    const x = w > 0 ? (index + 0.5) * (w / 2) - TAB_INDICATOR_W / 2 : 0;
    return {
      transform: `translateX(${x}px)`,
      opacity: w > 0 ? 1 : 0,
      backgroundColor: palette().gold,
    } as ViewStyle;
  });
  return (
    <View style={{ backgroundColor: 'transparent', borderBottomWidth: 1, borderColor: hairline(), flexShrink: 0, paddingHorizontal: 8 }}>
      <View style={{ flexDirection: 'row', position: 'relative' }} onLayout={(e) => { rowW.set(e.bounds.size.width); }}>
        <TabButton tab="funds" label="基金" count={snapshot().funds.length} />
        <TabButton tab="stocks" label="股票" count={snapshot().stocks.length} />
        <View
          testID="tab-indicator"
          style={[
            indicator(),
            {
              position: 'absolute',
              left: 0,
              bottom: 0,
              width: TAB_INDICATOR_W,
              height: 3,
              borderRadius: 2,
            },
            {
              transitionProperty: 'transform, opacity',
              transitionDuration: 260,
              transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
            },
          ]}
        />
      </View>
    </View>
  );
}

function MetaDot() {
  return <View style={{ width: 2.5, height: 2.5, borderRadius: 1.5, backgroundColor: palette().metaDot, flexShrink: 0 }} />;
}

function CodeText(props: { children: string }) {
  return (
    <Text allowFontScaling={false} style={{ fontFamily: FONT_NUM, fontSize: 12, lineHeight: 18, letterSpacing: 0.35, color: palette().code, fontVariant: ['tabular-nums'] }}>
      {props.children}
    </Text>
  );
}

// ───────────────────────── empty / loading ─────────────────────────

function emptyState(tab: TabKey) {
  const p = palette();
  return {
    title: `还没有自选${tab === 'funds' ? '基金' : '股票'}`,
    desc: tab === 'funds' ? '点右上角的「+」添加一只基金，盘中估值会自动刷新在这里。' : '点右上角的「+」添加一只股票，A股、港股和美股都能看。',
    buttonLabel: `添加第一只${tab === 'funds' ? '基金' : '股票'}`,
    orbitStyle: {
      width: 64,
      height: 64,
      borderRadius: 22,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: p.emptyOrbitBg,
      backgroundImage: p.emptyOrbitGlow,
      borderWidth: 1,
      borderColor: p.emptyOrbitBorder,
    } as ViewStyle,
    titleStyle: { marginTop: 18, ...labelStyle(16, p.ivory, 600, 23), letterSpacing: 0.2 },
    descStyle: { marginTop: 7, maxWidth: 270, textAlign: 'center' as const, ...labelStyle(13, p.muted, 400, 20) },
    primaryStyle: {
      marginTop: 20,
      height: 46,
      paddingHorizontal: 20,
      borderRadius: 14,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      backgroundColor: p.primaryBg,
      backgroundImage: p.primaryGradient,
      cursor: 'pointer',
    } as ViewStyle,
    primaryText: { ...labelStyle(14.5, p.primaryText, 600, 21), letterSpacing: 0.2 },
    primaryIcon: p.primaryText,
    focusColor: p.goldSoft,
    orbitIcon: p.goldSoft,
  };
}

function EmptyState(props: { tab: TabKey }) {
  const s = computed(() => emptyState(props.tab));
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24, paddingBottom: 40 }}>
      <View style={s().orbitStyle}>
        <Icon name="plus" size={26} color={s().orbitIcon} />
      </View>
      <Text allowFontScaling={false} style={s().titleStyle}>{s().title}</Text>
      <Text allowFontScaling={false} style={s().descStyle}>{s().desc}</Text>
      <Button
        testID="empty-add-btn"
        accessibilityLabel={s().buttonLabel}
        onPress={() => openSearchFor(props.tab)}
        style={s().primaryStyle}
        activeStyle={{ opacity: 0.8 }}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: 2, outlineStyle: 'solid' }}
      >
        <Icon name="plus" size={17} color={s().primaryIcon} />
        <Text allowFontScaling={false} style={s().primaryText}>{s().buttonLabel}</Text>
      </Button>
    </View>
  );
}

function SkeletonRow() {
  const s = computed(() => {
    const p = palette();
    return {
      pulse: { animationName: 'pulse', animationDuration: 1200, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' } as ViewStyle,
      strong: p.skeletonStrong,
      soft: p.skeletonSoft,
      hairline: p.isLight ? 'rgba(42,62,88,0.08)' : 'rgba(255,255,255,0.055)',
    };
  });
  return (
    <View>
      <View style={{ height: ROW_HEIGHT, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <View style={{ gap: 10 }}>
          <View style={[{ width: 150, height: 15, borderRadius: 8, backgroundColor: s().strong }, s().pulse]} />
          <View style={[{ width: 96, height: 11, borderRadius: 6, backgroundColor: s().soft }, s().pulse]} />
        </View>
        <View style={{ gap: 9, alignItems: 'flex-end' }}>
          <View style={[{ width: 70, height: 16, borderRadius: 8, backgroundColor: s().strong }, s().pulse]} />
          <View style={[{ width: 64, height: 22, borderRadius: 8, backgroundColor: s().soft }, s().pulse]} />
        </View>
      </View>
      <View style={{ height: 1, marginHorizontal: PAGE_PAD, backgroundColor: s().hairline }} />
    </View>
  );
}

// ───────────────────────── rows ─────────────────────────

const ROW_BASE: ViewStyle = {
  width: '100%',
  height: ROW_HEIGHT,
  paddingHorizontal: PAGE_PAD,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 12,
  backgroundColor: 'transparent',
  cursor: 'pointer',
};

function rowInteraction() {
  const p = palette();
  return {
    hover: { backgroundColor: ink(p.isLight ? 0.035 : 0.045) } as ViewStyle,
    active: { backgroundColor: ink(p.isLight ? 0.07 : 0.085) } as ViewStyle,
    hairline: p.isLight ? 'rgba(42,62,88,0.085)' : 'rgba(255,255,255,0.06)',
    focusColor: p.goldSoft,
  };
}

function Quote(props: { value: string; empty?: boolean; change?: number | null; redUp?: boolean; threshold?: number; showChange: boolean }) {
  const s = computed(() => {
    const p = palette();
    return {
      valueColor: props.empty ? p.valueEmpty : p.value,
      redUp: props.redUp ?? true,
      threshold: props.threshold ?? 2,
    };
  });
  return (
    <View style={{ flexShrink: 0, alignItems: 'flex-end', gap: 6 }}>
      <Text allowFontScaling={false} style={{ ...numStyle(19, 600, s().valueColor), lineHeight: 24, letterSpacing: 0.2 }}>{props.value}</Text>
      {props.showChange ? <ChangePill change={props.change} redUp={s().redUp} threshold={s().threshold} /> : null}
    </View>
  );
}

function fundRowState(entry: FundView) {
  const p = palette();
  const c = config();
  const snap = snapshot();
  const ready = entry.ready;
  const name = entry.name || entry.code;
  const navLike = entry.kind === 'nav' || entry.kind === 'last';
  const act = rowInteraction();
  return {
    ready,
    name,
    code: entry.code,
    nameColor: p.name,
    metaColor: p.meta,
    badge: entry.badge || '',
    tone: (navLike ? 'nav' : 'est') as 'nav' | 'est',
    value: ready ? formatNumber(entry.value, 4) : '--',
    change: entry.change,
    redUp: c.redUp,
    threshold: c.bigMoveThreshold,
    showCode: Boolean(name !== entry.code),
    statusText: snap.refreshing ? (snap.loaded ? '更新中…' : '加载中…') : '暂无数据',
    aria: `${name} ${entry.code}${ready ? `，${navLike ? '单位净值' : '估算净值'} ${formatNumber(entry.value, 4)}，涨跌幅 ${formatPercent(entry.change)}` : '，暂无数据'}`,
    hoverStyle: act.hover,
    activeStyle: act.active,
    hairline: act.hairline,
    focusColor: act.focusColor,
  };
}

function FundRow(props: { entry: FundView }) {
  const s = computed(() => fundRowState(props.entry));
  function openMenu() {
    const e = props.entry;
    try { Haptics.impact('medium'); } catch { /* no haptics */ }
    rowMenu.set({ kind: 'fund', id: e.code, name: e.name || e.code });
  }
  return (
    <View style={{ width: '100%' }}>
      <View
        testID={`row-fund-${s().code}`}
        role="button"
        accessibilityLabel={s().aria}
        delayLongPress={420}
        onPress={() => {
          const e = props.entry;
          void openDetail('fund', e.code).catch((err) => showToast(`打开失败：${err?.message || err}`, 'error'));
        }}
        onLongPress={openMenu}
        style={ROW_BASE}
        hoverStyle={s().hoverStyle}
        activeStyle={s().activeStyle}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(16.5, s().nameColor, 600, 22), letterSpacing: 0.05, numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().name}</Text>
          <View style={{ height: 19, flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 }}>
            {s().ready
              ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <CodeText>{s().code}</CodeText>
                  <MetaDot />
                  <Badge text={s().badge} tone={s().tone} />
                </View>
              )
              : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  {s().showCode ? <CodeText>{s().code}</CodeText> : null}
                  {s().showCode ? <MetaDot /> : null}
                  <Text allowFontScaling={false} style={{ ...labelStyle(12.5, s().metaColor, 400, 19) }}>{s().statusText}</Text>
                </View>
              )}
          </View>
        </View>
        <Quote value={s().value} empty={!s().ready} showChange={s().ready} change={s().change} redUp={s().redUp} threshold={s().threshold} />
      </View>
      <View style={{ height: 1, marginHorizontal: PAGE_PAD, backgroundColor: s().hairline }} />
    </View>
  );
}

function stockRowState(entry: StockView) {
  const p = palette();
  const c = config();
  const snap = snapshot();
  const ready = entry.ready;
  const name = entry.name || entry.code;
  const act = rowInteraction();
  return {
    ready,
    name,
    code: entry.code,
    nameColor: p.name,
    metaColor: p.meta,
    market: entry.market,
    value: ready ? formatPrice(entry.price) : '--',
    change: entry.change,
    redUp: c.redUp,
    threshold: c.bigMoveThreshold,
    statusText: snap.refreshing ? (snap.loaded ? '更新中…' : '加载中…') : '暂无数据',
    aria: `${name} ${entry.code}，${entry.market}${ready ? `，现价 ${formatPrice(entry.price)}，涨跌幅 ${formatPercent(entry.change)}` : '，暂无数据'}`,
    hoverStyle: act.hover,
    activeStyle: act.active,
    hairline: act.hairline,
    focusColor: act.focusColor,
  };
}

function StockRow(props: { entry: StockView }) {
  const s = computed(() => stockRowState(props.entry));
  function openMenu() {
    const e = props.entry;
    try { Haptics.impact('medium'); } catch { /* no haptics */ }
    rowMenu.set({ kind: 'stock', id: e.secid, name: e.name || e.code });
  }
  return (
    <View style={{ width: '100%' }}>
      <View
        testID={`row-stock-${s().code}`}
        role="button"
        accessibilityLabel={s().aria}
        delayLongPress={420}
        onPress={() => {
          const e = props.entry;
          void openDetail('stock', e.secid).catch((err) => showToast(`打开失败：${err?.message || err}`, 'error'));
        }}
        onLongPress={openMenu}
        style={ROW_BASE}
        hoverStyle={s().hoverStyle}
        activeStyle={s().activeStyle}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(16.5, s().nameColor, 600, 22), letterSpacing: 0.05, numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().name}</Text>
          <View style={{ height: 19, flexDirection: 'row', alignItems: 'center', gap: 7, minWidth: 0 }}>
            {s().ready
              ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <CodeText>{s().code}</CodeText>
                  <MetaDot />
                  <Badge text={s().market} tone="neutral" />
                </View>
              )
              : (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
                  <Badge text={s().market} tone="neutral" />
                  <MetaDot />
                  <Text allowFontScaling={false} style={{ ...labelStyle(12.5, s().metaColor, 400, 19) }}>{s().statusText}</Text>
                </View>
              )}
          </View>
        </View>
        <Quote value={s().value} empty={!s().ready} showChange={s().ready} change={s().change} redUp={s().redUp} threshold={s().threshold} />
      </View>
      <View style={{ height: 1, marginHorizontal: PAGE_PAD, backgroundColor: s().hairline }} />
    </View>
  );
}

// ───────────────────────── watchlist ─────────────────────────

function watchlistState() {
  const p = palette();
  const snap = snapshot();
  const tab = activeTab();
  const entries: Array<FundView | StockView> = tab === 'funds' ? snap.funds : snap.stocks;
  return {
    tab,
    isFunds: tab === 'funds',
    count: entries.length,
    empty: entries.length === 0,
    loading: !snap.loaded && !entries.some((e) => e.ready) && entries.length > 0,
    caption: p.section,
    hint: p.faint,
    captionText: tab === 'funds' ? '自选基金' : '自选股票',
    refreshing: userRefreshing(),
  };
}

function Watchlist() {
  const s = computed(watchlistState);
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <View style={{ height: 36, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexShrink: 0 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(12, s().caption, 500, 18), letterSpacing: 0.55 }}>{s().captionText}</Text>
        {s().empty ? null : (
          <Text allowFontScaling={false} style={{ ...labelStyle(11.5, s().hint, 400, 17), letterSpacing: 0.15 }}>点按看详情 · 长按可移出</Text>
        )}
      </View>
      <View style={{ flex: 1, minHeight: 0 }}>
        {s().empty
          ? <EmptyState tab={s().tab} />
          : s().loading
            ? (
              <View style={{ flex: 1 }}>
                <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
              </View>
            )
            : (
              <If
                when={s().isFunds}
                else={
                  <Scroll
                    testID="stock-scroll"
                    style={{ flex: 1, minHeight: 0 }}
                    contentStyle={{ flexGrow: 1, paddingBottom: 6 }}
                    refreshing={s().refreshing}
                    onRefresh={() => refreshFromPull()}
                    scrollbar={false}
                  >
                    <Each of={snapshot().stocks} key={(st: StockView) => st.secid}>{(item) => <StockRow entry={item()} />}</Each>
                  </Scroll>
                }
              >
                <Scroll
                  testID="fund-scroll"
                  style={{ flex: 1, minHeight: 0 }}
                  contentStyle={{ flexGrow: 1, paddingBottom: 6 }}
                  refreshing={s().refreshing}
                  onRefresh={() => refreshFromPull()}
                  scrollbar={false}
                >
                  <Each of={snapshot().funds} key={(f: FundView) => f.code}>{(item) => <FundRow entry={item()} />}</Each>
                </Scroll>
              </If>
            )}
      </View>
    </View>
  );
}

// ───────────────────────── bottom status strip ─────────────────────────

function footerState() {
  const p = palette();
  const snap = snapshot();
  const tab = activeTab();
  const now = clock();
  const error = tab === 'funds' ? snap.error : snap.stockError || snap.error;
  const interval = Number(config().refreshInterval) || 30;
  const remaining = Math.max(0, Math.ceil((Number(snap.tickAt || now) + interval * 1000 - now) / 1000));
  const countdown = remaining <= 0 ? '即将刷新' : `${remaining} 秒后刷新`;
  // When auto refresh is paused (closed market, lunch break, weekend) the
  // status strip says so instead of counting down to a refresh that never runs.
  const status = !snap.loaded
    ? (snap.refreshing ? '正在获取行情…' : '等待首次更新')
    : error
      ? '更新失败，下拉重试'
      : snap.autoPaused
        ? snap.navWaiting
          ? `更新于 ${formatBJT(snap.updatedAt)} · 已收盘，等待晚间净值`
          : `更新于 ${formatBJT(snap.updatedAt)} · 休市不自动刷新`
        : `更新于 ${formatBJT(snap.updatedAt)} · ${countdown}`;
  return {
    status,
    paused: snap.autoPaused,
    refreshLabel: snap.refreshing ? '正在刷新行情' : '立即刷新行情',
    spin: snap.refreshing ? ({ animationName: 'spin', animationDuration: 950, animationIterationCount: 'infinite', animationTimingFunction: 'linear' } as ImageStyle) : undefined,
    copyStyle: {
      flex: 1,
      minWidth: 0,
      textAlign: 'center',
      fontFamily: FONT_UI,
      fontSize: 12,
      lineHeight: 18,
      letterSpacing: 0.12,
      color: error ? p.footerError : p.footer,
      fontVariant: ['tabular-nums'],
      numberOfLines: 1,
      textOverflow: 'ellipsis',
    } as TextStyle,
    iconColor: p.icon,
    borderColor: ink(p.isLight ? 0.085 : 0.06),
  };
}

function FooterStatus() {
  const s = computed(footerState);
  return (
    <View style={{ flexShrink: 0, height: 46, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4, borderTopWidth: 1, borderColor: s().borderColor }}>
      <IconButton testID="refresh-btn" icon="refresh" label={s().refreshLabel} onPress={() => refreshFromPull()} size={36} iconSize={17} color={s().iconColor} style={{ borderRadius: 12 }} iconStyle={s().spin} />
      <Text testID="status-strip" allowFontScaling={false} style={s().copyStyle}>{s().status}</Text>
      <View style={{ width: 36, height: 36 }} />
    </View>
  );
}

export function MainView() {
  const listOpacity = createAnimatedValue(1);
  const listShift = createAnimatedValue(0);
  let firstTab = true;
  effect(() => {
    activeTab();
    if (firstTab) {
      firstTab = false;
      return;
    }
    // Native-driven entrance of the newly selected list: quick fade + rise.
    listOpacity.set(0.3);
    listShift.set(10);
    listOpacity.timing(1, { duration: 190, easing: 'easeOut' });
    listShift.timing(0, { duration: 230, easing: [0.22, 0.8, 0.24, 1] });
  });
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <Header />
      <Tabs />
      <UpdateBanner />
      <View testID="tab-content" style={{ flex: 1, minHeight: 0, opacity: listOpacity, translate: [0, listShift] }}>
        <Watchlist />
      </View>
      <FooterStatus />
    </View>
  );
}

// ───────────────────────── long-press action sheet ─────────────────────────

function rowSubLabel(kind: 'fund' | 'stock', id: string): string {
  if (kind === 'fund') return `基金 · ${id}`;
  const code = id.slice(id.indexOf('.') + 1);
  return `股票 · ${marketLabel(id)} ${code}`;
}

/** A bottom sheet with the actions of one long-pressed watchlist row. */
export function RowSheet() {
  const target = computed(() => rowMenu());
  const s = computed(() => {
    const p = palette();
    return {
      backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.45)', zIndex: 80, justifyContent: 'flex-end' } as ViewStyle,
      sheet: {
        borderTopLeftRadius: 26,
        borderTopRightRadius: 26,
        paddingTop: 10,
        paddingHorizontal: 16,
        paddingBottom: 14,
        backgroundColor: p.dialogBgColor,
        backgroundImage: p.dialogBg,
        borderTopWidth: 1,
        borderLeftWidth: 1,
        borderRightWidth: 1,
        borderColor: p.dialogBorder,
      } as ViewStyle,
      grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: ink(0.2), marginBottom: 14 } as ViewStyle,
      name: { ...labelStyle(18, p.ivory, 600, 25), numberOfLines: 1, textOverflow: 'ellipsis' } as TextStyle,
      sub: { ...labelStyle(12.5, p.section, 400, 18), marginTop: 3, letterSpacing: 0.2 },
      item: {
        width: '100%',
        minHeight: 54,
        paddingHorizontal: 14,
        borderRadius: 16,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: ink(0.03),
        borderWidth: 1,
        borderColor: ink(p.isLight ? 0.08 : 0.055),
        cursor: 'pointer',
      } as ViewStyle,
      itemHover: { backgroundColor: ink(0.07) } as ViewStyle,
      itemText: { ...labelStyle(15, p.ivory, 500, 22), letterSpacing: 0.15 },
      dangerText: { ...labelStyle(15, p.isLight ? p.danger : p.toastErrorText, 500, 22), letterSpacing: 0.15 },
      dangerBg: dangerTint(0.05),
      iconColor: p.icon,
      dangerIcon: p.isLight ? p.danger : p.toastErrorText,
      gold: p.gold,
      cancel: { height: 50, marginTop: 10, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: ink(0.045), cursor: 'pointer' } as ViewStyle,
      cancelText: { ...labelStyle(15, p.soft, 500, 22), letterSpacing: 0.2 },
    };
  });

  return (
    <If when={target()}>
      {(item) => (
        <View testID="sheet-backdrop" style={s().backdrop} onPress={() => rowMenu.set(null)}>
          <View testID="row-sheet" style={s().sheet} onPress={() => { /* keep taps inside the sheet from closing it */ }}>
            <View style={s().grabber} />
            <View style={{ paddingHorizontal: 4, paddingBottom: 14 }}>
              <Text allowFontScaling={false} style={s().name}>{item().name}</Text>
              <Text allowFontScaling={false} style={s().sub}>{rowSubLabel(item().kind, item().id)}</Text>
            </View>
            <View style={{ gap: 10 }}>
              <Button
                testID="sheet-open"
                accessibilityLabel="查看详情"
                onPress={() => {
                  const t = item();
                  rowMenu.set(null);
                  void openDetail(t.kind, t.id).catch((err) => showToast(`打开失败：${err?.message || err}`, 'error'));
                }}
                style={s().item}
                hoverStyle={s().itemHover}
                activeStyle={{ opacity: 0.8 }}
              >
                <Icon name="external" size={19} color={s().iconColor} />
                <Text allowFontScaling={false} style={s().itemText}>查看详情</Text>
              </Button>
              <Button
                testID="sheet-remove"
                accessibilityLabel="移出自选"
                onPress={() => removeFromMenu(item())}
                style={s().item}
                hoverStyle={s().itemHover}
                activeStyle={{ opacity: 0.8 }}
              >
                <Icon name="trash" size={19} color={s().dangerIcon} />
                <Text allowFontScaling={false} style={s().dangerText}>移出自选</Text>
              </Button>
            </View>
            <Button testID="sheet-cancel" accessibilityLabel="取消" onPress={() => rowMenu.set(null)} style={s().cancel} activeStyle={{ opacity: 0.8 }}>
              <Text allowFontScaling={false} style={s().cancelText}>取消</Text>
            </Button>
          </View>
        </View>
      )}
    </If>
  );
}
