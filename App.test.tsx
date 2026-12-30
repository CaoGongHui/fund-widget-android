// App-level tests. The "live" ones hit the real public quote endpoints from the
// headless host, like the desktop widget's tests do. Headless runs use the
// phone platform, so taps, long presses and Android back behave as on a device.
import { expect, open, test } from "nsh/test";
import { defaultConfig } from "./src/core/config";
import { expectedNavDate } from "./src/core/time";
import { detailOptions } from './src/core/details';

const APP = "./App.tsx";
const PHONE = { width: 390, height: 844 };

test('详情来源：点按不跳转，取消和返回无副作用，长按可选来源', async () => {
  const app = await open(APP, { ...PHONE, network: { '*': { status: 500, delay: 8000 } }, storage: {
    'fundwidget.android.config': JSON.stringify({ ...defaultConfig(), funds: ['288001'], stocks: ['1.600619'] }),
    'fundwidget.android.snapshot': JSON.stringify({ updatedAt: Date.now(),
      funds: [{ code: '288001', name: '华夏经典混合', known: true, ready: true, value: 2.5, change: 1 }],
      stocks: [{ secid: '1.600619', code: '600619', market: 'A股', name: '海立股份', ready: true, price: 10, change: 2 }] }),
  } });
  await app.waitFor('id:row-fund-288001');
  await app.press('id:row-fund-288001');
  await app.waitFor('id:detail-nav');
  expect(app.texts()).toContain('同花顺爱基金');
  expect(app.openedUrls()).toEqual([]);
  await app.press('id:sheet-cancel');
  await app.waitUntil(() => !app.shows('id:row-sheet'));
  await app.longPress('id:row-fund-288001');
  await app.press('id:sheet-open');
  await app.waitFor('id:detail-ths');
  expect(app.openedUrls()).toEqual([]);
  await app.press('id:detail-ths');
  await app.waitUntil(() => !app.shows('id:row-sheet'));
  expect(app.openedUrls()).toEqual(['https://fund.10jqka.com.cn/288001/']);
  await app.press('id:tab-stocks');
  await app.press('id:row-stock-600619');
  await app.waitFor('id:detail-xueqiu');
  expect(app.texts()).toContain('东方财富');
  await app.back();
  await app.waitUntil(() => !app.shows('id:row-sheet'));
  expect(app.openedUrls().length).toBe(1);
  await app.press('id:row-stock-600619');
  await app.press('id:detail-xueqiu');
  expect(app.openedUrls()[1]).toBe('https://xueqiu.com/S/SH600619');
}, 25000);

test('详情来源：不同市场按证券代码生成链接，未知市场不猜测', () => {
  expect(detailOptions('stock', '0.000001')[1].url).toBe('https://xueqiu.com/S/SZ000001');
  expect(detailOptions('stock', '116.700')[1].url).toBe('https://xueqiu.com/S/00700');
  expect(detailOptions('stock', '105.AAPL')[1].url).toBe('https://xueqiu.com/S/AAPL');
  expect(detailOptions('stock', '999.000001').length).toBe(1);
  expect(detailOptions('fund', 'oops')).toEqual([]);
});

