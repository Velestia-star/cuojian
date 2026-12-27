# STATE.md —— 交接（当前权威版，2026-12-27）

> **这一段是当前权威交接**，覆盖项目截至 2026-12-27 的整体状态。
>
> 文件下方还有两段历史交接（「纸笺 UI / Windows 桌面版 / 图标 / 安装器」与「lead v0.1–v0.3」），保留作实现细节参考；**凡与本段冲突的现状 / 下一步 / 未决问题，以本段为准**。
>
> 本次交接只更新了 `STATE.md` 与 `docs/DECISIONS.md`，没有重跑测试、构建或发布。

### 本次迭代（v0.4.4：学科大类 / 小类圆形多选筛选，已发布）

> 本节记录本轮迭代（2026-12-27）的权威现状；下方 v0.4.3 及更早段落保留为历史记录（测试数、版本号、Release 等为当时状态），冲突以本小节为准。

- **改了什么**：
  - 筛选模型：`src/app/practiceFilter.ts` 把 `PracticeFilter.subject: string | null` 改为 `subjects: string[]`；空数组 = 全部学科；`filterPool` 按所选多个学科的**并集**精确匹配 `question.subject` 原值（不 trim），与 `onlyWrong`、`minStars` 仍 AND，归档题永远排除；`startPractice` 只影响开轮入池，不改调度 / 计星 / 判重 / 队列 / 存储 / 备份格式。
  - 新增纯函数 `src/app/subjectSelection.ts`：合法子集归一（去重、默认 `.sort()`、剔除失效、空集 / 全选归一为 `[]`）、切换小类（全部学科下取消 = 取补集）、切换大类（全选 / 取消 / 部分 mixed，再点补全）、触发器/底部摘要。两套 `LibraryPage` 用 `sanitizeSubjectSelection` 清洗失效学科，为空回落「全部学科」。
  - UI：重写纸笺 `src/components/SubjectPicker.tsx` 与原生 `src/classic/components/SubjectPicker.tsx` 为多选；顶部「全部学科」、每个大类、每个小类后面都有约 22px 圆形勾选按钮（外层/整行热区 ≥44px）；大类折叠/展开按钮与圆形勾选按钮分离、互不影响；部分选中小类显示 mixed 半选；勾选时弹层保持打开，底部显示已选数量与「完成」按钮，遮罩/外部/Esc 也能关闭并还焦点；搜索、分类折叠、未分组兜底保留；`ListboxPopover` / `PickerPopover` 支持 dialog 语义；星数仍单选；`aria-checked` 为 true / false / mixed，可访问名称区分「勾选分类 X」/「勾选学科 Y」/「全部学科」。两套 `PracticeFilterBar` 改传 `filter.subjects`；学科管理页、数据库/备份格式未改。
  - 测试与文档：新增 `src/app/subjectSelection.test.ts`（12 例）；更新 `practiceFilter`、`startPractice`、`storeSubjectGroups` 与两套 `PracticeFilterBar` / `LibraryPage` 测试并补多选、大类/小类/半选、折叠/搜索、重置/开轮回归。
  - 文档：README（出题筛选 / 学科管理 / 验证状态 / 测试覆盖 / 路线图）、CHANGELOG（v0.4.4 — 2026-12-27）、DECISIONS（D21 versionCode=7、D26）、STATE（本节）。
- **验证结果**（2026-12-27）：
  - 本地真实路径含空格（`D:\deepseek harness\...`）会使 Vite 5 对 `vitest.setup.ts` 路径解析失败；测试/构建在仓库外无空格副本 `C:\Temp\cuojian-v044` 执行（robocopy 同步工作树 + `node_modules` 目录联接，不改仓库配置；提交/文档仍在原仓库）。
  - `npm run typecheck` exit 0。
  - `npm test` **34 个文件 / 361 例全部通过**（v0.4.3 基线 33 文件 / 357 例；本次改写旧单选用例并新增多选回归，净增 4 例）。
  - `npm run build` 成功（vite v5.4.21，160 modules transformed；最终 web bundle `dist/assets/index-BQC4Hllw.js` 含 `0.4.4` 与「勾选分类」）。`npm run desktop:build` 成功：`CuoJian-0.4.4-Setup.exe` 105,254,320 B，SHA-256 `35E86D214D02F23A035E20CAFE015C7D9A8DACCCA595EA17B5FC0D7D0C8E5BE2`；安装程序与 `win-unpacked/错笺.exe` 的 FileVersion / ProductVersion 均为 `0.4.4`；安装包未签名，本轮未重复做静默安装/启动测试（SmartScreen 提示未知发布者）。
  - Android 离线 Gradle 构建成功：`cuojian-0.4.4.apk` 3,962,374 B，SHA-256 `D93DE33F5D0FB4EF3130275166096C80C24203F521977846B6EAA62EAD86CB1F`；`aapt2`：`com.cuojian.app`、versionCode 7 / versionName 0.4.4、无 INTERNET 权限（仅有 DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION）；`apksigner` 证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（自 v0.2.0 起同一张）；APK 内 `assets/public/assets/index-h6E7EHz6.js` 含 `0.4.4` /「已选」/「勾选分类」。
  - **真实浏览器验收（Puppeteer-core + Edge headless，仓库外 `.tmp/qa-v044/run-qa.cjs`）通过**：**35/35 断言，0 失败 / 0 场景异常**；9 张截图（`paper-mobile-dark-01..04`、`classic-mobile-dark-01..03`、`monet/classic-desktop-light-01-grouped-mixed`）；53 次请求中 **0 外部请求**，**0 console error / 0 pageerror**。覆盖：纸笺 / 原生 390×844 深色移动端（16 个 checkbox = 全部学科 1 + 大类 3 + 小类 12；每个都有 22×22 圆形按钮、热区 ≥44px；默认全选；取消大类、单独勾小类、mixed 半选、全部恢复、搜索「商品」下点大类仍作用于完整 4 个小类、原生折叠状态下点大类仍切换整组）与 1280×900 浅色桌面（锚定气泡、遮罩 `none`、视口内）；多选「习思 3 科 + 数学 2 题」→ 命中 5 题 → 两套界面分别点「开始练习」都只进入所选学科作答页且进度为「已做 0 · 剩余 5」；无横向溢出；无原生 `<select>`。
  - **未验证**：Android WebView / 真机安装与覆盖升级、iOS Safari / Firefox / Electron 壳（仅 Edge 159 headless Chromium）；真实软键盘 / 中文 IME 遮罩、刘海 safe-area、屏幕阅读器实际朗读；超大数据量性能（本轮 15 道合成题 / 3 大类 12 学科）；备份导入导出的浏览器端到端往返（既有单测覆盖，本轮未在浏览器重测）；Windows 安装器实际安装/启动与代码签名。
- **版本与发布（v0.4.4）**：
  - Release：<https://github.com/Velestia-star/cuojian/releases/tag/v0.4.4>（2026-12-27 发布）；网页由 main 的 GitHub Pages 自动部署：<https://Velestia-star.github.io/cuojian/>。

    | 端 | 资产 | 字节数 | SHA-256 |
    | --- | --- | --- | --- |
    | Windows 10/11 x64 | `CuoJian-0.4.4-Setup.exe` | 105,254,320 | `35E86D214D02F23A035E20CAFE015C7D9A8DACCCA595EA17B5FC0D7D0C8E5BE2` |
    | Android | `cuojian-0.4.4.apk` | 3,962,374 | `D93DE33F5D0FB4EF3130275166096C80C24203F521977846B6EAA62EAD86CB1F` |

  - 本地构建产物在 `cuojian/release/`（被 `.gitignore` 忽略，不入库）：`CuoJian-0.4.4-Setup.exe`、`cuojian-0.4.4.apk`；Android 构建临时副本 `C:\Temp\cuojian-android-0.4.4`（构建后清理）；无空格验证副本 `C:\Temp\cuojian-v044`。
- **仓库状态**：版本 **v0.4.4**（`package.json` / `package-lock.json` = 0.4.4；`android/app/build.gradle` = versionCode 7 / versionName 0.4.4）；本轮改动已按 D25 自动 commit 并 push 到 `origin/main`。
- **自动推送与发版约定**（用户 2026-12-25 授权，详见 `README.md`「自动推送与发版约定」与 `docs/DECISIONS.md` D25）：每轮验证通过后全部改动一次性自动 commit + push 到 `origin/main`，并自动发版（默认 patch 递增、三端同版本、GitHub Release）；推送后核对 CI / Pages 与 Release 资产 SHA-256；不再逐次询问。
- **文档更新**：`README.md`、`CHANGELOG.md`（v0.4.4）、`docs/DECISIONS.md`（D21、D26）、`STATE.md`（本节）。

### 上一轮发布记录（v0.4.3：学科管理与筛选选择器，2026-12-25）

> 本节为 v0.4.3（2026-12-25）发布记录，保留作历史参考；现状以 v0.4.4 小节为准。

