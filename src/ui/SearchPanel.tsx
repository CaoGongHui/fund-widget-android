// Add-to-watchlist page on Android: a back button beside the search field,
// a mode line, and a flat result list where tapping a row adds it.
import { Scroll, Text, View, computed, signal, cleanup } from 'nsh';
import type { ViewStyle, TextStyle } from 'nsh';
import { Button, Input } from 'nsh/base';
import { config, showToast } from '../app/state';
import { addFund, addStock } from '../app/actions';
import { errorText } from '../app/market';
import { searchFunds, searchStocks } from '../core/fundApi';
import type { FundSearchResult, StockSearchResult } from '../core/types';
import { closeOverlay, searchAdding, searchFor } from './ui-state';
import { Icon, IconButton } from './primitives';
import { FONT_NUM, FONT_UI, dangerTint, goldAlpha, ink, labelStyle, numStyle, palette, successTint, warningTint } from './theme';

type Entry =
  | { kind: 'fund'; code: string; name: string; type: string; direct?: boolean }
  | { kind: 'stock'; secid: string; code: string; name: string; type: string };

const PAGE_PAD = 16;
const entryKey = (e: Entry) => (e.kind === 'fund' ? `fund:${e.code}` : `stock:${e.secid}`);
const isEntryAdded = (e: Entry): boolean => {
  const c = config();
  return e.kind === 'fund' ? c.funds.includes(e.code) : c.stocks.includes(e.secid);
};

function resultState(entry: Entry) {
  const p = palette();
  const e: Entry = entry;
  const c = config();
  const key = entryKey(e);
  const added = e.kind === 'fund' ? c.funds.includes(e.code) : c.stocks.includes(e.secid);
  const pending = searchAdding().includes(key);
  const disabled = added || pending;
  const displayName = e.kind === 'fund' && e.direct ? `直接添加基金 ${e.code}` : e.name || e.code;
  const meta = e.kind === 'fund' && e.direct ? '按 6 位代码直接加入自选' : `${e.code} · ${e.type || (e.kind === 'fund' ? '基金' : '证券')}`;
  return {
    key,
    added,
    pending,
    disabled,
    displayName,
    meta,
    metaColor: p.resultMeta,
    rowStyle: {
      width: '100%',
      minHeight: 66,
      paddingVertical: 10,
      paddingHorizontal: PAGE_PAD,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: 'transparent',
      cursor: disabled ? 'default' : 'pointer',
    } as ViewStyle,
    hoverStyle: disabled ? undefined : ({ backgroundColor: ink(0.035) } as ViewStyle),
    activeStyle: disabled ? undefined : ({ backgroundColor: ink(0.07) } as ViewStyle),
    hairline: p.isLight ? 'rgba(42,62,88,0.085)' : 'rgba(255,255,255,0.06)',
    nameStyle: { ...labelStyle(15.5, added ? p.resultAddedName : p.resultName, 600, 22), numberOfLines: 1, textOverflow: 'ellipsis' } as TextStyle,
    actionStyle: {
      flexShrink: 0,
      height: 34,
      paddingHorizontal: 12,
      borderRadius: 10,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: added || pending ? successTint(0.11) : goldAlpha(0.12),
    } as ViewStyle,
    actionColor: added || pending ? p.success : p.gold,
    actionLabel: added ? '已添加' : pending ? '添加中…' : '添加',
    aria: `${displayName}，${added ? '已添加' : pending ? '正在添加' : '点击添加'}`,
    focusColor: p.goldSoft,
  };
}

function ResultRow(props: { entry: Entry; onAdd: (e: Entry) => void }) {
  const s = computed(() => resultState(props.entry));
  return (
    <View style={{ width: '100%' }}>
      <Button
        testID={`result-${s().key}`}
        disabled={s().disabled}
        accessibilityLabel={s().aria}
        onPress={() => props.onAdd(props.entry)}
        style={s().rowStyle}
        hoverStyle={s().hoverStyle}
        activeStyle={s().activeStyle}
        focusVisibleStyle={{ outlineWidth: 2, outlineColor: s().focusColor, outlineOffset: -2, outlineStyle: 'solid' }}
      >
        <View style={{ flex: 1, minWidth: 0, gap: 4 }}>
          <Text allowFontScaling={false} style={s().nameStyle}>{s().displayName}</Text>
          <Text allowFontScaling={false} style={{ fontFamily: FONT_UI, fontSize: 12.5, lineHeight: 18, color: s().metaColor, numberOfLines: 1, textOverflow: 'ellipsis' }}>{s().meta}</Text>
        </View>
        <View style={s().actionStyle}>
          {s().pending && !s().added
            ? <Icon name="refresh" size={13} color={s().actionColor} style={{ animationName: 'spin', animationDuration: 800, animationIterationCount: 'infinite', animationTimingFunction: 'linear' }} />
            : <Icon name={s().added ? 'check' : 'plus'} size={14} color={s().actionColor} />}
          <Text allowFontScaling={false} style={{ ...labelStyle(13, s().actionColor, 600, 18), letterSpacing: 0.1 }}>{s().actionLabel}</Text>
        </View>
      </Button>
      <View style={{ height: 1, marginHorizontal: PAGE_PAD, backgroundColor: s().hairline }} />
    </View>
  );
}

