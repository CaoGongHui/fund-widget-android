// The board keeps market data independent of the selected tab and filter.
import { PanResponder, Scroll, Text, View, computed, effect, signal, createAnimatedValue, reduceMotion } from 'nsh';
import { Sparkline } from 'fin-ui';
import { LayeredIcon, SlidersIcon, ChartLinePlusIcon, SettingsIcon } from 'kubai-icons-nsh/layered';
import { Plot, Area, Line } from 'nsh/base/plot';
import { groups, groupNames, splitQuotes, type Group } from '../core/board';
import { trendFor } from '../app/trends';
import { ProfitSummary } from './ProfitSummary';
import type { ViewStyle, TextStyle } from 'nsh';
import { Tabs, TabsList, TabsTrigger, FilterChip, Empty, EmptyTitle, EmptyDescription, EmptyHeader, Button, Skeleton, Card, CardContent } from 'nsh-ui';
import { Haptics } from 'nsh/mobile';
import { snapshot, config, clock, rowMenu, userRefreshing } from '../app/state';
import { refreshFromPull } from '../app/actions';
import { direction, formatBJT, formatNumber, formatPercent, formatPrice, isBigMove } from '../core/format';
import type { FundView, StockView } from '../core/types';
import { activeTab, openSearchFor, openSettings, type TabKey } from './ui-state';
import { dismissedVersion, dismissUpdate, updateState } from '../app/update';
import { Badge, Dot, Icon, IconButton, ChangeText } from './primitives';
import { FONT_NUM, FONT_UI, directionColor, priceConvention, accentTint, ink, labelStyle, numStyle, palette, motion } from './theme';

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

function changeTab(value: string) {
  if (value !== 'funds' && value !== 'stocks') return;
  closeFilters();
  filter.set('all');
  if (activeTab() !== value) {
    try { Haptics.selection(); } catch { /* optional on this device */ }
    activeTab.set(value);
  }
}

