# 自选行情 · Android

在一个看板上跟踪基金、A 股、港股和美股。只加自选就能看行情和走势；录入持仓后，还能按币种查看今日收益和参考市值。应用使用 [nsh](https://nsh.dev)（TSX + Rust 原生运行时）开发。

[下载安装包](https://github.com/CaoGongHui/fund-widget-android/releases) · [构建记录](https://github.com/CaoGongHui/fund-widget-android/actions) · [更新日志](CHANGES.md)

> 本文介绍 `main` 分支。v1.0.3 不包含新版看板、持仓收益和历史走势；v1.1.1 进一步统一了 Kubai 图标和行情列表层级。

## 快速上手

1. **添加自选**：切换到「基金」或「股票」，点右上角带加号的青绿色折线图，搜索代码或名称，点结果添加。基金还支持拼音首字母。
2. **查看行情**：点蓝色滑杆选择涨跌条件。选择后选项自动收起，点条件标签可重选，点标签的 × 清除。筛选只改变列表，顶部统计仍覆盖当前标签的全部自选。下拉或点底部刷新按钮更新。点行情行或长按选「查看详情」，再选择来源才会打开网页。基金支持天天基金、同花顺爱基金和历史净值，股票支持东方财富和可匹配的雪球页面。
3. **录入持仓**：长按一行 →「编辑持仓」。填实际份额或股数；如果只知道市值，选「按金额」，核对页面上的报价、日期和折算数量后保存。没有带日期的有效报价时，仍可按数量录入。
4. **查看收益**：当前标签未录入持仓时，只显示涨跌统计。录入持仓后，点眼睛图标隐藏或显示金额。基金和股票分别统计，未录入持仓的标的只参与涨跌数量统计。
5. **清除或移除**：「编辑持仓」→「清除持仓」→「确认清除」只清空数量，保留自选。若要移出有持仓的标的，请先清除持仓，再长按选择「移出自选」。

**按金额填的是该报价对应的持仓市值，不是买入成本。** 例如报价为 2.50 元、持仓市值为 250 元，保存的是 100 份。后续报价变动只更新市值和收益，不会重新换算份额。金额最多 2 位小数，数量最多 6 位小数。

## 收益怎么算

- **基金**：通常为持有份额 ×（当前估算净值或正式净值 − 上期净值）。当期正式净值公布并刷新后替代估值。遇到分红等造成净值差与公布涨幅不一致时，参考公布涨幅估算。
- **股票**：持有股数 × 当日每股涨跌额。缺少直接基准但有有效涨跌幅时，可反推估算。美股按美东交易日判断，避免北京时间跨午夜后误判。
- **汇总**：人民币（CNY）、港币（HKD）和美元（USD）分开显示，不做汇率换算。收益按当前数量估算全天变动，不追踪日内买卖、费用或累计成本，不等同于券商账单。
- **数据不全**：例如「收益已计 4/6 只」表示只汇总了 4 只，不把其余 2 只当作零收益。全部无法计算时显示 `--`。只有全部计入且基准有效时才显示收益率，分母是对应持仓的基准市值。

## 走势怎么看

| 图下标记 | 数据含义 |
| --- | --- |
| 分时 | 股票或场内 ETF 的分钟行情 |
| 关联ETF | 联接基金所跟踪 ETF 的走势，不是基金自身净值 |
| 采样 | 本机同日、同来源的连续报价，最多保留 30 个采样点 |
| 近 N 期 | 普通基金采样不足时使用的历史单位净值，最多 20 期，不是当日分时 |
| 月-日 | 分时数据与当前报价日期不一致，标注缓存行情日期 |

走势会缓存在本机。没有足够的有效数据时不画线，图表请求失败不影响主行情。曲线保留图下标记所示区间的实际走势，颜色跟随右侧当日涨跌幅，持平和缺值用中性色。区间内走低不一定代表当天收跌。

<details>
<summary>旧版实机截图（v1.0.3，仅供参考）</summary>

| 深色看板 | 浅色看板 | 股票 |
| --- | --- | --- |
| ![深色看板](docs/board-dark.png) | ![浅色看板](docs/board-light.png) | ![股票](docs/stocks-dark.png) |

| 长按操作面板 | 搜索添加 | 设置 |
| --- | --- | --- |
| ![操作面板](docs/sheet.png) | ![搜索](docs/search.png) | ![设置](docs/settings-light.png) |

| 发现新版本 | 下载并安装 | 首次更新授权 |
| --- | --- | --- |
| ![更新横幅](docs/update-banner.png) | ![更新设置](docs/update-settings.png) | ![安装未知应用](docs/update-permission.png) |

</details>

## 看板与设置

- **看板**：默认浅色航空蓝主题，也可切换深色。基金与股票标签显示自选数量，与操作按钮同排。行情按涨跌分组，同组共用一张卡片。长按菜单可下滑关闭。
- **设置**：深色 / 浅色主题、红涨绿跌、仅交易时段自动刷新、15/30/60 秒刷新间隔、联接 ETF 估算、指数拟合估算、自选管理。
- **刷新与缓存**：启动时先显示缓存，再联网更新。开启「仅交易时段自动刷新」后，关注的市场都休市时暂停常规定时刷新；启动、手动刷新和晚间净值检查不等同于常规定时刷新。
- **应用内更新**：启动后静默检查 GitHub Releases，有新版本时顶部显示横幅；设置页「关于与更新」可手动检查、查看更新说明、下载校验并调起系统安装器。

## 数据口径

沿用桌面版自选行情的规则（`src/core/`）：

- 新浪盘中估值（GBK）；采用 ETF 估算时，联接基金默认用目标 ETF 涨跌幅 × 0.95 估算自身涨跌幅，场内 ETF 使用自身行情
- 东方财富最新净值（晚间公布后覆盖估值）、ETF / 指数实时行情、指数拟合模型（1–2 个指数、60/40 验证）
- A股 / 港股 / 美股交易时段与北京时间状态
- 指数数据来自各公开行情接口，结果仅供参考

## 本地数据与隐私

持仓数量、金额显示偏好和自选列表由 nsh `Storage` 保存在本机。眼睛图标只遮挡看板金额，不加密数据。应用会向行情服务请求自选标的的公开报价，收益在本地计算。**清除应用数据或卸载前，请自行记录持仓。**

默认自选见 [配置](src/core/config.ts) 中的 `PERSONAL_FUNDS` / `PERSONAL_STOCKS`。存储键以 `fundwidget.android.` 开头：`config` 保存设置和持仓，`cache` 保存估值相关缓存，`snapshot` 保存上次看板，`trends.v1` 保存历史走势和采样。

## 自动更新与发布

更新基于 `nsh/updater` 与 GitHub Releases：

- `nsh.json` 的 `"updater"` 指向本仓库，并用 `publicKey` 校验清单签名。
- 发布时生成签名清单 `latest.json` / `latest.json.sig` 与 APK 一起上传；App 下载后校验 SHA-256，再交给 Android 系统安装器（清单声明了 `REQUEST_INSTALL_PACKAGES`）。
- 所有 Release APK 必须用同一把 release keystore 签名，Android 才允许覆盖安装。

**发一个新版本：**

1. 更新 `CHANGES.md`，把 `nsh.json` 的 `version` 改成新版本号并提交；
2. `git tag vX.Y.Z && git push origin vX.Y.Z`；
3. 「Release」工作流自动编译签名 APK、生成更新清单并创建 GitHub Release；
4. 已安装的 App 下次启动或手动「检查更新」即可看到新版本。

**仓库 Secrets**（Settings → Secrets and variables → Actions）：`ANDROID_KEYSTORE_BASE64`、`ANDROID_KEYSTORE_PASSWORD`、`ANDROID_UPDATE_KEY_BASE64`。转成 base64 的 release keystore、update keystore 私钥和清单签名私钥不要提交到仓库；丢失 keystore 后已安装用户将无法应用内升级。

**CI**：[CI](.github/workflows/ci.yml) 和 [Release](.github/workflows/release.yml) 的测试步骤运行 `nsh check` 和 `nsh test test/core.test.ts`，不包含收益、走势和应用交互测试。发布前请在本地跑完整测试。手动触发 Release 仅生成 Actions artifact，不发布 GitHub Release。

## 开发

使用 [nsh](https://nsh.dev) **0.11.1** 和 [fin-ui](https://github.com/aimpact-inc/fin-ui) **0.11.0**（Apache-2.0）。`Sparkline` 绘制行情走势，需要指定颜色时使用底层 `nsh/base/plot`。涨跌幅和收益率用带正负号的文字显示，`LedgerFigures` 展示各币种的损益与参考市值，`WeightBar` 显示数据不完整时的收益覆盖比例。持仓计算和行情缓存仍由应用负责。

通用界面使用 [nsh-ui 0.2.x](https://github.com/native-shell/nsh-ui) 的标签、筛选、输入、开关和弹层等组件。两套库共享 [应用主题](src/ui/theme.ts)。持仓输入保留原始文本，金额和份额在业务层分别校验，失焦时不会自动改写数字。

两套库均为 Rust 原生模块。请提交 `nsh.lock`，开发和测试需 Rust stable、宿主链接器和 libclang，首次构建会编译本地测试宿主。Android 打包还需 `rustup target add aarch64-linux-android`、Android NDK、Android SDK（`platforms;android-36`、`build-tools;36.0.0`、`platform-tools`）和 JDK 21。配置 `ANDROID_HOME` 和 `JAVA_HOME`，独立安装的 NDK 和 libclang 分别指定 `ANDROID_NDK_HOME` 和 `LIBCLANG_PATH`。Windows 建议选择装有 Android target 的 MSVC 工具链。通用预构建运行时不能替代本项目的原生构建。

```sh
nsh check                  # 类型检查
nsh test                   # 全量回归，部分应用测试需要联网
nsh test test/core.test.ts test/profit.test.ts test/trends.test.ts  # 离线逻辑测试

# 打包 APK（arm64-v8a）
nsh package App.tsx --target android --abi arm64-v8a

# 安装并启动到已连接的设备 / 模拟器
nsh package App.tsx --target android --abi arm64-v8a --run
```

`nsh` 首次打包 Android 需要下载运行时组件：`nsh component add android`。

## 目录

```text
App.tsx                 入口：页面切换、安全区 / 键盘、返回键、生命周期刷新、Toast
nsh.json                应用元数据、更新源、状态栏、竖屏、权限与网络白名单
App.test.tsx            手机端交互、持仓编辑、隐私、缓存与更新测试
test/                   核心逻辑、收益和走势测试
src/core/               行情接口、估值、交易时段、分组、收益计算与走势解析
src/app/                行情刷新、走势请求、本地存储、状态与应用内更新
src/ui/                 看板、收益摘要、持仓编辑、搜索、设置、主题与图标
assets/                 应用图标与 SVG 图标
docs/                   旧版实机截图
```

## 说明与边界

- nsh 的 Android 目标打包为单个普通 Activity，不支持 Android 桌面小部件（`AppWidgetProvider` / `RemoteViews`），因此本应用是独立的手机 App，没有桌面小组件与轮播条。
- 发布包只包含 `arm64-v8a`，要求 Android 8（API 26）及以上；需要 x86_64 模拟器调试时可加 `--abi x86_64`。
- 行情来自公开接口，估值与最终净值可能有偏差，仅供参考；接口延迟由网络环境决定。
- 调试包与正式包签名不同，不能直接覆盖安装。请优先使用同签名安装包，避免卸载导致本地持仓丢失。
- 应用操作图标按需导入 [kubai-icons-nsh 0.39.1](https://crates.io/crates/kubai-icons-nsh/0.39.1) 的 `LayeredIcon`（顶栏）和 `LineIcon`（其他操作），见[原生库许可证](third-party/kubai-icons-nsh/LICENSE)。
- 金融组件：[fin-ui 许可证](third-party/fin-ui/LICENSE) · [版权声明](third-party/fin-ui/NOTICE)。
- 通用组件：[nsh-ui 许可证](third-party/nsh-ui/LICENSE)。
