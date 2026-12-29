// The board keeps market data independent of the selected tab and filter.
import { Canvas, Scroll, Text, View, computed, effect, signal, createAnimatedValue } from 'nsh';
import { groups, groupNames, splitQuotes, type Group } from '../core/board';
import { trendFor } from '../app/trends';
import { ProfitSummary } from './ProfitSummary';
import type { ViewStyle, TextStyle, ImageStyle } from 'nsh';
import { Button } from 'nsh/base';
import { Haptics } from 'nsh/mobile';
import { snapshot, config, clock, showToast, rowMenu, userRefreshing } from '../app/state';
import { refreshFromPull, refreshNow, openDetail, removeFromMenu } from '../app/actions';
import { formatBJT, formatNumber, formatPercent, formatPrice } from '../core/format';
import { marketLabel } from '../core/markets';
import type { FundView, StockView } from '../core/types';
import { activeTab, editing, screen, openSearchFor, openSettings, type TabKey } from './ui-state';
import { dismissedVersion, dismissUpdate, updateState } from '../app/update';
import { Badge, ChangePill, Dot, Icon, IconButton } from './primitives';
import { FONT_NUM, FONT_UI, changePalette, dangerTint, goldAlpha, ink, labelStyle, numStyle, palette } from './theme';

const ROW_HEIGHT = 66;
const PAGE_PAD = 16;
const filter = signal<Group | 'all'>('all');
const filtersOpen = signal(false);
export function closeFilters() {
  if (!filtersOpen()) return false;
  filtersOpen.set(false);
  return true;
}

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
    addBg: goldAlpha(0.08),
    iconColor: p.gold,
    iconBg: goldAlpha(0.08),
  };
}