function hintState(isFunds: boolean) {
  const p = palette();
  return {
    examples: isFunds ? ['005827', '沪深300', 'YFDLC'] : ['600519', '茅台', 'gzmt', 'AAPL'],
    orbit: {
      width: 60,
      height: 60,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: p.emptyOrbitBg,
      backgroundImage: p.emptyOrbitGlow,
      borderWidth: 1,
      borderColor: p.emptyOrbitBorder,
    } as ViewStyle,
    orbitIcon: p.goldSoft,
    title: isFunds ? '搜索基金' : '搜索股票',
    desc: isFunds ? '输入 6 位基金代码、基金名称或拼音首字母，点一下结果就会加入自选。' : '输入股票代码、名称或拼音首字母，A股、港股和美股都可以添加。',
    titleColor: p.hintTitle,
    descColor: p.hintDesc,
    chipBg: ink(0.05),
    chipBorder: ink(0.07),
    chipText: p.exampleText,
  };
}

function Hint(props: { isFunds: boolean }) {
  const s = computed(() => hintState(props.isFunds));
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, paddingBottom: 48 }}>
      <View style={s().orbit}>
        <Icon name="search" size={24} color={s().orbitIcon} />
      </View>
      <Text allowFontScaling={false} style={{ marginTop: 16, ...labelStyle(15, s().titleColor, 600, 22) }}>{s().title}</Text>
      <Text allowFontScaling={false} style={{ marginTop: 7, maxWidth: 270, textAlign: 'center', ...labelStyle(13, s().descColor, 400, 20) }}>{s().desc}</Text>
      <View style={{ marginTop: 16, flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 }}>
        <Each of={s().examples} key={(x) => x}>{(item) => (
          <View style={{ height: 30, paddingHorizontal: 11, borderRadius: 9, backgroundColor: s().chipBg, borderWidth: 1, borderColor: s().chipBorder, alignItems: 'center', justifyContent: 'center' }}>
            <Text allowFontScaling={false} style={{ ...numStyle(12.5, 500, s().chipText), lineHeight: 18, letterSpacing: 0.25 }}>{item()}</Text>
          </View>
        )}</Each>
      </View>
    </View>
  );
}

function SkeletonRows() {
  const s = computed(() => {
    const p = palette();
    return {
      strong: p.skeletonStrong,
      soft: p.skeletonSoft,
      hairline: p.isLight ? 'rgba(42,62,88,0.08)' : 'rgba(255,255,255,0.055)',
    };
  });
  return (
    <View>
      <Each of={[1, 2, 3, 4]}>{(n) => (
        <View>
          <View style={{ height: 66, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <View style={{ width: '46%', gap: 8 }}>
              <View style={{ width: '70%', height: 14, borderRadius: 7, backgroundColor: s().strong, animationName: 'pulse', animationDuration: 1200, animationIterationCount: 'infinite', animationTimingFunction: 'ease-in-out' }} />
              <View style={{ width: '52%', height: 10, borderRadius: 5, backgroundColor: s().soft }} />
            </View>
            <View style={{ width: 68, height: 34, borderRadius: 10, backgroundColor: s().soft }} />
          </View>
          <View style={{ height: 1, marginHorizontal: PAGE_PAD, backgroundColor: s().hairline }} />
        </View>
      )}</Each>
    </View>
  );
}

function messageState(tone: 'empty' | 'error') {
  const p = palette();
  const error = tone === 'error';
  return {
    orbit: {
      width: 60,
      height: 60,
      borderRadius: 20,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: error ? warningTint(0.09) : ink(0.045),
      borderWidth: 1,
      borderColor: error ? warningTint(0.18) : ink(0.08),
    } as ViewStyle,
    icon: error ? 'alert' : 'search',
    iconColor: error ? p.warning : p.iconStrong,
    titleColor: p.hintTitle,
    descColor: p.hintDesc,
  };
}

function Message(props: { tone: 'empty' | 'error'; title: string; desc: string }) {
  const s = computed(() => messageState(props.tone));
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 26, paddingBottom: 48 }}>
      <View style={s().orbit}>
        <Icon name={s().icon as any} size={24} color={s().iconColor} />
      </View>
      <Text allowFontScaling={false} style={{ marginTop: 16, ...labelStyle(15, s().titleColor, 600, 22) }}>{props.title}</Text>
      <Text allowFontScaling={false} style={{ marginTop: 7, maxWidth: 270, textAlign: 'center', ...labelStyle(13, s().descColor, 400, 20) }}>{props.desc}</Text>
    </View>
  );
}