- **改了什么**：
  - 数据与业务：新增纯函数模块 `src/app/subjectGroups.ts`（归一化 / 解析 / 单学科单分类 / 前缀分组 / 展示模型，排序用默认 `.sort()`）；`SETTING_KEYS.subjectGroups`；store 新增 `subjectGroups` 状态与 5 个动作（先写库成功再改内存），`loadAll` / `applyLoaded` 读取，`init` 与 `importBackup` 恢复；备份把分类作为普通 setting 行自动随整库导入导出。critic 第 1 轮发现带首尾空白学科（如 `" 数学 "`）在管理页与筛选器口径不一致，fixer 已把学科标识统一为原始字符串精确匹配（仅判空 / 分类名 / `·` 前缀 trim），并补 `数学` 与 ` 数学 ` 双值回归测试。
  - 纸笺 UI：`ListboxPopover` / `SubjectPicker` / `StarPicker`（portal listbox、桌面气泡 / ≤620px 底部抽屉 + 遮罩、分组折叠 / 搜索 / 未分组、键盘与 ARIA），`PracticeFilterBar` 去掉原生 `<select>`，`MoreMenu` 加「学科管理」→ `/subjects`（菜单顺序：备份与恢复 / 学科管理 / 导出勾选题（N）/ 接收题目包），新增 `SubjectManagerPage`，`App.tsx` 加 `/subjects` 路由。
  - 原生 UI：`PickerPopover` / `SubjectPicker` / `StarPicker`（≤560px 底部抽屉、`.portalRoot` 作用域），classic `PracticeFilterBar` 去掉原生 `<select>`，classic `MoreMenu` 为 备份与恢复 / 学科管理 / 设置，新增 classic `SubjectManagerPage`，classic `App.tsx` 加 `/subjects` 路由。
  - 测试与文档：新增 9 个测试文件（136 例）+ 2 个已有测试文件补 6 例，共新增 142 例；更新 `README.md`、`CHANGELOG.md`（v0.4.3）、`docs/DECISIONS.md`（D24、D25）与本小节。
- **验证结果**（本轮实际执行，2026-12-25）：
  - 版本：`package.json` / `package-lock.json` = **0.4.3**；`android/app/build.gradle` = `versionCode 6` / `versionName "0.4.3"`；Windows 主程序与安装程序 `FileVersion` / `ProductVersion` = `0.4.3`；网页 bundle 与 APK 内 bundle 均含 `0.4.3` 与「学科管理」。
  - `npm run typecheck` exit 0。
  - `npm test` **33 个文件 / 357 个用例全部通过**（基线 24 文件 / 215 例；新增 9 个文件 136 例：`src/app/subjectGroups.test.ts` 46、`src/app/storeSubjectGroups.test.ts` 15、`src/features/backup/subjectGroupsBackup.test.ts` 9、纸笺 `src/components/PracticeFilterBar.test.tsx` 15、`src/pages/SubjectManagerPage.test.tsx` 10、原生 `src/classic/components/MoreMenu.test.tsx` 3、`src/classic/components/PracticeFilterBar.test.tsx` 23、`src/classic/pages/LibraryPage.test.tsx` 3、`src/classic/pages/SubjectManagerPage.test.tsx` 12；另 `src/components/MoreMenu.test.tsx` 补 1 例（共 6 例）、`src/pages/LibraryPage.test.tsx` 补 5 例（共 15 例））。`typecheck` / `npm test` / `npm run build` 均通过。
  - `npm run build` 成功（vite v5.4.21，159 modules transformed，exit 0）。
  - `npm run desktop:build` 成功：`release/CuoJian-0.4.3-Setup.exe`（105,262,824 B，SHA-256 `A189BF67B3A9E24F124C780E1ABF0BB8D01D203D989D4C1C58997FF30833FCA9`），`win-unpacked/错笺.exe` 与安装程序版本均为 `0.4.3`。本次尝试从工作区静默安装到 `C:\Temp\cuojian-043` 时被 Windows SmartScreen 未签名提示拦住并挂起（测试进程已终止，无安装/注册表残留），**安装器实际安装/启动本轮未验证**。
  - Android 离线 Gradle 构建成功：`release/cuojian-0.4.3.apk`（3,960,695 B，SHA-256 `CBF80B927E2C9E84B6AD09122DFF120EE45633F27375F57E9F87849C92503AEB`）；`aapt2 dump badging` → `com.cuojian.app`、versionCode 6 / versionName 0.4.3、无 INTERNET 权限（只有 DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION）；`apksigner` 证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（自 v0.2.0 起同一张）；APK 内 `assets/public/assets/index-Bjg2ryuH.js` 含 `0.4.3` 与「学科管理」。
  - **真实浏览器验收（独立 QA，Puppeteer-core + Edge headless，仓库外 `.tmp/qa/`）通过**：**179/179 断言通过，0 失败 / 0 场景异常**；25 张截图逐张目检非空白；69 次请求中 **0 外部请求**，**0 console error / 0 pageerror / 0 请求失败**（仅 10 条既有 `apple-mobile-web-app-capable` 弃用 warning）。
    - 纸笺移动端 390×844 深色：两框无原生 `<select>`、触发器 44px、无横向溢出；学科 / 星数底部抽屉贴底（纸笺学科抽屉 390×658 贴底、顶部圆角 22px、遮罩 z-index 190 / 面板 200）、选项 44px、可滚动且固定「全部学科」不滚走；搜索 / 选择 / 命中 / 重置 / 遮罩关闭 / 键盘 Esc 焦点返还通过；`⋯` 四项顺序与「学科管理」→ `/#/subjects` 通过；管理页新建 / 空名与重名错误 / 归组 / 重命名 / 按「·」前缀（仅未分组，已手动归组不覆盖；重复点击 0/0）/ 删除只解除归组 / 刷新后持久化（4 个分类）全部通过；20/20 道题的 `question.subject` 原值未变。
    - 原生移动端 390×844 深色：与纸笺共用分类；无原生 `<select>`；抽屉 / 遮罩 / 搜索 / 选择 / 命中数更新正常；`⋯` 三项顺序正确；管理页新建「经典新增」并归组「计算机基础」、空名错误提示、无溢出；切回纸笺后分类一致。
    - 桌面端 1280×900 浅色（纸笺 + 原生）与深色主题：选择器为锚定气泡（触发器下方 6px、宽 240、四边 ≥8px 且在视口内；遮罩 `display:none`）；键盘 ArrowDown/Enter、Escape 焦点返还、点击外部关闭通过；深色下原生 portal 继承 `.classicRoot` 深色变量（面板 rgb(26,28,32) / 文字 rgb(232,233,236)，对比度 ≥14）；两套界面浅色 / 深色均可读。
  - **未验证**：Android WebView / 真机安装与覆盖升级、iOS Safari / Firefox / Electron 壳（仅 Edge 159 headless Chromium）；Windows 安装包代码签名（SmartScreen 仍提示未知发布者）与本轮静默安装/启动；真实软键盘 / 中文 IME 遮罩、刘海 safe-area、屏幕阅读器实际朗读；超大数据量性能（本轮 20 道合成题 / 15 个学科）；备份导出导入的浏览器端到端往返（仅单测覆盖；浏览器只验证了 IndexedDB JSON 合法与 reload 持久化）；其他临界断点 / 平板 / 横屏。
- **版本与发布（v0.4.3）**：
  - Release：<https://github.com/Velestia-star/cuojian/releases/tag/v0.4.3>（latest，2026-12-25 发布）；网页由 main 的 GitHub Pages 自动部署：<https://Velestia-star.github.io/cuojian/>。

    | 端 | 资产 | 字节数 | SHA-256 |
    | --- | --- | --- | --- |
    | Windows 10/11 x64 | `CuoJian-0.4.3-Setup.exe` | 105,262,824 | `A189BF67B3A9E24F124C780E1ABF0BB8D01D203D989D4C1C58997FF30833FCA9` |
    | Android | `cuojian-0.4.3.apk` | 3,960,695 | `CBF80B927E2C9E84B6AD09122DFF120EE45633F27375F57E9F87849C92503AEB` |

  - 本地构建产物在 `cuojian/release/`（被 `.gitignore` 忽略，不入库）：`CuoJian-0.4.3-Setup.exe`、`cuojian-0.4.3.apk`、`win-unpacked/`；Android 构建临时副本在 `C:\Temp\cuojian-android-0.4.3`。
- **仓库状态**：版本 **v0.4.3**；本轮全部改动已按用户 2026-12-25 新约定自动 commit 并 push 到 `origin/main`。
- **自动推送与发版约定**（用户 2026-12-25 授权，详见 `README.md`「自动推送与发版约定」与 `docs/DECISIONS.md` D25）：每轮改完并验证通过（typecheck / test / build，UI 改动加 Puppeteer + Edge 实测）后，**全部改动（代码、测试、文档）一次性自动 commit + push 到 `origin/main`，并自动发版**（默认 patch 递增、三端同版本、GitHub Release）；推送后核对 CI / Pages 与 Release 资产 SHA-256；不再逐次询问，发版也不再等逐次确认。
- **文档更新**：`README.md`、`CHANGELOG.md`（v0.4.3）、`docs/DECISIONS.md`（D24、D25）、`STATE.md`（本节）。

