# 自选行情 · Android 版（nsh TSX）

仓库：<https://github.com/CaoGongHui/fund-widget-android> · 自动构建：GitHub Actions（`.github/workflows`） · 最新安装包见 [Releases](https://github.com/CaoGongHui/fund-widget-android/releases)

个人行情看板的安卓原生应用：沿用桌面版 [fund-widget](../fund-widget) 的数据口径（新浪估值、东方财富净值/ETF/指数拟合、A股/港股/美股分时段刷新）和「曜石 / 象牙白」配色，**界面与交互按手机重新设计**，不再照搬桌面小组件：没有迷你条轮播，而是手机原生的顶栏 + 下划线标签 + 全宽行情列表 + 下拉刷新 + 长按操作面板 + 独立搜索页 / 设置页。

技术栈仍是 **nsh 0.11.1**：TSX + QuickJS 运行在 nsh 的 Android 宿主上（Android 原生 View + `StaticLayout` 文本），APK 由 `nsh package --target android` 直接打出，不需要 Gradle / Android Studio。

**v1.0.3（当前 Release）**：顶栏去掉应用图标改为大标题；操作面板点空白处可关闭；基金/股票标签切换有滑动下划线 + 列表淡入动画；「仅交易时段自动刷新」休市时真正停发请求（状态条显示「休市不自动刷新 / 已收盘，等待晚间净值」）；**应用内自动更新**已实测跑通（GitHub Actions 自动构建 → 已装 v1.0.2 的 App 检测到 v1.0.3 → 下载校验 → 调起系统安装器 → 升级为 v1.0.3）；APK **12.8 MB**；暖启动 **~0.1 s 点亮**上次行情。

| 深色看板 | 股票看板 | 长按操作面板 |
| --- | --- | --- |
| ![深色看板](docs/board-dark.png) | ![股票看板](docs/stocks-dark.png) | ![长按操作面板](docs/sheet.png) |

| 浅色看板 | 设置（深色） | 设置（浅色） |
| --- | --- | --- |
| ![浅色看板](docs/board-light.png) | ![设置深色](docs/settings-dark.png) | ![设置浅色](docs/settings-light.png) |

| 添加页（搜索） | 搜索结果一次点按即添加 |
| --- | --- |
| ![搜索页](docs/search-empty.png) | ![搜索结果](docs/search.png) |

| 发现新版本横幅（v1.0.2 App 检测到 v1.0.3） | 设置页「关于与更新」 | 首次更新时的系统授权页 |
| --- | --- | --- |
| ![更新横幅](docs/update-banner.png) | ![更新设置](docs/update-settings.png) | ![安装未知应用授权](docs/update-permission.png) |

以上均为真机模拟器（MuMu Android 12，1440×2560）实机截图（新版顶栏、标签、面板、搜索、设置截图已按 v1.0.3 重新截取）。

## 手机端设计