function searchChrome() {
  const p = palette();
  return {
    backColor: p.iconStrong,
    backBg: ink(0.048),
    backHover: ink(0.09),
    backBorder: ink(p.isLight ? 0.09 : 0.055),
    titleColor: p.ivory,
    subtitleColor: p.section,
    box: {
      flex: 1,
      minWidth: 0,
      height: 46,
      paddingLeft: 12,
      paddingRight: 6,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      borderRadius: 14,
      backgroundColor: p.inputBg,
      borderWidth: 1,
      borderColor: p.inputBorder,
    } as ViewStyle,
    boxFocus: {
      borderColor: p.inputFocusBorder,
      backgroundColor: p.inputFocusBg,
      boxShadow: `0 0 0 3px ${p.inputFocusRing}`,
    } as ViewStyle,
    searchIcon: p.searchIcon,
    inputStyle: {
      flex: 1,
      minWidth: 0,
      height: 44,
      padding: 0,
      margin: 0,
      borderWidth: 0,
      backgroundColor: 'transparent',
      fontFamily: FONT_UI,
      fontSize: 15,
      color: p.inputText,
      placeholderColor: p.placeholder,
      caretColor: p.gold,
      letterSpacing: 0.15,
    } as TextStyle,
    clearColor: p.iconMuted,
    clearHover: ink(0.08),
    errorTextColor: p.isLight ? p.danger : p.toastErrorText,
    errorBg: dangerTint(0.085),
    errorBorder: dangerTint(0.16),
    focusColor: p.goldSoft,
    divider: ink(p.isLight ? 0.085 : 0.06),
  };
}