## 1. 目标 / 验收

- 产品：**错笺 CuoJian**（<https://github.com/Velestia-star/cuojian>，公开，MIT）——本地优先、无账号、不联网的错题记录 + 刷题复习 App；技术栈 React + Vite + TypeScript + Dexie。硬约束是 README 的规则 **R1–R16** 与不变量 **I1–I6**（单测锁定），其中 **R14 零网络**（Android 不申请 INTERNET 权限、「检查更新」只开外链）与 **R9/I5 星数不参与调度** 最容易被违反。
- 本对话的目标与验收：
  - **v0.4.1**：修「接收题目包选完文件没反应」；把 Android 从 v0.3.0 同步到 v0.4.1（纸笺界面、设置中心、互传修复、陶土印章图标，同一签名证书可覆盖安装、题库保留）。
  - **v0.4.2**：答错后**不再自动跳题**——删掉 900ms 定时器，反馈面板停在「正确答案 / 你的作答 / 解析」，用户点「下一题」才继续；答对仍是「保留在错题集 / 划去这题」；不改调度、计星、重排。
  - **三端同版本发布**：v0.4.2 的网页 / Windows / Android 都从同一份代码构建、发到同一个 GitHub Release，并逐个核对资产 SHA-256 与版本号。
  - 文档同步：README（规则表 R5 行、流程图、练习说明）、CHANGELOG（v0.4.2 / v0.4.1）、`docs/DECISIONS.md`（D12、D20–D23）。
- 验收结果（当时真实执行的结果；交接时未重跑）：
  - `npm run typecheck` exit 0；`npm test` **24 个文件 / 215 个用例全部通过**（含新增 `src/pages/PracticePage.test.tsx` 4 例）；`npm run build` 通过。
  - 浏览器实测（Puppeteer + Edge，预览 `dist`）：答错后等 **3 秒**仍是同一题、反馈面板可见；点「下一题」才切题且反馈清空；答对仍是保留/划去；解析有则显示、无则不显示、保留换行；移动端 390×844 无横向溢出、按钮高 44px。
  - Windows 安装包实测：从 `C:\Temp` 静默安装 `/S /D=...` 退出码 0、22 个文件、桌面快捷方式与 HKCU 卸载项正确；安装后的应用启动，设置页显示 `v0.4.2`；卸载后安装目录 / 快捷方式 / 注册表清理干净。
  - Android（静态校验）：`aapt2 dump badging` → `com.cuojian.app`、versionCode 5 / versionName 0.4.2、无 INTERNET 权限；`apksigner verify` 证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（与 v0.2.0 起同一张）；解包确认 bundle `index-BYJWzYN1.js` 含「已排回队尾」「下一题」、不含「马上出下一题」，图标资源已换。
  - GitHub Release v0.4.2 资产经 API 回查：size 与 digest 与本地 SHA-256 一致（见下表）；CI 与 Deploy to GitHub Pages 对 `bdf7a81` 均 `success`。
  - ❌ **未验收**：Android 真机安装 / 覆盖升级 / 系统文件选择器（本机没有 adb 设备或模拟器）。

## 2. 现状

### 仓库与提交

- 唯一在维护的工作副本：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`；远端 `origin = https://github.com/Velestia-star/cuojian.git`，分支 `main`。
- **代码最后提交**：`bdf7a81` `feat(practice): 答错后不再自动跳题，点「下一题」才继续；反馈面板显示解析（v0.4.2）`，已推送；CI / Pages 在它上面均成功。
- 本对话更早的两个提交（均已推送）：`83ef88d` `chore(android): 同步 v0.4.1 APK（纸笺界面 / 设置中心 / 互传修复 / 印章图标）`；`9106574` `fix(transfer): 接收题目包选完文件没反应（文件选择框被菜单卸载）`。
- 文档提交：`a576e4c`（lead 的 STATE 段 + D13–D16，**未推送**）；`a576e4c` 之后还有一个本次交接的文档提交（`git log -1` 可见，含上一位同事的 STATE 段 + D17–D19 与本段的 STATE + D20–D23，**未推送**）。**`origin/main` 仍停在 `bdf7a81`**，本地 `main` 比远端多 2 个纯文档提交；推不推、何时推由下一次对话或用户决定。
- 旧副本 `D:\错笺cuojian`：停在 `caf4079`（v0.4.0 时期），**不是权威**，不要在上面开发。
- 交接时工作区：上述文档提交后应只剩无改动的干净工作区（`npx cap sync` 造成的两个 gradle 文件行尾噪声已还原）。

### 版本与发布（最新 `v0.4.2`）

- 版本号：`package.json` / `package-lock.json` = `0.4.2`；`android/app/build.gradle` = `versionCode 5` / `versionName "0.4.2"`；桌面 exe FileVersion `0.4.2`；网页设置页显示 `v0.4.2`。
- Release：<https://github.com/Velestia-star/cuojian/releases/tag/v0.4.2>（latest，2026-12-19 发布）

| 端 | 资产 | 字节数 | SHA-256 |
| --- | --- | --- | --- |
| Windows 10/11 x64 | `CuoJian-0.4.2-Setup.exe` | 105,245,540 | `1A692F656C99967766E61045AB8F08B59F8B46F48DDA7A4032DB41E229C87B8C` |
| Android | `cuojian-0.4.2.apk` | 3,942,336 | `9447F254FD980B997BE4EDCF940384CB6E39F8C340029123BF0E2A22C2F22F2C` |
| 网页 | GitHub Pages 自动部署（`main` 的 `bdf7a81`） | — | <https://Velestia-star.github.io/cuojian/> |

- 上一版 `v0.4.1`（<https://github.com/Velestia-star/cuojian/releases/tag/v0.4.1>）：`CuoJian-0.4.1-Setup.exe` 105,236,687 B / SHA-256 `49808C1FE9E8D2C43CC7BCA829648A62D1C25BFB2B4760B73F24F2BFEFA0CAEB`；`cuojian-0.4.1.apk` 3,942,315 B / SHA-256 `93F64196B1448A1832695A1F3C0E33B8DA89EFE80E6F132C9CF5179DC5ABA28A`（APK 是后来补传的）。
- v0.4.0 及更早的 Android APK 历史见各 Release；v0.4.0 只有 Windows 安装包与网页（Android 当时漏同步）。
- 本地构建产物在 `cuojian/release/`（被 `.gitignore` 忽略，不入库）：`CuoJian-0.4.2-Setup.exe`、`cuojian-0.4.2.apk`、`win-unpacked/` 等。

### 功能面（当前代码）

