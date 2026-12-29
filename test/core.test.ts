import { expect, test } from "nsh/test";
import { decodeGBK } from "../src/core/gbk";
import { parseSina, isEtf, isExchangeListed } from "../src/core/fundApi";
import { pickValuation } from "../src/core/valuation";
import { fitProxyModel, applyProxyModel } from "../src/core/proxyModel";
import { isOpenAt, isMarketOpen, marketLabel, MARKETS } from "../src/core/markets";
import { aShareStatus, isTradingTime, isNavWindow, expectedNavDate } from "../src/core/time";
import { normalizeConfig, normalizeCache, defaultConfig, emptyCache, PERSONAL_FUNDS, PERSONAL_STOCKS } from "../src/core/config";
import { direction, formatPercent, formatPrice, formatNumber, formatBJT, isBigMove } from "../src/core/format";
import { Storage } from "nsh";
import { CONFIG_KEY, CACHE_KEY, SNAPSHOT_KEY, loadConfig, readCacheFile, readSnapshotFile, writeCacheFile, writeConfigFile, writeSnapshotFile } from "../src/app/storage";

// ── GBK ──────────────────────────────────────────────────────────────────

test("GBK decodes ASCII, Chinese fund names and mixed ETF names", () => {
  // GBK bytes produced from the WHATWG encoder: 华夏经典混合 / 易方达瑞享混合E / 南方标普红利低波50ETF联接A
  const hex = "bbaacfc4beadb5e4bbecbacf7cd2d7b7bdb4efc8f0cfedbbecbacf457cc4cfb7bdb1eac6d5baecc0fbb5cdb2a83530455446c1aabdd341";
  const bytes = new Uint8Array(hex.match(/../g)!.map((x) => parseInt(x, 16)));
  const text = decodeGBK(bytes);
  expect(text).toBe("华夏经典混合|易方达瑞享混合E|南方标普红利低波50ETF联接A");
  expect(decodeGBK(new Uint8Array([0x41, 0x42, 0x43]))).toBe("ABC");
  expect(decodeGBK(new Uint8Array([0x80]))).toBe("€");
});

// ── fundApi pure helpers ─────────────────────────────────────────────────

test("parseSina reads estimates and marks empty codes as null", () => {
  const text =
    'var hq_str_fu_288001="华夏经典混合,10:04:00,2.5381,2.5390,0,0,-0.035,2026-12-22,0,0";\nvar hq_str_fu_000001="";';
  const m = parseSina(text);
  expect(m.get("288001")?.name).toBe("华夏经典混合");
  expect(m.get("288001")?.estimate).toBe(2.5381);
  expect(m.get("288001")?.change).toBe(-0.035);
  expect(m.get("000001")).toBeNull();
});

test("ETF and exchange-listed prefix rules match the original plugin", () => {
  for (const code of ["510300", "518680", "588000", "159915"]) expect(isEtf(code)).toBe(true);
  expect(isEtf("519674")).toBe(false);
  expect(isEtf("161725")).toBe(false);
  expect(isExchangeListed("518680")).toBe(true);
  expect(isExchangeListed("161725")).toBe(true);
  expect(isExchangeListed("519674")).toBe(false);
});

// ── valuation ────────────────────────────────────────────────────────────

const sina = (date: string, change: number) => ({ code: "x", name: "x", time: `${date} 14:50:00`, estimate: 1.01, lastNav: 1, change });
const nav = (date: string, growth: number | null) => ({ date, nav: 1.2, growth });
const etf = (date: string, change: number) => ({ code: "515450", price: 1.5, change, date, time: "14:55:00", changeAmt: null, name: "ETF" });

test("intraday shows Sina estimate; official NAV wins once published", () => {
  expect(pickValuation({ sina: sina("2026-11-06", 1), nav: nav("2026-11-05", 0.5), etf: null })?.kind).toBe("sina");
  const official = pickValuation({ sina: sina("2026-11-06", 1), nav: nav("2026-11-06", 0.8), etf: null });
  expect(official?.kind).toBe("nav");
  expect(official?.value).toBe(1.2);
});

test("linked ETF estimate uses ratio 0.95 and its own NAV base", () => {
  const v = pickValuation({ sina: sina("2026-11-06", 1.22), nav: nav("2026-11-05", -0.62), etf: etf("2026-11-06", 1.5), index: null }, 0.95);
  expect(v?.kind).toBe("etf");
  expect(v?.change).toBeCloseTo(1.425, 6);
  expect(v?.value).toBeCloseTo(1.2 * (1 + 1.425 / 100), 6);
});

