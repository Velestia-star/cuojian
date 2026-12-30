# STATE.md —— 错笺 CuoJian 交接（当前权威版，2026-12-30）

> 当前权威交接，只写结论；过程查 `git log`、`CHANGELOG.md`、`docs/DECISIONS.md`（D27 / D30 / D34）。
> 新对话先读：本文件 → `README.md`（规则 R1–R16 / 不变量 I1–I6）→ `docs/DECISIONS.md`（D1–D38）。

## 1. 目标 / 验收

- 产品：**错笺 CuoJian**（<https://github.com/Velestia-star/cuojian>，公开，MIT）——本地优先、无账号、仅更新检查联网的错题记录 + 刷题复习 App；技术栈 React + Vite + TypeScript + Dexie。
- 硬约束：**R1–R16**、**I1–I6**。尤其 **R14 仅更新检查联网**（D36 起：除手动 / 自动检查更新时向 GitHub 查询最新 Release 外，应用不发任何网络请求；不上传题库；Android 只申请 INTERNET 权限用于更新检查）与 **R9/I5 星数不参与调度**。
- 工作方式：中文交流；由主代理直接完成，**不使用子代理 / 多智能体**；keystore、token、真实题库不进仓库 / 对话 / 日志；不能实测的项明确写「未验证」。
- 每轮验收：纸笺与原生共用同一页面树 / 组件，改动须同时验证两种界面；`npm run typecheck`、`npm test`（当前基线 **37 文件 / 393 例**）、`npm run build` 全绿；新增回归测试；涉及 UI 必须用 Puppeteer + Edge 真实浏览器实测并留截图 / 输出；涉及 Android 原生壳（如系统返回）时必须完成 Gradle 离线编译并核对编译类 / 桥接；同步 README / CHANGELOG / DECISIONS / STATE；发版时按 D37 在最终版本构建上复跑验收并核对 APK 权限 / 签名 / 内置版本。
- 自动流程（D25 + D31）：验证通过后一次性自动 `git commit` + `git push` 到 `origin/main`；**发版须等用户在当轮明确下令，不自动发版**（不 bump 版本 / `versionCode`、不构建三端资产、不创建或更新 GitHub Release）。收到发版指令后默认 patch 递增、网页 + Windows Setup + Android APK 三端同版本、同一个 GitHub Release，并核对 CI / Deploy to GitHub Pages 成功、Release 资产 size / SHA-256 与本地一致。纯文档提交只 commit / push，不 bump 版本、不发版。

## 2. 现状