| 区域 | 做法 |
| --- | --- |
| 顶栏 | 「自选行情」大标题（23sp）+ 交易状态行（`● A股交易中 / 已收盘 / 午间休市 / 周末休市 · 北京时间`，实时走秒）；右侧 42dp 的「+ 添加」（金色强调）和「设置」按钮；不再放应用图标，启动器图标只留在桌面 |
| 标签 | 手机原生风格的下划线标签（基金 · 6 / 股票 · 6）；选中项象牙白加粗 + 金色下划线**滑动**到新标签（260ms 原生 transform 过渡），列表同时淡入上移（`createAnimatedValue` 驱动），切换带触感反馈（Haptics） |
| 列表 | 全宽扁平行（72dp 高，分隔线内缩 16dp），左侧 16.5sp 名称 + 代码/估值徽标，右侧 19sp 等宽数字 + 涨跌胶囊（≥2% 双箭头）；点按有按压底色，不用桌面端的悬浮卡片 |
| 刷新 | 列表支持**下拉刷新**（`Scroll` 的 `onRefresh` / `refreshing`，底部刷新按钮走同一条刷新链路）；底部是 46dp 的状态条：刷新按钮 + 「更新于 hh:mm:ss · N 秒后刷新」；**仅交易时段自动刷新**开启时，休市/午休/周末只显示「休市不自动刷新」（交易日 15:00 后等净值时显示「已收盘，等待晚间净值」），不会倒计时也不会发请求；从后台回前台也只在开市时刷新 |
| 行操作 | **长按**任一行弹出底部操作面板：查看详情 / 移出自选 / 取消；**点面板外空白处关闭**，点面板内部不关闭，安卓返回键同样关闭 |
| 更新 | 启动约 1.2 s 后静默检查 GitHub Releases；有新版本时列表上方出现金色横幅「发现新版本 vX · 去更新 ›」（可点 × 关闭），点进设置页「关于与更新」：当前版本 / 检查更新 / 发现新版本卡片（更新说明 + 「下载并安装」）/ 下载进度条 → 下载校验通过后调起 Android 系统安装器。检查失败不打扰，手动检查会显示已是最新或错误原因 |
| 详情 | 点按行（或面板里的「查看详情」）用系统浏览器打开东方财富个股/基金页（`openUrl` 仅放行 https） |
| 添加页 | 左上返回按钮 + 搜索框同行布局，模式提示行（「添加基金 · …」/「添加股票 · 支持 A股、港股、美股」），空态引导与示例、骨架屏、结果行右侧「+ 添加 / ✓ 已添加」；`keyboardShouldPersistTaps="always"` 保证键盘弹出时**一次点按就添加**（修复了默认值下首点只收键盘的问题） |
| 设置页 | 返回 + 「设置」标题；分组卡片：外观（深色/浅色）、行情与刷新（红涨绿跌、仅交易时段自动刷新、15/30/60 秒间隔整行按钮）、估值来源（联接 ETF 估算、指数拟合估算）、自选管理（基金/股票逐条移出） |
| 生命周期 | 安卓返回键先关操作面板/搜索页/设置页，再退出；从后台回到前台立即刷新一次；状态栏前景色随主题切换（`setColorScheme`） |
| 安全区 | 根容器按 `safeArea()` 让出刘海/手势条，键盘弹出时按 `keyboardFrame()` 抬升页面 |

桌面端专有能力（置顶悬浮、托盘、开机自启、窗口位置、VS Code 配置合并）在手机上不需要，已移除。

## 应用内自动更新与 GitHub Actions 发布

- **nsh 更新源**：`nsh.json` → `"updater": { "github": "CaoGongHui/fund-widget-android", "publicKey": "…" }`。清单 `latest.json` 用 `nsh update-manifest --key` 签名，App 用 `publicKey` 验签；Android 清单声明 `REQUEST_INSTALL_PACKAGES`，由 nsh 的 `UpdateApkProvider` 校验下载的 APK 并调起系统安装器（`nsh/updater` 的 `checkForUpdate / downloadUpdate / installAndRestart`）。
- **签名一致性**：所有 release APK 都用同一把 release keystore 签名（`D:\keys\release.jks`，别名 `upload`，密码 `FundWidget2026Release`），这样 Android 才允许覆盖安装。**旧的本机 debug 签名版无法直接升级，需要卸载一次再装 GitHub Release 的 APK**，之后就能应用内自动更新。
- **GitHub Secrets**（已配置在仓库）：
  - `ANDROID_KEYSTORE_BASE64`：release.jks 的 base64
  - `ANDROID_KEYSTORE_PASSWORD`：keystore 密码
  - `ANDROID_UPDATE_KEY_BASE64`：`update.secret` 的 base64（清单签名私钥，**不要进仓库**）