test("on-exchange ETF uses its own price without discount", () => {
  const self = { ...etf("2026-11-06", 0.8), code: "510300", ratio: 1, self: true };
  const v = pickValuation({ sina: sina("2026-11-06", 1.3), nav: nav("2026-11-05", 0.2), etf: self, index: null }, 0.95);
  expect(v?.kind).toBe("etf");
  expect(v?.change).toBeCloseTo(0.8, 6);
});

test("stale ETF falls back to Sina; no estimate shows latest NAV without change", () => {
  expect(pickValuation({ sina: sina("2026-11-06", 1.1), nav: nav("2026-11-06", 0.8), etf: etf("2026-11-05", 2), index: null })?.kind).toBe("nav");
  expect(pickValuation({ sina: null, nav: nav("2026-11-05", 0.4), etf: null, index: null })?.kind).toBe("last");
  expect(pickValuation({})).toBeNull();
});

test("index model estimates when Sina is absent and yields to official NAV", () => {
  const idx = { change: 1.1, date: "2026-11-06", time: "14:51:00" };
  const v = pickValuation({ sina: null, nav: nav("2026-11-05", 0.4), etf: null, index: idx });
  expect(v?.kind).toBe("index");
  expect(v?.change).toBeCloseTo(1.1, 6);
  expect(pickValuation({ sina: null, nav: nav("2026-11-06", 0.9), etf: null, index: idx })?.kind).toBe("nav");
});

// ── index proxy model ────────────────────────────────────────────────────

function rng(seed: number) {
  return () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648 - 0.5;
  };
}

test("proxy model recovers index weights and rejects unrelated funds", () => {
  const r = rng(1);
  const a: Record<string, number> = {};
  const b: Record<string, number> = {};
  const navChanges: Record<string, number> = {};
  for (let i = 0; i < 80; i++) {
    const d = `2026-${String(1 + Math.floor(i / 28)).padStart(2, "0")}-${String(1 + (i % 28)).padStart(2, "0")}`;
    a[d] = r() * 4;
    b[d] = r() * 2;
    navChanges[d] = 0.2 * a[d] + 0.4 * b[d] + r() * 0.1;
  }
  const model = fitProxyModel(navChanges, { "1.000688": a, "1.000832": b });
  expect(model).not.toBeNull();
  const w = Object.fromEntries(model!.indexes.map((i) => [i.secid, i.weight]));
  expect(Math.abs(w["1.000688"] - 0.2) < 0.03).toBe(true);
  expect(Math.abs(w["1.000832"] - 0.4) < 0.03).toBe(true);
  expect(fitProxyModel(navChanges, { "1.000688": a, "1.000832": b }, { minDays: 100 })).toBeNull();

  const quotes = new Map([
    ["x", { change: 2, date: "2026-11-12", time: "10:30:00", price: 1, changeAmt: null, name: "" }],
    ["y", { change: -1, date: "2026-11-12", time: "10:31:00", price: 1, changeAmt: null, name: "" }],
  ]);
  const applied = applyProxyModel({ indexes: [{ secid: "x", weight: 0.5, name: "x" }, { secid: "y", weight: 0.2, name: "y" }], days: 80, testError: 0, naiveError: 0, lastNavDate: "" }, quotes);
  expect(Math.abs((applied?.change ?? 0) - 0.8) < 1e-9).toBe(true);
  quotes.delete("y");
  expect(applyProxyModel({ indexes: [{ secid: "x", weight: 0.5, name: "x" }, { secid: "y", weight: 0.2, name: "y" }], days: 80, testError: 0, naiveError: 0, lastNavDate: "" }, quotes)).toBeNull();
});

// ── market sessions ──────────────────────────────────────────────────────

