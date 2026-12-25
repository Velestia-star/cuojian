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