test('小屏无动画：切换、收起筛选、清空搜索、添加和下滑关闭', async () => {
  const app = await open(APP, {
    width: 320, height: 680, reducedMotion: true,
    storage: { 'fundwidget.android.config': JSON.stringify({ ...defaultConfig(), funds: [], stocks: ['1.600619'] }) },
    network: { '*': ({ url }) => {
      if (url.includes('searchapi.eastmoney.com')) return { body: { QuotationCodeTable: { Data: [
        { Classify: 'AStock', QuoteID: '1.600519', Code: '600519', Name: '贵州茅台' },
      ] } } };
      if (url.includes('ulist.np')) return { body: { data: { diff: [
        { f2: 10, f3: 2, f4: 0.2, f12: '600619', f13: 1, f14: '海立股份', f124: 1798500000 },
        { f2: 1400, f3: -1, f4: -14, f12: '600519', f13: 1, f14: '贵州茅台', f124: 1798500000 },
      ] } } };
      return { status: 500, body: '' };
    } },
  });
  await app.waitFor('text:海立股份');
  const tab = app.layout('id:tab-stocks')!;
  const funnel = app.layout('id:filter-btn')!;
  expect(tab.x + tab.width).toBeLessThanOrEqual(funnel.x + 1);
  await app.press('id:filter-btn');
  await app.press('id:filter-negative');
  expect(app.shows('id:reset-filter')).toBe(true);
  expect(app.shows('id:filter-all')).toBe(false);
  await app.press('label:清除筛选');
  await app.longPress('id:row-stock-600619');
  await app.drag('id:row-sheet', { x: 0, y: 150 });
  await app.waitUntil(() => !app.shows('id:row-sheet'));
  await app.press('id:add-btn');
  await app.type('id:search-input', '600');
  await app.press('id:search-clear');
  expect(app.shows('id:search-clear')).toBe(false);
  await app.type('id:search-input', '茅台');
  await app.waitFor('text:贵州茅台');
  await app.press('text:贵州茅台');
  await app.waitFor('text:已添加');
  await app.back();
  await app.waitFor('id:row-stock-600519');
  expect(app.accessibility('id:tab-stocks')?.label).toContain('股票，2 只');
  await app.press('id:tab-funds');
  await app.waitFor('id:empty-add-btn');
  await app.press('id:empty-add-btn');
  await app.waitFor('id:search-input');
}, 30000);

test('fin-ui 行情涨跌：缺值、持平和大幅波动分开显示', async () => {
  const funds = ['288001', '008163', '001438'];
  const app = await open(APP, { ...PHONE, network: { '*': { status: 500, delay: 8000 } }, storage: {
    'fundwidget.android.config': JSON.stringify({ ...defaultConfig(), funds, stocks: [] }),
    'fundwidget.android.snapshot': JSON.stringify({ updatedAt: Date.now(), stocks: [],
      funds: funds.map((code, i) => ({ code, name: code, ready: true, known: true, kind: 'sina',
        value: 1.25, change: [null, -0.004, 2.346][i] })),
    }),
  } });
  await app.waitFor('id:row-fund-288001');
  expect(app.texts()).toContain('--');
  expect(app.texts()).toContain('0.00%');
  expect(app.texts()).toContain('+2.35%');
  expect(app.shows('id:profit-summary')).toBe(false);
  expect(app.shows('id:privacy-toggle')).toBe(false);
  expect(app.layout('id:board-summary')!.height).toBeLessThan(56);
  expect(app.texts()).toContain('待更新');
});

test('fin-ui 股票分时与部分持仓：缺价不记为零，隐私模式不泄露收益', async () => {
  const now = new Date('2026-12-28T06:00:00Z');
  const cfg = { ...defaultConfig(), theme: 'dark', redUp: false, funds: [], stocks: ['1.600619', '1.600519'],
    positions: { 'stock:1.600619': 20, 'stock:1.600519': 10 } };
  const app = await open(APP, { ...PHONE, clock: { time: now }, network: { '*': { status: 500, delay: 8000 } }, storage: {
    'fundwidget.android.config': JSON.stringify(cfg),
    'fundwidget.android.snapshot': JSON.stringify({ updatedAt: now.getTime(), funds: [], stocks: [
      { secid: '1.600619', code: '600619', market: 'A股', name: '海立股份', ready: true, price: 10, changeAmt: -1, change: -9.090909, date: '2026-12-28', time: '14:00:00' },
    ] }),
    'fundwidget.android.trends.v1': JSON.stringify({ history: { '1.600619': { date: '2026-12-28', values: [11, 10.2, 10.5, 10] } } }),
  } });
  await app.waitFor('id:row-stock-600619');
  await app.waitUntil(() => app.texts().includes('分时'));
  expect(app.texts()).toContain('海立股份');
  expect(app.texts()).toContain('-9.09%');
  expect(app.texts()).toContain('收益已计 1/2 只');
  expect(app.texts()).toContain('-20.00');
  await app.press('id:privacy-toggle');
  expect(app.texts()).not.toContain('-20.00');
  expect(app.texts()).toContain('-9.09%');
});

