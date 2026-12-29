# STATE.md —— 错笺 CuoJian 交接（当前权威版，2026-12-29）

> 本文件只保留当前结论；历史过程查 `git log`、`CHANGELOG.md`、`docs/DECISIONS.md`（详见 D27）。

## 1. 目标 / 验收

- 产品：**错笺 CuoJian**（<https://github.com/Velestia-star/cuojian>，公开，MIT）——本地优先、无账号、不联网的错题记录 + 刷题复习 App；技术栈 React + Vite + TypeScript + Dexie。
- 硬约束：README 的 **R1–R16** 与不变量 **I1–I6**。尤其 **R14 零网络**（应用自身不发任何网络请求、Android 不申请 INTERNET 权限、「检查更新」只开外链）与 **R9/I5 星数不参与调度**。
- 每轮需求验收：两套界面（`src/` 纸笺 + `src/classic/` 原生）同步；`npm run typecheck`、`npm test`（当前 35 文件 / 366 例）、`npm run build` 全绿；新增回归测试；涉及 UI 必须用 Puppeteer + Edge 真实浏览器实测并留截图/输出；同步 README / CHANGELOG / DECISIONS / STATE。
- 自动流程（用户 2026-12-25 授权，D25）：验证通过后一次性自动 `git commit` + `git push` 到 `origin/main` 并自动发版（默认 patch 递增、网页 + Windows Setup + Android APK 三端同版本、同一个 GitHub Release）；推送后核对 CI / Pages 成功与 Release 资产 SHA-256。**不得**把 keystore、token、真实题库写进仓库或对话；不能实测的项明确标注未验证。

## 2. 现状（2026-12-29）