export function SearchPanel() {
  const kind = searchFor();
  const isFunds = kind === 'funds';
  const query = signal('');
  const loading = signal(false);
  const results = signal<Array<FundSearchResult | StockSearchResult>>([]);
  const directCode = signal<string | null>(null);
  const error = signal<string | null>(null);
  const actionError = signal('');
  let timer: ReturnType<typeof setTimeout> | null = null;
  let seq = 0;
  let inputRef: { focus(): void } | null = null;
  const chrome = computed(searchChrome);

  const entries = computed<Entry[]>(() => {
    const list: Entry[] = [];
    const direct = directCode();
    if (direct) list.push({ kind: 'fund', code: direct, name: '', type: '', direct: true });
    for (const item of results()) {
      if (kind === 'funds') {
        const f = item as FundSearchResult;
        list.push({ kind: 'fund', code: f.code, name: f.name, type: f.type });
      } else {
        const st = item as StockSearchResult;
        list.push({ kind: 'stock', secid: st.secid, code: st.code, name: st.name, type: st.type });
      }
    }
    return list;
  });

  const viewState = computed(() => ({
    showHint: !loading() && !error() && !query().trim(),
    showLoading: loading(),
    showError: !loading() && Boolean(error()),
    showNoResult: !loading() && !error() && Boolean(query().trim()) && entries().length === 0,
    errorText: error() || '',
    hasQuery: query().trim().length > 0,
  }));

  async function doSearch(my: number, raw: string): Promise<void> {
    try {
      let list: Array<FundSearchResult | StockSearchResult> = [];
      let direct: string | null = null;
      if (kind === 'funds') {
        const codeInText = (raw.match(/(?<!\d)\d{6}(?!\d)/) || [])[0];
        list = await searchFunds(codeInText || raw);
        if (my !== seq) return;
        if (codeInText && !list.some((f) => (f as FundSearchResult).code === codeInText)) direct = codeInText;
      } else {
        list = await searchStocks(raw);
        if (my !== seq) return;
      }
      results.set(list);
      directCode.set(direct);
      error.set(null);
      loading.set(false);
    } catch (err) {
      if (my !== seq) return;
      results.set([]);
      directCode.set(null);
      error.set(errorText(err));
      loading.set(false);
    }
  }

  function handleInput(value: string): void {
    query.set(value);
    actionError.set('');
    seq += 1;
    if (timer) clearTimeout(timer);
    timer = null;
    results.set([]);
    directCode.set(null);
    error.set(null);
    if (!value.trim()) {
      loading.set(false);
      return;
    }
    loading.set(true);
    const my = seq;
    timer = setTimeout(() => {
      timer = null;
      void doSearch(my, value.trim());
    }, 260);
  }

  async function addEntry(entry: Entry): Promise<void> {
    const key = entryKey(entry);
    if (isEntryAdded(entry) || searchAdding().includes(key)) return;
    actionError.set('');
    searchAdding.set([...searchAdding(), key]);
    try {
      if (entry.kind === 'fund') {
        if (entry.direct) addFund(entry.code, '');
        else addFund(entry.code, entry.name);
      } else {
        addStock(entry.secid);
      }
    } catch (err) {
      actionError.set(`添加失败：${errorText(err)}`);
    } finally {
      searchAdding.set(searchAdding().filter((k) => k !== key));
    }
  }

  function submitFirst(): void {
    if (viewState().showLoading || error()) return;
    const next = entries().find((e) => !isEntryAdded(e) && !searchAdding().includes(entryKey(e)));
    if (next) void addEntry(next);
    else if (query().trim()) showToast('没有可添加的新结果');
  }

  function close(): void {
    if (timer) clearTimeout(timer);
    timer = null;
    seq += 1;
    searchAdding.set([]);
    closeOverlay();
  }

  cleanup(() => {
    if (timer) clearTimeout(timer);
    timer = null;
    seq += 1;
  });

  const placeholder = computed(() => (isFunds ? '搜索基金：代码 / 名称 / 拼音' : '搜索股票：代码 / 名称 / 拼音'));
  const modeLine = computed(() => (isFunds ? '添加基金 · A股场外基金按估值或净值显示' : '添加股票 · 支持 A股、港股、美股'));

  return (
    <View style={{ flex: 1, minHeight: 0 }}>
      <View style={{ flexShrink: 0, paddingTop: 8, paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <IconButton
          testID="search-back"
          icon="arrowLeft"
          label="返回行情列表"
          onPress={close}
          size={42}
          iconSize={20}
          background={chrome().backBg}
          hoverBackground={chrome().backHover}
          color={chrome().backColor}
          style={{ borderRadius: 14, borderWidth: 1, borderColor: chrome().backBorder }}
        />
        <View style={chrome().box} focusWithinStyle={chrome().boxFocus}>
          <Icon name="search" size={18} color={chrome().searchIcon} />
          <Input
            testID="search-input"
            ref={(node: { focus(): void } | null) => { inputRef = node; }}
            autoFocus
            value={query()}
            onChange={(e: { value: string }) => handleInput(e.value)}
            onSubmit={() => submitFirst()}
            onKeyDown={(e: { key: string }) => {
              if (e.key === 'Escape') close();
            }}
            accessibilityLabel={isFunds ? '搜索基金' : '搜索股票'}
            autoCorrect={false}
            autoCapitalize="none"
            placeholder={placeholder()}
            style={chrome().inputStyle}
          />
          {viewState().hasQuery ? (
            <IconButton icon="x" label="清空搜索" onPress={() => { handleInput(''); inputRef?.focus(); }} size={34} iconSize={15} color={chrome().clearColor} hoverBackground={chrome().clearHover} style={{ borderRadius: 10 }} />
          ) : null}
        </View>
      </View>

      <View style={{ flexShrink: 0, height: 34, paddingHorizontal: PAGE_PAD, flexDirection: 'row', alignItems: 'center', paddingTop: 8 }}>
        <Text allowFontScaling={false} style={{ ...labelStyle(12, chrome().subtitleColor, 500, 18), letterSpacing: 0.3 }}>{modeLine()}</Text>
      </View>

      <View style={{ flex: 1, minHeight: 0 }}>
        {viewState().showHint
          ? <Hint isFunds={isFunds} />
          : viewState().showLoading
            ? <SkeletonRows />
            : viewState().showError
              ? <Message tone="error" title="搜索暂时不可用" desc={`${viewState().errorText}。请检查网络后再试一次。`} />
              : viewState().showNoResult
                ? <Message tone="empty" title={`没有找到匹配的${isFunds ? '基金' : '股票'}`} desc={isFunds ? '换个名称或拼音首字母试试，也可以直接输入完整的 6 位基金代码。' : '换个关键词试试，例如股票代码、股票简称或拼音首字母。'} />
                : (
                  <Scroll style={{ flex: 1, minHeight: 0 }} contentStyle={{ paddingBottom: 6 }} keyboardShouldPersistTaps="always">
                    <Each of={entries()} key={(e: Entry) => entryKey(e)}>{(item) => <ResultRow entry={item()} onAdd={(e) => { void addEntry(e); }} />}</Each>
                  </Scroll>
                )}
      </View>

      {actionError() ? (
        <View style={{ flexShrink: 0, marginHorizontal: PAGE_PAD, marginBottom: 8, paddingVertical: 8, paddingHorizontal: 11, borderRadius: 11, backgroundColor: chrome().errorBg, borderWidth: 1, borderColor: chrome().errorBorder }}>
          <Text allowFontScaling={false} style={{ ...labelStyle(12.5, chrome().errorTextColor, 400, 19) }}>{actionError()}</Text>
        </View>
      ) : null}
    </View>
  );
}