- **双界面**：默认纸笺（`monet`：暖纸 / 墨色 / 陶土 + 玻璃 + AmbientCanvas），`src/classic/` 是原生界面冻结快照，可在设置 → 外观切换（存储键 `cuojian:ui`）。两套界面共用 store / Repository。**v0.4.2 的改动两套都改了**。
- **练习（v0.4.2）**：答错 → 星数 +1、按冷却 + 尾部窗口重排回队尾 → **停在反馈面板**，显示正确答案、你的作答、解析（`question.explanation`，有才显示，`white-space: pre-wrap` 保留换行）→ 底部「下一题」主按钮 + 提示「已排回队尾，看完解析再继续」→ 点了才 `nextQuestion()`。已删除：900ms `setTimeout`、「马上出下一题」文字、倒计时条、`.timer/.countdown` 样式。答对 → 「保留在错题集 / 划去这题」不变，解析也显示。单选点选即判、多选 / 填空提交答案、进度「已做 X · 剩余 Y」、50 题上限等均不变。
- **互传（v0.3.0 并入纸笺界面）**：题库卡片带勾选框 / 已勾选计数 / 全选 / 清除；`⋯` 菜单三项：备份与恢复 / 导出勾选题（N）/ 接收题目包。v0.4.1 修复：隐藏 `<input type="file">` 从 `{open ? … : null}` 分支移出、常驻组件树，选完文件能正常合并去重并提示新增 / 跳过数量。协议与去重语义见 D14。**classic 原生界面没有互传入口**（只在默认界面）。
- **设置中心**：齿轮 → `/#/settings`（外观 / 数据概况 / 关于）；界面风格切换在设置；三态主题 `light | dark | auto`（全局 store + `matchMedia`）；版本 / 构建时间来自构建期注入 `__APP_VERSION__` / `__APP_BUILD_TIME__`；「检查更新」只开 GitHub 发布页，不发任何请求（D9 / D10 / R14）。
- **Windows 桌面版**：Electron 45 + `app://cuojian` 自定义协议；`npm run desktop:build` 一条龙（build → electron-builder `--win dir` → makensis）输出 `release/CuoJian-<version>-Setup.exe`；按用户安装到 `%LOCALAPPDATA%\Programs\错笺`，HKCU 卸载项，卸载保留 `%APPDATA%\CuoJian` 题库；安装器是极简单页（无标题栏，D19）。安装包**未签名**（SmartScreen 提示未知发布者）。
- **Android**：Capacitor 6 壳，`com.cuojian.app`，web 资产由 `npx cap sync android` 拷入；无 INTERNET 权限；签名 keystore 与密码在仓库外 `D:\CuoJianAndroid\keys\`（`README.txt`）；启动图标已换成陶土印章（legacy + 圆形 + 自适应前景 / 背景，D23）。APK 与网页用同一份 `dist`，不是另一套代码。
- **测试基线**：34 文件 / 361 例（v0.4.4；v0.4.3 为 33 / 357，v0.4.2 发布基线为 24 文件 / 215 例）。

## 3. 下一步

- **当前没有已批准的新功能或 bug 待办**；交接后等用户下一条需求，不要自行开工。新功能 / 修复的惯例流程：
  1. 读 `STATE.md`（本段）/ `docs/DECISIONS.md` / `README.md`（规则表 R1–R16、I1–I6）/ `CHANGELOG.md`，必要时 `docs/WINDOWS-DESKTOP.md`。
  2. `git status` / `git log --oneline -5` 确认工作区与远端；`npm run typecheck`、`npm test`（当前基线 34 文件 / 361 例全绿，以本文件顶部为准）建立基线。
  3. 改行为必须同时看 `src/`（纸笺）与 `src/classic/`（原生）两套页面 / 组件；加回归测试；更新 README 规则说明 / CHANGELOG / DECISIONS（有决策时）。
  4. 验证通过后按用户 2026-12-25 授权：**全部改动一次性自动 commit + push 到 `origin/main`，并自动发版**（默认 patch 递增；`package.json` / `package-lock.json` + Android `versionCode` / `versionName` 同升；`npm run desktop:build` 与 Android 构建；三端同版本发同一个 GitHub Release）；推送后核对 CI / Pages 与 Release 资产 SHA-256（失败则修复后重推或重发）。
- 遗留但**未获批准**的候选事项（用户没点名就不做）：
  - Android 真机实测（安装、覆盖升级、接收题目包、图标）；Windows 代码签名（买证书后按 `docs/WINDOWS-DESKTOP.md` 第 9 节）。
  - `docs/WINDOWS-DESKTOP.md` §12 的验证记录还是 v0.4.0 / v0.4.1 的历史 SHA，未回填 v0.4.2。
  - `tools/make-icons.py` / `docs/app-icon.jpg` / `docs/icon-512.png` 仍是旧手账图标源，重跑脚本会把旧图写回（Web/PWA/Windows/Android 当前用的都是印章图，见 D18 / D23）。
  - `D:\错笺cuojian` 旧副本落后，需要对齐或废弃。
  - lead 交接里列的 P1 候选（键盘流、录题提效、题库搜索 / 排序、互传内容指纹去重、E2E 进 CI 等）仍是候选，未排期。

## 4. 关键文件 / 命令

根目录：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（Node 不在 PATH 时用 `D:\node.js`，先 `$env:Path="D:\node.js;"+$env:Path`）。

```
本对话改动 / 相关
  src/pages/PracticePage.tsx、src/pages/PracticePage.test.tsx（新，4 例）
  src/components/AnswerFeedback.tsx、src/components/AnswerFeedback.module.css
  src/classic/pages/PracticePage.tsx、src/classic/components/AnswerFeedback.tsx、src/classic/components/AnswerFeedback.module.css
  src/components/MoreMenu.tsx、src/components/MoreMenu.test.tsx（v0.4.1 修复 + 5 例）
  src/app/store.ts（advanceView / nextQuestion / chooseKeep：只读参考，v0.4.2 未改调度）
  src/features/practice/engine.ts（MAX_PER_ROUND=50、progressOf、finishIfNeeded）
  android/app/build.gradle（versionCode / versionName）、android/app/src/main/res/mipmap-*/ic_launcher*.png（印章图标）
  README.md（R5 行 + 流程图 + 练习说明）、CHANGELOG.md（v0.4.2 / v0.4.1）、docs/DECISIONS.md（D12、D20–D23）
  docs/WINDOWS-DESKTOP.md、electron/main.cjs、electron-builder.yml、installer/cuojian.nsi、scripts/build-desktop.mjs
  package.json、package-lock.json、vite.config.ts
  交接：STATE.md（本文件）
```

```powershell
cd C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian
$env:Path = "D:\node.js;" + $env:Path
npm run dev            # 或 npm run preview -- --host 127.0.0.1 --port 5201（配合 Puppeteer）
npm run typecheck
npm test
npm run build
npx vitest run src/pages/PracticePage.test.tsx --reporter=verbose   # 单跑练习页 4 例

# Windows 安装包（先清 ELECTRON_RUN_AS_NODE，见「坑」）
Remove-Item Env:ELECTRON_RUN_AS_NODE -ErrorAction SilentlyContinue
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run desktop:build   # → release/CuoJian-<ver>-Setup.exe；本次日志 .tmp\desktop-build-042.log

# Android（本机流程，详见 D23 与「坑」）
npx cap sync android
# robocopy android → C:\Temp\cuojian-android-<ver>；建 C:\Temp\node_modules junction 指向仓库 node_modules
# 在副本目录执行（环境变量 JAVA_HOME / ANDROID_HOME / ANDROID_SDK_ROOT / CUOJIAN_KEYSTORE* 见 keys\README.txt）：
D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain

# 发布（本地脚本，仓库外 .tmp\release-upload-042-setup.cjs / -apk.cjs；由 make-upload-042.py 生成）
node --use-system-ca C:\Users\23216\Documents\deepseek-harness\项目开发\.tmp\release-upload-042-setup.cjs
node --use-system-ca C:\Users\23216\Documents\deepseek-harness\项目开发\.tmp\release-upload-042-apk.cjs
```

- 验证脚本（都在仓库外 `项目开发\.tmp\`，Puppeteer 在 `.tmp\pptr\node_modules\puppeteer-core`，Edge 在 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`）：`verify-manual-next.cjs`（答错停留 / 桌面截图）、`verify-manual-next2.cjs`（点下一题 → 答对 → 保留）、`verify-manual-next-mobile.cjs`（390 宽移动端）、`verify-desktop-version-042.cjs`（安装后应用设置页版本号）。
- 截图（仓库外 `项目开发\shots\`）：`manual-next-desktop.png`、`manual-next-mobile.png`、`manual-next-correct.png`。
- 发布说明草稿：`.tmp\release-notes-v0.4.2.md`、`.tmp\release-notes-v0.4.1.md`。
- APK 校验：`D:\CuoJianAndroid\sdk\build-tools\34.0.0\aapt2.exe dump badging <apk>`、同目录 `apksigner.bat verify --print-certs <apk>`；证书 SHA-256 应为 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`。

## 5. 坑与已否决

**网络 / GitHub**
- `github.com` 的 DNS 常返回坏 IP，git 超时 / 重置 → **push / fetch 加钉 IP**：`git -c http.curloptResolve=github.com:443:140.82.112.3 push origin main`（本次实测 140.82.112.3 可用；`ls-remote` 同理）。`api.github.com`、`uploads.github.com` 正常。
- Node 访问 GitHub API 报 `unable to verify the first certificate` → 加 `node --use-system-ca`（本次上传即如此解决）；PowerShell `Invoke-RestMethod` 正常。
- 发布 token 从 `git credential fill` 临时取，不写进仓库、不写进文档 / 日志；上传完用 API 回查资产 `size` / `digest`（Release 刚 PATCH 完可能有几秒缓存，稍等再查）。
- git 命令 stderr 的中文警告（LF→CRLF、`To https://...`）在 PowerShell 5 会显示成 NativeCommandError，不代表失败，看 `exit=0` 与输出末行。

**Electron / NSIS / 安装包**
- DSH 环境带 `ELECTRON_RUN_AS_NODE=1`，会让 electron.exe 变纯 Node；跑 electron / 构建前先 `Remove-Item Env:ELECTRON_RUN_AS_NODE`。
- 首次装 electron 用镜像 `ELECTRON_MIRROR=https://npmmirror.com/mirrors/electron/`、`ELECTRON_BUILDER_BINARIES_MIRROR=https://npmmirror.com/mirrors/electron-builder-binaries/`；electron-builder 自带 nsis 目标在本机会 `exit 2`，不要用，继续走自写 `installer/cuojian.nsi`。
- 工作区是低完整性（Low Mandatory Level）目录：直接在工作区运行任何 NSIS 安装包会报 `NSIS Error / Error writing temporary file`。测安装包先复制到 `C:\Temp`（如 `C:\Temp\cj-042-setup.exe`），用 .NET `ProcessStartInfo` 静默装：`Arguments="/S /D=C:\Temp\cuojian-042"`（`/D=` 放最后、路径不带引号）；再用 `C:\Temp\cuojian-042\Uninstall 错笺.exe /S` 卸载并清理。用户正常安装不受影响。
- NSIS LZMA 压 ~330MB 载荷要数分钟（本次约 4 分钟，视机器可到 5–30 分钟；makensis 内存 700MB+，setup.exe 先 0 字节再增长）；`desktop:build` 里已含 `npm run build`（会按 `package.json` 重新注入版本号），不要另跑半套。
- `release/`、`installer/generated-*.nsh`、`tools/nsis/`、`dist/` 都是忽略产物；`release/win-unpacked/` 留着也无所谓，但别 `git add -f`。

