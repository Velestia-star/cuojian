# STATE.md —— 错笺 CuoJian 交接（当前权威版，2026-12-30）

> 当前权威交接，只写结论；过程查 `git log`、`CHANGELOG.md`、`docs/DECISIONS.md`（D27 / D30 / D34）。
> 新对话先读：本文件 → `README.md`（规则 R1–R16 / 不变量 I1–I6）→ `docs/DECISIONS.md`（D1–D35）。

## 1. 目标 / 验收

- 产品：**错笺 CuoJian**（<https://github.com/Velestia-star/cuojian>，公开，MIT）——本地优先、无账号、不联网的错题记录 + 刷题复习 App；技术栈 React + Vite + TypeScript + Dexie。
- 硬约束：**R1–R16**、**I1–I6**。尤其 **R14 零网络**（应用自身不发请求、Android 不申请 INTERNET 权限、「检查更新」只开外链）与 **R9/I5 星数不参与调度**。
- 工作方式：中文交流；由主代理直接完成，**不使用子代理 / 多智能体**；keystore、token、真实题库不进仓库 / 对话 / 日志；不能实测的项明确写「未验证」。
- 每轮验收：纸笺与原生共用同一页面树 / 组件，改动须同时验证两种界面；`npm run typecheck`、`npm test`（当前基线 **30 文件 / 333 例**）、`npm run build` 全绿；新增回归测试；涉及 UI 必须用 Puppeteer + Edge 真实浏览器实测并留截图 / 输出；同步 README / CHANGELOG / DECISIONS / STATE。
- 自动流程（D25 + D31）：验证通过后一次性自动 `git commit` + `git push` 到 `origin/main`；**发版须等用户在当轮明确下令，不自动发版**（不 bump 版本 / `versionCode`、不构建三端资产、不创建或更新 GitHub Release）。收到发版指令后默认 patch 递增、网页 + Windows Setup + Android APK 三端同版本、同一个 GitHub Release，并核对 CI / Deploy to GitHub Pages 成功、Release 资产 size / SHA-256 与本地一致。纯文档提交只 commit / push，不 bump 版本、不发版。

## 2. 现状