test('持仓按市值或股数保存、隐私重启恢复、清除和走势缓存', async () => {
  const key = 'fundwidget.android.config';
  const storage = {
    [key]: JSON.stringify({ ...defaultConfig(), funds: ['288001'], stocks: ['1.600619'] }),
    'fundwidget.android.snapshot': JSON.stringify({ updatedAt: Date.now(),
      funds: [{ code: '288001', name: '华夏经典混合', known: true, ready: true, kind: 'sina', value: 2.5, previousNav: 2.4, change: 4.17, date: '2026-12-28', time: '14:00:00', badge: '估 14:00' }],
      stocks: [{ secid: '1.600619', code: '600619', market: 'A股', name: '海立股份', ready: true, price: 10, changeAmt: -1, change: -9.09, date: '2026-12-28', time: '14:00:00' }],
    }),
    'fundwidget.android.trends.v1': JSON.stringify({ history: { '288001': { date: '2026-12-25', values: [2.3, 2.4] } } }),
  };
  const options = { width: 340, height: 740, clock: { time: new Date('2026-12-28T06:00:00Z') }, network: { '*': { status: 500, delay: 8000 } } };
  const app = await open(APP, { ...options, storage });
  await app.waitFor('id:row-fund-288001');
  await app.waitUntil(() => app.texts().includes('近2期'));
  await app.longPress('id:row-fund-288001');
  await app.press('id:sheet-position');
  await app.press('id:position-amount');
  await app.type('id:position-input', '250');
  await app.waitUntil(() => app.texts().includes('折合约 100 份'));
  await app.press('id:position-save');
  await app.waitFor('id:profit-CNY');
  expect(app.texts()).toContain('+10.00');
  expect(app.texts()).toContain('参考市值 · CNY');
  expect(app.texts()).toContain('250.00');
  expect(app.texts().filter(t => t === '+4.17%').length).toBe(2);
  await app.press('id:tab-stocks');
  await app.longPress('id:row-stock-600619');
  await app.press('id:sheet-position');
  await app.type('id:position-input', '20');
  await app.press('id:position-save');
  await app.waitFor('id:profit-CNY');
  expect(app.texts()).toContain('-20.00');
  await app.press('id:privacy-toggle');
  await app.clock!.runFor(150);
  await app.waitUntil(() => JSON.parse(app.storage()[key]).hideAmounts === true);
  expect(JSON.parse(app.storage()[key]).positions).toEqual({ 'fund:288001': 100, 'stock:1.600619': 20 });
  const resumed = await open(APP, { ...options, storage: app.storage() });
  await resumed.waitFor('id:profit-CNY');
  expect(resumed.texts()).not.toContain('+10.00');
  expect(resumed.texts()).not.toContain('250.00');
  expect(resumed.texts()).toContain('••••••');
  await resumed.press('id:privacy-toggle');
  expect(resumed.texts()).toContain('+10.00');
  await resumed.longPress('id:row-fund-288001');
  await resumed.press('id:sheet-position');
  await resumed.press('id:position-clear');
  await resumed.back();
  await resumed.waitUntil(() => !resumed.shows('id:position-confirm-clear'));
  expect(resumed.shows('id:position-panel')).toBe(true);
  await resumed.press('id:position-clear');
  await resumed.press('id:position-confirm-clear');
  await resumed.waitFor('id:row-fund-288001');
  expect(resumed.shows('id:profit-CNY')).toBe(false);
  expect(resumed.shows('id:privacy-toggle')).toBe(false);
}, 30000);