**Android**
- 仓库路径含中文，AGP 拒绝 → 构建前把 `android/`（排除 `build`、`.gradle`）robocopy 到 ASCII 路径 `C:\Temp\cuojian-android-<ver>`；`capacitor.settings.gradle` 引用 `../node_modules/@capacitor/android/capacitor`，所以要在 `C:\Temp` 建目录联接 `New-Item -ItemType Junction -Path C:\Temp\node_modules -Target <仓库>\node_modules`；测完 `cmd /c rmdir C:\Temp\node_modules`（只删联接，别用 `Remove-Item -Recurse` 误删真 node_modules），再删临时目录。**不要**在 `C:\Temp` 已有真实同名 `node_modules` 时建联接。
- `gradlew.bat` 会联网下 gradle 且 TLS 失败 → 直接用 `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat ... --offline --console=plain`；`JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME` / `ANDROID_SDK_ROOT=D:\CuoJianAndroid\sdk`、`PATH` 前置 `D:\CuoJianAndroid\jdk\bin;D:\node.js;`。
- 签名用环境变量 `CUOJIAN_KEYSTORE`（`D:\CuoJianAndroid\keys\cuojian-release.keystore`）、`CUOJIAN_KEYSTORE_PASSWORD`、`CUOJIAN_KEY_ALIAS=cuojian`、`CUOJIAN_KEY_PASSWORD`（值只存在 `keys\README.txt`，**绝不入库 / 写进 STATE / 提示词**）；没有这些变量会出未签名包，无法覆盖安装。
- `npx cap sync android` 会重写 `android/app/capacitor.build.gradle`、`android/capacitor.settings.gradle`（本机表现为纯行尾 / 空白 diff，`git diff --ignore-all-space --stat` 为空）→ 不要提交，`git checkout --` 还原即可（本次交接前已还原）。`npx cap` 前确认 `node_modules/@capacitor/cli` 存在（本次会话前执行过 `npm install`）。
- 升级必须同一张 keystore + `versionCode` 严格递增（v0.2.0=2、v0.3.0=3、v0.4.1=4、v0.4.2=5）。

**测试 / Puppeteer**
- `page.setViewport({isMobile:true})` 在页面运行中切换会触发重载 → 移动端测试一开始就用移动视口新建 page。
- 无用户手势的 `element.click()` 可能被 Chromium 拦截文件选择 / 下载 → 用 `page.mouse.click(x, y)`。
- jsdom 组件测试需补 `URL.createObjectURL`、`File.prototype.text` 桩；`MoreMenu` 的 `<input type=file>` 必须常驻（v0.4.1 的教训，见 D22）。
- PracticePage 测试里「你的作答 A」与选项字母 A 重名，用 `getByText('你的作答').closest('p')` 定位。

**别踩的产品 / 发布规则**
- 改练习页行为时 **纸笺 `src/` 与原生 `src/classic/` 两套都要改 / 测**；classic 是快照但跟随全部功能修复。
- 答错不自动跳题只改了视图层；`applyWrong` / `reinsert` / 星数一律未动（R9/I5）。答对后的二选一、单选点选即判、50 题上限均不变。
- 每次发版三端同版本：只发网页 / Windows 漏 Android 已经发生过一次（v0.4.0 → v0.4.1 补传）；Release 说明固定放三端表格与 SHA-256。
- 不要提交真实题库 / 备份 / keystore / token；`.gitignore` 有根锚定 `/backup/`（别改成非锚定，否则吞掉 `src/features/backup/`）。
- **已否决**：Tauri（本机无 MSVC 生成工具）；自写 WebView2 壳；electron-builder 自带 NSIS 目标；`file://` 渲染层；后台 fetch 查更新（破 R14）；卸载删题库（`deleteAppDataOnUninstall` 保持 false）；答错自动前进 / 倒计时条（v0.4.2 起改为自主点「下一题」，D12）；为「答错停住」改调度 / 计星 / 重排；富文本安装器（改极简单页，D19）；数据线直连互传（D14）；未经用户同意引入 Playwright / Tailwind 等新依赖或移除 classic 界面。

## 6. 未决问题

1. **Android 真机未验收**：从未在真机 / 模拟器上安装过 v0.4.1、v0.4.2 APK；覆盖安装是否保留题库、系统文件选择器能否触发接收、印章图标在真机的裁切待用户实测确认。
2. **第 50 题答错会直接进结算**：`applyWrong → finishIfNeeded` 到上限即 finished，用户来不及在新反馈面板看解析——这是 v0.4.2 之前就有的行为，v0.4.2 没改；要不要改成先停留再结算，待用户决定。
3. **Windows 安装包未签名**：SmartScreen 提示未知发布者；代码签名证书 / 是否签名未定（有证书后见 `docs/WINDOWS-DESKTOP.md` 第 9 节）。
4. **文档与脚本的陈旧点**：`docs/WINDOWS-DESKTOP.md` §12 验证记录仍是 v0.4.0 / 0.4.1 的旧 SHA；`tools/make-icons.py` + `docs/app-icon.jpg` + `docs/icon-512.png` 仍是旧手账源，重跑会把旧图写回各端图标（Android 这次用 Pillow 从印章源单独生成，未改脚本）。
5. **旧副本 `D:\错笺cuojian`** 停在 `caf4079`，是否同步或废弃未定；以后以 `C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian` 为准。
6. **本地文档提交未推送**：`a576e4c` 与本次交接提交都在本地 `main`（领先 `origin/main` 2 个纯文档提交），是否 / 何时 push 未定。
7. 长期 / 低优先级：classic 双界面去留；E2E 未进 CI（验证靠 `.tmp` 手写脚本）；备份仍手动、导入仍整库替换；互传去重只按题目 id（跨设备手录同题不合并）；安装器无标题栏拖动 / 缩放与原生进度条显示（用户当时未要求补）。

---

# STATE.md —— 交接（本对话：纸笺 UI / Windows 桌面版 / 图标 / 安装器）

> **范围**：只记录本对话在 2026-12-09 ~ 2026-12-10 做的工作，对应提交 `c4b4f29`（v0.4.0：纸笺 UI、设置中心、图标、Electron 桌面版）和 `0a67ef3`（极简单页安装器）。这两个提交都已进入 `origin/main` 历史。
>
> 文件下方保留的 v0.1–v0.3 交接来自**另一个对话**，不是本对话产出；v0.4.1 / v0.4.2 及 Android 图标同步等后续改动也属于其他对话，本段不把它们算作本对话成果。
>
> 本次只更新文档，没有重跑测试 / 构建，没有安装或推送，也不代表批准新任务。

## 1. 目标 / 验收

- 产品：错笺 CuoJian，本地优先、无账号、不联网的错题记录 + 刷题复习 App；本对话不改动 v0.1–v0.3 的调度、判分与数据语义，仍受 README 的 R1–R16 / I1–I6 约束。
- 本对话完成的目标：
  - **双端 UI**：暖纸（`#f7f2e8`）/ 墨色（`#141413`）/ 陶土（`#d97757`）+ 类液态玻璃 + Monet 流动底色；暖纸视觉为默认界面，原界面作为快照保留，可在设置里切回。
  - **设置 / 主题**：顶栏新增齿轮设置入口，集中外观、数据概况、关于；主题为「浅色 / 深色 / 跟随系统」三态；版本号与构建时间在构建期从 `package.json` 注入；「检查更新」只打开 GitHub 发布页，不新增网络请求。
  - **Windows 桌面版**：Electron 容器 + `app://cuojian` 自定义协议；`npm run desktop:build` 产出安装包；按用户安装到 `%LOCALAPPDATA%\Programs\错笺`，生成开始菜单/桌面快捷方式与 HKCU 卸载项；卸载保留 `%APPDATA%\CuoJian` 题库数据。
  - **图标**：Web/PWA 与 Windows 的软件图标换成用户提供的陶土印章「笺」；旧手账图不再作为这些入口的图标。
  - **安装器**：按用户给的 B 站安装器截图改成极简单页，不写标题、说明等额外文字；最终版见 `installer/cuojian.nsi`。