test("A-share, HK and US session rules including cross-midnight US", () => {
  expect(marketLabel("1.600619")).toBe("A股");
  expect(marketLabel("116.00700")).toBe("港股");
  expect(marketLabel("105.AAPL")).toBe("美股");
  expect(marketLabel("999.X")).toBe("其他");
  expect(isOpenAt(MARKETS.get("1")!.sessions, 3, 600)).toBe(true);
  expect(isOpenAt(MARKETS.get("1")!.sessions, 3, 720)).toBe(false);
  expect(isOpenAt(MARKETS.get("1")!.sessions, 6, 600)).toBe(false);
  expect(isOpenAt(MARKETS.get("116")!.sessions, 3, 1000)).toBe(false);
  // US: 21:30–05:05 Beijing, crosses midnight
  expect(isOpenAt(MARKETS.get("105")!.sessions, 3, 1400)).toBe(true);
  expect(isOpenAt(MARKETS.get("105")!.sessions, 4, 120)).toBe(true);
  expect(isOpenAt(MARKETS.get("105")!.sessions, 4, 400)).toBe(false);
  expect(isOpenAt(MARKETS.get("105")!.sessions, 6, 120)).toBe(true);
  expect(isOpenAt(MARKETS.get("105")!.sessions, 1, 120)).toBe(false);
  expect(isMarketOpen("1.600619", new Date("2026-12-22T02:00:00Z"))).toBe(true);
  expect(isMarketOpen("1.600619", new Date("2026-12-22T04:00:00Z"))).toBe(false);
});

test("A-share status labels at boundaries and Beijing polling windows", () => {
  expect(aShareStatus(new Date("2026-12-22T01:00:00Z")).code).toBe("preopen");
  expect(aShareStatus(new Date("2026-12-22T02:00:00Z")).label).toBe("交易中");
  expect(aShareStatus(new Date("2026-12-22T03:30:00Z")).label).toBe("午间休市");
  expect(aShareStatus(new Date("2026-12-22T04:00:00Z")).label).toBe("午间休市");
  expect(aShareStatus(new Date("2026-12-22T05:00:00Z")).label).toBe("交易中");
  expect(aShareStatus(new Date("2026-12-22T07:00:00Z")).label).toBe("已收盘");
  expect(aShareStatus(new Date("2026-12-26T02:00:00Z")).label).toBe("周末休市");
  expect(isTradingTime(new Date("2026-12-22T03:32:00Z"))).toBe(true);
  expect(isTradingTime(new Date("2026-12-22T04:00:00Z"))).toBe(false);
  expect(isTradingTime(new Date("2026-12-26T02:00:00Z"))).toBe(false);
  expect(isNavWindow(new Date("2026-12-22T08:00:00Z"))).toBe(true);
  expect(isNavWindow(new Date("2026-12-26T08:00:00Z"))).toBe(false);
});

// ── config, formatting ───────────────────────────────────────────────────

test("config normalizes lists, clamps numbers and fixes pinned fallback", () => {
  const c = normalizeConfig({ funds: ["288001", "288001", "bad", "510300"], stocks: ["1.600619", "bad id", "0.159558"], refreshInterval: 1, etfRatio: 3, redUp: "no", pinned: "288001" });
  expect(c.funds).toEqual(["288001", "510300"]);
  expect(c.stocks).toEqual(["1.600619", "0.159558"]);
  expect(c.refreshInterval).toBe(5);
  expect(c.etfRatio).toBe(1);
  expect(c.redUp).toBe(true);
  expect(c.pinned).toBe("fund:288001");
  expect(normalizeConfig({ ...c, funds: ["008163"] }).pinned).toBe("fund:008163");
  expect(normalizeConfig({ ...c, funds: [], pinned: "fund:288001" }).pinned).toBe("stock:1.600619");
  expect(normalizeConfig({ ...c, funds: [], stocks: [] }).pinned).toBe("");
  // Android's own default seeds: the user's desktop watchlist.
  expect(defaultConfig().funds).toEqual([...PERSONAL_FUNDS]);
  expect(defaultConfig().stocks).toEqual([...PERSONAL_STOCKS]);
  expect(defaultConfig().pinned).toBe("stock:1.600619");
  expect(defaultConfig().compact).toBe(false);
  expect(defaultConfig().theme).toBe("light");
  expect(normalizeConfig({ theme: "light" }).theme).toBe("light");
  expect(normalizeConfig({ theme: "dark" }).theme).toBe("dark");
  expect(normalizeConfig({ theme: "blue" }).theme).toBe("light");
  expect(normalizeCache({ etfLinks: { "008163": "515450" }, fundNames: { "008163": "x" } }).etfLinks["008163"]).toBe("515450");
  const withNav = normalizeCache({ nav: { "288001": { date: "2026-12-22", nav: 2.5, growth: 0.4 } } });
  expect(withNav.nav?.["288001"].nav).toBe(2.5);
  expect(emptyCache().nav).toEqual({});
});