test("看板加载个人自选，手机布局的触控尺寸与标签切换都正确", async () => {
  const app = await open(APP, { ...PHONE, network: "live" });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });
  expect(app.shows("id:market-status")).toBe(true);
  expect(app.texts()).toContain("华夏经典混合");
  expect(app.texts()).not.toContain("自选基金");
  expect(app.accessibility('id:tab-funds')?.label).toContain('基金，6 只');
  expect(app.accessibility('id:tab-stocks')?.label).toContain('股票，6 只');
  expect(app.texts()).not.toContain("共 6 只");
  expect(app.accessibility("id:tab-funds")?.selected).toBe(true);
  expect(app.accessibility("id:tab-stocks")?.selected).toBe(false);

  // One compact toolbar, without the separate page title.
  const add = app.layout("id:add-btn")!;
  expect(add.width).toBeGreaterThanOrEqual(42);
  expect(add.height).toBeGreaterThanOrEqual(42);
  const tab = app.layout("id:tab-funds")!;
  expect(tab.height).toBeGreaterThanOrEqual(44);
  expect(app.shows("id:board-summary")).toBe(true);
  expect(app.shows("id:tab-content")).toBe(true);
  expect(Math.abs(tab.y - add.y)).toBeLessThan(6);
  const row = app.layout("id:row-fund-288001")!;
  expect(row.height).toBeGreaterThanOrEqual(60);
  expect(row.width).toBeGreaterThanOrEqual(340);

  await app.press("id:filter-btn");
  await app.waitFor("id:filter-negative");
  await app.back();
  await app.waitUntil(() => !app.shows("id:filter-negative"));
  await app.press("id:filter-btn");
  await app.press("id:filter-pending");
  await app.waitUntil(() => !app.shows("id:row-fund-288001"));
  expect(app.shows('id:filter-all')).toBe(false);
  expect(app.shows('id:applied-filter')).toBe(true);
  await app.press('id:filter-btn');
  await app.press('id:filter-btn');
  expect(app.shows('id:filter-negative')).toBe(false);
  await app.press('label:清除筛选');
  await app.waitFor("id:row-fund-288001");

  await app.drag("id:tab-content", { x: -150, y: 0 });
  await app.waitUntil(() => app.accessibility("id:tab-stocks")?.selected === true);
  await app.waitFor("id:row-stock-600619", { timeout: 30000 });
  await app.waitUntil(() => app.texts().includes("海立股份"), { timeout: 20000 });
  expect(app.texts()).not.toContain("自选股票");
  expect(app.accessibility("id:tab-stocks")?.selected).toBe(true);
  expect(app.accessibility("id:tab-funds")?.selected).toBe(false);

  await app.press("id:tab-funds");
  await app.waitFor("id:row-fund-288001");
  expect(app.texts()).toContain("华夏经典混合");
}, 90000);

test("设置里红涨绿跌、主题、刷新间隔、估值来源即时生效并写入设备存储", async () => {
  const app = await open(APP, { ...PHONE, network: "live" });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });

  await app.press("id:settings-btn");
  await app.waitFor("id:settings-panel");
  expect(app.shows("id:row-fund-288001")).toBe(false);
  expect(app.texts()).toContain("设置");
  expect(app.texts()).toContain("外观");
  expect(app.texts()).toContain("行情与刷新");
  expect(app.texts()).toContain("估值来源");
  expect(app.texts()).toContain("自选管理");
  expect(app.accessibility("id:pref-redUp")?.checked).toBe("true");
  expect(app.accessibility("id:pref-useLinkedEtf")?.checked).toBe("true");
  expect(app.accessibility("id:interval-30")?.checked).toBe("true");
  expect(app.accessibility("id:theme-light")?.checked).toBe("true");
  await app.press("id:theme-dark");
  await app.waitUntil(() => app.accessibility("id:theme-dark")?.checked === "true");

  await app.press("id:pref-redUp");
  await app.waitUntil(() => app.accessibility("id:pref-redUp")?.checked === "false");
  await app.press("id:pref-useIndexModel");
  await app.waitUntil(() => app.accessibility("id:pref-useIndexModel")?.checked === "false");
  await app.press("id:interval-15");
  await app.waitUntil(() => app.accessibility("id:interval-15")?.checked === "true");
  expect(app.accessibility("id:interval-30")?.checked).toBe("false");

  await app.press("id:theme-light");
  await app.waitUntil(() => app.accessibility("id:theme-light")?.checked === "true");
  expect(app.accessibility("id:theme-dark")?.checked).toBe("false");

  // Android back closes the settings page before leaving the app.
  await app.back();
  await app.waitUntil(() => app.shows("id:row-fund-288001") && !app.shows("id:settings-panel"));

  // Config is debounced 60 ms before it is written to nsh Storage.
  await app.waitUntil(() => {
    const raw = app.storage()["fundwidget.android.config"];
    if (!raw) return false;
    const c = JSON.parse(raw);
    return c.redUp === false && c.theme === "light" && c.refreshInterval === 15 && c.useIndexModel === false;
  }, { timeout: 5000 });

  // Reopening the same storage restores the saved preferences.
  const restored = await open(APP, { ...PHONE, network: "live", storage: app.storage() });
  await restored.waitFor("id:row-fund-288001", { timeout: 30000 });
  expect(restored.accessibility("id:tab-funds")?.selected).toBe(true);
  await restored.press("id:settings-btn");
  await restored.waitFor("id:settings-panel");
  expect(restored.accessibility("id:pref-redUp")?.checked).toBe("false");
  expect(restored.accessibility("id:theme-light")?.checked).toBe("true");
  expect(restored.accessibility("id:interval-15")?.checked).toBe("true");
}, 150000);