- **密钥本地位置**（`D:\keys\`）：`release.jks`、`update.secret`、`update.pub`（公钥已写在 nsh.json）。丢失 `release.jks` 会导致已安装用户无法应用内升级；丢失 `update.secret` 只能换公钥发新包。
- **发版流程**（全部自动）：
  1. 改 `CHANGES.md`、把 `nsh.json` 的 `version` 加到新版本并提交；
  2. `git tag vX.Y.Z && git push origin vX.Y.Z`；
  3. `Release` 工作流（`.github/workflows/release.yml`）在 ubuntu-24.04 上：装 JDK 21 / Android SDK 36 / NDK / libclang / Rust（aarch64-linux-android）/ nsh 0.11.1 + android 组件 → `nsh package --target android --abi arm64-v8a --keystore …`（Rust + NDK 编裁剪版 libnsh.so，约 8–10 分钟）→ `nsh update-manifest --key … --base-url …/releases/download/vX.Y.Z` → `gh release create` 上传 `FundWidget-X.Y.Z-android-aarch64.apk`、`latest.json`、`latest.json.sig`；
  4. App 端下一次安静检查（或手动「检查更新」）即可看到新版本并一键安装。
  - `workflow_dispatch` 手动运行：只构建 APK 作为 Actions artifact 上传，不发 Release。
- **CI**（`.github/workflows/ci.yml`）：push/PR 到 main 时跑 `nsh check` + `nsh test test/core.test.ts`（不跑依赖国内实时行情的应用测试，避免 CI 网络抖动）。

## 为什么没有「桌面小组件 / 轮播」

nsh 的 Android 目标打包的是单个普通 Activity（`com.longbridge.nsh.AppActivity`），**不能声明 Android 桌面小部件**（`AppWidgetProvider` + `RemoteViews` 需要原生 Android 工程）。nsh 提供的嵌入方式是 `nsh.aar` 的 `NshView`，可以嵌进原生 App，但同样进不了桌面小部件。所以这版按「手机上的自选行情 App」重做体验，去掉了桌面端的迷你条轮播（`compact`/`pinned` 字段仍保留在配置规范化里，仅向后兼容，不再有界面入口）。

如果确实要 Android 桌面小部件，路线是在原生 Kotlin/Java 工程里写 `AppWidgetProvider`（用 `RemoteViews` 列表展示同样的行情数据，或 WebView/原生刷新），不属于纯 nsh 打包能力。

## 数据与估值口径

与桌面版完全一致，`src/core/` 直接复用：

- 新浪盘中估值（GBK，连接 ETF ×0.95、场内 ETF 按自身价格）
- 东方财富最新净值（晚间公布后覆盖估值）、ETF/指数实时行情、指数拟合模型（1–2 个指数、60/40 验证、验证误差需比猜零至少好 30%）
- A股 / 港股 / 美股的交易时段与北京时间的交易状态、仅交易时段刷新
- 红涨绿跌与 ≥2% 双箭头、四舍五入与等宽数字格式

**默认自选**取自你桌面版的 `%APPDATA%\FundWidget\config.json`：6 只基金（288001、008163、001438、519674、510300、002849）和 6 只股票（1.600619、0.002714、1.600406、1.518680、0.159558、0.159995）。首次启动即显示你的个人列表。

**持久化**用 nsh 的 `Storage`（设备端键值存储，无需额外能力）：

| 键 | 内容 |
| --- | --- |
| `fundwidget.android.config` | 自选与偏好（`funds`、`stocks`、`refreshInterval`、`onlyRefreshInTradingHours`、`useLinkedEtf`、`etfRatio`、`useIndexModel`、`redUp`、`bigMoveThreshold`、`theme` 等） |
| `fundwidget.android.cache` | ETF 关联、基金名称、指数拟合模型缓存（损坏会自动丢弃重建） |

## 目录

```text
App.tsx                 入口：全屏页面切换、安全区/键盘、返回键、生命周期刷新、Toast
nsh.json                名称/ID/版本/图标、状态栏、竖屏、网络与 openUrl 能力白名单
App.test.tsx            5 项应用级测试（无头宿主，按手机平台运行）
test/core.test.ts       14 项纯逻辑测试（GBK、估值、拟合、时段、配置、格式化、Storage 持久化）
src/core/               与桌面版一致的数据核心
  fundApi.ts            新浪/东方财富公开接口
  gbk.ts, gbk-table.ts  GBK 解码表
  valuation.ts          估值优先级
  proxyModel.ts         指数拟合
  markets.ts, time.ts   市场时段与北京时间
  config.ts             配置规范化（个人自选默认值）
  format.ts             百分比/价格/时间格式化