function Header() {
  const status = computed(statusInfo);
  const applied = computed(() => filter() !== 'all');
  return (
    <View style={{ paddingHorizontal: PAGE_PAD, flexShrink: 0, paddingBottom: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 52 }}>
        <Tabs value={activeTab()} onChange={({ value }) => changeTab(value)} style={{ flex: 1, minWidth: 0 }}>
          <TabsList variant="line" accessibilityLabel="自选行情" style={{ height: 46 }}>
            <TabsTrigger testID="tab-funds" value="funds" count={String(snapshot().funds.length)}
              accessibilityLabel={'基金，' + snapshot().funds.length + ' 只'} style={tabStyle} labelStyle={tabLabel}>基金</TabsTrigger>
            <TabsTrigger testID="tab-stocks" value="stocks" count={String(snapshot().stocks.length)}
              accessibilityLabel={'股票，' + snapshot().stocks.length + ' 只'} style={tabStyle} labelStyle={tabLabel}>股票</TabsTrigger>
          </TabsList>
        </Tabs>
        <Button testID="filter-btn" variant="ghost" iconOnly accessibilityLabel="筛选涨跌" expandable expanded={filtersOpen()}
          selected={applied()} onPress={() => filtersOpen.set(!filtersOpen())}
          style={[toolbarButton, { backgroundColor: filtersOpen() || applied() ? accentTint(0.12) : 'transparent' }]}>
          <LayeredIcon icon={SlidersIcon} size={26} variant="color" color="#1672DC" />
        </Button>
        <Button testID="add-btn" variant="ghost" iconOnly accessibilityLabel={activeTab() === 'funds' ? '添加基金' : '添加股票'}
          onPress={() => { closeFilters(); filter.set('all'); openSearchFor(activeTab()); }} style={toolbarButton}>
          <LayeredIcon icon={ChartLinePlusIcon} size={26} variant="color" color="#0BAF9C" />
        </Button>
        <Button testID="settings-btn" variant="ghost" iconOnly accessibilityLabel="打开设置"
          onPress={() => { closeFilters(); openSettings(); }} style={toolbarButton}>
          <LayeredIcon icon={SettingsIcon} size={26} variant="color" color={palette().isLight ? '#586F9E' : '#9CB5E5'} />
        </Button>
      </View>
      <View style={{ height: 24, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Dot color={status().open ? palette().liveDot : palette().liveDotClosed} size={6} glow={status().open} pulse={status().open} />
        <Text testID="market-status" style={{ ...labelStyle(12, status().open ? palette().statusOpen : palette().statusClosed, 400, 17), fontVariant: ['tabular-nums'], numberOfLines: 1, textOverflow: 'ellipsis', flex: 1 }}>{status().text}</Text>
      </View>
    </View>
  );
}

const toolbarButton: ViewStyle = { width: 44, height: 44, borderRadius: 22, padding: 0, flexShrink: 0 };
const tabStyle: ViewStyle = { height: 46, paddingHorizontal: 7 };
const tabLabel: TextStyle = { fontSize: 17, fontWeight: 600 };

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
      bg: accentTint(0.11),
      border: accentTint(0.22),
      fg: p.accentText,
      textColor: p.foreground,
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

function EmptyState(props: { tab: TabKey }) {
  const name = computed(() => props.tab === 'funds' ? '基金' : '股票');
  return (
    <Empty style={{ flex: 1, justifyContent: 'center' }}>
      <EmptyHeader>
        <EmptyTitle>还没有自选{name()}</EmptyTitle>
        <EmptyDescription>{props.tab === 'funds' ? '添加基金后，这里会自动刷新盘中估值。' : '支持添加 A 股、港股和美股。'}</EmptyDescription>
      </EmptyHeader>
      <Button testID="empty-add-btn" size="lg" onPress={() => openSearchFor(props.tab)}>
        <Icon name="plus" size={18} color={palette().primaryText} />{'添加第一只' + name()}
      </Button>
    </Empty>
  );
}

function SkeletonRow() {
  return (
    <View style={{ height: ROW_HEIGHT, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
      <View style={{ gap: 9 }}><Skeleton class="h-4 w-36" /><Skeleton class="h-3 w-24" /></View>
      <View style={{ gap: 9 }}><Skeleton class="h-4 w-20" /><Skeleton class="h-3 w-16" /></View>
    </View>
  );
}

// ───────────────────────── rows ─────────────────────────

const ROW_BASE: ViewStyle = {
  width: '100%',
  height: ROW_HEIGHT,
  paddingHorizontal: 12,
  borderTopWidth: 1,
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
    card: { ...ROW_BASE, borderColor: ink(0.065) },
    focusColor: p.focusRing,
  };
}

function Quote(props: { value: string; ready: boolean; change?: number | null }) {
  return (
    <View style={{ flexShrink: 0, minWidth: 81, alignItems: 'flex-end', gap: 2 }}>
      <Text allowFontScaling={false} style={{ ...numStyle(18, 600, props.ready ? palette().value : palette().valueEmpty), lineHeight: 23 }}>{props.value}</Text>
      <If when={props.ready}>
        <ChangeText change={props.change} emphasize={isBigMove(props.change, config().bigMoveThreshold)} />
      </If>
    </View>
  );
}

const entryKey = (q: FundView | StockView) => 'secid' in q ? q.secid : q.code;
const listWidth = signal(0);

function Trend(props: { entry: FundView | StockView }) {
  const data = computed(() => trendFor(props.entry));
  const narrow = computed(() => listWidth() < 360);
  const daily = computed(() => direction(props.entry.change));
  // Sparkline derives its ink from the endpoints. Use its underlying NSH plot
  // when a different interval or a flat series needs the daily quote's color.
  const useSparkline = computed(() => {
    const points = data()?.values;
    if (narrow() || !points || daily() === 'flat') return false;
    const move = points[points.length - 1] - points[0];
    return daily() === 'positive' ? move > 0 : move < 0;
  });
  const inkClass = computed(() => daily() === 'flat' ? 'price-flat'
    : (daily() === 'positive') === config().redUp ? 'price-down' : 'price-up');
  return (
    <View style={{ width: narrow() ? 42 : 64, alignItems: 'center', flexShrink: 0, pointerEvents: 'none' }}>
      <If when={data()}>{(trend) => (
        <If when={useSparkline()} else={
          <Plot class={narrow() ? 'w-10 h-6' : 'w-16 h-6'} interactive={false} data={trend().values.map(value => ({ value }))} y="value">
            <Area curve="linear" class={`fill-${inkClass()}/15`} />
            <Line curve="linear" class={`stroke-${inkClass()} stroke-2`} />
          </Plot>
        }>
          <Sparkline class="w-16 h-6" area values={trend().values} locale="zh-Hans" convention={priceConvention()} />
        </If>
      )}</If>
      <Text testID={`trend-${entryKey(props.entry)}`} allowFontScaling={false} style={labelStyle(10, palette().meta, 400, 14)}>{data()?.label ?? ''}</Text>
    </View>
  );
}

function fundRowState(entry: FundView) {
  const p = palette();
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
          rowMenu.set({ kind: 'fund', id: e.code, name: e.name || e.code, details: true });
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
        <Quote value={s().value} ready={s().ready} change={props.entry.change} />
      </View>
    </View>
  );
}

function stockRowState(entry: StockView) {
  const p = palette();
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
          rowMenu.set({ kind: 'stock', id: e.secid, name: e.name || e.code, details: true });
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
        <Quote value={s().value} ready={s().ready} change={props.entry.change} />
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
    empty: entries.length === 0,
    loading: !snap.loaded && !entries.some((e) => e.ready) && entries.length > 0,
    refreshing: userRefreshing(),
  };
}

const options: Array<Group | 'all'> = ['all', ...groups];
function Filters() {
  return (
    <If when={filtersOpen()}>
      <View style={{ flexDirection: 'row', marginHorizontal: PAGE_PAD, marginBottom: 5, flexShrink: 0 }}>
        <Each of={options} key={(opt) => opt}>{(opt) => (
          <Button variant="ghost" size="sm" testID={`filter-${opt()}`} selected={filter() === opt()}
            onPress={() => { filter.set(opt()); closeFilters(); }}
            style={{ flex: 1, height: 44, paddingHorizontal: 1, backgroundColor: filter() === opt() ? accentTint(0.12) : 'transparent' }}>
            {opt() === 'all' ? '全部' : groupNames[opt() as Group]}
          </Button>
        )}</Each>
      </View>
    </If>
  );
}

function groupColor(group: Group) {
  return directionColor(group === 'pending' ? 'flat' : group);
}

function QuoteList() {
  const s = computed(watchlistState);
  return (
    <Scroll testID={s().tab === 'funds' ? 'fund-scroll' : 'stock-scroll'}
      style={{ flex: 1, minHeight: 0 }} contentStyle={{ flexGrow: 1, paddingHorizontal: PAGE_PAD, paddingBottom: 10, paddingTop: 6 }}
      refreshing={s().refreshing} onRefresh={() => refreshFromPull()} scrollbar={false}>
      <View testID="board-summary" style={{ backgroundColor: palette().surface, backgroundImage: palette().summaryGradient,
        borderRadius: 14, borderWidth: 1, borderColor: palette().surfaceBorder, paddingHorizontal: 10, paddingVertical: 6, gap: 4, marginBottom: 10 }}>
        <ProfitSummary />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Each of={s().buckets.pending.length ? groups : groups.slice(0, 3)} key={(g) => g}>{(g) => (
            <View style={{ flex: 1, flexDirection: 'row', justifyContent: 'center', paddingVertical: 6, alignItems: 'center', gap: 4 }}>
              <Text style={labelStyle(12, palette().muted)}>{groupNames[g()]}</Text>
              <Text style={numStyle(16, 700, groupColor(g()))}>{s().buckets[g()].length}</Text>
            </View>
          )}</Each>
        </View>
      </View>
      <If when={filter() !== 'all' && !filtersOpen()}>
        <View style={{ minHeight: 44, alignItems: 'flex-start', justifyContent: 'center', marginBottom: 6 }}>
          <FilterChip testID="applied-filter" label="筛选" size="sm" valueText={groupNames[filter() as Group]}
            clearButtonAccessibilityLabel="清除筛选" onPress={() => filtersOpen.set(true)} onClear={() => filter.set('all')} />
        </View>
      </If>
      <If when={!s().visible.length}>
        <Button variant="ghost" testID="reset-filter" onPress={() => filter.set('all')} style={{ height: 64 }}>
          暂无匹配行情，查看全部
        </Button>
      </If>
      <Card style={{ overflow: 'hidden', padding: 0, gap: 0 }}>
        <CardContent style={{ padding: 0 }}>
          <Each of={s().visible} key={(g) => g}>{(g) => (
            <View>
              <View style={{ height: 36, flexDirection: 'row', alignItems: 'center', gap: 7, paddingHorizontal: 12, backgroundColor: palette().surface }}>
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
        </CardContent>
      </Card>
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
              <View style={{ flex: 1 }} accessibilityState={{ busy: true }} accessibilityLabel="正在加载行情">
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
    busy: snap.refreshing,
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
      <IconButton testID="refresh-btn" icon="refresh" label={s().refreshLabel} onPress={() => refreshFromPull()} size={36} iconSize={17} color={s().iconColor} loading={s().busy} />
      <Text testID="status-strip" allowFontScaling={false} style={s().copyStyle}>{s().status}</Text>
      <View style={{ width: 36, height: 36 }} />
    </View>
  );
}

export function MainView() {
  const swipe = PanResponder.create({
    onMoveShouldSetPanResponder: (_event, gesture) => {
      const dx = Math.abs(gesture.dx);
      const dy = Math.abs(gesture.dy);
      return dx > 14 && dx > dy * 1.25;
    },
    onPanResponderRelease: (_event, gesture) => {
      if (Math.abs(gesture.dx) < 64) return;
      const next = gesture.dx < 0 ? 'stocks' : 'funds';
      if (activeTab() !== next) {
        try { Haptics.selection(); } catch { /* optional on this device */ }
        activeTab.set(next);
        filter.set('all');
        closeFilters();
      }
    },
    onPanResponderTerminationRequest: () => true,
    onShouldBlockNativeResponder: () => false,
  });
  const listOpacity = createAnimatedValue(1);
  const listShift = createAnimatedValue(0);
  let firstTab = true;
  effect(() => {
    activeTab();
    if (firstTab || reduceMotion()) {
      firstTab = false;
      listOpacity.set(1);
      listShift.set(0);
      return;
    }
    // Native-driven entrance of the newly selected list: quick fade + rise.
    listOpacity.set(0.3);
    listShift.set(10);
    listOpacity.timing(1, { duration: motion.fade, easing: 'easeOut' });
    listShift.timing(0, { duration: motion.panel, easing: [0.22, 0.8, 0.24, 1] });
  });
  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <Header />
      <UpdateBanner />
      <View testID="tab-content" {...swipe.panHandlers} style={{ flex: 1, minHeight: 0, opacity: listOpacity, translate: [0, listShift] }}>
        <Watchlist />
      </View>
      <FooterStatus />
    </View>
  );
}