- **版本 / 仓库**：最新发布与本地版本号 **v0.4.7**；`package.json` / `package-lock.json` = `0.4.7`；`android/app/build.gradle` = `versionCode 10` / `versionName "0.4.7"`。发布提交 `68d36f0`（`chore(release): v0.4.7`）；**`main` 上另有未发版改动 D38（Android 系统返回逐级回退），版本号仍未 bump**；工作区干净，`origin/main` 与本地一致（最新提交以 `git log` 为准）。v0.4.7 已包含 D31（发版门槛）/ D32（设置页分层）/ D33（原生排版统一 + 题目互传）/ D35（删除顶栏三个点菜单，功能迁入「设置 → 数据」）/ D36（自动检查更新 + 启动更新弹窗 + 更新详情页 + 关于页改版 + 开源许可；R14 改为仅更新检查联网）/ D37（最终构建复跑验收）。
- **最新 Release**：[v0.4.7](https://github.com/Velestia-star/cuojian/releases/tag/v0.4.7)（latest，2026-12-30，published 2026-12-30T10:44:32Z）；CI（run 52733505064）与 Deploy to GitHub Pages（run 52733504974）对 `68d36f0` 均 success，回填提交 `e2568ba` 的 CI / Pages 亦 success。GitHub Pages：<https://Velestia-star.github.io/cuojian/>。
- **v0.4.7 资产（远端 size / sha256 与本地一致）**：

  | 端 | 资产 | 字节数 | SHA-256 |
  | --- | --- | --- | --- |
  | Windows 10/11 x64 | `CuoJian-0.4.7-Setup.exe` | 105,277,637 | `0C8A91243FD918A6708C01EF26F094B03A6FC0F477FE79AC801D400D36022989` |
  | Android | `cuojian-0.4.7.apk` | 3,946,369 | `84F1E3E9034E6C946CBC9816B18BE1B222DA97F024F1804FE6907BDDB6FA48C9` |

- **测试 / 构建基线（`main`，含未发版 D38）**：typecheck exit 0；`npm test` **37 文件 / 393 例全绿**（D38 新增 16 例）；`npm run build` 通过（CSS 约 86 KB、JS 约 398 KB）。D38 返回流程真实浏览器验收（`.tmp/qa-back/`）：**74/74 断言**、18 张截图、0 console error / pageerror / 外部请求；覆盖纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面，真实点击 题库 → 齿轮 → 设置 → 外观 后调用 `window.__cuojianHandleBack()` 验证「外观 → 设置 → 题库 → 返回 false」，并覆盖数据 / 关于 / 更新 / 开源许可 / 学科管理 / 备份 / 录入的逐级回退。原有全量验收在本构建复跑 **173/173**、76 张截图（`.tmp/qa-back-full/`）无回归。Android 离线 `assembleDebug` 成功；`javap` 确认 `MainActivity` / `MainActivity$1` 注册 `OnBackPressedCallback`、调用 `evaluateJavascript` 并比较 `"true"`；debug APK 的 `classes4.dex` 含 `__cuojianHandleBack`，权限仍只有 `INTERNET` 与 AndroidX 动态接收器权限，bundle 含桥接代码。**以上 D38 验证不在已发布 v0.4.7 的 Setup / APK 里**。历史 v0.4.7 发布基线：35 文件 / 377 例；Windows Setup / Android release APK 构建通过；最终构建 173/173 断言；APK `versionCode 10` / `versionName 0.4.7` / 网络权限仅 `INTERNET` / 签名证书 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8` / bundle `index-DhzFH3un.js`；Setup PE `ProductVersion 0.4.7`。
- **双界面 / 主题**：默认纸笺（`monet`）+ `src/classic/` 原生色板；D33 起共用 `src/app/MainRoutes.tsx` 同一页面树，`src/classic/App.tsx` 只在 `.classicRoot` 内渲染 `MainRoutes`；切换 `cuojian:ui` 只换色板，不改排版与功能。共用 Zustand store / Repository；主题 `light | dark | auto`（`cuojian:theme`）。Android 系统返回桥接挂在 `HashRouter` 内、界面模式之外，两套界面行为一致（D38）。
- **设置页（v0.4.7，D32 / D33 / D35 / D36）**：共用一套设置页组件。`/#/settings` 只放「外观 / 数据 / 关于」3 行独立入口（32–38px 圆形图标 + 标题 + 右侧摘要 + 箭头）；分别进入 `/#/settings/appearance`（界面风格 + 主题）、`/#/settings/data`（统计 + 备份与恢复 + 学科管理 + 题目互传）、`/#/settings/about`（版本 + 构建时间 + 检查更新 + 自动检查更新开关 + 点 star + 开源许可）；另有 `/#/settings/update`（更新详情）与 `/#/settings/licenses`（开源许可）两个二级页。子页 44px 圆形返回按钮回上级（更新 / 许可返回关于），顶栏齿轮在全部 `/settings*` 高亮。数据子页结构：统计与备份卡片、学科管理卡片、题目互传卡片（导出勾选题（N）/ 接收题目包两个整行按钮 + 常驻隐藏文件框）。v0.4.6 及以前是单页三组 D29。
- **更新检查（D36）**：关于页检查更新（手动，按钮）/ 自动检查更新（`role=switch`，默认开，每天检查一次）/ 给错笺点个 star / 开源许可；启动时 `UpdatePrompt` 挂在共用 `AppLayout`，自动检查发现新版本弹「发现新版本 vX」对话框，「更新」→ `/#/settings/update`，「暂不更新」只关闭本次；更新详情页展示版本号 / 当前版本 / 发布时间 / 本次更新说明（Markdown 只渲染标题、列表、粗体、代码、http(s) 链接，React 节点，不执行 HTML），下载只打开 GitHub 发布 tag 页；`src/features/update/update.ts` 只发 1 个只读 GET 到固定 GitHub Releases API（Accept、credentials omit、no-referrer、12s 超时），`src/app/updateStore.ts` 写 `cuojian:update:auto` 与 `cuojian:update:lastCheckedAt` 两个 localStorage 键；不缓存 release，不碰 IndexedDB / 备份；自动失败静默且仍记检查时间（次日再试），手动失败显示提示。R14 由 D9 / D15 的「零网络」更新为「仅更新检查联网」。
- **顶栏（D35）**：两套界面顶栏右侧只有主题切换与设置齿轮；`⋯` 按钮、`MoreMenu` 组件 / 样式 / 测试、`MoreIcon` 已删除，页面不存在 `role=menu`。备份 / 学科管理 / 题目互传不再有全局菜单入口。
- **Android 系统返回（`main` 未发版，D38）**：手机左右边缘滑动返回（手势导航的返回手势）与返回键由 `MainActivity` 的 `OnBackPressedCallback` 拦截并调用 `window.__cuojianHandleBack()`；前端用显式父级表 `src/app/backNavigation.ts` 逐级退回：外观 / 数据 / 关于 → 设置 → 题库；更新 / 开源许可 → 关于 → 设置 → 题库；学科管理 / 备份 / 录入 / 作答 / 结算 → 题库；题库首页返回 `false` 才由原生 `finish()` 退出 App。`src/app/BackButtonBridge.tsx` 挂在 `HashRouter` 内，两套界面共用；用 `navigate(..., { replace: true })`，不依赖 WebView / 浏览器历史；不改网页端浏览器返回、数据、R14、权限或依赖。**真机手势未实测**。
- **题目互传（D14 / D22 / D33 / D35）**：两套界面题库都有勾选、「全选 / 清除」、已勾选计数；导出勾选题（N）与接收题目包位于「设置 → 数据」的题目互传卡片；隐藏文件输入框常驻数据页 DOM；按题目 id 去重合并，不带星数 / 错题次数 / 历史，不碰已有题 / attempt / 队列。
- **其他功能基线**：练习 D12/D13（答错停反馈、单选点选即判、进度「已做 X · 剩余 Y」、单轮上限 50）；筛选 D26（`onlyWrong`、`subjects[]`、`minStars` 三者 AND，只影响开轮入池，归档题排除）；学科管理 D24（分类另存 `setting.subjectGroups`，随整库备份）；撤销提示条 D28（共用 UndoToast 跟随主题）；备份 D8（9 表 JSON 整库替换、CSV 只读、导入前自动备份、7 天提醒）。
- **Windows / Android**：桌面版 Electron + `app://cuojian`，`npm run desktop:build` → `release/CuoJian-<version>-Setup.exe`，未签名，卸载保留 `%APPDATA%\CuoJian`。Android Capacitor 6 壳 `com.cuojian.app`，**D36 起 manifest 只新增 `android.permission.INTERNET` 用于更新检查**（不再是无权限；本地资源仍由 WebViewAssetLoader 拦截；不申请其他权限），证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（v0.2.0 起同一张）；v0.4.7 APK `versionCode 10` / `versionName 0.4.7`，bundle `assets/public/assets/index-DhzFH3un.js`（含 0.4.7 与「自动检查更新」）；Windows Setup 为 `CuoJian-0.4.7-Setup.exe`（PE ProductVersion 0.4.7）；签名材料在仓库外 `D:\CuoJianAndroid\keys\`。**D38 的原生返回代码尚未进入任何已发布 APK**。

## 3. 下一步

- **`main` 上有已验证的未发版改动 D38（Android 系统返回逐级回退），当前无其他已批准待办；等待用户当轮明确发版指令（版本仍为 0.4.7，发版时按 D21 / D25 / D31 / D37 处理）。** 后续每轮仍按 D31：验证通过自动 commit / push，发版必须等用户当轮明确下令。不要自行开工；等用户给出具体需求。
- 收到需求后的顺序：读本文件 / README / DECISIONS → 确认是否同时影响两种界面模式、是否触碰受保护路径 → 实现 + 回归测试 → 在无空格副本跑 typecheck / 全量 test / build → UI 改动跑 Puppeteer + Edge（至少两界面 × 390×844 深浅色手机 × 1280×900 桌面）→ 同步 README / CHANGELOG / DECISIONS / STATE → 按 D25 / D31 自动 commit / push；**只有用户当轮明确下令发版后**才 bump 版本 / `versionCode`、构建三端、创建 GitHub Release 并回查 CI、Pages 与资产 SHA-256。
- 用户未点名时不要做：Android 真机验证、Windows 签名、旧文档回填、P1 候选；`D:\错笺cuojian` 旧副本不作权威。

## 4. 关键文件

- **仓库**：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（实际路径 `D:\deepseek harness\Documents\deepseek-harness\项目开发\cuojian`）。
- **共用页面树**：`src/app/MainRoutes.tsx`（12 个页面；设置首页 + 5 个子页：appearance / data / about / update / licenses）；入口 `src/App.tsx`（`HashRouter` 内挂 `BackButtonBridge`）。Android 返回层级：`src/app/backNavigation.ts`、`src/app/BackButtonBridge.tsx`；原生壳：`android/app/src/main/java/com/cuojian/app/MainActivity.java`。
- **共用 UI**：`src/pages/LibraryPage.tsx`、`NewQuestionPage.tsx`、`PracticePage.tsx`、`SummaryPage.tsx`、`BackupPage.tsx`、`SubjectManagerPage.tsx`、`SettingsPage.tsx`（首页 / 外观 / 数据 / 关于 + 题目互传导出 / 接收逻辑与常驻隐藏文件框）、`SettingsUpdatePage.tsx`、`SettingsLicensesPage.tsx`（+ 各自 `.module.css`）；`src/components/AppLayout.tsx`、`UpdatePrompt.tsx`（+ CSS）、`PracticeFilterBar.tsx`、`SubjectPicker.tsx`、`StarPicker.tsx`、`ListboxPopover.tsx`、`Icons.tsx`、`UndoToast.tsx`。`MoreMenu` 已删除，不要恢复。
- **原生层**：`src/classic/App.tsx`（`.classicRoot` 容器）、`src/classic/classic.css`（仅绿松石浅 / 深色色板、玻璃 / 阴影与主按钮 / 选区配色，不覆盖排版）、`src/classic/App.test.tsx`。旧 `src/classic/pages/**`、`src/classic/components/**` 已删除，不要再新建第二套原生页面 / 图标。
- **共享逻辑 / 数据**：`src/app/store.ts`、`updateStore.ts`、`practiceFilter.ts`、`subjectSelection.ts`、`subjectGroups.ts`、`uiMode.tsx`、`useTheme.ts`、`backNavigation.ts`；`src/features/update/update.ts`、`ReleaseNotes.tsx`；`src/features/about/appInfo.ts`、`licenses.ts`；`src/db/repository.ts`；`src/app/deps.ts`。
- **受保护**：`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要随意改；备份格式见 `src/features/backup/**`、`src/db/backupTypes.ts`；数据模型 `src/types.ts`。
- **回归测试**：`src/features/update/update.test.ts`（14 例）、`src/app/updateStore.test.ts`（12 例）、`src/components/UpdatePrompt.test.tsx`（8 例）、`src/pages/SettingsUpdatePage.test.tsx`（5 例）、`src/pages/SettingsLicensesPage.test.tsx`（2 例）、`src/pages/SettingsPage.test.tsx`（15 例，含自动检查开关与手动检查状态）、`src/App.test.tsx`（2 例；测试内显式关闭自动检查避免触网）、`src/classic/App.test.tsx`（1 例）、`src/app/backNavigation.test.ts`（14 例，路由父级映射）、`src/app/BackButtonBridge.test.tsx`（2 例，纸笺 / 原生 外观 → 设置 → 题库 → 退出信号），以及 `src/app/practiceFilter.test.ts` / `subjectGroups.test.ts` / `storeSubjectGroups.test.ts` / `startPractice.test.ts` / `subjectSelection.test.ts` / `src/features/backup/subjectGroupsBackup.test.ts` / `undoToastTheme.test.ts`（3 例）/ 共用 `PracticeFilterBar.test.tsx` / `LibraryPage.test.tsx` / `SubjectManagerPage.test.tsx` 等。
- **真实浏览器 QA**：当前 `main`（含 D38）`.tmp/qa-back/`（返回流程 74/74、18 张截图）与 `.tmp/qa-back-full/`（全量回归 173/173、76 张截图）；v0.4.7 发布构建 `.tmp/qa-v047/`（173/173）；历史 `.tmp/qa-update-check/`（D36 预发布）、`.tmp/qa-settings-actions/`（D35）、`.tmp/qa-native-unified/`（D33）、`.tmp/qa-v046/`、`.tmp/qa-settings-pages/`。
- **版本 / 发布**：`package.json`、`package-lock.json`、`android/app/build.gradle`、`scripts/build-desktop.mjs`、`installer/cuojian.nsi`、`electron/main.cjs`、`electron-builder.yml`；仓库外 `.tmp/release-notes-v0.4.7.md`、`.tmp/release-upload-047.cjs`、`.tmp/pptr/node_modules/puppeteer-core`、`D:\CuoJianAndroid\`（JDK / SDK / Gradle / keys，密码不打印）。

## 5. 有效命令

- Node 不在 PATH：`$env:Path = "D:\node.js;" + $env:Path`。
- 无空格验证副本（Vite 5 路径空格坑，D30 / D33 后仍适用；用完清理）：
  ```powershell
  robocopy C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian C:\Temp\cuojian-back /E /XD .git node_modules dist release /NFL /NDL /NJH /NJS /NP
  cmd /c mklink /J C:\Temp\cuojian-back\node_modules C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian\node_modules
  ```
- 门禁：原仓库跑 `npm run typecheck`；副本 `C:\Temp\cuojian-back` 跑 `npm test`（应 **37 文件 / 393 例**）与 `npm run build`。
- 真实浏览器 QA（当前 `main`，含 D38）：副本 `C:\Temp\cuojian-back` 的 `npm run preview -- --host 127.0.0.1 --port 5210 --strictPort`（后台）→ `node <repo-parent>\.tmp\qa-back\run-qa.cjs`（返回流程 74/74）与 `node <repo-parent>\.tmp\qa-back-full\run-qa.cjs`（全量回归 173/173）→ 各自的 `result.json`；脚本用请求拦截注入合成 GitHub API 响应（不访问真实网络）；完事关预览，清理临时副本与联接。
- 发版（**仅在用户当轮明确下令后**，D21 / D25 / D31；不自动触发）：`npm version <x.y.z> --no-git-tag-version`；同步 `android/app/build.gradle` 的 `versionCode`（严格 +1）/`versionName`；更新 README / CHANGELOG / DECISIONS / STATE，写 `.tmp/release-notes-v<x.y.z>.md` 与 `.tmp/release-upload-<ver>.cjs`（token 用 `git credential fill` 运行时取，不输出）；提交推送 `main`；GitHub API 核对 `head_sha` 对应 CI 与 Deploy to GitHub Pages success；`$env:RELEASE_COMMIT=(git rev-parse HEAD).Trim(); node --use-system-ca <repo-parent>\.tmp\release-upload-<ver>.cjs` 上传 Setup + APK 并回查 size / digest / latest；之后用纯文档提交回填 STATE 并再核对 CI / Pages。
- 发版前最终构建验收（D37）：版本 bump 后重建三端，在无空格副本复跑浏览器验收（可只替换版本断言，不改断言逻辑）；用 `aapt2 dump badging` 核对 APK 权限与 versionCode / versionName、`apksigner verify --print-certs` 核对证书、解包核对 assets 版本与关键文案、核对 Setup 的 PE 版本，全部通过后再上传 Release。
- Windows 构建（副本）：`Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue; $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"; npm run desktop:build` → `release/CuoJian-<ver>-Setup.exe`。
- Android 构建（副本，按 D23）：`npm run build` → `npx cap sync android` → robocopy `android/` 到 `C:\Temp\cuojian-android-<ver>`（排除 `build`、`.gradle`）→ 联接 `C:\Temp\node_modules` 到仓库 `node_modules` → 设 `JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME`/`ANDROID_SDK_ROOT=D:\CuoJianAndroid\sdk` 与签名环境变量（从 `D:\CuoJianAndroid\keys\README.txt` 第 3–6 行读取，不打印）→ `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain` → `aapt2 dump badging` / `apksigner verify --print-certs` 校验 → 复制为 `release/cuojian-<ver>.apk`；完事删 `C:\Temp\node_modules` 联接与副本。
- Android 原生编译验证（不发布，D38 起改 `MainActivity` 时）：副本 `npm run build` → `npx cap sync android` → robocopy `android/` 到 `C:\Temp\cuojian-android-<name>`（排除 `build`、`.gradle`）→ 联接 `C:\Temp\node_modules` → 设 `JAVA_HOME` / `ANDROID_HOME` / `ANDROID_SDK_ROOT` → `gradle.bat -p . assembleDebug --offline --console=plain`（不需要签名材料）；用 `javap` 核对 `MainActivity` / `MainActivity$1` 的 `OnBackPressedCallback`、`handleWebBack`、`evaluateJavascript`，并检查 debug APK 的 dex 含 `__cuojianHandleBack` 与权限未变；完事删联接与副本，**不要**把 debug 包复制进 `release/`。

## 6. 坑

- **Vite 路径空格**：真实路径含空格，Vite 5 解析 `vitest.setup.ts` 报 `Failed to load url ... Does the file exist?`；`subst` 也被 realpath 展开。test / build / desktop / Android 一律在 `C:\Temp\cuojian-v<ver>` 副本跑；不改仓库配置；用完清理副本与联接。
- **R14（D36 起）仅更新检查联网**：唯一允许的网络请求是向 `https://api.github.com/repos/Velestia-star/cuojian/releases/latest` 发只读 GET（手动 / 自动检查更新，自动默认开、24 小时最多一次）；不引入统计 / SDK，不上传题库 / 本地数据；Android manifest 只允许 `INTERNET` 用于更新检查，不能顺便加位置 / 存储 / 通知等权限。任何新增网络请求须先改 README / DECISIONS 并经用户确认。更新说明里的 HTML 只能当纯文本渲染，禁止 `dangerouslySetInnerHTML` 与直接信任 API 返回的任意 URL。
- **R9/I5**：星数不参与调度；`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要改；筛选只影响开轮入池。
- **双界面（D33）**：两套界面共用 `src/app/MainRoutes.tsx` 与 `src/pages` / `src/components`；`src/classic/` 只保留容器与绿松石色板，不要再复制页面 / 图标或单独加布局覆盖。验证必须覆盖 `monet` 与 `classic` 两种 `cuojian:ui` 模式。
- **Android 系统返回层级（D38）**：系统返回（左右边缘滑动 / 返回键）由 `MainActivity` 的 `OnBackPressedCallback` 调 `window.__cuojianHandleBack()`；返回 `true` 表示前端已退回上一级，`false` 才 `finish()` 退出。父级表在 `src/app/backNavigation.ts`，**新增页面必须补父级**；不要改成 `webView.goBack()` / 浏览器历史，不要删掉 `BackButtonBridge` 或把它移到界面模式内部。网页端浏览器返回不变；真机手势未验证。
- **原生色板不撑高页面**：`classic.css` 只改 token 与主按钮 / 选区配色；`.classicRoot` 不做 flex 撑高（只保 `min-height:100vh` 背景），否则短页面页脚会被推到底部，与纸笺尺寸不一致（D33）。不要恢复旧 `.btn` / 标题字体覆盖。
- **设置页（D29 / D32 / D33 / D35 / D36）**：`/#/settings` 只放 3 个独立入口行（圆形图标 + 标题 + 摘要 + 箭头，行高 ≥56px）；入口进 `appearance` / `data` / `about` 子页，关于页再进 `update` / `licenses`；更新 / 许可页 44px 返回按钮回「关于」，其余子页返回设置首页；外观 `界面风格` / `主题` 保留 `role=group` + `aria-pressed`、按钮 ≥44px；数据保持 `dt/dd`，另含备份 / 学科管理入口和题目互传两个整行按钮；关于页开关用 `role=switch` + `aria-checked`，说明用 `aria-describedby`；链接用 `aria-label` + `aria-describedby`；顶栏齿轮对 `/settings*` 全程 `aria-current=page`；顶栏不再有 `⋯` / `MoreMenu`。
- **更新弹窗 / 兼容**：`UpdatePrompt` 只在自动检查发现新版本时出现，焦点默认「更新」、Tab 循环、Esc / 遮罩等同「暂不更新」；「更新」只导航到更新详情页，不下载 / 安装。`App.test.tsx` 等单测渲染前必须把 update store 的 `autoCheck` 置 false，避免真实触网；真实浏览器 QA 的 API 必须用请求拦截 mock，不能访问真实 GitHub。自动检查失败静默但记录 `lastCheckedAt`（次日再试）；手动检查忽略节流。`cuojian:update:auto` 缺省视为开启；「暂不更新」不写忽略版本，24 小时后仍会提示。
- **浮层配色 / 撤销条（D28 / D33）**：共用 `UndoToast` 用 `--bg-soft` 玻璃底 + `--ink` 字（原生色板也提供成对 token）；禁止 `background: var(--ink)` + `color: var(--bg)` 反转配色；由 `undoToastTheme.test.ts` 锁定。
- **多选语义（D26）**：`subjects=[]` 表示全部学科而非未选；全选有效学科归一为 `[]`；全部状态下取消某小类 / 大类是补集；搜索 / 折叠下勾大类作用于完整分类；学科按原始字符串精确匹配，不 trim；筛选不跨刷新持久化。
- **题目互传（D22 / D33 / D35）**：两套界面共用的隐藏 `<input type=file>` 现在位于 `SettingsDataPage`，必须常驻数据页 DOM（不放进条件分支）；选文件后 change 才能送达；导出前必须在题库勾选，`selectedQuestionIds` 只存内存，刷新即清空；按题目 id 去重，不碰队列 / 历史 / 星数。
- **数据与安全**：keystore / 密码 / token 只在仓库外或运行时取，不进仓库 / 对话 / 日志；不提交真实题库、`dist/`、`release/`、`node_modules/`、`*.keystore`；更新检查请求只发固定 GitHub API URL、无 credentials / referrer；Release 说明按纯文本 + 受限 Markdown 渲染，不执行 HTML；不自动下载 / 执行任何更新文件。`tools/make-icons.py` / `docs/app-icon.jpg` 仍是旧手账图源，重跑会覆盖印章图标（D18 / D23）。
- **构建 / 发布**：桌面构建前清 `ELECTRON_RUN_AS_NODE`；Windows SmartScreen 拦截未签名 Setup，自动化静默安装不可靠；`cap sync` 会改 `android/app/capacitor.build.gradle` 与 `android/capacitor.settings.gradle`（行尾 / 本机路径噪声），只在副本跑；`package.json` 与 `package-lock.json` 版本同升，Android `versionCode` 严格递增；`npm run build` 的 JS hash 因 `__APP_BUILD_TIME__` 改变属正常；打包后确认 bundle 含目标版本号；Android APK 现应含 `android.permission.INTERNET`（仅更新检查，D36），构建后需用 `aapt2 dump permissions` / `badging` 核对（v0.4.7 已核对通过）。
- **发版门槛（D31）**：验证通过只等于可以提交 / 推送，不等于可以发版；没有用户当轮明确下令时，不得 bump 版本 / `versionCode`、打 tag、构建或上传发布资产、创建或更新 GitHub Release；等待时如实汇报「已推送，尚未发版」。
- **已否决方案**：统一写在 `docs/DECISIONS.md`（D26 / D28 / D29 / D32 / D33 / D34 / D35 / D36 / D37 / D38），STATE 只保留坑与当前结论，不重复抄录。
- **旧副本与过期文档**：`D:\错笺cuojian` 停在 v0.4.0，不是权威；`docs/WINDOWS-DESKTOP.md` §12 验证记录仍是 v0.4.0 / v0.4.1，尚未回填 v0.4.3–v0.4.7。

## 7. 未决问题

- **`main` 的 D38 已实现并验证、尚未发版，当前无其他已批准待办，等待用户当轮明确发版指令**；以下未排期，用户点名才做：Android 真机安装 / 覆盖升级 / 系统文件选择器 / 真机图标、Android 真机左右边缘滑动手势返回 / 硬件返回键验证、Android 真机自动检查 / 手动检查 / 打开下载页 / INTERNET 权限验证；Windows 代码签名（证书购买后按 `docs/WINDOWS-DESKTOP.md` 第 9 节）与未签名 Setup 的实际安装 / 启动 / 静默安装复测；`docs/WINDOWS-DESKTOP.md` §12 回填 v0.4.3–v0.4.7；`tools/make-icons.py` 与 `docs/app-icon.jpg` 切换到印章图源；`D:\错笺cuojian` 旧副本对齐或废弃。
- **未验证边界（不要写成通过）**：D38 的 Android 真机左右边缘滑动返回 / 硬件返回键（本机无连接设备 / 模拟器，仅完成 debug 编译与浏览器契约验证）；真实 GitHub API 在 Electron 壳 / Android WebView 中的联网与打开外链行为、真实新版本提示（QA 均为请求拦截注入合成 v9.9.9）；Android WebView / 真机、iOS Safari / Firefox / Electron 壳、真实软键盘与中文 IME、刘海 safe-area、屏幕阅读器、超大数据量性能、备份导入导出的浏览器端到端（仅单测）；Windows 安装包未签名，未做实际安装 / 启动实测；v0.4.7 的 Windows Setup 与 Android APK 已构建上传并核对 size / SHA-256，但未做真机 / 实际安装运行验证，且**不含 D38**。
- **未排期 P1 候选（不自行开工）**：键盘流、录题提效、题库搜索 / 排序、互传内容指纹去重、E2E 进 CI。