src/app/
  state.ts              信号：config / snapshot / clock / toast / rowMenu / userRefreshing
  market.ts             MarketService：轮询、缓存、快照
  storage.ts            Storage 读写与串行写队列
  actions.ts            配置、自选增删、搜索添加、刷新、打开详情、bootstrap
  info.ts               appInfo()
src/ui/
  MainView.tsx          顶栏、下划线标签、下拉刷新列表、底部状态条、长按操作面板
  SearchPanel.tsx       搜索添加页
  SettingsPanel.tsx     设置页
  primitives.tsx        Icon、IconButton、Badge、ChangePill、Dot
  theme.ts, icons.ts    深浅两套调色板、手机字体与 SVG 图标
  ui-state.ts           当前页面、标签、搜索状态
assets/                 应用图标与模板 SVG 图标
docs/                   真机模拟器截图
release/                FundWidget-1.0.3-android-aarch64.apk（12.8 MB，GitHub Release 下载副本）
```

## 运行、测试与打包

需要 Android SDK（`ANDROID_HOME`，platforms;android-36、build-tools、platform-tools）和 JDK（`JAVA_HOME`，`keytool`/`apksigner`），以及一台设备或模拟器（`adb devices` 可见）。本机环境：`C:\Program Files (x86)\Android\android-sdk` + `C:\Program Files\Android\openjdk\jdk-21.0.8`，模拟器 MuMu Android 12（`adb connect 127.0.0.1:16384`）。

```powershell
# 类型检查
nsh check

# 无头测试（15 项核心逻辑 + 6 项应用测试；应用测试用 headless 手机平台，联网实时行情）
nsh test

# 只跑应用测试
nsh test App.test.tsx

# 发布包：只打 arm64-v8a，并用 Rust + NDK 编译裁剪过的 libnsh.so（见下）
nsh package App.tsx --target android --abi arm64-v8a
# 产物：.nsh\out\自选行情.apk（本机已验证的副本：release\FundWidget-1.0.1-android.apk，12.6 MB）