function Header() {
  const s = computed(headerState);
  return (
    <View style={{ height: 64, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexShrink: 0 }}>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(21, s().titleColor, 700, 27), letterSpacing: 0.2 }}>自选行情</Text>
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
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        <IconButton testID="filter-btn" icon="funnel" label="筛选涨跌" size={44} iconSize={23}
          active={filtersOpen() || filter() !== 'all'} onPress={() => filtersOpen.set(!filtersOpen())}
          color={filtersOpen() || filter() !== 'all' ? palette().primaryText : s().iconColor}
          background={filtersOpen() || filter() !== 'all' ? palette().primaryBg : s().iconBg} style={{ borderRadius: 22 }} />
        <IconButton
          testID="add-btn"
          icon="bookmark-plus"
          label={s().addLabel}
          onPress={() => { closeFilters(); filter.set('all'); openSearchFor(activeTab()); }}
          size={44}
          iconSize={24}
          color={s().addColor}
          background={s().addBg}
          style={{ borderRadius: 22 }}
        />
        <IconButton
          testID="settings-btn"
          icon="settings"
          label="打开设置"
          onPress={() => { closeFilters(); openSettings(); }}
          size={44}
          iconSize={23}
          color={s().iconColor}
          background={s().iconBg}
          style={{ borderRadius: 22 }}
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
      ...labelStyle(15.5, selected ? p.primaryText : p.tabInactive, selected ? 700 : 500, 21),
      letterSpacing: 0.2,
      transitionProperty: 'color',
      transitionDuration: 180,
      transitionTimingFunction: 'ease-out',
    } as TextStyle,
    countStyle: {
      fontFamily: FONT_UI,
      fontSize: 13,
      fontWeight: 500,
      color: selected ? p.primaryText : p.tabInactive,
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
        closeFilters();
        filter.set('all');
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

function Tabs() {
  const rowW = signal(0);
  const indicator = computed(() => {
    const w = rowW();
    const index = activeTab() === 'funds' ? 0 : 1;
    const x = index * w / 2;
    return {
      width: w / 2,
      transform: `translateX(${x}px)`,
      opacity: w > 0 ? 1 : 0,
      backgroundColor: palette().primaryBg,
    } as ViewStyle;
  });
  return (
    <View style={{ backgroundColor: palette().surface, marginHorizontal: PAGE_PAD, marginVertical: 6, borderRadius: 17, flexShrink: 0, padding: 4 }}>
      <View style={{ flexDirection: 'row', position: 'relative' }} onLayout={(e) => { rowW.set(e.bounds.size.width); }}>
        <View
          testID="tab-indicator"
          style={[
            indicator(),
            {
              position: 'absolute',
              left: 0,
              top: 0, height: 46, borderRadius: 13, pointerEvents: 'none',
            },
            {
              transitionProperty: 'transform, opacity',
              transitionDuration: 260,
              transitionTimingFunction: 'cubic-bezier(0.22, 0.8, 0.24, 1)',
            },
          ]}
        />
        <TabButton tab="funds" label="基金" count={snapshot().funds.length} />
        <TabButton tab="stocks" label="股票" count={snapshot().stocks.length} />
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
    desc: tab === 'funds' ? '添加基金后，这里会自动刷新盘中估值。' : '支持添加 A 股、港股和美股。',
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
  paddingHorizontal: 12,
  borderRadius: 16,
  borderWidth: 1,
  marginBottom: 7,
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
  cursor: 'pointer',
};

function rowInteraction() {
  const p = palette();
  return {
    hover: { backgroundColor: ink(p.isLight ? 0.035 : 0.045) } as ViewStyle,
    active: { backgroundColor: ink(p.isLight ? 0.07 : 0.085) } as ViewStyle,
    card: { ...ROW_BASE, backgroundColor: p.surface, borderColor: p.surfaceBorder },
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
    <View style={{ flexShrink: 0, minWidth: 81, alignItems: 'flex-end', gap: 2 }}>
      <Text allowFontScaling={false} style={{ ...numStyle(18, 600, s().valueColor), lineHeight: 23 }}>{props.value}</Text>
      {props.showChange ? <ChangePill compact change={props.change} redUp={s().redUp} threshold={s().threshold} /> : null}
    </View>
  );
}

const entryKey = (q: FundView | StockView) => 'secid' in q ? q.secid : q.code;
const listWidth = signal(0);

function Trend(props: { entry: FundView | StockView }) {
  const data = computed(() => trendFor(props.entry));
  return (
    <View style={{ width: listWidth() < 360 ? 42 : 56, alignItems: 'center', flexShrink: 0, pointerEvents: 'none' }}>
      <Canvas style={{ width: '100%', height: 24 }} draw={(ctx, size) => {
        const q = props.entry;
        const points = data()?.values;
        if (!points || points.length < 2) return;
        const low = Math.min(...points), range = Math.max(...points) - low;
        ctx.beginPath();
        ctx.strokeStyle = data()?.label === '分时' ? changePalette(q.change, config().redUp).color : palette().gold;
        ctx.lineWidth = 1.7;
        ctx.lineJoin = 'round';
        points.forEach((value, index) => {
          const x = 1 + index * (size.width - 2) / (points.length - 1);
          const y = range ? 3 + (1 - (value - low) / range) * (size.height - 6) : size.height / 2;
          if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.stroke();
      }} />
      <Text testID={`trend-${entryKey(props.entry)}`} allowFontScaling={false} style={labelStyle(10, palette().meta, 400, 14)}>{data()?.label ?? ''}</Text>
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
    card: act.card,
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
        style={s().card}
        hoverStyle={s().hoverStyle}
        activeStyle={s().activeStyle}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(15, s().nameColor, 600, 21), numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().name}</Text>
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
        <Trend entry={props.entry} />
        <Quote value={s().value} empty={!s().ready} showChange={s().ready} change={s().change} redUp={s().redUp} threshold={s().threshold} />
      </View>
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
    card: act.card,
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
        style={s().card}
        hoverStyle={s().hoverStyle}
        activeStyle={s().activeStyle}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 5 }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(15, s().nameColor, 600, 21), numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().name}</Text>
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
        <Trend entry={props.entry} />
        <Quote value={s().value} empty={!s().ready} showChange={s().ready} change={s().change} redUp={s().redUp} threshold={s().threshold} />
      </View>
    </View>
  );
}

// ───────────────────────── watchlist ─────────────────────────

function watchlistState() {
  const snap = snapshot();
  const tab = activeTab();
  const entries: Array<FundView | StockView> = tab === 'funds' ? snap.funds : snap.stocks;
  const buckets = splitQuotes(entries);
  const visible = groups.filter(g => buckets[g].length && (filter() === 'all' || filter() === g));
  return {
    tab,
    buckets, visible,
    count: entries.length,
    empty: entries.length === 0,
    loading: !snap.loaded && !entries.some((e) => e.ready) && entries.length > 0,
    captionText: tab === 'funds' ? '自选基金' : '自选股票',
    refreshing: userRefreshing(),
  };
}

const options: Array<Group | 'all'> = ['all', ...groups];
function Filters() {
  return (
    <If when={filtersOpen() || filter() !== 'all'}>
      <View style={{ flexDirection: 'row', marginHorizontal: PAGE_PAD, marginBottom: 5, flexShrink: 0 }}>
        <Each of={options} key={(opt) => opt}>{(opt) => (
          <Button testID={`filter-${opt()}`} selected={filter() === opt()}
            onPress={() => { filter.set(opt()); closeFilters(); }}
            style={{ flex: 1, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: filter() === opt() ? goldAlpha(0.12) : 'transparent' }}>
            <Text style={labelStyle(13, filter() === opt() ? palette().gold : palette().muted, 600)}>{opt() === 'all' ? '全部' : groupNames[opt() as Group]}</Text>
          </Button>
        )}</Each>
      </View>
    </If>
  );
}

function groupColor(group: Group) {
  return changePalette(group === 'positive' ? 1 : group === 'negative' ? -1 : 0, config().redUp).color;
}

function QuoteList() {
  const s = computed(watchlistState);
  return (
    <Scroll testID={s().tab === 'funds' ? 'fund-scroll' : 'stock-scroll'}
      style={{ flex: 1, minHeight: 0 }} contentStyle={{ flexGrow: 1, paddingHorizontal: PAGE_PAD, paddingBottom: 10, paddingTop: 6 }}
      refreshing={s().refreshing} onRefresh={() => refreshFromPull()} scrollbar={false}>
      <View testID="board-summary" style={{ backgroundColor: palette().surface, backgroundImage: palette().summaryGradient,
        borderRadius: 20, borderWidth: 1, borderColor: palette().surfaceBorder, padding: 14, gap: 10 }}>
        <ProfitSummary />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={labelStyle(15, palette().ivory, 600)}>{s().captionText}</Text>
          <Text style={labelStyle(12, palette().muted)}>{s().buckets.pending.length ? `${s().buckets.pending.length} 只待更新` : `共 ${s().count} 只`}</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Each of={groups.slice(0, 3)} key={(g) => g}>{(g) => (
            <View style={{ flex: 1, paddingVertical: 9, borderRadius: 12, backgroundColor: palette().surface, alignItems: 'center', gap: 2 }}>
              <Text style={numStyle(21, 700, groupColor(g()))}>{s().buckets[g()].length}</Text>
              <Text style={labelStyle(12, palette().muted)}>{groupNames[g()]}</Text>
            </View>
          )}</Each>
        </View>
      </View>
      <If when={!s().visible.length}>
        <Button testID="reset-filter" onPress={() => filter.set('all')} style={{ height: 80, justifyContent: 'center', alignItems: 'center' }}>
          <Text style={labelStyle(14, palette().gold)}>暂无匹配行情，查看全部</Text>
        </Button>
      </If>
      <Each of={s().visible} key={(g) => g}>{(g) => (
        <View>
          <View style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 3 }}>
            <Dot color={groupColor(g())} size={7} />
            <Text style={labelStyle(13, palette().section, 600)}>{groupNames[g()]} · {s().buckets[g()].length}</Text>
          </View>
          <Each of={s().buckets[g()]} key={entryKey}>{(item) => (
            <If when={'secid' in item()} else={<FundRow entry={item() as FundView} />}>
              <StockRow entry={item() as StockView} />
            </If>
          )}</Each>
        </View>
      )}</Each>
      <Text style={{ ...labelStyle(11.5, palette().faint, 400, 20), textAlign: 'center' }}>点按看详情 · 长按可移出</Text>
    </Scroll>
  );
}

