# 自选行情 · Android

个人自选基金 / 股票行情看板的安卓应用，用 [nsh](https://nsh.dev)（TSX + Rust 原生运行时）编写：原生 Android View 渲染，APK 约 12.8 MB，支持深色 / 浅色主题和应用内自动更新。

- 最新安装包：[Releases](https://github.com/CaoGongHui/fund-widget-android/releases)
- 自动构建：GitHub Actions（见 `.github/workflows`）

| 深色看板 | 浅色看板 | 股票 |
| --- | --- | --- |
| ![深色看板](docs/board-dark.png) | ![浅色看板](docs/board-light.png) | ![股票](docs/stocks-dark.png) |

| 长按操作面板 | 搜索添加 | 设置 |
| --- | --- | --- |
| ![操作面板](docs/sheet.png) | ![搜索](docs/search.png) | ![设置](docs/settings-light.png) |

| 发现新版本 | 下载并安装 | 首次更新授权 |
| --- | --- | --- |
| ![更新横幅](docs/update-banner.png) | ![更新设置](docs/update-settings.png) | ![安装未知应用](docs/update-permission.png) |

## 功能

- **实时看板**：基金（盘中估值 / 官方净值、估算净值与涨跌幅、估值时间）与股票（现价、涨跌幅、A股 / 港股 / 美股）两个标签。
- **手机端交互**：顶栏大标题 + 交易状态与北京时间走秒；下划线标签带滑动指示条和列表淡入动画；全宽行情列表支持下拉刷新；点按看详情（东方财富网页），长按弹出操作面板（查看详情 / 移出自选，点空白或返回键关闭）。
- **添加自选**：搜索页支持基金代码 / 名称 / 拼音首字母，以及 A股、港股、美股；结果一次点按即添加。
- **设置**：深色 / 浅色主题、红涨绿跌、仅交易时段自动刷新、15/30/60 秒刷新间隔、联接 ETF 估算、指数拟合估算、自选管理。
- **休市不空转**：开启「仅交易时段自动刷新」时，休市 / 午休 / 周末不发请求，状态条显示「休市不自动刷新」或「已收盘，等待晚间净值」。
- **快速启动**：上次行情持久化到本地，暖启动先点亮看板（~0.1 s），联网后无感替换；缓存净值仍是当期时不重复请求官方净值。
- **应用内更新**：启动后静默检查 GitHub Releases，有新版本时顶部显示横幅；设置页「关于与更新」可手动检查、查看更新说明、下载校验并调起系统安装器。

## 数据口径

沿用桌面版自选行情的规则（`src/core/`）：

- 新浪盘中估值（GBK；联接基金按目标 ETF ×0.95、场内 ETF 按自身价格）
- 东方财富最新净值（晚间公布后覆盖估值）、ETF / 指数实时行情、指数拟合模型（1–2 个指数、60/40 验证）
- A股 / 港股 / 美股交易时段与北京时间状态
- 指数数据来自各公开行情接口，结果仅供参考

默认自选在 `src/core/config.ts` 的 `PERSONAL_FUNDS` / `PERSONAL_STOCKS` 中修改。本地存储键：`fundwidget.android.config`、`fundwidget.android.cache`、`fundwidget.android.snapshot`（nsh `Storage`）。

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

**CI**：`CI` 工作流在 push / PR 到 main 时运行 `nsh check` 和核心逻辑测试；`Release` 工作流也可通过 `workflow_dispatch` 手动触发（只产出 Actions artifact，不发布 Release）。

## 开发

需要 [nsh](https://nsh.dev) **0.11.1**。打包 APK 还需要 Android SDK（platforms;android-36、build-tools、platform-tools）、JDK 21，以及一台设备或模拟器。想产出裁剪版 `libnsh.so`（12.8 MB 包）还需 Rust（`aarch64-linux-android` target）、Android NDK 和 libclang；没有时会自动退回预构建运行时（包约 24 MB，功能不变）。

```sh
nsh check                  # 类型检查
nsh test                   # 全部测试：15 项核心逻辑 + 9 项应用测试（需要联网获取实时行情）
nsh test test/core.test.ts # 只跑纯逻辑测试（不联网）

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
App.test.tsx            9 项应用测试（headless 手机平台）
test/core.test.ts       15 项核心逻辑测试
src/core/               数据核心：行情接口、GBK、估值、指数拟合、交易时段、配置、格式化
src/app/                状态信号、MarketService、Storage、操作、应用内更新
src/ui/                 MainView、SearchPanel、SettingsPanel、primitives、theme、icons
assets/                 应用图标与 SVG 图标
docs/                   实机截图
```

## 说明与边界

- nsh 的 Android 目标打包为单个普通 Activity，不支持 Android 桌面小部件（`AppWidgetProvider` / `RemoteViews`），因此本应用是独立的手机 App，没有桌面小组件与轮播条。
- 发布包只包含 `arm64-v8a`，要求 Android 8（API 26）及以上；需要 x86_64 模拟器调试时可加 `--abi x86_64`。
- 行情来自公开接口，估值与最终净值可能有偏差，仅供参考；接口延迟由网络环境决定。
- 当前 Release 使用项目自己的 release keystore 签名；从早期 debug 签名版本切换过来时，需要卸载一次再安装。