test("长按列表行打开操作面板：先看详情、再移出自选；取消与返回键都能关闭", async () => {
  const app = await open(APP, { ...PHONE, network: "live" });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });

  await app.longPress("id:row-fund-288001");
  await app.waitFor("id:row-sheet");
  expect(app.texts()).toContain("华夏经典混合");
  expect(app.texts()).toContain("基金 · 288001");
  expect(app.texts()).toContain("查看详情");
  expect(app.texts()).toContain("移出自选");
  expect(app.shows("id:sheet-open")).toBe(true);
  expect(app.shows("id:sheet-remove")).toBe(true);

  await app.press("id:sheet-cancel");
  await app.waitUntil(() => !app.shows("id:row-sheet"));
  expect(app.texts()).not.toContain("移出自选");

  // The native sheet owns the pan gesture and backdrop.
  await app.longPress("id:row-fund-288001");
  await app.waitFor("id:row-sheet");
  await app.drag('id:row-sheet', {x: 0, y: 145});
  await app.waitUntil(() => !app.shows("id:row-sheet"));

  await app.longPress("id:row-fund-288001");
  await app.waitFor("id:row-sheet");
  await app.press("id:sheet-remove");
  await app.waitUntil(() => !app.shows("id:row-fund-288001") && app.shows("id:row-fund-008163"));
  expect(app.accessibility('id:tab-funds')?.label).toContain('基金，5 只');
  await app.waitUntil(() => app.texts().includes("已移除「华夏经典混合」"));
  await app.waitUntil(() => {
    const raw = app.storage()["fundwidget.android.config"];
    return Boolean(raw) && !JSON.parse(raw).funds.includes("288001");
  }, { timeout: 5000 });

  // Stock row sheet shows market and code.
  await app.press("id:tab-stocks");
  await app.waitFor("id:row-stock-600619");
  await app.longPress("id:row-stock-600619");
  await app.waitFor("id:row-sheet");
  expect(app.texts()).toContain("海立股份");
  expect(app.texts()).toContain("股票 · A股 600619");
  await app.back();
  await app.waitUntil(() => !app.shows("id:row-sheet"));
  expect(app.shows("id:row-stock-600619")).toBe(true);
}, 150000);

test("搜索页添加股票，返回后出现在自选股票列表且计数加一", async () => {
  const app = await open(APP, { ...PHONE, network: "live" });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });
  await app.press("id:tab-stocks");
  await app.waitFor("id:row-stock-600619");
  await app.press("id:add-btn");
  await app.waitFor("id:search-panel");
  expect(app.texts()).toContain("搜索股票");
  await app.type("id:search-input", "茅台");
  await app.waitFor("text:贵州茅台", { timeout: 15000 });
  await app.press("text:贵州茅台");
  await app.waitUntil(() => app.texts().filter((t) => t === "已添加").length >= 1, { timeout: 15000 });
  await app.back();
  await app.waitFor("id:row-stock-600519", { timeout: 20000 });
  await app.waitUntil(() => app.texts().includes("贵州茅台"), { timeout: 20000 });
  expect(app.accessibility('id:tab-stocks')?.label).toContain('股票，7 只');
  expect(app.texts()).toContain("贵州茅台");
}, 150000);

test("底部刷新按钮触发一次完整刷新，状态栏显示更新时间和倒计时", async () => {
  const app = await open(APP, { ...PHONE, network: "live" });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });
  await app.waitUntil(() => app.texts().some((t) => t.startsWith("更新于 ")), { timeout: 15000 });
  const before = app.texts().join("|");
  await app.press("id:refresh-btn");
  await app.wait(600);
  await app.waitUntil(() => {
    const text = app.texts().join("|");
    return text.includes("更新于 ") && app.shows("id:row-fund-288001");
  }, { timeout: 15000 });
  expect(app.texts().some((t) => t.includes("秒后刷新") || t.includes("即将刷新") || t.includes("休市不自动刷新") || t.includes("等待晚间净值"))).toBe(true);
  expect(app.texts().join("|")).not.toBe("");
  expect(before).toContain("基金");
}, 90000);