- 验收 / 验证记录（截至本对话结束，之后没有重跑）：
  - `npm run typecheck`、`npm test`、`npm run build` 通过（会话记录为 167/167 例）。
  - `npm run desktop:build` 生成 `CuoJian-0.4.0-Setup.exe`，105,280,531 字节，SHA-256 `5B4CB4AFCA9A2C57978E60F5FCF05A235E0020B70D870400C6039394C6F65C21`。这个 0.4.0 产物后来已被其他对话的 0.4.2 构建替代，不属于本段交付。
  - 安装器实测：勾选 MIT 许可证 → 一键安装 → 进度 11% → 完成并退出；关闭按钮可退出；自定义安装弹出系统目录选择框；完整 payload 安装 22 个文件 / 310.7 MB；快捷方式与 HKCU 卸载项正确；静默安装 `/S /D=...` 与卸载通过。
  - 验证安装器必须从正常路径（如 `C:\Temp` 或 Downloads）启动；在工作区低完整性目录下会报 NSIS 临时文件写入错误（不是安装包逻辑错误）。

## 2. 现状

- **本对话两个提交**：
  - `c4b4f29` `feat: 纸笺双端界面 + 设置中心 + Windows 桌面安装包（v0.4.0）`：UI tokens/页面/组件、`AmbientCanvas`、`classic` 快照、`uiMode`、主题 store、设置中心、版本注入、Electron 主进程、初始自写 NSIS、Web/PWA/Windows 印章图标、文档。
  - `0a67ef3` `feat(installer): 极简单页安装器（暖纸 / B 站风格）`：安装器脚本与位图素材、payload 宏构建、文档与 CHANGELOG。
- **安装器最终状态**：800×400 无系统标题栏单页；左上「错笺」，右上最小化/关闭；中央印章 +「一键安装」；左下 MIT 许可证勾选；右下「自定义安装」；安装中在同一位置只显示居中的进度百分比；完成态只显示「完成」。没有任何额外说明文字。当前 `installer/cuojian.nsi` 即为此版本。
- **NSIS 实现要点**：可点击控件是静态位图 + `${NSD_OnClick}`；「完成」按钮在安装结束后动态创建；关闭/完成向主窗口发 `WM_CLOSE`；`Page instfiles` 只服务 `/S`；UI 与静默安装共用 `InstallAll`；`scripts/build-desktop.mjs` 按顶层 payload 条目生成分块宏。
- **UI 状态**：默认 `monet`；原界面快照在 `src/classic/`，样式收在 `.classicRoot`；存储键 `cuojian:ui`；首帧前写 `<html data-ui>` 并同步 `theme-color`；两套界面共用 store / Repository。设置页、三态主题、版本注入、更新链接均已完成。
- **图标状态**：`public/` 的 favicon / PWA 图标、`build/icon.ico`、`electron/assets/icon.ico`、`installer/assets/icon.bmp` 是陶土印章。
- **本对话留下的图标缺口**：`docs/app-icon.jpg` 与 `docs/icon-512.png` 仍是旧手账图，`tools/make-icons.py` 也仍从 `docs/app-icon.jpg` 生成；用该脚本重建图标会把旧图写回。本对话没有同步 Android 图标（后续 Android 同步属于其他对话）。
- **产物状态**：本对话结束时 release 里的 `CuoJian-0.4.0-Setup.exe` 是本地验证产物，`release/` 被 `.gitignore` 忽略；后续其他对话的 v0.4.1 / v0.4.2 构建不属于本段。

## 3. 下一步（本对话留下的）

1. **安装器可选打磨**：当前无标题栏不能拖动/缩放；原生进度条未显示，只有百分比。若要补顶部拖动区或可见进度条，先确认用户是否需要，再重编译并从 `C:\Temp` 重测；本轮停手不处理。
2. **图标源头统一**：把 `tools/make-icons.py`、`docs/app-icon.jpg`、`docs/icon-512.png` 与当前陶土印章对齐，或新增印章源图与生成脚本；否则后续重建图标会覆盖回旧图。Android 图标同步需另与后续负责人确认。
3. **签名与发布**：Windows 安装包未签名，未配置代码签名证书；`release/` 不入库。若要上传 GitHub Release，需另行上传安装包并附 SHA-256。
4. **双界面维护**：`classic` 是冻结快照，不是第二套业务逻辑；改共享 store / db / engine 时两套界面的测试都要跑。长期是否保留 classic 未决定。
5. **自动化**：本对话的 UI/安装器验证依赖 Vitest 与本机 Win32/Python 手工脚本；没有纳入 E2E（Playwright 尚未安装）。

## 4. 关键文件 / 命令

