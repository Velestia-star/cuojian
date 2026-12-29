# STATE.md —— 错笺 CuoJian 交接（当前权威版，2026-12-29）

> 当前权威交接，只写结论。历史过程查 `git log`、`CHANGELOG.md`、`docs/DECISIONS.md`（D27 / D30）。
> 新对话先读：本文件 → `README.md`（规则 R1–R16 / 不变量 I1–I6）→ `docs/DECISIONS.md`（D1–D33）。

## 1. 目标 / 验收

- 产品：**错笺 CuoJian**（<https://github.com/Velestia-star/cuojian>，公开，MIT）——本地优先、无账号、不联网的错题记录 + 刷题复习 App；技术栈 React + Vite + TypeScript + Dexie。
- 硬约束：**R1–R16**、**I1–I6**。尤其 **R14 零网络**（应用自身不发请求、Android 不申请 INTERNET 权限、「检查更新」只开外链）与 **R9/I5 星数不参与调度**。
- 工作方式：中文交流；由主代理直接完成，**不使用子代理 / 多智能体**；keystore、token、真实题库不进仓库 / 对话 / 日志；不能实测的项明确写「未验证」。
- 每轮需求验收：两套界面（`src/` 纸笺 + `src/classic/` 原生色板；D33 起共用同一页面树）同步；`npm run typecheck`、`npm test`（当前基线 **31 文件 / 335 例**）、`npm run build` 全绿；新增回归测试；涉及 UI 必须用 Puppeteer + Edge 真实浏览器实测并留截图 / 输出；同步 README / CHANGELOG / DECISIONS / STATE。
- 自动流程（D25 + D31）：验证通过后一次性自动 `git commit` + `git push` 到 `origin/main`；**发版须等用户在当轮明确下令，不自动发版**（不 bump 版本 / `versionCode`、不构建三端资产、不创建或更新 GitHub Release）。收到发版指令后默认 patch 递增、网页 + Windows Setup + Android APK 三端同版本、同一个 GitHub Release，并核对 CI / Deploy to GitHub Pages 成功、Release 资产 size / SHA-256 与本地一致。纯文档提交只 commit / push，不 bump 版本、不发版。

## 2. 现状（2026-12-29）