- **版本 / 仓库**：最新发布与本地版本号仍为 v0.4.6；`package.json` / `package-lock.json` = `0.4.6`；`android/app/build.gradle` = `versionCode 9` / `versionName "0.4.6"`。最新发布提交 `a9c7975`；`b6d26a0` 为 STATE 七段整理；当前 `main` 另有未发版 D31（发版门槛）/ D32（设置页分层）/ D33（原生排版统一 + 题目互传）/ D35（删除顶栏三个点菜单，功能迁入「设置 → 数据」），最新提交见 `git log`；工作区干净，`origin/main` 与本地一致。
- **最新 Release**：[v0.4.6](https://github.com/Velestia-star/cuojian/releases/tag/v0.4.6)（latest，2026-12-29）。D33 / D34 提交的 CI 与 Deploy to GitHub Pages 均 success；D35 提交后需按 Actions 回查 CI / Pages。当前 `main` 的 Pages 随 push 自动部署，但 **GitHub Release 仍只有 v0.4.6，未生成三端新版本**。GitHub Pages：<https://Velestia-star.github.io/cuojian/>。
- **v0.4.6 资产（远端 size / sha256 与本地一致）**：

  | 端 | 资产 | 字节数 | SHA-256 |
  | --- | --- | --- | --- |
  | Windows 10/11 x64 | `CuoJian-0.4.6-Setup.exe` | 105,259,354 | `A32A0538055C2CA24C8FAB8E61415EC9BDF3424B3BC02C9BEB5EA7677A416731` |
  | Android | `cuojian-0.4.6.apk` | 3,964,422 | `8224114FCA09DBF34AAC6FE882257A56A90AE236212FE782732A82813E286B8F` |

- **测试 / 构建基线（main，未发版）**：`npm run typecheck` exit 0；`npm test` **30 文件 / 333 例全绿**；`npm run build` 通过（CSS 约 80 KB）。最新真实浏览器验收（仓库外 `.tmp/qa-settings-actions/run-qa.cjs`）：**143/143 断言**、60 张截图、0 外部请求 / console error / pageerror；覆盖纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面，逐页检查 10 个页面；三组同视口同主题对照中，原生与纸笺 10 页 DOM 结构逐节点一致、外壳 / 主内容 / 底坞 / 页脚尺寸在 1.5px 容差内一致；每组合验证顶栏无「更多功能」/ `role=menu`、设置首页仍三入口、数据子页链接（备份 / 学科管理）与动作按钮（导出 / 接收）及隐藏文件框常驻；原生手机与纸笺桌面端到端走通「勾选 1 题 → 齿轮 → 设置 → 数据 → 导出真实下载 JSON → 接收文件合并 1 题（统计 3 → 4、勾选清零）→ 回题库 4 题可见」。v0.4.6 发布时的 109/109 记录保留在 CHANGELOG；Windows / Android 本轮未重新构建（未发版）。
- **双界面 / 主题**：默认纸笺（`monet`）+ `src/classic/` 原生色板；D33 起共用 `src/app/MainRoutes.tsx` 同一页面树，`src/classic/App.tsx` 只在 `.classicRoot` 内渲染 `MainRoutes`；切换 `cuojian:ui` 只换色板，不改排版与功能。共用 Zustand store / Repository；主题 `light | dark | auto`（`cuojian:theme`）。
- **设置页（main 未发版，D32 / D33 / D35；已发布 v0.4.6 仍是单页三组 D29）**：共用一套设置页组件。`/#/settings` 只放「外观 / 数据 / 关于」3 行独立入口（32–38px 圆形图标 + 标题 + 右侧摘要 + 箭头）；分别进入 `/#/settings/appearance`（界面风格 + 主题）、`/#/settings/data`（统计 + 备份与恢复 + 学科管理 + 题目互传）、`/#/settings/about`（版本 / 构建时间 + 外链 + 零网络说明）；子页 44px 圆形返回按钮回设置首页（首页返回题库），顶栏齿轮在全部 `/settings*` 高亮。数据子页结构：统计与备份卡片、学科管理卡片、题目互传卡片（导出勾选题（N）/ 接收题目包两个整行按钮 + 常驻隐藏文件框）。
- **顶栏（D35）**：两套界面顶栏右侧只有主题切换与设置齿轮；`⋯` 按钮、`MoreMenu` 组件 / 样式 / 测试、`MoreIcon` 已删除，页面不存在 `role=menu`。备份 / 学科管理 / 题目互传不再有全局菜单入口。
- **题目互传（D14 / D22 / D33 / D35）**：两套界面题库都有勾选、「全选 / 清除」、已勾选计数；导出勾选题（N）与接收题目包位于「设置 → 数据」的题目互传卡片；隐藏文件输入框常驻数据页 DOM；按题目 id 去重合并，不带星数 / 错题次数 / 历史，不碰已有题 / attempt / 队列。
- **其他功能基线**：练习 D12/D13（答错停反馈、单选点选即判、进度「已做 X · 剩余 Y」、单轮上限 50）；筛选 D26（`onlyWrong`、`subjects[]`、`minStars` 三者 AND，只影响开轮入池，归档题排除）；学科管理 D24（分类另存 `setting.subjectGroups`，随整库备份）；撤销提示条 D28（共用 UndoToast 跟随主题）；备份 D8（9 表 JSON 整库替换、CSV 只读、导入前自动备份、7 天提醒）。
- **Windows / Android**：桌面版 Electron + `app://cuojian`，`npm run desktop:build` → `release/CuoJian-<version>-Setup.exe`，未签名，卸载保留 `%APPDATA%\CuoJian`。Android Capacitor 6 壳 `com.cuojian.app`，**无 INTERNET 权限**（D15 / R14），证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（v0.2.0 起同一张）；v0.4.6 APK `versionCode 9` / `versionName 0.4.6`，bundle `assets/public/assets/index-DB5r7pY3.js`；签名材料在仓库外 `D:\CuoJianAndroid\keys\`。

## 3. 下一步

- **当前没有已批准的新功能或 bug 待办；`main` 上已有验证通过的未发版 D31 / D32 / D33 / D35 改动，等待用户明确发版指令（不自动 bump / 不自动发版）。** 不要自行开工；等用户给出具体需求。
- 收到需求后的顺序：读本文件 / README / DECISIONS → 确认是否同时影响两种界面模式、是否触碰受保护路径 → 实现 + 回归测试 → 在无空格副本跑 typecheck / 全量 test / build → UI 改动跑 Puppeteer + Edge（至少两界面 × 390×844 深浅色手机 × 1280×900 桌面）→ 同步 README / CHANGELOG / DECISIONS / STATE → 按 D25 / D31 自动 commit / push；**只有用户当轮明确下令发版后**才 bump 版本 / `versionCode`、构建三端、创建 GitHub Release 并回查 CI、Pages 与资产 SHA-256。
- 用户未点名时不要做：Android 真机验证、Windows 签名、旧文档回填、P1 候选；`D:\错笺cuojian` 旧副本不作权威。

## 4. 关键文件

- **仓库**：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（实际路径 `D:\deepseek harness\Documents\deepseek-harness\项目开发\cuojian`）。
- **共用页面树**：`src/app/MainRoutes.tsx`（10 个页面 + 4 条 `/settings*`）；入口 `src/App.tsx`。
- **共用 UI**：`src/pages/LibraryPage.tsx`、`NewQuestionPage.tsx`、`PracticePage.tsx`、`SummaryPage.tsx`、`BackupPage.tsx`、`SubjectManagerPage.tsx`、`SettingsPage.tsx`（+ 各自 `.module.css`；题目互传的导出 / 接收逻辑在 `SettingsPage.tsx` 的 `SettingsDataPage`，隐藏文件框也在此）；`src/components/AppLayout.tsx`、`PracticeFilterBar.tsx`、`SubjectPicker.tsx`、`StarPicker.tsx`、`ListboxPopover.tsx`、`Icons.tsx`、`UndoToast.tsx`（+ CSS）。`MoreMenu` 已删除，不要恢复。
- **原生层**：`src/classic/App.tsx`（`.classicRoot` 容器）、`src/classic/classic.css`（仅绿松石浅 / 深色色板、玻璃 / 阴影与主按钮 / 选区配色，不覆盖排版）、`src/classic/App.test.tsx`。旧 `src/classic/pages/**`、`src/classic/components/**` 已删除，不要再新建第二套原生页面 / 图标。
- **共享逻辑 / 数据**：`src/app/store.ts`、`practiceFilter.ts`、`subjectSelection.ts`、`subjectGroups.ts`、`uiMode.tsx`、`useTheme.ts`；`src/db/repository.ts`；`src/app/deps.ts`。
- **受保护**：`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要随意改；备份格式见 `src/features/backup/**`、`src/db/backupTypes.ts`；数据模型 `src/types.ts`。
- **回归测试**：`src/app/practiceFilter.test.ts`、`subjectSelection.test.ts`、`subjectGroups.test.ts`、`storeSubjectGroups.test.ts`、`startPractice.test.ts`、`src/features/backup/subjectGroupsBackup.test.ts`、`src/components/undoToastTheme.test.ts`（3 例）、`src/pages/SettingsPage.test.tsx`（12 例）、`src/App.test.tsx`（2 例，含顶栏无三个点菜单）、`src/classic/App.test.tsx`（1 例），以及共用的 `PracticeFilterBar.test.tsx` / `LibraryPage.test.tsx` / `SubjectManagerPage.test.tsx` 等。
- **真实浏览器 QA**：仓库外 `.tmp/qa-settings-actions/`（`run-qa.cjs` / `run.log` / `result.json` / 60 张 `shots/` / 导出下载文件）；历史记录 `.tmp/qa-native-unified/`（D33）、`.tmp/qa-v046/`、`.tmp/qa-settings-pages/`。
- **版本 / 发布**：`package.json`、`package-lock.json`、`android/app/build.gradle`、`scripts/build-desktop.mjs`、`installer/cuojian.nsi`、`electron/main.cjs`、`electron-builder.yml`；仓库外 `.tmp/release-notes-v0.4.6.md`、`.tmp/release-upload-046.cjs`、`.tmp/pptr/node_modules/puppeteer-core`、`D:\CuoJianAndroid\`（JDK / SDK / Gradle / keys，密码不打印）。

## 5. 有效命令

- Node 不在 PATH：`$env:Path = "D:\node.js;" + $env:Path`。
- 无空格验证副本（Vite 5 路径空格坑，D30 / D33 后仍适用；用完清理）：
  ```powershell
  robocopy C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian C:\Temp\cuojian-v046 /E /XD .git node_modules dist release /NFL /NDL /NJH /NJS /NP
  cmd /c mklink /J C:\Temp\cuojian-v046\node_modules C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian\node_modules
  ```
- 门禁：原仓库跑 `npm run typecheck`；副本 `C:\Temp\cuojian-v046` 跑 `npm test`（应 **30 文件 / 333 例**）与 `npm run build`。
- 真实浏览器 QA（当前 main）：副本 `npm run preview -- --host 127.0.0.1 --port 5210 --strictPort`（后台）→ `node <repo-parent>\.tmp\qa-settings-actions\run-qa.cjs` → `.tmp/qa-settings-actions/result.json`；完事关预览，清理临时副本与联接。
- 发版（**仅在用户当轮明确下令后**，D21 / D25 / D31；不自动触发）：`npm version <x.y.z> --no-git-tag-version`；同步 `android/app/build.gradle` 的 `versionCode`（严格 +1）/`versionName`；更新 README / CHANGELOG / DECISIONS / STATE，写 `.tmp/release-notes-v<x.y.z>.md` 与 `.tmp/release-upload-<ver>.cjs`（token 用 `git credential fill` 运行时取，不输出）；提交推送 `main`；GitHub API 核对 `head_sha` 对应 CI 与 Deploy to GitHub Pages success；`$env:RELEASE_COMMIT=(git rev-parse HEAD).Trim(); node --use-system-ca <repo-parent>\.tmp\release-upload-<ver>.cjs` 上传 Setup + APK 并回查 size / digest / latest；之后用纯文档提交回填 STATE 并再核对 CI / Pages。
- Windows 构建（副本）：`Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue; $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"; npm run desktop:build` → `release/CuoJian-<ver>-Setup.exe`。
- Android 构建（副本，按 D23）：`npm run build` → `npx cap sync android` → robocopy `android/` 到 `C:\Temp\cuojian-android-<ver>`（排除 `build`、`.gradle`）→ 联接 `C:\Temp\node_modules` 到仓库 `node_modules` → 设 `JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME`/`ANDROID_SDK_ROOT=D:\CuoJianAndroid\sdk` 与签名环境变量（从 `D:\CuoJianAndroid\keys\README.txt` 第 3–6 行读取，不打印）→ `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain` → `aapt2 dump badging` / `apksigner verify --print-certs` 校验 → 复制为 `release/cuojian-<ver>.apk`；完事删 `C:\Temp\node_modules` 联接与副本。

## 6. 坑

- **Vite 路径空格**：真实路径含空格，Vite 5 解析 `vitest.setup.ts` 报 `Failed to load url ... Does the file exist?`；`subst` 也被 realpath 展开。test / build / desktop / Android 一律在 `C:\Temp\cuojian-v<ver>` 副本跑；不改仓库配置；用完清理副本与联接。
- **R14 零网络**：应用代码不发请求、不引入统计 / SDK；Android manifest 不能有 INTERNET 权限；「检查更新」只 `window.open` 外链。
- **R9/I5**：星数不参与调度；`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要改；筛选只影响开轮入池。
- **双界面（D33）**：两套界面共用 `src/app/MainRoutes.tsx` 与 `src/pages` / `src/components`；`src/classic/` 只保留容器与绿松石色板，不要再复制页面 / 图标或单独加布局覆盖。验证必须覆盖 `monet` 与 `classic` 两种 `cuojian:ui` 模式。
- **原生色板不撑高页面**：`classic.css` 只改 token 与主按钮 / 选区配色；`.classicRoot` 不做 flex 撑高（只保 `min-height:100vh` 背景），否则短页面页脚会被推到底部，与纸笺尺寸不一致（D33）。不要恢复旧 `.btn` / 标题字体覆盖。
- **设置页（D29 / D32 / D33 / D35）**：`/#/settings` 只放 3 个独立入口行（圆形图标 + 标题 + 摘要 + 箭头，行高 ≥56px）；入口进 `appearance` / `data` / `about` 子页，子页 44px 返回按钮回设置首页；外观 `界面风格` / `主题` 保留 `role=group` + `aria-pressed`、按钮 ≥44px；数据保持 `dt/dd`，另含备份 / 学科管理入口和题目互传两个整行按钮；链接用 `aria-label` + `aria-describedby`；顶栏齿轮对 `/settings*` 全程 `aria-current=page`；顶栏不再有 `⋯` / `MoreMenu`。
- **浮层配色 / 撤销条（D28 / D33）**：共用 `UndoToast` 用 `--bg-soft` 玻璃底 + `--ink` 字（原生色板也提供成对 token）；禁止 `background: var(--ink)` + `color: var(--bg)` 反转配色；由 `undoToastTheme.test.ts` 锁定。
- **多选语义（D26）**：`subjects=[]` 表示全部学科而非未选；全选有效学科归一为 `[]`；全部状态下取消某小类 / 大类是补集；搜索 / 折叠下勾大类作用于完整分类；学科按原始字符串精确匹配，不 trim；筛选不跨刷新持久化。
- **题目互传（D22 / D33 / D35）**：两套界面共用的隐藏 `<input type=file>` 现在位于 `SettingsDataPage`，必须常驻数据页 DOM（不放进条件分支）；选文件后 change 才能送达；导出前必须在题库勾选，`selectedQuestionIds` 只存内存，刷新即清空；按题目 id 去重，不碰队列 / 历史 / 星数。
- **数据与安全**：keystore / 密码 / token 只在仓库外或运行时取，不进仓库 / 对话 / 日志；不提交真实题库、`dist/`、`release/`、`node_modules/`、`*.keystore`；`tools/make-icons.py` / `docs/app-icon.jpg` 仍是旧手账图源，重跑会覆盖印章图标（D18 / D23）。
- **构建 / 发布**：桌面构建前清 `ELECTRON_RUN_AS_NODE`；Windows SmartScreen 拦截未签名 Setup，自动化静默安装不可靠；`cap sync` 会改 `android/app/capacitor.build.gradle` 与 `android/capacitor.settings.gradle`（行尾 / 本机路径噪声），只在副本跑；`package.json` 与 `package-lock.json` 版本同升，Android `versionCode` 严格递增；`npm run build` 的 JS hash 因 `__APP_BUILD_TIME__` 改变属正常；打包后确认 bundle 含目标版本号。
- **发版门槛（D31）**：验证通过只等于可以提交 / 推送，不等于可以发版；没有用户当轮明确下令时，不得 bump 版本 / `versionCode`、打 tag、构建或上传发布资产、创建或更新 GitHub Release；等待时如实汇报「已推送，尚未发版」。
- **已否决方案**：统一写在 `docs/DECISIONS.md`（D26 / D28 / D29 / D32 / D33 / D34 / D35），STATE 只保留坑与当前结论，不重复抄录。
- **旧副本与过期文档**：`D:\错笺cuojian` 停在 v0.4.0，不是权威；`docs/WINDOWS-DESKTOP.md` §12 验证记录仍是 v0.4.0 / v0.4.1，尚未回填 v0.4.3–v0.4.6。

## 7. 未决问题

- **当前无已批准待办；`main` 的 D31 / D32 / D33 / D35 已实现并验证，等待用户明确下令发版**；以下未排期，用户点名才做：Android 真机安装 / 覆盖升级 / 系统文件选择器 / 真机图标；Windows 代码签名（证书购买后按 `docs/WINDOWS-DESKTOP.md` 第 9 节）与未签名 Setup 的实际安装 / 启动 / 静默安装复测；`docs/WINDOWS-DESKTOP.md` §12 回填 v0.4.3–v0.4.6；`tools/make-icons.py` 与 `docs/app-icon.jpg` 切换到印章图源；`D:\错笺cuojian` 旧副本对齐或废弃。
- **未验证边界（不要写成通过）**：Android WebView / 真机、iOS Safari / Firefox / Electron 壳、真实软键盘与中文 IME、刘海 safe-area、屏幕阅读器、超大数据量性能、备份导入导出的浏览器端到端（仅单测）；Windows 安装包未签名，未做实际安装 / 启动实测；本轮未重新构建 Windows Setup 与 Android APK，未做三端发布后资产回查（未发版）。
- **未排期 P1 候选（不自行开工）**：键盘流、录题提效、题库搜索 / 排序、互传内容指纹去重、E2E 进 CI。
