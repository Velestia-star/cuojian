# 更新日志

版本号遵循 [语义化版本](https://semver.org/lang/zh-CN/)。
版本号只在 `package.json` 维护一处，构建时注入界面（`__APP_VERSION__`），不再有第二个手写的地方。

## v0.4.11 — 2027-01-01

### 变更

- **应用内更新下载优先使用 gh-proxy.com 镜像（D50）**：Android 与 Windows 应用内更新下载改为先尝试 `https://gh-proxy.com/` 镜像（固定转发同一 GitHub Release 资产），镜像连接 / HTTP / 大小 / SHA-256 等任何失败都会自动回退 GitHub 直连并重新校验；最终摘要仍只信 GitHub API 返回的 SHA-256。镜像只接收固定安装包请求与 IP，不上传题库或任何本地数据；Android 权限仍为 `INTERNET` + `REQUEST_INSTALL_PACKAGES`。更新页提示与使用指南同步，R14 联网边界更新。`npm run typecheck`、`npm test` **42 个文件 / 449 例**、`npm run build` 通过；Puppeteer + Edge 镜像 UI 验收 **12/12 断言**、8 张截图（`.tmp/qa-d50/`）。最终 v0.4.11 构建上复跑 Puppeteer + Edge 镜像 UI **12/12 断言**、8 张截图（`.tmp/qa-d50/`）、指南页 **4/4**、D49 专项 **32/32**；Android 离线 release 编译通过：APK `versionCode 14` / `versionName 0.4.11`，权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`，签名证书 `cc6876…26f8`，bundle `index-B3qpWZq4.js` 含 `gh-proxy.com`、0.4.11 与掌握文案；Windows `desktop:build` 通过，asar 含 `preload.cjs` / `updater.cjs` 且 `updater.cjs` 内含镜像与回退逻辑，Setup PE `ProductVersion 0.4.11`。

### 发布

- 三端同版本 **v0.4.11**（2027-01-01）：`package.json` / `package-lock.json` = `0.4.11`；Android `versionCode 14` / `versionName "0.4.11"`；GitHub Release `v0.4.11` 同时提供 `CuoJian-0.4.11-Setup.exe`（105,266,537 字节，SHA-256 `33805B88F15DA029B491EA7B7B85F902B68F426D85CA5CBB4623B8EE2FA992C5`）与 `cuojian-0.4.11.apk`（3,960,527 字节，SHA-256 `25791C462E360053DEA61F849445390C6A5E2FCF0A3D4697112C6622D979C557`）；网页随 `main` 的 GitHub Pages 部署。
- 发布提交 `0306d2e` 的 CI（run 53014514359）与 Deploy to GitHub Pages（run 53014514429）均 success；Release `v0.4.11`（latest）两资产远端 size / SHA-256 与本地一致，Release 正文仅保留用户向更新说明。

## v0.4.10 — 2027-01-01

### 变更

- **检查更新结果底部提示（D44）**：关于页手动点「检查更新」后，行内说明保留，同时在屏幕底部弹出 Snackbar：已是最新时显示「已是最新版本」，失败时显示「检查更新失败，请检查网络后重试」，约 2.4 秒自动收起；发现新版本仍直接进入更新页，自动检查不弹提示。Snackbar 跟随明暗主题，手机端浮在底部导航上方；不新增联网、存储或权限。
- **外观页配色换新并去掉色点下方名称（D45）**：六种配色换成胭脂（默认）/ 苔绿 / 靛蓝 / 紫檀 / 栗棕 / 青灰；色点只显示圆点与选中勾，名称只保留为无障碍标签、`title` 与设置首页摘要。D41 旧配色 id 按色系迁移（陶土→胭脂、松石→苔绿、雾蓝→靛蓝、暮紫→紫檀、琥珀→栗棕、石墨→青灰），旧 `cuojian:ui=classic` 迁移到苔绿；只替换 accent 色系，底色 / 墨色 / 语义色不变。
- **设置页分成「外观 / 功能 / 帮助与关于」三组并加入字号（D46）**：设置首页改为三组卡片，组标题在卡片外。外观组放外观入口和字号（小 / 标准 / 大，行内切换，立即生效并记住）；功能组依次是数据、接收题目包、导出勾选题、学科管理；帮助与关于组是使用指南和关于（关于在最后）。字号只缩放文字（0.9 / 1 / 1.15），不改间距、图标与控件尺寸，刷新后保留；脏数据回落到标准。设置入口与功能本身不变；数据 / 备份 / 互传 / 学科分组 / 联网 / 权限均未改。
- **新增使用指南（D47）**：设置首页「帮助与关于」组新增「使用指南」入口（在关于之前），页面分「录入题目 / 练习与题库 / 备份与迁移 / 外观与字号 / 检查更新」五节，顶部返回设置；以后新增或改动功能时同步更新本页，并调用去 AI 味 skill 检查文案。
- **背景左上角光晕跟随配色（D48）**：背景左上角原来固定为第一版的暖色（`AmbientCanvas` 的陶土色球与 body 左上角暖色径向渐变），现在都改用当前配色的 `--accent` 派生。切到胭脂 / 苔绿 / 靛蓝 / 紫檀 / 栗棕 / 青灰后，左上角分别呈现对应色调，浅 / 深色主题同样生效；右下、中央、右上的其余环境色以及底色、墨色、语义色不变。
- **题目轮换加入本轮掌握点与答题用时（D49）**：答对后不再无限「保留」轮回。每道题在本轮按有效作答用时积累掌握点（单选 / 多选 / 填空分档：快速 +6 / 正常 +4 / 偏慢 +3），目标由历史错误次数决定（8 / 12 / 16 / 20 / 24 点）；答错清零本轮掌握点并照常计星重排。达到目标后答对反馈里的「保留在错题集」按钮改为「下一题」，点击即移出本轮队列，不归档，下一轮重新开轮仍会出现；未达标仍保留「保留在错题集 / 划去这题」二选一。星数扩大重插尾部窗口（`max(3, ceil(0.25 × 剩余)) + 2 × stars`），错题次数抬高掌握目标，冷却下限不变；因此 R9 / I5 从「星数不参与调度」更新为「星数 / 错题次数按公式参与且同种子可复现」。作答计时只算答题页前台可见时间，切后台 / 离开 / 退出暂停并保存，回来继续，提交时写入 `attempt.durationMs`；本轮掌握点与累计用时写入 `activeRound` 持久化，旧备份缺字段按空进度 / 无计时兼容，备份 `schemaVersion` 仍为 1。使用指南同步说明；`typecheck`、`npm test` **42 个文件 / 445 例**、`npm run build` 通过；Puppeteer + Edge D49 专项 **32/32 断言**、20 张截图（`.tmp/qa-d49/`）；全量回归见下。
- **验证**：`npm run typecheck`、`npm test` **42 个文件 / 445 例**、`npm run build` 通过（CSS 约 99.9 KB、JS 约 419.2 KB）；最终 v0.4.10 构建上 Puppeteer + Edge D49 专项 **32/32 断言**、20 张截图（`.tmp/qa-d49/`，手机 / 桌面 × 浅 / 深色：计时暂停 / 恢复、掌握点持久化、达标按钮变「下一题」、未归档且下一轮重新入池）；指南页浏览器检查 **4/4 断言**、4 张截图（`.tmp/qa-d49/guide-result.json`）；本轮未重跑全量 13 页（D49 专用 + 指南页已覆盖本次 UI 改动；此前 D48 基线全量 143/143 保留在 `.tmp/qa-settings-d46/full/`）。**未验证**：Android 真机 / Electron 壳的页面可见性事件与强杀进程瞬间计时落库；此前 D48 的 Android 真机 / Electron 壳实际观感与字号 / 指南 / 背景配色；D44–D48 的浏览器验收结果保留（D48 专项 107/107、全量 143/143、D46/D47 74/74、D44/D45 131/131）。

### 发布

- 三端同版本 **v0.4.10**（2027-01-01）：`package.json` / `package-lock.json` = `0.4.10`；Android `versionCode 13` / `versionName "0.4.10"`；GitHub Release `v0.4.10` 同时提供 `CuoJian-0.4.10-Setup.exe`（105,283,202 字节，SHA-256 `F0AC4D1F24DA78E551D3BA2EED5EE06B470FEDC0040170E43AB19C32BFAE6C68`）与 `cuojian-0.4.10.apk`（3,960,494 字节，SHA-256 `D7024CC92936A5EB98A864C61A47CA7A63BC4B3F9C2EDDFB86B6CC647A6917F4`）；网页随 `main` 的 GitHub Pages 部署。
- 最终构建核对：APK 权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`、签名证书 `cc6876…26f8`、内置 bundle `index-Bx6KZEgd.js` 含 0.4.10 与掌握移出文案；Windows Setup PE `ProductVersion 0.4.10`，asar 含 `preload.cjs` / `updater.cjs`。
- 发布提交 `afb4408` 的 CI（run 53003090602）与 Deploy to GitHub Pages（run 53003090605）均 success；Release `v0.4.10`（latest）两资产远端 size / SHA-256 与本地一致，Release 正文仅保留用户向更新说明。

## v0.4.9 — 2026-12-31

### 变更

- **应用内更新（D43）**：更新详情页在 Android / Windows 上可直接下载并安装更新，不再必须先跳转 GitHub 发布页。
  - Android 在后台下载固定命名的 APK，校验大小与 SHA-256 后打开系统安装器；Android 8.0+ 首次需要允许「安装未知应用」，未授权时页面会引导去系统设置，返回后自动继续安装。新增 `REQUEST_INSTALL_PACKAGES` 权限用于系统安装器，不申请存储权限。
  - Windows 桌面版由 Electron 主进程下载并校验 Setup，用户点击「退出并安装更新」后自动退出、运行现有安装程序并重新打开新版本。
  - 下载过程显示进度，支持取消 / 重试；安装完成后本地题库不受影响。浏览器版仍保留「前往 GitHub 下载」，并始终保留发布页与完整更新日志链接。
- **Release 正文只写用户可读的更新说明**：发布说明不再包含内部校验、测试断言与发布细节；v0.4.8 的 GitHub Release 正文已回填为纯用户向简介（已发布安装包与 SHA-256 不变）。

### 发布

- 三端同版本 **v0.4.9**（2026-12-31）：`package.json` / `package-lock.json` = `0.4.9`；Android `versionCode 12` / `versionName "0.4.9"`；GitHub Release `v0.4.9` 同时提供 `CuoJian-0.4.9-Setup.exe`（105,255,835 字节，SHA-256 `C9A0192E5BF2B5D1288DD364671E656432DD7B57B3DEAC88648D3E8B69867791`）与 `cuojian-0.4.9.apk`（3,955,768 字节，SHA-256 `C6B8CDE79845607C44FB7D1410C8365EDCADB8106DC09D59233DC17DEED5BF51`）；网页随 `main` 的 GitHub Pages 部署。
- 发布前在最终版本构建上复跑浏览器验收：应用内更新专项 **21/21**、全量页面回归 **123/123**、返回手势 **50/50**（合计 **194 断言**、**72 张截图**，`.tmp/qa-v049/`），全部 0 console error / pageerror / 外部请求；`npm run typecheck`、`npm test` **38 个文件 / 406 例**、`npm run build`、Windows Setup 与 Android 离线 release Gradle 构建全部通过。
- APK 核对：包名 `com.cuojian.app`、`versionCode 12` / `versionName 0.4.9`、权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`、签名证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`、内置 bundle `index-B3IpN2T4.js` 含 0.4.9 与应用内更新文案；Windows Setup PE `ProductVersion 0.4.9`。
- 发布提交 `1a79ca5` 的 CI（run 52796611643）与 Deploy to GitHub Pages（run 52796611810）均 success；Release `v0.4.9`（latest）两资产远端 size / SHA-256 与本地一致，Release 正文仅保留用户向更新说明。
- **未验证**：Android 真机下载 / 系统安装器 / 「安装未知应用」授权、Windows 真实静默安装 / 自动重启、真实全量 GitHub Setup 下载、iOS Safari / Firefox / 真机软键盘与安全区 / 屏幕阅读器 / 超大数据量；Windows 安装包未签名，未做实际安装 / 启动实测。

## v0.4.8 — 2026-12-30

### 修复

- **Android 系统返回改为按页面层级退回上一级（D38；D41 起所有页面统一纸笺）**：此前 Capacitor 壳没有接管系统返回，手机上从左右边缘滑动返回（手势导航的返回手势）或按返回键会直接结束 Activity、退出 App。现在：
  - Android `MainActivity` 用 `OnBackPressedCallback` 拦截系统返回，调用前端 `window.__cuojianHandleBack()`；前端处理了本次返回（退回上一级）就什么都不做，只有题库首页返回 `false` 时原生才 `finish()` 退出 App。左右边缘手势与三键返回键走的是同一个系统返回回调。
  - 页面层级（`src/app/backNavigation.ts`）：外观 / 数据 / 关于 → 设置 → 题库；更新 / 开源许可 → 关于 → 设置 → 题库；学科管理 / 备份 / 录入 / 作答 / 结算 → 题库；题库首页再返回才退出。设置子页的「上一级」与页面左上角返回按钮一致。
  - `BackButtonBridge` 挂在 `HashRouter` 内，所有页面共用同一返回行为（D41 起统一为纸笺）；退回用 `replace` 导航，不累积历史。
  - 不使用 WebView / 浏览器历史来推断「上一级」（底部导航跳转、深链刷新后历史栈不等于页面层级），也不新增依赖或权限；网页端浏览器返回、数据、R14 联网边界均不变。
- **验证**：`npm run typecheck`、`npm test`（发布前基线 **36 个文件 / 396 例全绿**）、`npm run build` 通过；Puppeteer + Edge 返回流程验收在 D41 统一为纸笺后复跑为 **50/50 断言**（4 种手机 / 桌面 × 浅 / 深色组合、12 张截图，0 console error / pageerror / 外部请求），v0.4.8 最终构建再复跑通过；Android 离线 debug 构建与 v0.4.8 正式 APK 均核对到 `OnBackPressedCallback` 与 `__cuojianHandleBack` 桥接。**未验证**：Android 真机左右边缘滑动返回 / 硬件返回键（本机无连接设备或模拟器）。

### 变更（D39 / D40）

- **题目互传入口移到设置首页（D39；D41 起所有页面统一纸笺）**：接收和导出题包两个按钮从「设置 → 数据」移出，放到设置首页（`/#/settings`）的「外观 / 数据 / 关于」入口卡片下方，成为一张「题目互传」卡片：「导出勾选题（N）」（未勾选时只提示，导出前仍需在题库列表勾题）与「接收题目包」两个整行按钮；D22 的常驻隐藏文件选择框一并移到设置首页，导出 / 接收逻辑、按题目 id 去重合并、不碰星数 / 错题次数 / 历史 / 队列等语义不变，只是导出完成提示中的路径从「设置 → 数据」改为「设置」。数据子页（`/#/settings/data`）只保留统计、备份与恢复、学科管理，不再出现互传按钮与文件框；设置页三个入口行、路由、store / 数据库 / 互传协议 / 自动检查更新 / R14 / 权限 / 依赖均不变。所有页面共用同一套设置页面组件。验证：`src/pages/SettingsPage.test.tsx` 18 例；Puppeteer + Edge 在设置首页完成真实下载导出 JSON、真实选文件导入合并 1 题、题目摘要 3 → 4、勾选清零，数据子页确认无互传按钮 / 文件框。
- **关于页新增「错笺作者」区（D40；D41 起所有页面统一纸笺）**：在「关于错笺」卡片下方、页脚说明上方新增「错笺作者」，含两条新窗口 / 系统浏览器打开的外链：GitHub 主页 `@Velestia-star`（`https://github.com/Velestia-star`）与 B站主页 `beckam-`（`https://space.bilibili.com/494890811`，按 UID 固定，避免同名用户或改名后指错；与用户截图图 2 中第一个用户 LV5 / 6 粉丝 / 1 个视频一致）。沿用既有外链机制（网页新标签页、Electron `setWindowOpenHandler` → `shell.openExternal`、Android Capacitor `shouldOverrideUrlLoading` → 系统浏览器），应用内不抓取这两个主页、不新增联网请求 / 权限 / 依赖；新增 `AUTHOR_GITHUB_URL` / `AUTHOR_BILIBILI_URL` 常量与 `ExternalLinkIcon`。验证：`src/features/about/appInfo.test.ts` 7 例、`SettingsPage.test.tsx` 18 例。
- **验证（D38–D40 合并基线）**：`npm run typecheck`、`npm run build` 通过；Puppeteer + Edge 设置 / 作者专项 **43/43 断言**、18 张截图（`.tmp/qa-settings/`，6 种界面 / 主题组合：设置首页三入口 + 互传按钮 + 常驻文件框、端到端导出下载 / 导入合并、数据子页无互传、关于页作者区与两条外链属性），全量回归 **179/179**、76 张截图（`.tmp/qa-settings-full/`），返回手势回归 **74/74**（`.tmp/qa-back-d39/`）；全部 0 console error / pageerror / 外部请求。**未验证**：D38 的 Android 真机左右边缘滑动返回 / 硬件返回键（仅离线 debug 编译与浏览器契约验证）；D40 外链在 Android 真机 / Electron 壳中点击后实际拉起系统浏览器（沿用既有外链代码路径，未在真机 / Electron 实测）。

### 变更（外观改版与设置入口，D41 / D42）

- **外观页重排为「明暗 → 配色 → 界面风格」并统一为纸笺单一风格（D41）**：
  - **界面统一**：确认纸笺与原生只有颜色不同、版式与功能共用同一页面树后，删除「纸笺 / 原生」界面切换以及 `src/app/uiMode.tsx`、`src/app/uiMode.test.ts`、`src/classic/**`（含 `classic.css`、旧 `ClassicApp` 测试）；`App.tsx` 直接渲染 `MainRoutes`，`main.tsx` 不再加载 `classic.css`，`useTheme` 只同步当前明暗的 `theme-color`。旧 `localStorage['cuojian:ui'] = 'classic'` 在首次加载时迁移为「配色 → 松石」，不再渲染经典 DOM；所有页面仍共用同一 store / HashRouter / IndexedDB。
  - **明暗**：外观页顶部是「明暗」三张带纸笺预览的按钮卡片（浅色 / 深色 / 跟随系统），与顶栏月亮按钮共用 `cuojian:theme`；`html[data-theme]` 在首帧前应用，跟随系统实时切换，`role="group"` + `aria-pressed`，按钮 ≥44px。
  - **配色**：新增 `src/app/palette.ts`，六种带名字的小圆点：陶土（默认）/ 松石 / 雾蓝 / 暮紫 / 琥珀 / 石墨，写入 `cuojian:palette` 与 `html[data-palette]`。只替换 accent 系 token（`--accent` / strong / soft / ink，浅 / 深各一套，见 `global.css`），底色 / 墨色 / 语义色不变；主按钮、印章与相关阴影改用 `color-mix` 跟随 accent。**没有**自定义调色、色相滑杆、壁纸、主题包或导入入口。
  - **界面风格**：竖排列表只有唯一一项「纸笺」（带勾选标记），不提供自定义 / 导入；外观页不再出现「原生」按钮或文案。
  - **设置首页**：外观入口摘要改为「配色 · 明暗」（如「陶土 · 浅色」）；其余三入口与设置子页结构不变。
- **学科管理入口移到设置首页（D42）**：`/#/settings` 的「题目互传」卡片下方新增「学科管理」整行入口（图标 + 说明 + 箭头 → `/#/subjects`）；`/#/settings/data` 只保留「数据与备份」（题目 / 在池 / 已划去 / 最近备份 + 备份与恢复），不再出现学科管理、题目互传按钮或文件框。学科分组逻辑、`setting.subjectGroups`、备份 / 恢复与 `/subjects` 路由不变。
- **验证（D41 / D42）**：`npm run typecheck`、`npm test` **36 个文件 / 396 例全绿**（D41 / D42 删除 `uiMode.test.ts` 3 例与 `classic/App.test.tsx` 1 例、`undoToastTheme.test.ts` 3 → 2 例、`BackButtonBridge.test.tsx` 2 → 1 例、`SettingsPage.test.tsx` 17 → 18 例，新增 `palette.test.ts` 5 例；净测试数不变）、`npm run build` 通过（CSS 约 89 KB、JS 约 401 KB）；Puppeteer + Edge 外观专项 **36/36 断言**、17 张截图（`.tmp/qa-appearance/`：单一纸笺风格 × 手机 / 桌面 × 浅 / 深色，明暗 3 项 / 配色 6 个逐个点击换色与落盘、明暗切换保留配色、设置首页摘要、旧 classic 迁移松石、学科管理真实点击、数据子页清理、界面风格仅纸笺且无自定义 / 导入）；全量页面回归 **123/123**、52 张截图（`.tmp/qa-appearance-full/`，4 组合 × 12 页 + 自动更新流程）；返回手势回归 **50/50**、12 张截图（`.tmp/qa-back-appearance/`）；全部 0 console error / pageerror / 外部请求。**未验证**：Android 真机 / Electron 壳的实际使用与配色显示（沿用浏览器验证）。

### 发布

- 三端同版本 **v0.4.8**（2026-12-30）：`package.json` / `package-lock.json` = `0.4.8`；Android `versionCode 11` / `versionName "0.4.8"`；GitHub Release `v0.4.8` 同时提供 `CuoJian-0.4.8-Setup.exe`（105,248,065 字节，SHA-256 `B90F2006884D215A8F5A597B7835A50332517500C4EF8708B2F5708D4388C748`）与 `cuojian-0.4.8.apk`（3,948,458 字节，SHA-256 `14D03E16B592ED765E717A1E2917032045867CC7AFDE877089188AA856F60472`）；网页随 `main` 的 GitHub Pages 部署。
- 发布前在最终版本构建上复跑浏览器验收：外观专项 **36/36**、全量页面回归 **123/123**、返回手势 **50/50**（合计 **209 断言**、**81 张截图**，`.tmp/qa-v048/`），全部 0 console error / pageerror / 外部请求；`npm run typecheck`、`npm test` **36 个文件 / 396 例**、`npm run build`、Windows Setup 与 Android 离线 Gradle 构建全部通过。
- APK 核对：包名 `com.cuojian.app`、`versionCode 11` / `versionName 0.4.8`、网络权限仅 `INTERNET`（另含 AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`）、签名证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`、内置 bundle `assets/public/assets/index-CSMw2vvY.js` 含 `0.4.8` / 「陶土」 / 「松石」 / 「界面风格」且无 `classicRoot`；Windows Setup PE `ProductVersion 0.4.8`。
- **未验证**：Android 真机安装 / 覆盖升级 / 手势返回 / 自动检查联网与外链拉起、Electron 壳真实联网与外链、真实 GitHub API 新版本提示（QA 用请求拦截注入合成 `v9.9.9`）、iOS Safari / Firefox / 真机软键盘与安全区 / 屏幕阅读器 / 超大数据量；Windows 安装包未签名，未做实际安装 / 启动实测。

## v0.4.7 — 2026-12-30

### 变更

- **自动检查更新、启动更新弹窗、更新详情页与关于页改版（D36；R14 调整为仅更新检查联网）**：
  - 关于页改为五个入口：版本（版本号 + 构建时间）、检查更新、自动检查更新（开关，默认开启，每天检查一次）、给错笺点个 star（GitHub 仓库外链）、开源许可（新子页 `/#/settings/licenses`，列出错笺 MIT 与直接依赖的组件 / 许可证）。旧「更新日志 / 开源地址」行不再单独列出：完整更新日志在更新详情页，开源许可替代开源地址。
  - 自动检查：进入软件时（共用 `AppLayout` 挂载）触发；`localStorage` 记录 `cuojian:update:lastCheckedAt`，未满 24 小时不重复请求；开关关闭写 `cuojian:update:auto = 0`，重启不请求、不弹窗。手动「检查更新」不受节流限制；成功或失败都记录检查时间，自动模式失败静默并等 24 小时后再试。
  - 启动弹窗：仅自动检查发现新版本时弹出，显示新版本号与当前版本，按钮「更新」/「暂不更新」；Esc / 点遮罩等同暂不更新；焦点默认在「更新」并做 Tab 循环。「暂不更新」只关闭本次，不永久忽略版本；24 小时后再次检查仍会提示。
  - 更新详情页 `/#/settings/update`：显示新版本 / 当前版本 / 发布时间 / GitHub Release 的本次更新说明（标题、列表、粗体、行内代码、链接；全部 React 节点渲染，不执行响应 HTML）；按钮「前往 GitHub 下载」（发布 tag 页）与「完整更新日志」；已是最新版本 / 检查失败时显示状态与「重新检查」。直接刷新更新页会重新查询一次。
  - 联网边界（R14）：只向 `https://api.github.com/repos/Velestia-star/cuojian/releases/latest` 发只读 GET；`Accept: application/vnd.github+json`、`credentials: omit`、`referrerPolicy: no-referrer`、`cache: no-store`、12 秒超时；只读公开的版本号、发布时间与更新说明，不上传任何题库 / 本地数据、不埋点、不引入 SDK。自动检查是默认开启的，可在关于页关闭；下载按钮只打开 GitHub 发布页，不自动下载或安装。
  - Android manifest 只新增 `android.permission.INTERNET` 用于更新检查；本地资源仍由 WebViewAssetLoader 拦截，离线功能不受影响。两套界面继续共用同一页面树 / 组件与同一份 update store；不改 store / 数据 / 互传协议 / 备份格式 / Dexie / 调度 / 计星 / 判重 / 队列；新增 2 个 localStorage 键。
- **删除顶栏三个点菜单，功能并入「设置 → 数据」（D35）**：顶栏不再有 `⋯` 按钮与弹层，右侧只保留主题切换与设置齿轮；删除 `MoreMenu` 组件、样式与旧菜单测试。原菜单里的四项功能全部收进 `/#/settings/data`：
  - 「备份与恢复」入口保留在数据统计卡片中；
  - 新增「学科管理」入口行（→ `/#/subjects`），与备份入口同为整行链接；
  - 新增「题目互传」卡片：「导出勾选题（N）」与「接收题目包」两个整行按钮。导出前仍需在题库列表勾选题目（按钮会实时显示已勾选数量），未勾选时只提示不导出；接收的隐藏文件输入框常驻数据页 DOM（D22），选文件后按题目 id 去重合并。
- 题库页保留每题勾选框、「全选 / 清除」与「已勾选 N 题」；移动底坞的「备份」与备份页 `/#/backup` 不变。设置首页仍只有「外观 / 数据 / 关于」三个入口；两套界面共用同一实现，原生只换绿松石色板。
- 不改 store / 数据 / 互传协议 / 备份格式 / 数据库 / localStorage 偏好键 / 调度 / 计星 / R14 零网络（R14 由 D36 更新为仅更新检查联网）。
- **设置页分层改版（D32）**：`/#/settings` 改为只显示「外观 / 数据 / 关于」三个独立入口按钮，每行圆形色调图标、标题、右侧当前摘要（界面与主题 / 题目数 / 版本）与箭头，行高 ≥56px，版式参考移动端分组设置列表；首页不再直接展开控件。三个入口分别进入独立子页：
  - `/#/settings/appearance`：界面风格（纸笺 / 原生）、主题（浅色 / 深色 / 跟随系统）；
  - `/#/settings/data`：题目 / 在池 / 已划去 / 最近备份、「备份与恢复」「学科管理」，以及「导出勾选题（N）」「接收题目包」（D35）；
  - `/#/settings/about`：版本 / 构建时间、检查更新 / 更新日志 / 开源地址与零网络说明（关于页与更新入口由 D36 改版）。
- 三个子页顶部均为 44px 圆形返回按钮 → 设置首页（设置首页返回题库）；顶栏齿轮在全部 `/settings*` 子路由保持选中态。两套界面共用同一套设置页面组件，原生只换绿松石色板。
- **原生界面排版全面对齐纸笺（D33）**：不再维护独立的原生旧页面快照；新增共用 `src/app/MainRoutes.tsx`，纸笺与原生共用同一套顶栏、移动端底坞、玻璃卡片和各页排版（题库 / 录入 / 作答 / 结算 / 备份 / 学科管理 / 设置首页与三个子页）。`src/classic/` 只保留 `App.tsx` 容器与 `classic.css` 绿松石色板（浅 / 深色 token 只改颜色、玻璃与阴影，不改字号 / 间距 / 高度 / 页脚位置）。
- **原生界面补齐题目互传（D33；入口位置由 D35 更新）**：原生题库与纸笺同样有每条题的勾选框、「全选 / 清除」与已勾选计数；导出勾选题 / 接收题目包自 D35 起位于「设置 → 数据」的共用页面。隐藏文件输入框常驻 DOM（D22）。互传协议、按 id 去重、不碰星数 / 历史 / 队列的语义不变。
- 删除 `src/classic/pages/**`、`src/classic/components/**` 旧快照及其重复测试；不新增依赖，不改 store / 数据 / 备份 / 数据库 / localStorage 偏好键 / 调度 / 计星 / 判重 / 队列 / R14 零网络（R14 由 D36 更新为仅更新检查联网）。

### 测试与兼容性

- `npm run typecheck` exit 0；`npm test` **35 个文件 / 377 例全绿**（D36 新增更新检查纯函数 14 例、update store 12 例、启动弹窗 8 例、更新详情页 5 例、开源许可页 2 例，共 41 例；`SettingsPage.test.tsx` 增至 15 例，补自动检查开关与手动检查成功 / 最新 / 失败 3 例；`App.test.tsx` 仍 2 例并在测试里关闭自动检查避免触网；D35 / D33 的旧测试调整保持）；`npm run build` 通过，CSS 产物约 86 KB。
- 真实浏览器验收（Puppeteer + Edge headless，GitHub API 用请求拦截注入合成 `v9.9.9` 响应）**173/173 断言通过**、**76 张截图**、0 预期外 console error / pageerror、0 其他外部请求：纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面，逐页检查题库 / 录入 / 学科管理 / 备份 / 设置首页 / 外观 / 数据 / 关于 / 更新详情 / 开源许可 / 作答 / 结算共 12 个页面；三组同视口同主题对照中，原生与纸笺 12 页 DOM 结构逐节点一致、外壳 / 主内容 / 底坞 / 页脚尺寸在 1.5px 容差内一致；两种界面深色手机验证自动检查启动弹窗（按钮 / 焦点 / 暂不更新 / 24 小时节流 / 满 24 小时再弹 / 更新进入详情 / 刷新详情 / 关闭自动检查后不请求、手动仍可用）；两种界面浅色手机验证手动检查「已是最新版本」与模拟 503 的「检查失败」；每个正常组合全程只发 1 次 GitHub API GET（带 Accept、无 Authorization / Cookie），下载 / 完整日志 / 开源许可外链属性正确，Markdown 里的 HTML 标签按纯文本显示。脚本与结果在仓库外 `.tmp/qa-update-check/`（D35 的 143/143 记录保留在 `.tmp/qa-settings-actions/`，D33 的 119/119 保留在 `.tmp/qa-native-unified/`）。
- 未验证：真实 GitHub API 在 Electron 壳 / Android WebView 中的联网与打开外链行为、Android 真机 / WebView、iOS / Firefox / Electron 壳、真实软键盘与 safe-area、屏幕阅读器、超大数据量性能；v0.4.7 已重新构建 Windows Setup 与 Android APK，但未做真机安装与实际新版本升级验证。

### 文档 / 流程

- **发版改为等用户明确下令（D31）**：每轮验证通过后仍自动 `git commit` + `git push` 到 `origin/main`，但不再自动 bump 版本 / `versionCode`、构建三端发布资产或创建 GitHub Release；收到用户当轮明确发版指令后，才按 D21 / D25 / D31 执行三端同版本发布。纯文档提交不 bump 版本、不发版。

### 发布

- **v0.4.7（2026-12-30，三端同版本）**：`package.json` / `package-lock.json` = `0.4.7`；Android `versionCode 10` / `versionName "0.4.7"`；GitHub Release `v0.4.7` 同日上传 Windows Setup 与 Android APK，网页由 `main` 的 Pages 自动部署。
- 构建：`npm run typecheck`、`npm test` **35 个文件 / 377 例全绿**、`npm run build`、`npm run desktop:build`（NSIS 单文件 Setup）与 Android 离线 Gradle `assembleRelease` 全部通过；APK 用 `aapt2 dump badging` 核对包名 `com.cuojian.app`、`versionCode 10`、`versionName 0.4.7`、唯一网络权限 `android.permission.INTERNET`；`apksigner verify --print-certs` 核对签名证书 SHA-256 仍为 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`；APK 内 `assets/public` 含版本 `0.4.7` 与「自动检查更新」。
- 最终 v0.4.7 构建上复跑 Puppeteer + Edge 真实浏览器验收（脚本仅替换版本断言）：**173/173 断言、76 张截图**，0 预期外 console error / pageerror、0 其他外部请求，脚本与结果在仓库外 `.tmp/qa-v047/`。
- 资产：`CuoJian-0.4.7-Setup.exe` **105,277,637 字节**（SHA-256 `0C8A91243FD918A6708C01EF26F094B03A6FC0F477FE79AC801D400D36022989`）；`cuojian-0.4.7.apk` **3,946,369 字节**（SHA-256 `84F1E3E9034E6C946CBC9816B18BE1B222DA97F024F1804FE6907BDDB6FA48C9`）；远端 size / SHA-256 与本地一致。
- 未验证：Android 真机安装 / 覆盖升级 / 真机自动检查联网与打开外链、Electron 壳真实联网、iOS / Firefox / 其他浏览器、真实软键盘与 safe-area、屏幕阅读器、超大数据量性能；Windows Setup 未签名，未做实际安装启动实测。

## v0.4.6 — 2026-12-29

### 变更

- **设置页改版（纸笺 + 原生两套界面同步）**：参考移动端分组设置页，顶部改为 44px 圆形返回钮 + 居中「设置」标题；正文按「外观 / 数据 / 关于」分成三个板块，每组一个小标题 + 一张圆角列表卡片，每行左侧圆形色调图标、中间标题与说明、右侧分段控件 / 数值 / 箭头，行间 1px 分隔线。
- **外观**：界面风格（纸笺 / 原生）与主题（浅色 / 深色 / 跟随系统）保留原有逻辑与 `aria-pressed`；手机端（≤620px）分段控件移到说明下方并铺满整行，按钮保持 44px 高；桌面端在行右侧。
- **数据**：题目 / 在池 / 已划去 / 最近备份改为图标信息行（`dt/dd` 口径不变），「备份与恢复」改为整行可点入口（带说明与箭头）。
- **关于**：版本号与构建时间、检查更新 / 更新日志 / 开源地址整行入口（外链仍新窗口打开、`rel=noreferrer noopener`），底部保留零网络与本地数据说明；原生界面不引入新版组件，用本地 SVG 图标与自己的绿松石配色。
- 功能、路由 `/#/settings`、store 数据、localStorage 偏好键与 R14 零网络约束不变；没有新增依赖、网络请求或数据库变更。

### 测试与兼容性

- 两套 `SettingsPage.test.tsx` 各新增 1 例「外观 / 数据 / 关于三个板块 + 返回题库入口」结构回归（设置页共 11 例）；`npm run typecheck` exit 0；`npm test` **35 个文件 / 366 例全部通过**；`npm run build`、Windows 桌面版与 Android 离线 Gradle 构建通过。
- 真实浏览器验收（Puppeteer + Edge headless）**109/109 断言通过**：纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面；三板块行数 2/5/4、11 个圆形图标（32–40px）、行高 ≥54px、分段控件 44px 且手机端铺满整行、深色卡片对比度 14.27（纸笺）/ 14.06（原生）、浅色 17.79 / 17.05；切换主题与界面风格即时生效并落盘且可切回；点返回圆钮回题库；四个链接地址 / 新窗口属性正确；数据与版本注入正确；0 外部请求、0 console error / pageerror；6 张截图。
- 兼容性：版本 0.4.6，Android versionCode 9。未验证同前：Android 真机安装 / 覆盖升级、iOS / Firefox / Electron 壳、真实软键盘与安全区、屏幕阅读器、超大数据量性能、Windows 安装器实际安装 / 启动与代码签名。

## v0.4.5 — 2026-12-29

### 修复

- **深色模式下「已划去…撤销」提示条不再是浅色弹窗**：底部撤销条在两套界面都改为跟随当前主题——浅色模式为浅色玻璃（原生为白卡）深字，深色模式为暗底浅字；撤销按钮、纸笺的 5 秒进度条、撤销恢复行为与计时均不变。
- 根因：`UndoToast` 之前用 `background: var(--ink)` + `color: var(--bg)` 做反色提示条；深色主题里 `--ink` 是浅米色，于是深色模式出现浅底弹条。现改用随主题变化的表面色 / 墨色 token，不新增 token，不新增 JS。

### 测试与兼容性

- 新增 `src/components/undoToastTheme.test.ts`（3 例）：纸笺 `--bg-soft` 作底、原生 `--card` 作底、文字用 `--ink`，禁止再反转 ink/bg，并核对两套深色主题令牌。
- `npm run typecheck` exit 0；`npm test` **35 个文件 / 364 例全部通过**；`npm run build` 通过；Windows 桌面版与 Android 离线 Gradle 构建通过。
- 真实浏览器验收（Puppeteer + Edge headless）**61/61 断言通过**：纸笺 / 原生 × 深 / 浅色 390×844 手机，两套界面各加 1280×900 深色桌面；深色提示条合成亮度 0.009（纸笺）/ 0.0115（原生），文字对比度 15.66 / 14.05，浅色 17.21 / 17.05（均 ≥ 7:1）；划去后 IDB 归档 1 题、点撤销恢复 0 题并留在作答页；0 外部请求、0 console error / pageerror；6 张截图。
- 兼容性：不改数据库 / 备份 / 调度 / 计星 / 队列 / 筛选 / 练习逻辑；版本 0.4.5，Android versionCode 8。未验证同前（Android 真机、iOS / Firefox / Electron 壳、真实软键盘与安全区、屏幕阅读器、Windows 安装器实际安装 / 启动与代码签名）。

## v0.4.4 — 2026-12-27

### 新增

- **学科大类 / 小类圆形多选**：在学科选择器里，顶部「全部学科」、每个大类、每个小类后面都有圆形勾选按钮；勾选大类会选中它下面的全部当前有效小类，再点取消；小类可单独勾选/取消，能跨多个大类任意组合；部分选中的大类显示半选（mixed）。
- 勾选时弹层保持打开、底部显示已选数量与「完成」按钮；搜索过滤仍可用来定位，搜索状态下勾大类仍作用于该大类完整成员；折叠/展开与大类勾选互不影响。
- 顶部「全部学科」保留为一键回到全选；没有任何具体勾选 = 全部学科，选满全部当前有效学科也归一为「全部学科」；全部学科状态下取消某个小类/大类 = 选中其余有效学科，取消最后一个回到全部。
- 触发器显示「全部学科」/ 单个学科原名 /「已选 N 个学科」，高亮态、命中数、「开始练习 / 重新开一轮」、重置筛选都使用多选集合；两套界面（纸笺 + 原生）同步。

### 变更

- `PracticeFilter.subject: string | null` 改为 `subjects: string[]`；`filterPool` 按所选学科**并集**精确匹配原始 `question.subject`（不 trim），与「只看错题」「星数」仍 AND；空数组表示全部学科；归档题永远排除；`subjectOptionsOf` 口径不变。
- 选中的学科被划空或不再存在时从集合中剔除，剔除后为空回落「全部学科」（沿用并扩展原单选回落）；「继续练习」仍走原队列，「重新开一轮」使用当前多选集合；不改调度、计星、判重、队列，不改数据库表 / 备份格式。

### 测试与兼容性

- 新增 `src/app/subjectSelection.test.ts`（12 例）覆盖多选集合归一、补集、大类全选/半选、空集合/全选、原始字符串精确匹配；更新 `practiceFilter` / `startPractice` / 两套 `PracticeFilterBar` / 两套 `LibraryPage` 等测试，并补两套界面的大类/小类/半选/折叠/搜索/重置/开轮/继续练习回归。
- `npm run typecheck` exit 0；`npm test` **34 个文件 / 361 例全部通过**；`npm run build` 通过。
- 真实浏览器验收（Puppeteer + Edge headless）**35/35 断言通过**：纸笺 / 原生 390×844 深色移动端与 1280×900 浅色桌面；每个大类与小类均有 22px 圆形按钮且热区 ≥44px、默认全选、取消大类、半选 mixed、搜索下勾大类仍作用于完整分类、折叠下仍可切换、多选组合（习思 + 数学）命中 5 题并只从所选学科出题（作答进度剩余 5）、0 外部请求、0 console error / pageerror；9 张截图。未验证：Android WebView / 真机、iOS / Firefox / Electron 壳、真实软键盘与 safe-area、屏幕阅读器、超大数据量性能。

## v0.4.3 — 2026-12-25

### 新增

- **学科管理**：纸笺顶栏 `⋯` →「学科管理」（菜单顺序：备份与恢复 / 学科管理 / 导出勾选题（N）/ 接收题目包），原生界面 `⋯` →「学科管理」（备份与恢复 / 学科管理 / 设置）；页面 `/#/subjects`。
- 新建 / 重命名 / 删除父级分类、把学科归入或移动到分类、移出到未分组；「按「·」前缀分组」只处理尚未归组的学科（取第一个 `·` 之前的非空 trim 片段为分类名，复用同名分类或新建，不覆盖手动分组，无合适前缀跳过）。
- 分组只改筛选器里的展示：**不改题目原 `question.subject`，题目仍按原学科精确筛选**；删除分类只解除归组、不删题；一个学科最多属于一个分类，允许未分组。
- 分组另存 `setting.subjectGroups`（带版本号的 JSON 字符串），不新增 Dexie 表 / 版本；刷新后保留，纸笺与原生两套界面共用同一个 store。备份 / 恢复随整库 setting 行导入导出（整库替换语义，旧备份无该 key 时分类为空，坏 JSON 不崩）；互传题目包不碰分类，新学科自然未分组。

### 变更

- **纸笺与原生两套筛选选择器美化**：学科 / 星数不再使用原生 `<select>`，改为自定义触发器 + portal 弹层（桌面锚定触发器的气泡，手机底部抽屉 + 遮罩；纸笺 ≤620px、原生 ≤560px），带键盘导航、焦点返还与 ARIA combobox/listbox 语义。
- 学科选择器顶部固定「全部学科」，按父级分类分组（可折叠 / 展开、数量、搜索分类名或学科名、未分组兜底、空分类 / 失效学科不显示、无分类时平铺）；星数仍为 不限 / ≥1 星 / ≥3 星 / ≥5 星 四档。
- 筛选语义不变（只影响开轮入池，按精确 `question.subject` 匹配，父级分类不是筛选值、不能整组出题，选中学科失效回落「全部学科」）；调度、计星、判重与队列均未改动。

### 测试与兼容性

- 新增 9 个测试文件（共 136 例）：`src/app/subjectGroups.test.ts`（46）、`src/app/storeSubjectGroups.test.ts`（15）、`src/features/backup/subjectGroupsBackup.test.ts`（9）、纸笺 `src/components/PracticeFilterBar.test.tsx`（15）、`src/pages/SubjectManagerPage.test.tsx`（10）、原生 `src/classic/components/MoreMenu.test.tsx`（3）、`src/classic/components/PracticeFilterBar.test.tsx`（23）、`src/classic/pages/LibraryPage.test.tsx`（3）、`src/classic/pages/SubjectManagerPage.test.tsx`（12）；另在已有 `src/components/MoreMenu.test.tsx` 补 1 例（共 6 例）、`src/pages/LibraryPage.test.tsx` 补 5 例（共 15 例），旧文件共补 6 例。合计新增 142 例。
- 原 24 个文件 / 215 例保持通过；最终 `npm test` **33 个文件 / 357 例全部通过**。`npm run typecheck` 与 `npm run build` 通过。学科标识按原始字符串精确匹配，`数学` 与 ` 数学 ` 视为不同学科（管理页与筛选器口径一致），已补双值回归测试。
- 不新增依赖、不新增 Dexie 表 / 版本；分组随 setting 行存储，旧备份仍可导入。
- 真实浏览器验收（独立 QA，Puppeteer + Edge headless）**179/179 断言通过**：纸笺 / 原生 390×844 深色移动端（底部抽屉、遮罩、搜索与分组选择、学科管理全流程、刷新持久化与两套界面共享分组）、1280×900 浅色桌面与深色主题、44px 触控、无横向溢出、0 外部请求、0 console error / pageerror；20/20 道题原 `subject` 未变。未验证：Android WebView / 真机、iOS / Firefox / Electron 壳、真实软键盘与 safe-area、屏幕阅读器、超大数据量性能；备份导入导出的浏览器端到端往返仅由单测覆盖。

## v0.4.2 — 2026-12-19

### 变更

- **答错后不再自动跳到下一题**：去掉 900ms 自动前进的定时器，反馈面板会停住，由你点「下一题」再继续——方便停下来看正确答案和解析。
- **反馈面板显示题目解析**：有 `explanation` 的题会在「正确答案 / 你的作答」下面多一行「解析」（保留换行）；没填解析的题不显示这一行。
- 答错时的提示从「马上出下一题 / 倒计时条」换成「下一题」按钮 + 「已排回队尾，看完解析再继续」。
- 纸笺界面与原生界面同步修改。答对时的「保留在错题集 / 划去这题」二选一不变。
- 新增 `src/pages/PracticePage.test.tsx`（4 个用例）：答错后等 5 秒不会自动 nextQuestion、点「下一题」才前进、解析显示、答对流程不变。

## v0.4.1 — 2026-12-12

### 修复

- **「接收题目包」选完文件没反应**：隐藏的文件选择框原来放在下拉菜单的 `open ? ... : null` 分支里，
  点「接收题目包」会先关闭菜单、输入框随之卸载；用户在系统文件对话框里选完文件后，change 事件发给了
  一个已脱离 DOM 的元素，React 收不到，所以什么都没发生。现在输入框常驻在菜单容器里，选文件后正常合并去重并提示「新增 X 道题」。
  （网页版与 Windows 客户端同源，两边都受影响，这个版本一起修。）
- 补 `src/components/MoreMenu.test.tsx`：锁住「菜单关闭后文件框仍在」「选文件后调用 importTransferPackage」等 5 个用例。

### 变更

- Windows 安装器换成一页式（暖纸风格），由 0a67ef3 引入；安装目录、快捷方式、卸载行为不变。
- **Android APK 同步到 v0.4.1**（`versionCode 4` / `versionName 0.4.1`）：带上纸笺界面、设置中心、题目互传与本次「接收题目包」修复；
  签名证书与 v0.3.0 相同，可直接覆盖安装、题库保留；仍不申请 INTERNET 权限。
- Android 启动图标换成与网页/桌面版一致的陶土印章（含自适应图标与圆形图标）。

## v0.4.0 — 2026-12-09

设置中心。顶栏「⋯」右侧新增齿轮入口（`/#/settings`），把散落在顶栏的偏好收进一处。

> 说明：本条目对应「纸笺界面 + 设置中心」。发布仓库里的 v0.2.0 / v0.3.0 条目（备份与恢复、出题筛选、双端界面、题目互传）合并时一并保留。

### 新增

- **Windows 桌面版**：`npm run desktop:build` 输出单文件 `CuoJian-<version>-Setup.exe`。
  Electron 容器 + 自写 NSIS 安装脚本：极简无标题栏单页（一键安装 / 自定义目录）、开始菜单/桌面快捷方式、应用和功能卸载、名称/版本/图标/发布者齐全；数据存 `%APPDATA%\CuoJian`，卸载保留。
- **设置页**：外观（界面风格 / 主题）、数据概况（题目 / 在池 / 已划去 / 最近备份）、关于（版本 / 构建时间 / 检查更新）。
- **版本显示**：版本号与构建时间在构建期注入；设置页显示 `v0.4.0 · 构建 YYYY-MM-DD HH:mm`，和 `package.json` 同源。
- **检查更新**：打开 GitHub 发布页（`releases/latest`）。不新增任何网络请求，R14 零网络不变——请求由浏览器发出，应用自己不发。
- **主题「跟随系统」**：主题偏好改为 浅色 / 深色 / 跟随系统 三态；显式选择优先于系统，系统深浅色变化时实时跟随（不需要刷新）。

### 变更

- **界面风格切换移入设置**：原「⋯ → 界面 → 纸笺 / 原生」改到「设置 → 外观」；两套界面共用同一个设置页。
- **原生界面入口**：旧顶栏在 390px 宽度下已排满，设置改从「⋯ → 设置」进入（新版界面是顶栏齿轮按钮）。
- **主题状态改为全局 store**：顶栏月亮按钮与设置页改同一份状态，不再各存一份。
- 「⋯」菜单只保留备份与恢复（低频动作），不再放界面切换。
- **Windows 安装器改为极简单页**：无系统标题栏，暖纸/莫奈底 + 中央象牙白面板 + 印章图标；默认只有「一键安装」、MIT 许可证勾选和「自定义安装」，安装进度在同一位置内联显示；进度按 payload 分块刷新，静默安装 `/S` 与卸载逻辑保持不变。

### 测试

- 新增 `features/about/appInfo.test.ts`（版本号/构建时间/链接）、`pages/SettingsPage.test.tsx`、`classic/pages/SettingsPage.test.tsx`；
  `app/useTheme.test.ts` 补了偏好解析与全局状态用例。

## v0.3.0 — 2026-12-09

新增「题目互传」：把挑好的题打包，在另一台设备导入合并。

### 新增

- **勾选题目**：题库列表每条题前有勾选框，配「全选 / 清除」，只影响导出，不影响练习。
- **导出勾选题**：右上角 `⋯` →「导出勾选题（N）」，生成 `cuojian-transfer-YYYYMMDD-HHmm.json`，
  只含题目本身（题干 / 选项 / 填空可接受答案），**不带星数、错题次数与作答历史**。
- **接收题目包**：另一台设备 `⋯` →「接收题目包」选文件；按题目 id 去重合并，
  已存在的题整题跳过，不动本机题库、复习记录与当前队列；重复导入返回「新增 0，跳过 N」。
- **校验**：互传包先全量校验（kind/版本/字段/选项 2–8 个/至少一个正确答案/填空每空至少一种写法/
  题目 id 唯一/单次上限 2000 题），不通过直接拒绝，不碰数据库。
- Android `versionCode 3` / `versionName 0.3.0`。

### 说明

- 手机之间直接用一根数据线互传不是 Android 标准能力（普通手机不能当 USB 从设备），
  所以用「文件中转 + 合并导入」：数据线接电脑、微信/QQ、U 盘都能搬，任何设备都可用。

## v0.2.0 — 2026-12-03

第一个可上手的「期末版」：补上唯一会丢数据的备份，并把刷题流程磨顺，同时发布 Android APK。

### 新增

- **备份与恢复**：9 张表全量 JSON 导出；导入前全量校验（版本/字段/counts/引用/队列/activeRound）→
  二次确认 → 自动先导出当前库 → 单事务整表替换，失败回滚；题目级 CSV 只读导出。
- **备份提醒**：超过 7 天没备份，题库页给出可关闭提示；`lastBackupAt` 只在文件真正下载后才记录。
- **出题筛选**：只看错题 / 学科 / 星数（不限·≥1·≥3·≥5），只影响开轮入池，不触碰调度规则。
- **刷题体验**：进度改成「已做 X · 剩余 Y」；单选「点选即判」；触控目标 ≥44px；手机端筛选两列布局。
- **Android APK**：Capacitor 6 套壳，包名 `com.cuojian.app`，应用名「错笺」，自定义图标与启动图，
  不声明 `INTERNET` 权限；`versionCode 2` / `versionName 0.2.0`。

### 修复

- README 三处与实际不符（页脚「可导出」、进度公式、深色主题说明）。
- `init` 吞异常导致导入后刷新失败无法感知；`activeRound` 导入时未校验内部字段。
- `.gitignore` 的 `backup/` 误伤新目录 `src/features/backup/`，改为根目录锚定 `/backup/`。
- 撤销条颜色写死，改为 CSS 变量。

### 已知限制

- 导入是整表替换，不做多设备合并；CSV 不可导入。
- 题库列表仍全量读取，上千题会卡。
- 作答页刷新会重新洗一次选项（已提交的作答不丢）。
- 未做 iOS / PWA 安装；未做题目编辑页。

## v0.1.0 — 2026-10-24

第一个能日常自用的版本。目标不是功能多，而是把「记录 → 排队 → 复习 → 结束」这条闭环做对。

### 新增

- **纯函数内核**：`rng`（mulberry32）、`shuffle`（Fisher–Yates）、`grade`（选择题集合判等 + 填空归一化）、`scheduler`（冷却 + 尾部窗口重插）、`stars`、`positional`（位置相关选项识别）。
- **数据层**：Repository 接口、Dexie(IndexedDB) 实现、内存实现；9 张表按 R11 建好。
- **练习引擎**：整池打乱开轮、答错自动重排、答对二选一、三种结束条件、进度口径。
- **界面**：题库列表、录入表单（选择题 / 填空题）、作答页、结算页；CSS Modules 响应式布局。
- **持久化**：队列写回 `queue_item` + `setting`，退出再进接着刷，不重新打乱。
- **撤销**：划去 5 秒内可撤销；未选择就退出按「保留」恢复。
- **工程**：TypeScript strict、Vitest + fast-check、GitHub Actions CI。

### 已知限制

- 没有导出/导入备份，清浏览器数据会丢题库。
- 题库列表未做虚拟滚动。
- 未做 PWA 与 Android 打包。