- **版本 / 仓库**：v0.4.6；`package.json` / `package-lock.json` = `0.4.6`；`android/app/build.gradle` = `versionCode 9` / `versionName "0.4.6"`。发布提交 `a9c7975`（`feat(settings): 设置页改为分组列表卡片（外观 / 数据 / 关于，v0.4.6）`），随后仅有 STATE 文档同步提交；工作区干净，`origin/main` 与本地一致（最新提交以 `git log` 为准）。
- **最新 Release**：[v0.4.6](https://github.com/Velestia-star/cuojian/releases/tag/v0.4.6)（latest，2026-12-29）；CI（run 52516397616）与 Deploy to GitHub Pages（run 52516397710）对 `a9c7975` 均 success。GitHub Pages：<https://Velestia-star.github.io/cuojian/>。
- **v0.4.6 资产（远端 size / sha256 回查与本地一致）**：

  | 端 | 资产 | 字节数 | SHA-256 |
  | --- | --- | --- | --- |
  | Windows 10/11 x64 | `CuoJian-0.4.6-Setup.exe` | 105,259,354 | `A32A0538055C2CA24C8FAB8E61415EC9BDF3424B3BC02C9BEB5EA7677A416731` |
  | Android | `cuojian-0.4.6.apk` | 3,964,422 | `8224114FCA09DBF34AAC6FE882257A56A90AE236212FE782732A82813E286B8F` |

- **测试 / 构建**：`npm run typecheck` exit 0；`npm test` **35 文件 / 366 例全绿**；`npm run build`、`npm run desktop:build`、Android 离线 Gradle 构建均通过。真实浏览器验收（`.tmp/qa-v046/run-qa.cjs`）：**109/109 断言**通过，6 张截图，0 外部请求、0 console error / pageerror；覆盖纸笺 / 原生 × 深 / 浅色 390×844 手机，加两套 1280×900 深色桌面；设置页三板块行数 2/5/4、11 个圆形图标（32–40px）、行高 ≥54px、分段按钮 44px 且手机端铺满整行、卡片对比度 14.27（纸笺深色）/ 14.06（原生深色）/ 17.79（纸笺浅色）/ 17.05（原生浅色）；切换主题与界面风格即时生效并可切回；返回题库、链接地址与数据/版本注入均通过。
- **界面**：默认纸笺（`monet`）与 `src/classic/` 原生快照，设置 → 外观切换（`localStorage: cuojian:ui`）；共用 Zustand store / Repository。主题 `light | dark | auto`；设置页 `/#/settings` 为分组列表卡片（v0.4.6，D29）：顶部 44px 圆形返回钮 + 居中「设置」标题，正文「外观 / 数据 / 关于」三组小标题 + 圆角列表卡片，行内左侧圆形图标、中间标题与说明、右侧分段控件 / 数值 / 箭头；手机端（≤620px）外观分段控件在说明下方铺满整行（44px 高），桌面端在行右侧；版本与构建时间由 `__APP_VERSION__` / `__APP_BUILD_TIME__` 构建期注入，「检查更新」只开外链。底部「已划去…撤销」提示条跟随主题（v0.4.5，D28）：纸笺用 `bg-soft` 玻璃底 + `ink` 文字，原生用 `card` 底 + `ink` 文字；浅色浅底深字、深色暗底浅字；撤销按钮、5 秒进度条与撤销恢复逻辑不变。
- **练习（v0.4.2）**：答错后停在反馈面板（正确答案 / 你的作答 / 解析，有解析才显示并保留换行），点「下一题」才继续；答对保留 / 划去（5 秒撤销）；单选点选即判，多选 / 填空提交；进度「已做 X · 剩余 Y」；50 题上限、调度、计星未改（D12 / D13）。
- **题库筛选（v0.4.4）**：条件是 `onlyWrong`、`subjects: string[]`、`minStars`（三者 AND）。学科多选树：顶部「全部学科」、每个大类、每个小类后都有圆形勾选按钮（视觉约 22px，热区 ≥44px）；大类勾选 = 该大类全部当前有效小类，再点取消，部分选中 `aria-checked="mixed"`，点一下补全；小类可单独勾选/取消、跨大类并集；勾选不关弹层，底部「已选 N 个学科 / 全部学科 · N 个」+「完成」，遮罩/外部/Esc 关闭；搜索/折叠保留，搜索或折叠下勾大类仍作用于完整分类；未分组只勾小类。
  - 归一：无具体勾选或缺省/全选全部有效学科 → `subjects=[]`（全部学科）；全部状态下取消某小类/大类 = 其余有效学科补集；取消最后一个回到全部；触发器显示「全部学科」/ 单学科原名 /「已选 N 个学科」；失效学科剔除后为空回落全部（D26）。
  - `filterPool`：空 `subjects` 不限制学科；非空按所选学科**并集**精确匹配 `question.subject` 原始字符串（不 trim）；归档题永远排除；只影响开轮入池，「继续练习」按原队列，「重新开一轮」用当前筛选；不改调度 / 计星 / 判重 / 队列 / 存储 / 备份格式。多选筛选状态仅页面本地，不跨刷新持久化。
- **学科管理（v0.4.3，D24 / D26）**：纸笺 / 原生 `⋯` →「学科管理」→ `/#/subjects`（纸笺菜单：备份与恢复 / 学科管理 / 导出勾选题（N）/ 接收题目包；原生：备份与恢复 / 学科管理 / 设置）。可新建/重命名/删除父级分类、归入/移动/移出学科、「按「·」前缀分组」（仅未分组、不覆盖手分组）。分组另存 `setting.subjectGroups`（version 1 JSON，单学科最多一个分类，不改 `question.subject`、不新增表/版本）；随整库备份导入导出（整库替换，旧备份无 key 为空，坏 JSON 不崩）；互传题目包不碰分类。删除分类只解除归组。
- **题目互传（v0.3 / v0.4.1）**：勾选题目（全选/清除）→ `⋯` 导出勾选题（`cuojian-transfer-YYYYMMDD-HHmm.json`，≤2000 题，只带题目不带星数/错题次数/历史）→ 另一设备 `⋯` 接收题目包，按题目 id 去重合并、不碰已有题/attempt/队列；隐藏 `<input type=file>` 常驻 DOM（D22）。仅纸笺界面有入口，classic 无互传。
- **备份（v0.2，D8）**：`/#/backup` 整库 JSON 9 表导出；CSV 只读；导入先全量校验 → 确认 → 自动先导当前库 → 单事务整表替换失败回滚；7 天未备份提醒。
- **Windows 桌面版**：Electron + `app://cuojian`，`npm run desktop:build` → `release/CuoJian-<version>-Setup.exe`（用户级安装，HKCU 卸载，卸载不删 `%APPDATA%\CuoJian` 题库）；**未签名**（SmartScreen 提示未知发布者）；安装器为无标题栏极简单页（D19）。
- **Android**：Capacitor 6 壳 `com.cuojian.app`，同一份 `dist`；**无 INTERNET 权限**（D15 / R14）；签名证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（与 v0.2.0 起同一张）；v0.4.6 APK `versionCode 9` / `versionName 0.4.6`，内含 bundle `assets/public/assets/index-DB5r7pY3.js`（含 0.4.6）；图标为陶土印章（D23）。签名材料在仓库外 `D:\CuoJianAndroid\keys\`。
- **已知未验证**：Android 真机安装/覆盖升级/系统文件选择器；Windows 安装包代码签名、静默安装与启动（SmartScreen 会拦住未签名 Setup）；iOS Safari / Firefox / Electron 壳；真实软键盘 / 中文 IME、刘海 safe-area、屏幕阅读器；超大数据量性能；备份导入导出的浏览器端到端（仅单测）。

## 3. 下一步

- 当前**没有已批准的新功能或 bug 待办**；等用户提出下一条需求，收到前不要自行开工。收到需求后先确认是否同时影响纸笺与原生两套界面，按 R1–R16 / I1–I6 与上述验收流程完成，并按 D25 自动提交、推送、发版与回查 CI / Pages / 资产 SHA-256。

## 4. 关键文件

- 筛选与分组：`src/app/practiceFilter.ts`（`PracticeFilter` / `filterPool` / `subjectOptionsOf`）、`src/app/subjectSelection.ts`（多选归一/切换/摘要）、`src/app/subjectGroups.ts`（分组增删改/前缀分组/展示模型）、`src/db/repository.ts`（`SETTING_KEYS.subjectGroups`）、`src/app/store.ts`（读取/5 个分组动作/备份恢复/练习入池）。
- 两套 UI：`src/pages/SettingsPage.tsx` + `.module.css`、`src/classic/pages/SettingsPage.tsx` + `.module.css`（设置页分组卡片，v0.4.6，D29）；`src/components/SubjectPicker.tsx` + `.module.css`、`src/components/PracticeFilterBar.tsx`、`src/components/ListboxPopover.tsx`、`src/components/StarPicker.tsx`、`src/pages/LibraryPage.tsx`、`src/pages/SubjectManagerPage.tsx`、`src/components/MoreMenu.tsx`、`src/components/Icons.tsx`（v0.4.6 新增 ChevronRight/Info/Layers）；`src/classic/components/SubjectPicker.tsx` + `.module.css`、`src/classic/components/PracticeFilterBar.tsx`、`src/classic/components/PickerPopover.tsx`、`src/classic/components/StarPicker.tsx`、`src/classic/pages/LibraryPage.tsx`、`src/classic/pages/SubjectManagerPage.tsx`、`src/classic/components/MoreMenu.tsx`；路由 `src/App.tsx`、`src/classic/App.tsx`（`/subjects`）。
- 核心 / 其它：`src/core/**`（rng/shuffle/grade/scheduler/stars/positional，禁止随意改）、`src/features/practice/**`、`src/features/backup/**`、`src/features/transfer/**`、`src/db/db.ts`、`src/db/backupTypes.ts`、`src/types.ts`。
- 回归测试：`src/app/practiceFilter.test.ts`、`src/app/subjectSelection.test.ts`、`src/app/subjectGroups.test.ts`、`src/app/storeSubjectGroups.test.ts`、`src/features/backup/subjectGroupsBackup.test.ts`、`src/app/startPractice.test.ts`、`src/components/undoToastTheme.test.ts`（防 ink/bg 反转回归）、两套 `SettingsPage.test.tsx`（含 v0.4.6 分组布局回归）、两套 `PracticeFilterBar.test.tsx` / `LibraryPage.test.tsx`、两套 `SubjectManagerPage.test.tsx`、两套 `MoreMenu.test.tsx`。
- 文档：`README.md`（R1–R16、I1–I6、出题筛选、学科管理、测试、自动推送与发版约定）、`CHANGELOG.md`、`docs/DECISIONS.md`、`STATE.md`（本文件）、`docs/WINDOWS-DESKTOP.md`。
- 版本 / 构建 / 发布：`package.json`、`package-lock.json`、`android/app/build.gradle`、`scripts/build-desktop.mjs`、`installer/cuojian.nsi`、`electron/main.cjs`、`electron-builder.yml`；仓库外 `.tmp/qa-v046/`（真实浏览器脚本/结果/6 张截图）、`.tmp/release-notes-v0.4.6.md`、`.tmp/release-upload-046.cjs`、`.tmp/pptr/node_modules/puppeteer-core`；本地构建产物 `cuojian/release/`（git 忽略）；Android 工具在 `D:\CuoJianAndroid\`。

## 5. 有效命令

- 仓库：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（实际路径 `D:\deepseek harness\Documents\deepseek-harness\项目开发\cuojian`）。Node 不在 PATH 时：`$env:Path = "D:\node.js;" + $env:Path`。
- 无空格验证副本（本机 Vite 路径坑的固定绕过，见下）：
  ```powershell
  robocopy C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian C:\Temp\cuojian-v046 /E /XD .git node_modules dist release /NFL /NDL /NJH /NJS /NP
  cmd /c mklink /J C:\Temp\cuojian-v046\node_modules C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian\node_modules
  ```
- 门禁（在无空格副本 `C:\Temp\cuojian-v046` 跑 test/build；原仓库跑 typecheck）：`npm run typecheck`、`npm test`（应 35 文件 / 366 例全绿）、`npm run build`。
- 真实浏览器：在无空格副本跑 `npm run preview -- --host 127.0.0.1 --port 5210 --strictPort`（后台），另开 `node C:\Users\23216\Documents\deepseek-harness\项目开发\.tmp\qa-v046\run-qa.cjs`（Puppeteer-core + Edge headless，端口/脚本内常量），结果写 `.tmp/qa-v046/result.json`，完事关预览与服务。
- Windows 安装包（在无空格副本）：`Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue; $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"; npm run desktop:build` → `release/CuoJian-<ver>-Setup.exe`。
- Android（在无空格副本）：`npm run build` → `npx cap sync android` → robocopy `android/` 到 `C:\Temp\cuojian-android-<ver>`（排除 `build`、`.gradle`）→ `cmd /c mklink /J C:\Temp\node_modules <repo>\node_modules` → 在副本目录设置 `JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME=D:\CuoJianAndroid\sdk`、`ANDROID_SDK_ROOT=D:\CuoJianAndroid\sdk` 和 `CUOJIAN_KEYSTORE` / `CUOJIAN_KEY_ALIAS` / `CUOJIAN_KEYSTORE_PASSWORD` / `CUOJIAN_KEY_PASSWORD`（从 `D:\CuoJianAndroid\keys\README.txt` 第 3–6 行读取，不打印）→ 运行 `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain` → 用 `sdk\build-tools\34.0.0\aapt2.exe dump badging` 与 `apksigner.bat verify --print-certs` 校验 → 复制 `app-release.apk` 为 `release/cuojian-<ver>.apk`；完事删 `C:\Temp\node_modules` 联接与临时副本。
- 发版：`npm version <x.y.z> --no-git-tag-version`；同步 `android/app/build.gradle` 的 `versionCode`（严格 +1）/`versionName`；更新 README/CHANGELOG/DECISIONS/STATE + 仓库外 `.tmp/release-notes-v<x.y.z>.md` 与 `.tmp/release-upload-<ver>.cjs`；提交推送 `main`；在 GitHub API 核对 `head_sha` 对应 CI / Deploy to GitHub Pages success；`$env:RELEASE_COMMIT=(git rev-parse HEAD).Trim(); node --use-system-ca <repo-parent>\.tmp\release-upload-<ver>.cjs` 上传三端并回查 size / digest 与本地一致。

## 6. 坑

- **本地路径含空格导致 Vite 5 测试/构建失败**：真实路径 `D:\deepseek harness\...` 有空格，Vite 解析 `vitest.setup.ts` 报 `Failed to load url ... Does the file exist?`；`subst` 仍被 realpath 展开而无效。解决：在仓库外真实无空格副本（`C:\Temp\cuojian-v046`，robocopy + `node_modules` 目录联接）跑 `npm test` / `npm run build` / desktop / Android；不要为此改仓库配置。CI 在 GitHub runner 无空格路径正常。
- **R14 零网络**：应用代码不得发请求、不得引入统计/SDK；Android manifest 不得有 INTERNET 权限；「检查更新」只 `window.open` 外链。
- **R9/I5**：星数不参与调度；不要改 `src/core/**`、`src/features/practice/**` 的调度/计星/判重/队列；筛选仅影响开轮入池。
- **双界面**：任何共享 UI/交互改动必须同时改 `src/` 与 `src/classic/`（含测试）；共享纯逻辑/store 放 `src/app/`，不在 classic 复制业务。
- **设置页结构**：v0.4.6 起固定为「顶部返回圆钮 + 居中标题 + 外观 / 数据 / 关于三组小标题 + 圆角列表卡片」；每行左侧 34–38px 圆形图标、中间标题 + 说明、右侧控件 / 数值 / 箭头；外观分段控件 ≤620px 换到说明下方并铺满整行，按钮保持 44px；`界面风格` / `主题` 保留 `role=group` + `aria-pressed`，链接保留原名 `aria-label`、说明用 `aria-describedby`；`题目 / 在池 / 已划去 / 最近备份` 保持 `dt/dd` 结构；原生界面不引入新版组件与图标，本地定义 SVG（D29）。
- **浮层配色**：提示条 / 浮层用随主题的表面色（纸笺 `--bg-soft` / `--surface-strong` 等、原生 `--card`）作底、`--ink` 作字；禁止再用 `background: var(--ink)` + `color: var(--bg)` 的 ink/bg 反转配色，深色模式下 `--ink` 是浅米色会变成浅底弹窗（D28，`undoToastTheme.test.ts` 锁定）。
- **多选语义**：`subjects=[]` 表示全部学科，不是未选；选中全部有效学科也归一为 `[]`；全部状态下取消单个/大类是补集；搜索/折叠下勾大类作用于完整分类；学科按原始字符串精确匹配，不 trim；多选状态不跨刷新持久化。
- **数据与安全**：keystore / 密码 / token 只在仓库外或运行时取（git credential fill），不进仓库/对话/日志；不要提交真实题库、`dist/`、`release/`、`node_modules/`、`*.keystore`；`tools/make-icons.py` 仍读旧手账图，重跑会覆盖印章图标（D18/D23）。
- **构建**：桌面构建前清 `ELECTRON_RUN_AS_NODE`；Windows SmartScreen 会拦截未签名 Setup，自动化静默安装测试不可靠；`cap sync` 会改 `android/app/capacitor.build.gradle`、`android/capacitor.settings.gradle`（行尾/本机路径噪声），在原仓库跑要 `git checkout --` 还原，推荐只在副本跑；`C:\Temp\node_modules` 联接用后即删，避免影响其它构建。
- **版本与释放**：`package.json` 与 `package-lock.json` 版本要同升（`npm version --no-git-tag-version` 可同时改），Android `versionCode` 必须严格递增覆盖安装；每次 `npm run build` 的 JS 文件名 hash 因注入 `__APP_BUILD_TIME__` 会变，属正常；打包后确认 bundle 含目标版本号。
- **旧副本**：`D:\错笺cuojian` 停在 v0.4.0 时期，不是权威；唯一维护副本是本仓库。

## 7. 未决问题

- 当前无已批准待办。以下候选/限制未排期，用户点名才做：Android 真机安装/覆盖升级/文件选择器/真机图标；Windows 代码签名（证书购买后按 `docs/WINDOWS-DESKTOP.md` 第 9 节）及未签名 Setup 的实际安装/启动复测；`docs/WINDOWS-DESKTOP.md` §12 验证记录仍是 v0.4.0 / v0.4.1 历史 SHA，未回填 v0.4.3 / v0.4.4 / v0.4.5 / v0.4.6；`tools/make-icons.py` / `docs/app-icon.jpg` 仍为旧图标源；`D:\错笺cuojian` 旧副本待对齐或废弃。
- 未验证边界（不要写成通过）：Android WebView / 真机、iOS Safari / Firefox / Electron 壳、真实软键盘与中文 IME、刘海安全区、屏幕阅读器、超大数据量性能、备份导入导出的浏览器端到端；Windows 安装包未签名且本轮未做实际安装/启动实测。
- 未排期 P1 候选（不自行开工）：键盘流、录题提效、题库搜索/排序、互传内容指纹去重、E2E 进 CI。