function Watchlist() {
  const s = computed(watchlistState);
  return (
    <View style={{ flex: 1, minHeight: 0 }} onLayout={(e) => listWidth.set(e.bounds.size.width)}>
      <Filters />
      <View style={{ flex: 1, minHeight: 0 }}>
        {s().empty
          ? <EmptyState tab={s().tab} />
          : s().loading
            ? (
              <View style={{ flex: 1 }}>
                <SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow /><SkeletonRow />
              </View>
            )
            : <If when={s().tab === 'funds'} else={<QuoteList />}><QuoteList /></If>}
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
    <View style={{ flexShrink: 0, height: 46, paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: palette().surface, borderTopWidth: 1, borderColor: s().borderColor }}>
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
                testID="sheet-position" accessibilityLabel="编辑持仓"
                onPress={() => {
                  const t = item();
                  const q = t.kind === 'fund' ? snapshot().funds.find(f => f.code === t.id) : snapshot().stocks.find(st => st.secid === t.id);
                  rowMenu.set(null);
                  if (!q) return showToast('自选项已失效', 'error');
                  editing.set({ ...q });
                  screen.set('position');
                }} style={s().item} hoverStyle={s().itemHover} activeStyle={{ opacity: 0.8 }}>
                <Icon name="wallet" size={19} color={s().gold} />
                <Text style={s().itemText}>编辑持仓</Text>
              </Button>
              <Button
                testID="sheet-remove"
                accessibilityLabel="移出自选"
                onPress={() => {
                  if (config().positions[`${item().kind}:${item().id}`]) {
                    rowMenu.set(null);
                    showToast('请先在编辑持仓中清除持仓', 'error');
                  } else removeFromMenu(item());
                }}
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