test("expectedNavDate follows Beijing trading days and the 15:00 publish point", () => {
  // 2026-12-22 is a Tuesday. 10:00 BJ: yesterday's (Monday) NAV is the latest expected.
  expect(expectedNavDate(new Date("2026-12-22T02:00:00Z"))).toBe("2026-12-21");
  // 15:30 BJ on Tuesday: today's NAV should be out (or is being published).
  expect(expectedNavDate(new Date("2026-12-22T07:30:00Z"))).toBe("2026-12-22");
  // Monday 10:00 BJ: last expected is Friday.
  expect(expectedNavDate(new Date("2026-12-21T02:00:00Z"))).toBe("2026-12-18");
  // Saturday / Sunday: Friday.
  expect(expectedNavDate(new Date("2026-12-26T04:00:00Z"))).toBe("2026-12-25");
  expect(expectedNavDate(new Date("2026-12-27T04:00:00Z"))).toBe("2026-12-25");
});

test("formatting percentages, prices, direction and Beijing time", () => {
  expect(formatPercent(1.234)).toBe("+1.23%");
  expect(formatPercent(-0.004)).toBe("0.00%");
  expect(formatPercent(null)).toBe("--");
  expect(formatPrice(1688.5)).toBe("1688.50");
  expect(formatPrice(7.782)).toBe("7.782");
  expect(formatPrice(0.869)).toBe("0.869");
  expect(formatNumber(2.53781, 4)).toBe("2.5378");
  expect(direction(0.004)).toBe("flat");
  expect(direction(0.5)).toBe("positive");
  expect(direction(-0.5)).toBe("negative");
  expect(isBigMove(-2.35, 2)).toBe(true);
  expect(isBigMove(1.99, 2)).toBe(false);
  expect(formatBJT(Date.UTC(2026, 11, 22, 2, 4, 5))).toBe("10:04:05");
});

// ── device storage (nsh Storage, no capability needed) ──────────────────

test("config and cache persist through nsh Storage and survive a corrupt cache", async () => {
  await Storage.clear();
  const loaded = await loadConfig();
  expect(loaded.funds).toEqual([...PERSONAL_FUNDS]);
  expect(loaded.stocks).toEqual([...PERSONAL_STOCKS]);
  const stored = await Storage.getItem(CONFIG_KEY);
  expect(stored).not.toBeNull();
  expect(JSON.parse(stored!).pinned).toBe("stock:1.600619");

  await writeConfigFile(normalizeConfig({ ...loaded, theme: "light", refreshInterval: 15 }));
  const again = await loadConfig();
  expect(again.theme).toBe("light");
  expect(again.refreshInterval).toBe(15);

  await writeCacheFile({ etfLinks: { "008163": "515450" }, fundNames: { "288001": "华夏经典混合" }, proxyModels: {} });
  const cache = await readCacheFile();
  expect(cache.etfLinks["008163"]).toBe("515450");
  expect(cache.fundNames["288001"]).toBe("华夏经典混合");

  await Storage.setItem(CACHE_KEY, "{broken json");
  const rebuilt = await readCacheFile();
  expect(rebuilt.etfLinks).toEqual({});

  // NAV quotes survive in the cache for a warm start.
  await writeCacheFile({ etfLinks: {}, fundNames: {}, proxyModels: {}, nav: { "288001": { date: "2026-12-22", nav: 2.5066, growth: -0.13 } } });
  const cachedNav = await readCacheFile();
  expect(cachedNav.nav?.["288001"].nav).toBe(2.5066);

  // Snapshot persistence (warm start shows quotes before the network answers).
  expect(await readSnapshotFile()).toBeNull();
  const snap = {
    updatedAt: 1767000000000,
    funds: [{ code: "288001", name: "华夏经典混合", known: true, ready: true, value: 2.5066, change: -0.13, badge: "估 15:01" }],
    stocks: [{ secid: "1.600619", code: "600619", market: "A股", marketOpen: true, name: "海立股份", ready: true, price: 14.15, change: -1.94 }],
  };
  await writeSnapshotFile(snap);
  const back = await readSnapshotFile();
  expect(back?.updatedAt).toBe(1767000000000);
  expect(back?.funds[0].name).toBe("华夏经典混合");
  expect(back?.stocks[0].price).toBe(14.15);
  await Storage.setItem(SNAPSHOT_KEY, "{broken");
  expect(await readSnapshotFile()).toBeNull();
  await Storage.clear();
});