根目录：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`。

```
UI / 共享业务
  src/App.tsx、src/App.module.css、src/styles/global.css
  src/components/{AmbientCanvas,AppLayout,MoreMenu,OptionList,AnswerFeedback,Icons}.tsx(+css)
  src/pages/*（Library / NewQuestion / Practice / Summary / Backup / Settings）
  src/classic/*（原生界面快照；src/classic/classic.css 只作用于 .classicRoot）
  src/app/uiMode.tsx（+ uiMode.test.ts）、src/app/useTheme.ts（+ test）
  public/favicon*、public/icons/*、public/manifest.webmanifest、index.html

Windows 桌面 / 安装器
  electron/main.cjs、electron/assets/icon.ico、electron-builder.yml、build/icon.ico
  scripts/build-desktop.mjs
  installer/cuojian.nsi
  installer/assets/{bg,icon,btn-install,btn-done,chrome-min,chrome-close,custom}.bmp
  docs/WINDOWS-DESKTOP.md
  忽略产物：release/、installer/generated-config.nsh、installer/generated-payload.nsh
```

```powershell
cd C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian
npm run dev
npm run typecheck
npm test
npm run build
npm run desktop:build
```

- Node 不在 PATH 时，旧交接记录可用 `D:\node.js\npm.cmd`。
- `npm run desktop:build` 必须在 `cuojian` 根目录运行：先构建 dist，再 `electron-builder --win dir`，生成 `installer/generated-config.nsh` 与 `generated-payload.nsh`，最后调 `makensis`，输出 `release/CuoJian-<version>-Setup.exe`。
- 安装器截图在仓库外：`shots/installer-simple-{welcome,progress,done}.png`，另有 1000px 版 `installer-simple-welcome-1000.png`。
- 相关决策见 `docs/DECISIONS.md`：本对话的 D9–D11（设置/主题/Electron）与新增的 D17–D19（双界面、印章图标、极简安装器）。

## 5. 坑与已否决

- **UI**
  - 原生界面样式必须收在 `.classicRoot`，`classic.css` 要放在全局样式之后；否则暖纸 token / 玻璃规则会漏回原生界面。
  - `UiModeProvider` 必须在首帧前 `applyUiMode`，否则会先闪新版再切原生；`classic` 只在存储值精确匹配时进入，其余默认 `monet`；改存储键等于清空用户偏好。
  - 主题只保留一个全局 store（`useTheme` + `useSyncExternalStore`）；测试要显式还原偏好。
  - 检查更新不得加后台 fetch（R14 零网络）；只开 GitHub 发布页。
  - `vite.config.ts` 的 `watch.ignored` 忽略 `.tmpdir` / `*.tmp`，Windows 下不能删，否则文件监听会因 EBUSY 打停 dev server。
- **Windows 桌面版**
  - 渲染层 origin 必须是 `app://cuojian`（standard + secure）；不要切回 `file://`，否则 IndexedDB 不稳定。
  - 只用 electron-builder `--win dir`；不要用其自带 NSIS 目标（低完整性环境下提取卸载器会 `exit 2`）。安装包由仓库的 `installer/cuojian.nsi` 生成。
  - 按用户安装 + HKCU 卸载项，不弹 UAC；卸载只删安装目录/快捷方式/注册表，`%APPDATA%\CuoJian` 保留。
  - 安装器从低完整性工作区启动会报 `Error writing temporary file`；验证时把 setup 复制到 `C:\Temp` 或 Downloads 再运行。
  - NSIS 自定义页：`Quit` 在控件回调里会被页面框架吞掉 → 关闭/完成用 `SendMessage $HWNDPARENT ${WM_CLOSE} 0 0`；可点击控件用静态位图 + `${NSD_OnClick}`；「完成」动态创建；`Page instfiles` 只为 `/S` 保留；`InstallAll` 用 `$INSTALL_DONE` 防重。
  - 原生进度条在自绘页上未稳定显示，所以最终进度态只有百分比；不要以为它已经可见。
  - 测试安装器会写入默认安装目录/快捷方式/注册表；测完用卸载器清理，不要拿预览 payload 覆盖真实安装。
  - `release/` 与 `installer/generated-*.nsh` 是忽略产物，不进仓库；`npm run desktop:build` 必须在 `cuojian` 目录跑。
- **图标**
  - 当前 Web/PWA 与 Windows 图标是陶土印章；`tools/make-icons.py` 仍从旧手账图生成。重新运行前先统一源头。
- **已否决**
  - 富文本安装页（标题、说明、路径选项等）——用户明确否决，改为极简单页且不写额外文字。
  - 系统标题栏 / 传统 MUI2 多步向导弹窗作为最终安装器外观。
  - Tauri、Electron-builder 自带 NSIS 目标、`file://` 渲染层。
  - 去掉原生界面（用户明确要保留并切换）；后台版本检查 / 应用内网络请求（破 R14）。

## 6. 未决问题

1. 安装器无标题栏的拖动/缩放、可见进度条是否要做——本轮没有确认，保持现状。
2. `tools/make-icons.py`、`docs/app-icon.jpg`、`docs/icon-512.png` 与当前印章图不一致；谁来统一图标源头未定（Android 图标同步不属于本对话）。
3. Windows 安装包未签名；是否上传 GitHub Release、上传哪个版本（本对话的 0.4.0 产物已被后续 0.4.2 构建替代）未定。
4. classic 原生界面的长期命运未定：永久双界面维护，还是未来某个版本移除。
5. 桌面端/安装器没有进入 CI 或 E2E；当前只靠本机手工验证脚本，脚本路径与截图在仓库外（`.tmp/nsis-probe`、`shots/`）。

---

> 以下为另一个对话（v0.1–v0.3）的交接记录，原样保留；其开头所说「v0.4.x 是其他会话产出」是当时的范围划分，不是对本文件顶部本对话交接的否定。

# STATE.md —— 交接（lead，2026-12-25）

> **范围**：只记录 lead 在 2026-10-24 ~ 2026-12-09 这段对话里做的工作：
> v0.1.0 骨架 → v0.2.0 备份/筛选/Android APK → v0.3.0 题目互传，最后提交 `e3b65bb`（tag `v0.3.0`）。
> 仓库里之后出现的「纸笺界面 / 设置中心 / Windows 桌面安装版 / v0.4.x」是**其他会话**的产出，不在本文范围（见 docs/DECISIONS.md 的 D9–D12）。

---

## 1. 目标 / 验收

- 产品：**错笺 CuoJian** —— 本地优先、无账号、不联网的错题记录 + 刷题复习 App；用户一人开发（每天约 2 小时、前端经验有限），目标用户是备考的自己。
- 硬约束：用户规则 **R1–R16** + 不变量 **I1–I6**（原文见 README 规则表与 docs/DECISIONS.md；单测锁定）。技术栈不得擅自更换；不新增依赖；随机/时间注入；组件不直连数据库；core/ 纯函数必须有测试。
- 本对话验收：
  - **v0.1.0**：能录入（选择/填空）→ 整池打乱开轮 → 答错重排队尾 → 答对二选一 → 结算；队列持久化；纯函数全有测试（当时 97 例）。
  - **v0.2.0**：能备份/恢复且不丢历史；能只刷错题/按学科/按星数；手机可下载安装 APK。
  - **v0.3.0**：两台设备之间能把勾选的题搬过去并按题目 id 去重合并。
  - 全程：测试全绿（97 → 163 → 182 例）、`tsc --noEmit` 0 错、可构建、可部署 Pages、可发 APK。

---

## 2. 现状

- 仓库：<https://github.com/Velestia-star/cuojian>（公开，MIT）；线上 Demo：<https://Velestia-star.github.io/cuojian/>。
- 我这段对话的最终提交：**`e3b65bb`**（v0.3.0 题目互传，tree `eff3f0a`）；tag `v0.3.0` → `e3b65bb`；资产 `cuojian-0.3.0.apk`（3,718,844 字节）。上一版 v0.2.0 = `e0abfac`（资产 `cuojian-0.2.0.apk`）；v0.1.0 起于 `86da870`。
- 之后仓库由**其他会话**推进到 v0.4.2（远端 main `bdf7a81`，已有 Windows Setup.exe 与 APK 资产）——不在本文范围。
- **两份工作副本（坑，交接必读）**：
  - 当前最新：`C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`，HEAD `bdf7a81`（v0.4.2）。写作时它有 2 个未提交文件：`android/app/capacitor.build.gradle`、`android/capacitor.settings.gradle`（`cap sync` 生成的本机路径，不是逻辑改动，别顺手提交）。
  - 旧副本：`D:\错笺cuojian`，HEAD `caf4079`（v0.4.0 合并 v0.3.0 之后），落后远端 4 个提交（写作时只在里面 `git fetch` 过，工作区没动）。用户最早指定放 D 盘、`启动.cmd` 也在那里。**后续请先确认以哪份为准再动手。**
- 写作时回核当前工作副本（2026-12-25）：`tsc --noEmit` exit 0；`vitest run` 24 个文件 / 215 例全部通过（含其他会话新增的测试）。我交付 v0.3.0 当时代码面是 18 文件 / 182 例。

### 我这段对话留下的功能面

- **录入与判分**：choice（2–8 项）/ blank；R4 位置相关选项自动锁整题顺序；R3 Fisher–Yates 洗牌 + 字母现算；R2 按选项 id 判等、绝不存字母；R10 填空五步归一化 + 严格/宽松 + ignoreCase 独立；多选/单选。
- **队列调度**：模型 A（开轮整池打乱、重插冷却 + 尾部窗口、单轮 50 题上限、三种终点 + 进度）；R12 落库续刷；R15 划去 5 秒撤销、未选按「保留」恢复；R11 九张表、attempt 只追加；R16 revision/软删除字段。
- **备份与恢复（v0.2 P0-A）**：9 表 JSON 全量导出；CSV 题目级只读导出；导入 = 全量校验 → 二次确认 → 自动先导出当前库 → 单事务整表替换、失败回滚；超过 7 天备份提醒；`lastBackupAt` 只在真的下载成功后才落库。
- **出题筛选与作答体验（v0.2 P0-B）**：只看错题 / 学科 / 星数（不限、≥1、≥3、≥5），只影响开轮入池；进度文案「已做 X · 剩余 Y」；单选点选即判（多选/填空仍点提交）；触控目标 ≥44px；手机端筛选两列。
- **主题**：浅色 / 深色（首次跟随系统，`localStorage` 键 `cuojian:theme`），深色用 `--accent-ink` 修对比度。
- **题目互传（v0.3.0）**：题库勾选 + 全选/清除；`⋯` 菜单「导出勾选题（N）」「接收题目包」；导出 `cuojian-transfer-YYYYMMDD-HHmm.json`（kind `cuojian-transfer`、version 1、单次 ≤2000 题），只含题干/选项/填空可接受写法；导入按**题目 id** 去重合并（新题卡片 0 星；不复制 attempt；不动当前队列）；重复导入显示「新增 0，跳过 N」。
- **Android APK（v0.2.0 / v0.3.0）**：Capacitor 6；包名 `com.cuojian.app`，应用名「错笺」；versionCode 2 → 3 / versionName 0.2.0 → 0.3.0；图标与启动图由 `tools/make-icons.py` 从 `docs/app-icon.jpg` 生成；**不申请 INTERNET 权限**；签名 keystore 在仓库外。
- **Windows 双击启动器**：`启动.cmd`（ASCII 引导）→ `tools/dev.ps1`（找 Node、缺依赖自动 `npm install`、固定 `127.0.0.1:5173` strictPort 并打开浏览器、失败留窗）。
- **工程**：CI（typecheck + test + build）、GitHub Pages 自动部署（push main）；`.gitignore`/`.gitattributes` 防护；部分提交因 git TLS 不通经 GitHub API 推送后在本地重建同 SHA 对象对齐。

---

## 3. 下一步（我这边的待办 / 建议）

P1（v0.2 时明确推迟、我这边还没做）：
1. **键盘流**：数字键 1–8 选选项、Enter 提交、空格/→ 下一题（桌面端）。
2. **录入提效**：保存后留在页面继续录、保留学科；粘贴题干自动拆选项（`A.` / `A、` / `1.`）。
3. **列表**：搜索 + 学科筛选 + 按错次/星数排序；题干两行截断；低频操作收进图标菜单。
4. **结构（时间允许）**：拆 store（练习 / 题库 / 主题），Repository 加分页查询；组件 ≤150 行；错误边界 + 写库失败提示。
5. **测试**：补更多组件级用例；E2E（Playwright 尚未安装，装之前先征得同意）。
6. **互传增强**：按「题干 + 选项内容指纹」去重（现在仅按题目 id：两台设备各自手录的同一道题会被当成两道）；「全选错题」快捷按钮。
7. **Android 真机验证**：我本地没有连接设备，只验证了签名/包信息/资源与上传大小；安装、覆盖升级、文件选择框在真机上的表现待用户确认。
8. **数据安全**：备份仍是手动的（超 7 天提醒）；导入是整库替换不合并（合并走互传包）。

---

## 4. 关键文件 / 命令

我这段对话新增/负责（当前工作副本根目录下）：

```
src/core/{rng,shuffle,grade,scheduler,stars,positional}.ts（+ *.test.ts）
src/db/{db.ts,repository.ts,dexieRepository.ts,memoryRepository.ts,backupTypes.ts,transferTypes.ts}
src/features/practice/engine.ts
src/features/backup/{backup,download,importFlow,reminder}.ts（+ test）
src/features/transfer/transferPackage.ts（+ test）
src/app/{store.ts,deps.ts,useAppStore.ts,useTheme.ts,practiceFilter.ts,progressLabel.ts}（+ *.test.ts）
src/pages/{LibraryPage,NewQuestionPage,PracticePage,SummaryPage,BackupPage}.tsx（+ *.module.css）
src/components/{OptionList,AnswerArea,AnswerFeedback,ProgressBar,StarBadge,UndoToast,
  MoreMenu,BackupReminder,PracticeFilterBar,ChoiceOptionEditor,BlankEditor,AppLayout}.tsx（+ *.module.css）
启动.cmd；tools/dev.ps1；tools/make-icons.py；capacitor.config.ts；android/
.github/workflows/{ci,pages}.yml
docs/DECISIONS.md（D1–D8、D13–D16 是这段对话；D9–D12 是其他会话）
docs/app-icon.jpg；docs/icon-512.png；docs/screenshots/
README.md；CHANGELOG.md；LICENSE
```

命令（Node 不在 PATH：`D:\node.js\node.exe` / `D:\node.js\npm.cmd`）：

```powershell
cd C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian
D:\node.js\npm.cmd run dev          # 或双击 启动.cmd（127.0.0.1:5173）
D:\node.js\node.exe .\node_modules\typescript\bin\tsc --noEmit
D:\node.js\node.exe .\node_modules\vitest\vitest.mjs run
D:\node.js\npm.cmd run build
```

**APK 构建（我实际用的流程，本机）**：
- 工具链在仓库外：`D:\CuoJianAndroid\jdk`（JDK 17）、`D:\CuoJianAndroid\sdk`（platforms;android-34、build-tools;34.0.0、platform-tools）、`D:\CuoJianAndroid\gradle-dist`（Gradle 8.2.1，解压版）。
- 步骤：`npm run build` → `npx cap sync android` → `subst X: <仓库真实路径>` → 在 `X:\android` 下运行 `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat assembleRelease --console=plain`。
- 签名环境变量：`CUOJIAN_KEYSTORE=D:\CuoJianAndroid\keys\cuojian-release.keystore`、`CUOJIAN_KEYSTORE_PASSWORD` / `CUOJIAN_KEY_PASSWORD`（值在同目录 `README.txt`）、`CUOJIAN_KEY_ALIAS=cuojian`；`JAVA_HOME=D:\CuoJianAndroid\jdk`、`ANDROID_HOME=D:\CuoJianAndroid\sdk`。`android/app/build.gradle` 读这些变量，没有则出未签名包。
- 产物：`android/app/build/outputs/apk/release/app-release.apk`；复制到 `D:\CuoJianAndroid\artifacts\cuojian-<version>.apk`。
- 校验：`D:\CuoJianAndroid\sdk\build-tools\34.0.0\apksigner.bat verify --print-certs <apk>`、`aapt2.exe dump badging <apk>`；证书 SHA-256 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8`（v0.2/v0.3 同一把）。
- 发布：GitHub Release 正文**标题正下方**直接给 APK 下载链接（`https://github.com/Velestia-star/cuojian/releases/download/vX/cuojian-X.apk`），不放铺满宽度的大图；资产上传走 `uploads.github.com`（Node `https` + `family: 4`）。

---

## 5. 坑与已否决

**安全 / 发布**
- 签名 keystore 与密码**绝不能进仓库**（.gitignore 已含 `*.keystore *.jks *.p12 *.pem *.key`）。当前在 `D:\CuoJianAndroid\keys\cuojian-release.keystore` + `README.txt`（写有密码）。丢了就无法覆盖升级（只能卸载重装，题库会丢）。**交接后第一件事：把它备份到安全位置。**
- APK 升级必须同一 keystore、versionCode 单调递增（v0.2.0=2，v0.3.0=3）。
- Capacitor 模板的 AndroidManifest 默认带 `INTERNET` 权限；为 R14 已删除——每次 `cap sync` 后核对清单没被写回。
- Release 正文别放大图（用户明确嫌巨大影响美观）；标题下放直接 APK 链接即可。
- 不要提交真实题库/备份（.gitignore 已含 `/backup/`、`exports/`、`*.backup.json`）。注意必须写根锚定 `/backup/`，否则会吞掉 `src/features/backup/`（团队真实踩过）。

**构建环境（本机 Windows）**
- Gradle/AGP 拒绝非 ASCII 路径 → `subst X: D:\错笺cuojian` 后从 `X:\android` 构建，完事 `subst X: /D`。
- 直接 `gradlew.bat` 会因 Java 10s 超时下不动 Gradle（services.gradle.org 跳 GitHub）→ 已用 Node 下好 8.2.1 放 `D:\CuoJianAndroid\gradle-dist` 直接调用；`-Dorg.gradle...` 在 PowerShell 里会被 Gradle 当任务名 → 写进 `%USERPROFILE%\.gradle\gradle.properties`。
- `Invoke-WebRequest` 在本机下大文件被限速/卡住 → 用 Node 流式下载；JDK 走华为镜像、Gradle 走腾讯镜像、Android SDK 走 dl.google.com。
- git 直连 github.com 时好时坏（schannel 握手失败/连接超时），但 `api.github.com` 与 `uploads.github.com` 的 IPv4 直连可用（Node `family: 4`）。处理：API 上传 blobs → 建 tree → 建 commit → PATCH `refs/heads/main` → 建 tag object/ref → 建 Release → POST 资产。API 生成的 commit 与本地只差消息末尾换行：本地用 `git hash-object -t commit -w --stdin` 重建同 SHA 对象后 `update-ref` + `reset --hard` 对齐（v0.2.0、v0.3.0 都对齐过）；tag 同理。
- 启动器坑：npm 内部还会调 node → 脚本里把 node 目录加进 PATH；中文 `.cmd` 换行/编码在多台机器上易闪退 → 逻辑搬到 `tools/dev.ps1`（UTF-8 BOM），`.cmd` 只留 ASCII 引导，失败必须 `pause`/`Read-Host` 留窗。
- `.cmd` 换行：`core.autocrlf=true` 提交时会转 LF，GitHub ZIP 给的是仓库原始字节 → 别人双击闪退。修法：`.gitattributes` 里 `* text=auto` 放最前、`*.cmd -text` 放最后（git 后匹配优先），并确认仓库 blob 是 CRLF（`git cat-file -p HEAD:启动.cmd` 后查字节）。
- 开发服务器必须 `--host 127.0.0.1`：浏览器把 localhost 与 127.0.0.1 当两个源，IndexedDB 不互通；`strictPort` 防止悄悄换端口产生「空题库」。
- GitHub Pages：需在 Settings→Pages 选 GitHub Actions；`workflow_dispatch` 成功不会更新提交上的检查状态（要重跑 push 运行才变绿）；push 后以线上 `index-xxx.js` 哈希确认部署的是新版。

**产品 / 数据（我做的决定，别再走回头路）**
- 星数永不参与调度（R9/I5）；筛选只改开轮入池（`filterPool`），不碰 scheduler/engine。
- 备份导入 = 整库替换 + 事务回滚 + 导入前自动导出；CSV 只读不可导入；`lastBackupAt` 只在下载成功后写（`exportBackup` 只产出数据，调用方在 downloadText 后 `markBackupDone`）；导入时校验 activeRound 字段。
- **互传不做「手机数据线直连」**：普通 Android 不能当 USB 从设备；USB 网络共享要 INTERNET 权限违反 R14。已否决，改为文件包。
- 互传只带题目本身（不带星数/错题次数/作答历史，用户选的）；按题目 id 去重合并；不碰 attempt/session/当前队列。
- 单选「点选即判」仅对单选生效（`judgedRef` 防双击）；多选/填空保留提交按钮；不给答错加撤销（R5 不可逆 + attempt 只追加）。
- 备份用原生 Blob/URL/FileReader、不加依赖；没有引入 Tailwind、没有装 Playwright。

---

## 6. 未决问题

1. **以哪份副本为准**：`D:\错笺cuojian`（旧，caf4079）与 `C:\Users\23216\Documents\deepseek-harness\项目开发\cuojian`（当前，bdf7a81，含其他会话的 v0.4.x）已分叉。后续先统一（建议以当前工作副本为准，把 D 盘同步过去或反之）。注意工作区副本有 2 个未提交的 cap sync 生成文件。
2. **Android 真机验证**：我没连过设备，只做了静态/签名/包信息校验、无头 Edge 对网页版流程的验证（v0.2 备份事务+回滚在真实 IndexedDB 下验过；v0.3 互传靠 182 例单测）。安装、覆盖升级、文件选择框的真机表现待确认。
3. **互传去重只按 id**：两台设备各自手录的同一道题不会合并；要不要加「内容指纹去重」「全选错题」，待用户确认。
4. **作答页刷新会重新洗一次选项**（已提交答案不丢）；是否持久化渲染顺序未定。
5. **备份仍需手动**；导入整库替换不做合并（合并只走互传包）。
6. 其他会话后续改了 R5 的交互（D12：答错不再自动下一题，改点「下一题」）及其他界面/桌面版改动——以 DECISIONS.md 最新条目和当前代码为准，本文不覆盖它们。