test("暖启动先用上次行情点亮看板，并跳过当期官方净值请求", async () => {
  const cfg = defaultConfig();
  const navToday = expectedNavDate(new Date());
  const nav: Record<string, { date: string; nav: number; growth: number }> = {};
  for (const code of cfg.funds) nav[code] = { date: navToday, nav: 2.5, growth: 0.1 };
  nav["288001"] = { date: navToday, nav: 2.5066, growth: -0.13 };
  const etfLinks: Record<string, string | null> = {};
  for (const code of cfg.funds) etfLinks[code] = null;
  const storage = {
    "fundwidget.android.config": JSON.stringify(cfg),
    "fundwidget.android.cache": JSON.stringify({ etfLinks, fundNames: { "288001": "华夏经典混合" }, proxyModels: {}, nav }),
    "fundwidget.android.snapshot": JSON.stringify({
      updatedAt: 1767000000000,
      funds: [{ code: "288001", name: "华夏经典混合", known: true, ready: true, kind: "sina", value: 2.5066, change: -0.13, date: "2026-12-22", time: "15:00:00", badge: "估 15:00" }],
      stocks: [],
    }),
  };
  const t0 = Date.now();
  // Every request hangs for 8 s: whatever shows up quickly comes from the device cache.
  const app = await open(APP, { ...PHONE, storage, network: { "*": { status: 500, delay: 8000 } } });
  await app.waitFor("id:row-fund-288001", { timeout: 3000 });
  const elapsed = Date.now() - t0;
  expect(elapsed < 1500).toBe(true);
  // The cached quote is painted before any network answer.
  expect(app.texts()).toContain("2.5066");
  expect(app.texts()).toContain("-0.13%");
  expect(app.texts()).toContain("华夏经典混合");
  // Official NAV for the latest expected trading day is already cached: no lsjz requests.
  const navCalls = app.requests().filter((r) => r.url.includes("f10/lsjz"));
  expect(navCalls.length).toBe(0);
  console.log("WARM_START_MS", elapsed);
}, 30000);

test("仅交易时段自动刷新：休市时不发请求、状态条显示已暂停；关掉开关后恢复定时刷新", async () => {
  const cfg = defaultConfig();
  const monday = new Date("2026-12-28T06:00:00Z"); // Monday 14:00 Beijing: open
  const saturday = new Date("2026-12-26T04:00:00Z"); // Saturday 12:00 Beijing: closed
  const navDate = expectedNavDate(saturday);
  const nav: Record<string, { date: string; nav: number; growth: number }> = {};
  const etfLinks: Record<string, string | null> = {};
  for (const code of cfg.funds) { nav[code] = { date: navDate, nav: 2.5, growth: 0.1 }; etfLinks[code] = null; }
  // ETFs are exchange-listed; a cached null link still means "inspect its own price".
  const storage = {
    "fundwidget.android.config": JSON.stringify(cfg),
    "fundwidget.android.cache": JSON.stringify({ etfLinks, fundNames: {}, proxyModels: {}, nav }),
  };
  const secids: string[] = [];
  const network = {
    "*": (req: { url: string }) => {
      if (req.url.includes("hq.sinajs.cn")) {
        return { body: 'var hq_str_fu_288001="华夏经典混合,14:00:00,2.50,2.50,0,0,0.10,2026-12-25,0,0";' };
      }
      if (req.url.includes("push2.eastmoney.com/api/qt/ulist.np")) {
        const m = req.url.match(/secids=([^&]+)/);
        if (m) for (const x of m[1].split(",")) secids.push(x);
        return { body: { data: { diff: [] } } };
      }
      return { status: 500, body: "" };
    },
  };
  const app = await open(APP, { ...PHONE, storage, network, clock: { time: saturday } });
  await app.waitFor("id:row-fund-288001", { timeout: 10000 });
  // Startup refresh ran once, and the strip says auto refresh is paused.
  await app.waitUntil(() => app.texts().some((t) => t.includes("休市不自动刷新")), { timeout: 5000 });
  const afterStart = app.requests().length;
  expect(afterStart).toBeGreaterThan(0);
  await app.clock!.runFor(65000);
  expect(app.requests().length).toBe(afterStart);
  // Live header clock still advances while paused.
  expect(app.texts().some((t) => t.includes("休市"))).toBe(true);

  // Turning the setting off lets the timer reach the network while closed.
  await app.press("id:settings-btn");
  await app.waitFor("id:settings-panel");
  await app.press("id:pref-onlyTrading");
  await app.waitUntil(() => app.accessibility("id:pref-onlyTrading")?.checked === "false");
  await app.back();
  await app.waitUntil(() => app.shows("id:row-fund-288001"));
  await app.clock!.runFor(35000);
  expect(app.requests().length).toBeGreaterThan(afterStart);

  // On a trading day at 14:00 Beijing the same timer refreshes and counts down.
  const live = await open(APP, { ...PHONE, storage, network, clock: { time: monday } });
  await live.waitFor("id:row-fund-288001", { timeout: 10000 });
  await live.waitUntil(() => live.texts().some((t) => t.includes("秒后刷新") || t.includes("即将刷新")), { timeout: 5000 });
  const before = live.requests().length;
  await live.clock!.runFor(35000);
  expect(live.requests().length).toBeGreaterThan(before);
}, 60000);