# 模拟器联调（没有编译裁剪库时会退回预构建的全功能库，约 66 MB，仅测试用）
nsh package App.tsx --target android --abi arm64-v8a,armeabi-v7a,x86_64 --run
```

> nsh 的 Android 运行时组件（`nsh-android.tar.gz`，约 143 MB）首次需要 `nsh component add android`；如果单线程下载太慢，可以手动下好按 `runtime/android/` 与 `components/android.json` 放进 nsh 安装目录（本机已装好）。

### 打发布包（裁剪 libnsh.so）所需的额外环境

只装预构建运行时，APK 会把 nsh 全部原生功能（editor/plot/emoji/sound…）都带进去，arm64 一个 ABI 也有 24 MB。机器上有 Cargo 时 `nsh package` 会改用应用自己的裁剪库（只留 `js / net / svg / webp`），本机已备好：

| 组件 | 位置（D 盘） | 说明 |
| --- | --- | --- |
| Android NDK r27c | `D:\android-ndk\android-ndk-r27c`（`ANDROID_NDK_HOME`） | Tencent 镜像下载 781 MB，解压 2.3 GB；需 `rustup target add aarch64-linux-android x86_64-linux-android` |
| libclang（bindgen 用） | `D:\libclang\libclang-18.1.1.data\platlib\clang\native`（`LIBCLANG_PATH`） | PyPI 清华镜像的 `libclang` wheel |
| gcc / ar / dlltool 包装器 | `D:\ndk-shim`（加进 PATH 最前） | 本机只有 Rust 的 GNU 工具链且无 dlltool；三个小 exe 把调用转发给 `zig cc/ar/dlltool`，gcc 包装器补 `-fno-sanitize=undefined` 并把 `--target=x86_64-pc-windows-gnu` 改写成 zig 的三元组 |
| 环境变量 | `CFLAGS_x86_64_pc_windows_gnu=-fno-sanitize=undefined` | 同上，防止 zig cc -O0 默认打开 UBSan 导致链接缺 `__ubsan_*` |

```powershell
# 重要：GNU 链接器写不了含中文的路径（D:\日常问答\...），请从 ASCII 路径的副本构建
# 本机副本在 D:\fw-build（与项目源码同步），在那里执行：
cd D:\fw-build
$env:ANDROID_HOME='C:\Program Files (x86)\Android\android-sdk'
$env:ANDROID_NDK_HOME='D:\android-ndk\android-ndk-r27c'
$env:LIBCLANG_PATH='D:\libclang\libclang-18.1.1.data\platlib\clang\native'
$env:CFLAGS_x86_64_pc_windows_gnu='-fno-sanitize=undefined'
$env:JAVA_HOME='C:\Program Files\Android\openjdk\jdk-21.0.8'
$env:PATH="D:\ndk-shim;$env:JAVA_HOME\bin;C:\Program Files (x86)\Android\android-sdk\platform-tools;$env:PATH"
nsh package App.tsx --target android --abi arm64-v8a
```

首次完整编译（Cargo 编译 nsh-core / nsh-platform-android 等 + fat LTO 单 codegen unit）约 6 分钟；之后只改 TSX 再打包约 2 秒。没有这些环境时会自动退回预构建库并给出警告，功能不变、只是包大。

### 性能与包体积（v1.0.1）

| 指标 | 之前（v1.0.0） | 现在（v1.0.1） | 说明 |
| --- | --- | --- | --- |
| APK 大小 | 69.6 MB（3 ABI：arm64 55.7 MB + armeabi-v7a 38.2 MB + x86_64 60.9 MB 解压后） | **12.6 MB**（-82%） | 只发 arm64-v8a（2017 年后的手机几乎都是），并改用裁剪后的 `libnsh.so`：解压 55.7 MB → **25.6 MB**（只留 js/net/svg/webp） |
| 应用封面资源 | 图标 106 KB、20 个 SVG 全打进包 | 图标 54 KB、只打 11 个用到的 SVG | `src/ui/icons.ts` 只导入实际绘制的图标 |
| 暖启动首屏 | 每次启动等网络返回行情（约 0.3–1 s 起，视网络） | **~0.11 s** 直接用上次行情点亮（headless 实测 113 ms，期间所有网络请求被人为挂起 8 s） | 每次刷新结束把已报价行写入 `Storage` 的 `fundwidget.android.snapshot`，启动时先渲染快照，网络返回后再无缝替换；源失败时保留上次值而不是变「--」 |
| 启动请求数 | 每次启动都请求新浪估值 + ETF + 股票 + **6 个基金官方净值** + 联接 ETF 页面 | 净值已是当期时 **不再请求 6 个 `f10/lsjz`**；净值随 `cache` 落盘 | `expectedNavDate()` 判定「最近应公布净值日」（工作日 15:00 后算当天，否则上一工作日）；只有缓存净值落后才请求 |
| 重复刷新 | 刷新中再点刷新/下拉会把第二批请求排在后面再跑一轮 | **合并为一次** | `refreshAll` / `tick` 在 `inFlight` 时直接复用 `drainPromise` |
| 每行估值计算 | 每只基金每轮算两次 sources/valuation | 每行只算一次 | `valuationFor(code, src)` 复用同一份 sources |
| 缓存与快照读取 | 串行 | `Promise.allSettled` 并行 | 配置读完后 cache 与 snapshot 同时取 |

> 关于「提高 100 倍」：没法诚实承诺字面上的 100×——行情首屏的大头是公开接口的网络往返（新浪/东方财富），App 内能压缩的是渲染与本地逻辑（本来就只有毫秒级）。上面是能实测的收益：包体 -82%，暖启动 ~0.1 s 点亮且少发 6 个请求，刷新不重复发包。真机上的接口延迟仍由网络决定。

## 能力白名单（nsh.json）

- `network.hosts`：`*.eastmoney.com`、`hq.sinajs.cn`、`*.sinajs.cn`、`qt.gtimg.cn`、`*.gtimg.cn`
- `openUrl.schemes`：`https`（详情页）
- `statusBar`：状态栏颜色随页面主题
- `Storage` 由 nsh 内置提供，不需要能力声明；没有申请文件系统权限

## 已完成的验证

- `nsh check`：无类型错误。
- `nsh test`：**24 项全部通过**（15 项核心 + 9 项应用：看板与触控尺寸/标签指示条、设置持久化与返回键、长按面板（含点空白关闭、点面板内不关）、搜索添加、底部刷新、暖启动与跳过净值请求、仅交易时段暂停/恢复与手动时钟校验、应用内更新全流程（用 `modules` 替身驱动 `nsh/updater`）、手动检查已是最新）。
- GitHub Actions：`CI` 在 main 每次 push 成功（`nsh check` + 15 项核心测试，约 12–17 s）；`Release` 由 tag 触发，v1.0.2 与 v1.0.3 均**成功**（约 10 分钟，含从源码用 Rust + NDK 编裁剪版 `libnsh.so`），自动上传 `FundWidget-X.Y.Z-android-aarch64.apk`（12.6–12.8 MB）、`latest.json`、`latest.json.sig` 到 GitHub Release。
- **应用内更新端到端实测**（MuMu Android 12，x86_64 + ARM 转译）：模拟器安装 Release v1.0.2（versionCode 1）→ 冷启动约 1.2 s 后静默检查 → 列表上方出现「发现新版本 v1.0.3 · 去更新 ›」（GitHub latest.json 验签通过）→ 点横幅进设置页「关于与更新」→ 点「下载并安装 v1.0.3」→ 进度条 15% 截图 → 下载完成 → 首次弹出系统「安装未知应用」授权页（显示 自选行情 1.0.2）→ 允许并返回后自动弹出系统安装器「要更新此应用吗？」→ 点「更新」→ 系统提示「已安装应用」→ 打开 App，`dumpsys package` 显示 `versionName=1.0.3, versionCode=1000003`，看板/主题/自选全部保留。截图：`docs/update-banner.png`、`update-settings.png`、`update-permission.png`。
- 发布包截图（v1.0.3）：`docs/` 下的看板深/浅、股票、长按面板、设置深/浅、搜索页均为升级后的 v1.0.3 实机截图；`docs/board-dark.png` 底部显示「更新于 … · 已收盘，等待晚间净值」。
- 模拟器实机检查（截图见 `docs/`）：
  - 首次启动（清空应用数据后）加载个人默认自选 6 基金 / 6 股票，深色看板正常，顶栏北京时间走秒、底部「更新于 … · N 秒后刷新」倒计时正常；
  - 切换股票标签、长按行弹出操作面板、取消/返回关闭、搜索页输入 `005827` 出现结果并**一次点按变为「✓ 已添加」**（`keyboardShouldPersistTaps` 修复后）、添加后返回列表计数与条目更新；
  - 设置页切浅色即时生效，杀进程重开/重装后主题与自选仍在；切回深色正常；「自动刷新间隔」不再折行；
  - 系统返回键关闭设置页回到看板；`logcat` 无 nsh / 应用层报错。
- 已知边界：
  - 下拉刷新手势与底部刷新按钮共用同一条刷新链路（按钮已在模拟器验证）；手势动画本身未在模拟器上单独抓图。
  - 详情页依赖系统浏览器；模拟器里点按列表行会跳到东方财富网页。
  - 仅验证了 MuMu Android 12（API 32，x86_64 + ARM 转译）模拟器；nsh 要求 Android 8（API 26）及以上。
  - 发布包只含 arm64-v8a（真机架构）；x86_64 模拟器用同一 arm64 包通过转译运行验证，未单独编 x86_64 裁剪库。
  - 构建工具链留在 D 盘（`D:\fw-build` 约 1.7 GB、`D:\android-ndk` 约 2.3 GB、`D:\libclang` 约 106 MB、`D:\ndk-shim`），不需要可删；删掉后仍可用预构建库打 24 MB 的 arm64 包。
  - 未安装 NDK，打包时 nsh 提示使用预构建的运行时库（包含全部原生的原生能力），不影响功能。
  - 调试签名：打包默认 debug key，上架/长期分发需要按 nsh 文档传 `--keystore` 正式签名。