- **版本 / 仓库**：最新发布与本地版本号仍为 v0.4.6；`package.json` / `package-lock.json` = `0.4.6`；`android/app/build.gradle` = `versionCode 9` / `versionName "0.4.6"`。最新发布提交 `a9c7975`（`feat(settings): 设置页改为分组列表卡片（外观 / 数据 / 关于，v0.4.6）`）；当前 `main` 在其上有未发版改动（D31 发版门槛、D32 设置页分层改版、D33 原生排版统一与题目互传补齐，最新提交见 `git log`）；工作区干净，`origin/main` 与本地一致。
- **最新 Release**：[v0.4.6](https://github.com/Velestia-star/cuojian/releases/tag/v0.4.6)（latest，2026-12-29）；CI 与 Pages 对 `a9c7975` 及后续文档 / 代码提交均 success。当前 `main` 含未发版 D31 / D32 / D33 改动，Pages 随 push 自动部署，但 **GitHub Release 仍只有 v0.4.6，未生成三端新版本**。GitHub Pages：<https://Velestia-star.github.io/cuojian/>。
- **v0.4.6 资产（远端 size / sha256 与本地一致）**：

  | 端 | 资产 | 字节数 | SHA-256 |
  | --- | --- | --- | --- |
  | Windows 10/11 x64 | `CuoJian-0.4.6-Setup.exe` | 105,259,354 | `A32A0538055C2CA24C8FAB8E61415EC9BDF3424B3BC02C9BEB5EA7677A416731` |
  | Android | `cuojian-0.4.6.apk` | 3,964,422 | `8224114FCA09DBF34AAC6FE882257A56A90AE236212FE782732A82813E286B8F` |

- **测试 / 构建基线（main，未发版）**：`npm run typecheck` exit 0；`npm test` **31 文件 / 335 例全绿**；`npm run build` 通过。最新真实浏览器验收（仓库外 `.tmp/qa-native-unified/run-qa.cjs`）：**119/119 断言**、60 张截图、0 外部请求 / console error / pageerror；覆盖纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面，逐页检查题库 / 录入 / 学科管理 / 备份 / 设置首页 / 外观 / 数据 / 关于 / 作答 / 结算共 10 页；三组同视口同主题下，原生与纸笺 10 页 DOM 结构逐节点一致、外壳 / 主内容 / 底坞 / 页脚尺寸在 1.5px 容差内一致；原生勾选 1 题后真实下载导出 JSON 并校验，真实选文件导入合并 1 题（3 → 4 题、勾选清零）；主题 / 界面切换后留在外观子页。v0.4.6 发布时的 109/109 记录保留在 CHANGELOG；Windows / Android 本轮未重新构建（未发版）。
- **双界面与主题**：默认纸笺（`monet`）+ `src/classic/` 原生色板；D33 起两套界面共用 `src/app/MainRoutes.tsx` 的同一页面树，切换 `cuojian:ui` 只换色板（原生保留绿松石浅 / 深色 token），不改排版与功能。共用 Zustand store / Repository。主题 `light | dark | auto`（`cuojian:theme`）；设置首页 `/#/settings`，子页 `/#/settings/appearance`、`/#/settings/data`、`/#/settings/about`（D32 / D33，未发版）。
- **设置页（main 未发版，D32 / D33；已发布 v0.4.6 仍是单页三组 D29）**：两套界面共用同一套设置页组件。`/#/settings` 只放「外观 / 数据 / 关于」3 行独立入口（左侧 32–38px 圆形图标、标题、右侧摘要、箭头）；外观摘要显示「当前界面 · 主题」，数据摘要「N 题」，关于摘要版本号。分别进入：外观子页（界面风格 + 主题；分段按钮 44px，手机端 ≤620px 铺满整行，桌面在行右侧；保留 `role=group` + `aria-pressed`）、数据子页（题目 / 在池 / 已划去 / 最近备份 +「备份与恢复」）、关于子页（版本 / 构建时间 + 检查更新 / 更新日志 / 开源地址整行外链 + 底部零网络说明）。子页顶部 44px 圆形返回按钮回设置首页、首页返回题库；顶栏齿轮在全部 `/settings*` 高亮（`aria-current=page`）；原生只换绿松石色板。版本号与构建时间仍由 `__APP_VERSION__` / `__APP_BUILD_TIME__` 构建期注入。
- **撤销提示条（v0.4.5 / D28 / D33）**：两套界面共用同一个 `UndoToast`，底部「已划去…撤销」用 `--bg-soft` 玻璃底 + `--ink` 字（原生色板同样提供成对 token）；浅色浅底深字、深色暗底浅字；撤销按钮、纸笺 5 秒进度条与 5 秒撤销恢复逻辑不变。
- **练习（v0.4.2）**：答错后停在反馈面板（正确答案 / 你的作答 / 解析，有解析才显示并保留换行），点「下一题」才继续；答对「保留在错题集 / 划去这题」（5 秒撤销）；单选点选即判、多选 / 填空提交；进度「已做 X · 剩余 Y」；单轮上限 50 题；调度 / 计星未改（D12 / D13）。
- **题库筛选（v0.4.4，D26）**：条件 `onlyWrong`、`subjects: string[]`、`minStars` 三者 AND。学科多选树：顶部「全部学科」、每个大类、每个小类后都有圆形勾选按钮（视觉约 22px，热区 ≥44px）；大类勾选 = 该大类全部当前有效小类，再点取消，部分选中 `aria-checked="mixed"`，点一下补全；小类可单独勾选 / 取消、跨大类并集；勾选不关弹层，底部「已选 N 个学科 / 全部学科」+「完成」；搜索 / 折叠保留，搜索或折叠下勾大类仍作用于完整分类；未分组只勾小类。空 `subjects` = 全部学科，全选全部有效学科归一为 `[]`；全部状态下取消某小类 / 大类 = 其余有效学科补集；触发器显示「全部学科」/ 单学科原名 /「已选 N 个学科」；失效学科剔除后为空回落全部。`filterPool` 按所选学科并集精确匹配 `question.subject` 原始字符串（不 trim），归档题永远排除；只影响开轮入池，「继续练习」按原队列，「重新开一轮」用当前筛选；不改存储 / 调度 / 计星 / 判重 / 队列 / 备份；多选状态仅页面本地，不跨刷新持久化。
- **学科管理（v0.4.3，D24）**：两套界面共用 `⋯` →「学科管理」→ `/#/subjects`（菜单：备份与恢复 / 学科管理 / 导出勾选题（N）/ 接收题目包）。分类增删改、学科归入 / 移动 / 移出、「按「·」前缀分组」（仅未分组、不覆盖手分组）；分组另存 `setting.subjectGroups`（version 1 JSON，单学科最多一个分类，不改 `question.subject`、不新增表 / 版本）；随整库备份导入导出（整库替换，旧备份无 key 为空，坏 JSON 不崩）；互传题目包不碰分类；删除分类只解除归组。
- **题目互传（v0.3 / v0.4.1，D14 / D22；D33 起两套界面都有入口）**：共用 `LibraryPage` / `MoreMenu`：题库勾选（全选 / 清除）→ `⋯`「导出勾选题（N）」/「接收题目包」；原生同样可用，不再需要切回纸笺。隐藏 `<input type=file>` 常驻 DOM；按题目 id 去重合并，不带星数 / 错题次数 / 历史，不碰已有题 / attempt / 队列。
- **备份（D8）**：`/#/backup` 整库 JSON 9 表导出；CSV 只读；导入先全量校验 → 确认 → 自动先导当前库 → 单事务整表替换失败回滚；超过 7 天未备份提醒。
- **Windows 桌面版**：Electron + `app://cuojian`；`npm run desktop:build` → `release/CuoJian-<version>-Setup.exe`；用户级安装、HKCU 卸载、卸载不删 `%APPDATA%\CuoJian` 题库；**未签名**（SmartScreen 提示未知发布者）；安装器无标题栏单页（D19）。
- **Android**：Capacitor 6 壳 `com.cuojian.app`，同一份 `dist`；**无 INTERNET 权限**（D15 / R14）；签名证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（与 v0.2.0 起同一张）；v0.4.6 APK `versionCode 9` / `versionName 0.4.6`，内含 bundle `assets/public/assets/index-DB5r7pY3.js`；图标为陶土印章（D23）。签名材料在仓库外 `D:\CuoJianAndroid\keys\`。

## 3. 下一步

- **当前没有已批准的新功能或 bug 待办；`main` 上已有验证通过的未发版 D31 / D32 / D33 改动，等待用户明确发版指令（不自动 bump / 不自动发版）。** 不要自行开工；等用户给出具体需求。
- 收到需求后的顺序：读本文件 / README / DECISIONS → 确认是否同时影响纸笺与原生两套界面、是否触碰受保护路径 → 实现 + 回归测试 → 在无空格副本跑 typecheck / 全量 test / build → UI 改动跑 Puppeteer + Edge 留截图 → 同步 README / CHANGELOG / DECISIONS / STATE → 按 D25 / D31 自动 commit / push；**只有用户当轮明确下令发版后**才 bump 版本 / `versionCode`、构建三端、创建 GitHub Release 并回查 CI、Pages 与资产 SHA-256。
- 用户未点名时不要做：Android 真机验证、Windows 签名、旧文档回填、P1 候选；`D:\错笺cuojian` 旧副本不作权威。

## 4. 关键文件 / 命令

- 仓库：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（实际路径 `D:\deepseek harness\Documents\deepseek-harness\项目开发\cuojian`）。Node 不在 PATH 时：`$env:Path = "D:\node.js;" + $env:Path`。
- 关键代码：
  - 筛选 / 分组：`src/app/practiceFilter.ts`、`src/app/subjectSelection.ts`、`src/app/subjectGroups.ts`、`src/app/store.ts`、`src/db/repository.ts`（`SETTING_KEYS.subjectGroups`）。
  - 共用 UI：`src/app/MainRoutes.tsx`（唯一页面树，10 个页面 + 4 条 `/settings*`）、`src/pages/SettingsPage.tsx` + `.module.css`（导出 `SettingsPage` 首页与 `SettingsAppearancePage` / `SettingsDataPage` / `SettingsAboutPage` 三个子页）、`src/pages/LibraryPage.tsx`、`src/pages/SubjectManagerPage.tsx`、`src/components/AppLayout.tsx`（设置子路由高亮）、`src/components/SubjectPicker.tsx` + `.module.css`、`src/components/PracticeFilterBar.tsx`、`src/components/ListboxPopover.tsx`、`src/components/StarPicker.tsx`、`src/components/MoreMenu.tsx`、`src/components/Icons.tsx`、`src/components/UndoToast.tsx` + `.module.css`；路由入口 `src/App.tsx`。
  - 原生层：`src/classic/App.tsx`（只在 `.classicRoot` 内渲染 `MainRoutes`）、`src/classic/classic.css`（仅绿松石色板 / 玻璃 / 阴影 token，不覆盖排版）、`src/classic/App.test.tsx`。旧 `src/classic/pages/**`、`src/classic/components/**` 快照已删除，不再存在第二套原生页面 / 图标。
  - 受保护：`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要随意改；备份格式见 `src/features/backup/**`、`src/db/backupTypes.ts`；数据模型 `src/types.ts`。
  - 回归测试：`src/app/practiceFilter.test.ts`、`subjectSelection.test.ts`、`subjectGroups.test.ts`、`storeSubjectGroups.test.ts`、`startPractice.test.ts`、`src/features/backup/subjectGroupsBackup.test.ts`、`src/components/undoToastTheme.test.ts`（3 例，共用 UndoToast + 两套色板）、`src/pages/SettingsPage.test.tsx`（9 例）、`src/classic/App.test.tsx`（1 例，容器复用 `MainRoutes`），以及共用的 `PracticeFilterBar.test.tsx` / `LibraryPage.test.tsx` / `SubjectManagerPage.test.tsx` / `MoreMenu.test.tsx`。
  - 版本 / 发布：`package.json`、`package-lock.json`、`android/app/build.gradle`、`scripts/build-desktop.mjs`、`installer/cuojian.nsi`、`electron/main.cjs`、`electron-builder.yml`；仓库外 `.tmp/qa-v046/`（v0.4.6 发布验收）、`.tmp/qa-settings-pages/`（D32 历史验收）、`.tmp/qa-native-unified/`（D33：脚本 / run.log / result.json / 60 张 shots / 导出下载文件）、`.tmp/release-notes-v0.4.6.md`、`.tmp/release-upload-046.cjs`、`.tmp/pptr/node_modules/puppeteer-core`、`D:\CuoJianAndroid\`（JDK / SDK / Gradle / keys，密码不打印）。
- 无空格验证副本（绕开 Vite 5 路径空格坑）：`C:\Temp\cuojian-v046`（当前已清理，需要时重建）：
  ```powershell
  robocopy C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian C:\Temp\cuojian-v046 /E /XD .git node_modules dist release /NFL /NDL /NJH /NJS /NP
  cmd /c mklink /J C:\Temp\cuojian-v046\node_modules C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian\node_modules
  ```
- 门禁：原仓库跑 `npm run typecheck`；副本 `C:\Temp\cuojian-v046` 跑 `npm test`（应 31 文件 / 335 例）、`npm run build`。
- 真实浏览器 QA（D33，当前 main）：副本 `npm run preview -- --host 127.0.0.1 --port 5210 --strictPort`（后台）→ `node <repo-parent>\.tmp\qa-native-unified\run-qa.cjs` → 结果写 `.tmp/qa-native-unified/result.json`；完事关预览，清理临时副本与联接。
- Windows 构建（副本）：`Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue; $env:ELECTRON_BUILDER_BINARIES_MIRROR="https://npmmirror.com/mirrors/electron-builder-binaries/"; npm run desktop:build` → `release/CuoJian-<ver>-Setup.exe`。
- Android 构建（副本）：`npm run build` → `npx cap sync android` → robocopy `android/` 到 `C:\Temp\cuojian-android-<ver>`（排除 `build`、`.gradle`）→ `cmd /c mklink /J C:\Temp\node_modules <repo>\node_modules` → 设 `JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME` / `ANDROID_SDK_ROOT=D:\CuoJianAndroid\sdk` 与 `CUOJIAN_KEYSTORE` / `CUOJIAN_KEY_ALIAS` / `CUOJIAN_KEYSTORE_PASSWORD` / `CUOJIAN_KEY_PASSWORD`（从 `D:\CuoJianAndroid\keys\README.txt` 第 3–6 行读取，不打印）→ `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain` → 用 `sdk\build-tools\34.0.0\aapt2.exe dump badging` 与 `apksigner.bat verify --print-certs` 校验 → 复制 `app-release.apk` 为 `release/cuojian-<ver>.apk`；完事删 `C:\Temp\node_modules` 联接与临时副本。
- 发版（**仅在用户当轮明确下令后**，D21 / D25 / D31；不自动触发）：`npm version <x.y.z> --no-git-tag-version`；同步 `android/app/build.gradle` 的 `versionCode`（严格 +1）/`versionName`；更新 README / CHANGELOG / DECISIONS / STATE，写 `.tmp/release-notes-v<x.y.z>.md` 与 `.tmp/release-upload-<ver>.cjs`（token 用 `git credential fill` 运行时取，不输出）；提交推送 `main`；GitHub API 核对 `head_sha` 对应 CI 与 Deploy to GitHub Pages success；`$env:RELEASE_COMMIT=(git rev-parse HEAD).Trim(); node --use-system-ca <repo-parent>\.tmp\release-upload-<ver>.cjs` 上传 Setup + APK 并回查 size / digest / latest 状态；之后用纯文档提交回填 STATE 并再核对 CI / Pages。

## 5. 坑与已否决

- **Vite 路径空格**：真实路径 `D:\deepseek harness\...` 含空格，Vite 5 解析 `vitest.setup.ts` 报 `Failed to load url ... Does the file exist?`；`subst` 也被 realpath 展开。固定绕过：在 `C:\Temp\cuojian-v<ver>` 副本（robocopy + `node_modules` 联接）跑 test / build / desktop / Android；不要改仓库配置；CI runner 无空格路径正常。
- **R14 零网络**：应用代码不发请求、不引入统计 / SDK；Android manifest 不能有 INTERNET 权限；「检查更新」只 `window.open` 外链。
- **R9/I5**：星数不参与调度；`src/core/**`、`src/features/practice/**` 的调度 / 计星 / 判重 / 队列不要改；筛选只影响开轮入池。
- **双界面（D33）**：两套界面共用 `src/app/MainRoutes.tsx` 与 `src/pages` / `src/components` 同一套页面；界面 / 布局改动只写一处，`src/classic/` 只保留容器与色板，不要再复制旧页面或单独加布局覆盖。验证必须同时跑 paper / classic 两种 `cuojian:ui` 模式（真实浏览器逐页对比）。共享纯逻辑 / store 继续放 `src/app/`。
- **设置页结构（D29 / D32 / D33，当前 main）**：`/#/settings` 只放「外观 / 数据 / 关于」3 个独立入口行（左侧 32–38px 圆形图标、标题、右侧摘要、箭头，行高 ≥56px，整行链接，`aria-label` 名称 + `aria-describedby` 摘要），不再同页展开控件；入口分别进入 `/settings/appearance`、`/settings/data`、`/settings/about`。子页顶部 44px 返回按钮回设置首页（首页返回题库）；外观 `界面风格` / `主题` 保留 `role=group` + `aria-pressed`、按钮 44px 且手机端分段铺满整行；数据保持 `dt/dd`；链接用原名 `aria-label` + 说明 `aria-describedby`；顶栏齿轮对全部 `/settings*` 保持 `aria-current=page`；两套界面共用同一套设置组件，原生只换色板。已发布 v0.4.6 仍按 D29 单页三组，勿混写。
- **浮层配色（D28 / D33）**：两套界面共用同一套提示条 / 浮层组件，用随主题表面色作底（`--bg-soft` / `--surface-strong`，原生色板也提供）+ `--ink` 作字；禁止 `background: var(--ink)` + `color: var(--bg)` 的反转配色（深色主题会变浅底弹窗；`undoToastTheme.test.ts` 锁定）。
- **多选语义（D26）**：`subjects=[]` 表示全部学科而非未选；全选有效学科归一为 `[]`；全部状态下取消某小类 / 大类是补集；搜索 / 折叠下勾大类作用于完整分类；学科按原始字符串精确匹配，不 trim；筛选不跨刷新持久化。
- **数据与安全**：keystore / 密码 / token 只在仓库外或运行时取，不进仓库 / 对话 / 日志；不提交真实题库、`dist/`、`release/`、`node_modules/`、`*.keystore`；`tools/make-icons.py` / `docs/app-icon.jpg` 仍是旧手账图源，重跑会覆盖印章图标（D18 / D23）。
- **构建 / 发布**：桌面构建前清 `ELECTRON_RUN_AS_NODE`；Windows SmartScreen 拦截未签名 Setup，自动化静默安装不可靠；`cap sync` 会改 `android/app/capacitor.build.gradle` 与 `android/capacitor.settings.gradle`（行尾 / 本机路径噪声），只在副本跑；`C:\Temp\node_modules` 联接用后即删；`package.json` 与 `package-lock.json` 版本同升，Android `versionCode` 严格递增；每次 `npm run build` 的 JS hash 因 `__APP_BUILD_TIME__` 改变属正常；打包后确认 bundle 含目标版本号。
- **发版门槛（D31）**：验证通过只等于可以提交 / 推送，不等于可以发版；没有用户当轮明确下令时，不得 bump 版本 / `versionCode`、打 tag、构建或上传发布资产、创建或更新 GitHub Release。等待指令时如实汇报「已推送，尚未发版」。
- **旧副本与过期文档**：`D:\错笺cuojian` 停在 v0.4.0，不是权威；`docs/WINDOWS-DESKTOP.md` §12 验证记录仍是 v0.4.0 / v0.4.1，尚未回填 v0.4.3–v0.4.6。
- **已否决**：
  - 继续在 STATE 顶部追加历史段 / 保留七段分散结构 → 改为只写结论的六段交接（D27 / D30）。
  - 筛选保留单选 + 二次确认、把父级分类 id 当筛选值、给「未分组」加父级 checkbox（D26）。
  - 撤销条只给深色打补丁 / 对调 ink 与 bg / 新增专用 toast token（D28）。
  - 设置页保留旧大卡片只补图标、只改纸笺不改原生、加开关模拟参考图（D29）；三组继续同页 / 用锚点或弹层代替独立子页、只改纸笺（D32；D29 的「拆多个子路由」否决项已由 D32 更新）。
  - 只把原生设置页排版对齐纸笺、保留旧原生独立页面快照、逐页复制纸笺 JSX/CSS 或只给旧原生加互传入口（D33；改共用页面树 + 原生只换色板）。
  - 使用子代理 / 多智能体工作流（用户要求停用，由主代理直接完成）。

## 6. 未决问题

- **当前无已批准待办；`main` 的 D31 / D32 / D33 已实现并验证，等待用户明确下令发版**；以下未排期，用户点名才做：Android 真机安装 / 覆盖升级 / 系统文件选择器 / 真机图标；Windows 代码签名（证书购买后按 `docs/WINDOWS-DESKTOP.md` 第 9 节）与未签名 Setup 的实际安装 / 启动 / 静默安装复测；`docs/WINDOWS-DESKTOP.md` §12 回填 v0.4.3–v0.4.6；`tools/make-icons.py` 与 `docs/app-icon.jpg` 切换到印章图源；`D:\错笺cuojian` 旧副本对齐或废弃。
- **未验证边界（不要写成通过）**：Android WebView / 真机、iOS Safari / Firefox / Electron 壳、真实软键盘与中文 IME、刘海 safe-area、屏幕阅读器、超大数据量性能、备份导入导出的浏览器端到端（仅单测）；Windows 安装包未签名，未做实际安装 / 启动实测；本轮未重新构建 Windows Setup 与 Android APK，未做三端发布后资产回查（未发版）。
- **未排期 P1 候选（不自行开工）**：键盘流、录题提效、题库搜索 / 排序、互传内容指纹去重、E2E 进 CI。