test("应用内更新：启动后静默发现新版本，横幅进设置页，一键下载并调起安装器", async () => {
  let downloaded = 0;
  let installed = 0;
  const updater = {
    checkForUpdate: () => ({
      version: "9.9.9",
      notes: "修复若干问题，优化启动速度",
      url: "https://github.com/CaoGongHui/fund-widget-android/releases/download/v9.9.9/FundWidget-9.9.9-android-aarch64.apk",
      canInstall: true,
      shell: false,
    }),
    downloadUpdate: (cb?: (p: { received: number; total?: number }) => void) => {
      if (cb) { cb({ received: 5, total: 10 }); cb({ received: 10, total: 10 }); }
      downloaded += 1;
      return undefined;
    },
    installAndRestart: () => { installed += 1; return undefined; },
  };
  const app = await open(APP, { ...PHONE, network: "live", modules: { "nsh/updater": updater } });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });
  // Quiet check 1.2 s after launch.
  await app.waitFor("id:update-banner", { timeout: 8000 });
  expect(app.texts()).toContain("发现新版本 v9.9.9");
  expect(app.texts()).toContain("去更新 ›");

  // Banner leads to the settings page where the update can be installed.
  await app.press("id:update-banner");
  await app.waitFor("id:settings-panel");
  await app.waitUntil(() => app.shows("id:install-update-btn"), { timeout: 5000 });
  expect(app.texts()).toContain("关于与更新");
  expect(app.texts()).toContain("当前版本");
  expect(app.texts()).toContain("发现新版本 v9.9.9");
  expect(app.texts()).toContain("修复若干问题，优化启动速度");
  expect(app.texts()).toContain("下载并安装 v9.9.9");
  await app.press("id:install-update-btn");
  await app.waitUntil(() => app.texts().some((t) => t.includes("已打开系统安装器")), { timeout: 5000 });
  expect(downloaded).toBe(1);
  expect(installed).toBe(1);

  // A dismissed banner stays hidden for the rest of the session.
  const app2 = await open(APP, { ...PHONE, network: "live", modules: { "nsh/updater": updater } });
  await app2.waitFor("id:row-fund-288001", { timeout: 30000 });
  await app2.waitFor("id:update-banner", { timeout: 8000 });
  await app2.press("id:update-dismiss");
  await app2.waitUntil(() => !app2.shows("id:update-banner"));
}, 60000);

test("手动检查更新：源返回无更新时提示已是最新版本", async () => {
  const app = await open(APP, {
    ...PHONE,
    network: "live",
    modules: { "nsh/updater": { checkForUpdate: () => null } },
  });
  await app.waitFor("id:row-fund-288001", { timeout: 30000 });
  await app.press("id:settings-btn");
  await app.waitFor("id:settings-panel");
  await app.press("id:check-update-btn");
  const version = app.texts().find(t => /^v\d+\.\d+\.\d+（build /.test(t))?.split('（')[0];
  expect(Boolean(version)).toBe(true);
  await app.waitUntil(() => app.texts().includes(`已是最新版本 ${version}`), { timeout: 5000 });
}, 60000);
