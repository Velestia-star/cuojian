# 设计决策记录

这份文件记录「为什么这么做」，避免三个月后自己推翻自己。格式参考 ADR：背景 → 决定 → 代价。

## D1 出题用队列模型 A（流式队列），不用每次随机抽题

- **背景**：需求要求「答错的题排到后方」「刚答完的题不会立刻再出现」「退出要能接着刷」。每次随机抽题无法同时满足这三条，且不可测试。
- **决定**：开轮时整池 Fisher–Yates 打乱一次，`pending[0]` 永远是当前题；作答后按冷却 + 尾部窗口重插回队列。队列落库，重进接着刷。
- **代价**：A 模型没有天然终点，所以补了三条终止线：队列空、用户点「结束本轮」、单轮 50 题上限（R13）。
- **不选 B 模型**（轮次快照）：B 的「本轮每题最多一次」会让刚答错的题本轮见不到，和 R5 的直觉冲突。

## D2 选择题答案只存选项 id

- **背景**：洗牌后字母会变。若把答案存成 "B"，打乱即错乱；若存选项文本，选项文本重复时判错。
- **决定**：`option.isCorrect` 是唯一真相，判分用 `correctOptionIds` 集合；字母是渲染产物（`optionLetters`），任何地方都不持久化。
- **代价**：解析里不能写「选 A」，录入页的提示与 README 都要求写成结论。

## D3 星数永不参与调度

- **背景**：R9/I5 要求星数不影响出题顺序，避免「加权抽题」把调度调参搅成一锅粥。
- **决定**：`pickNext(pending)` 的签名里只有队列；`reinsert` 只看队列长度与配置。`stars` 只出现在展示层与 `card` 表。
- **验证**：`scheduler.test.ts` 用 fast-check 断言同种子下不同 stars 得到完全相同的队列。

## D4 随机与时间全部注入

- **背景**：调度是「随机 + 状态」叠加，不可复现就等于不可测。
- **决定**：`Rng` 由 mulberry32 提供，`now` 是 `() => number`；只有 `src/app/deps.ts` 这个组合根读 `Date.now()`。测试用固定种子 + 假时钟。
- **代价**：多一层依赖传递，但换来「bug 可复现」和属性测试的可能性。

## D5 判定规则版本化（graderVersion 写进 attempt）

- **背景**：填空归一化规则以后一定会调（尤其「宽松」边界），不能让历史结论被新规则追溯改写。
- **决定**：`attempt.graderVersion` 记录当时的规则版本；`GRADER_VERSION` 在 store 里集中维护，改规则先 +1 再改实现。
- **代价**：v0.1 没有「按旧规则重算」界面，只保证数据留存。

## D6 Repository 接口隔离存储

- **背景**：v0.1 用 Dexie（IndexedDB），未来 Capacitor 里要换 SQLite。
- **决定**：业务与组件只依赖 `Repository` 接口；Dexie 与内存两份实现共享同一套行类型与语义。组件禁止直接 `import dexie`。
- **代价**：多写一层转发；换来换存储时只改一个文件。

## D7 路由用 HashRouter + `base: './'`

- **背景**：GitHub Pages 是静态托管，`BrowserRouter` 刷新子路由会 404。v0.1 不想引入 Pages 的 404 回退配置。
- **决定**：HashRouter，构建 `base: './'`，产物丢进任意子路径都能跑。
- **代价**：URL 带 `#`，可接受。

## D8 备份走「整库替换 + 导入前自动导出」，不做条级合并（已实现）

- **背景**：浏览器清缓存 / 换设备 = 数据消失，这是本地优先产品的头号风险。v0.1 先把闭环跑通，v0.2 P0-A 补备份。
- **决定**：
  - 导出 JSON 全量 9 张表（`schemaVersion: 1` + `exportedAt` + `counts` + `tables`），外加一份题目级可读 CSV。
  - 导入 = **整表替换**：单事务里 `clear` → `bulkPut`，失败整体回滚；不做条级合并。
  - 导入前**自动下载当前库的 JSON**，这一步失败就取消导入——不能出现「覆盖了又没备份」。
  - CSV **只读，不可导入**：它是按题干/选项/答案拼给人看的扁平表，连 `isCorrect` 标记也丢了，更不用说 revision、attempt、card，
    拿它当恢复格式会静默丢历史。
  - 校验只写一份 `assertTablesIntegrity`，`parseBackup` 与 `replaceTables` 共用，避免「导入能过、写库炸」。
- **代价**：两台设备的题库没法合到一起；导入会覆盖，只能靠自动备份兜底。要合并得先做「条级 diff + 冲突策略」，v1 不做。

## D9 设置独立成页，版本号构建期注入，更新入口不联网

- **背景**：原来「备份」和「界面风格」都挤在顶栏 `⋯` 里，低频偏好和低频动作混在一起；「关于 / 版本」干脆没有。
  另外如果版本号在「关于页」手写一份，发版时几乎一定会忘改，用户看到的版本和实际包对不上。
- **决定**：
  - 顶栏 `⋯` 右边放独立的齿轮 → `/#/settings`，设置页分「外观 / 数据 / 关于」三块；`⋯` 只留动作（备份），偏好全进设置。
  - 界面风格切换从 `⋯` 移到设置；原生界面顶栏在 390px 已排满，改从 `⋯ → 设置` 进入，两套界面共用 `/settings`。
  - 版本号只在 `package.json` 维护，构建时 `define` 注入 `__APP_VERSION__`，构建时间注入 `__APP_BUILD_TIME__`；设置页只读这两个常量。
  - 「检查更新」= 打开 GitHub `releases/latest`，**不加任何 fetch**。R14 零网络是产品承诺（安卓包不申请 INTERNET），
    做一个后台版本接口就等于把它破掉了；把发布页交给浏览器，用户仍然能拿到新 APK。
- **代价**：应用不知道「是否有新版」，只能把用户送到发布页自己看；想做成页内提示，必须先改 R14。

## D10 主题是全局 store，不是每个 hook 一份 state

- **背景**：顶栏月亮按钮和设置页都要改主题。如果 `useTheme` 里各自 `useState`，会出现「设置页切了深色、顶栏图标还是月亮」。
- **决定**：主题偏好放进模块级 store（`preference` + 生效 `theme`），组件用 `useSyncExternalStore` 订阅；
  偏好扩成三态 `light | dark | auto`，`auto` 时监听 `matchMedia` 实时跟随系统；显式选择永远优先于系统。
- **代价**：引入一点模块级可变状态，测试里要显式还原（`setThemePreference('auto')`）；换来的是一份真相和可预测的联动。

## D11 桌面版用 Electron + 自写 NSIS，渲染层走 app:// 协议

- **背景**：要出「双击就有向导、能选目录、有快捷方式、能卸载、不依赖用户环境」的 Windows 安装包。
- **决定**：
  - 运行时用 Electron：自带 Chromium + Node，IndexedDB/CSS 行为与 Chrome 一致；Tauri 需要 Rust + MSVC（本机没有 MSVC 生成工具），自写 WebView2 壳还要额外维护 C# 层。100MB 的体积是为「零运行依赖」付的账。
  - 打包拆成两步：electron-builder 只负责 `--win dir`（运行时 + app.asar + exe 图标/版本），**安装包由仓库里的 `installer/cuojian.nsi` 生成**。
    electron-builder 26.18 自带的 nsis 目标要先运行安装器 stub 来提取卸载器，在非管理员/低完整性目录下会 `exit 2`；自己的 NSIS 脚本没有这个隐式步骤。
  - 渲染层用 `app://cuojian/` 自定义协议（standard + secure），而不是 `file://`：`file://` 是特殊源，IndexedDB 不稳定；自定义协议给了一个稳定 origin，升级/重装数据都还在。
  - 按用户安装（`%LOCALAPPDATA%\Programs\错笺`）+ HKCU 卸载项：不弹 UAC，普通用户双击即可；想全机安装按文档改两行。
  - 卸载只删安装目录/快捷方式/注册表项，`%APPDATA%\CuoJian`（题库）保留——错题本是用户数据，卸载程序不该替人做删除决定。
- **代价**：安装包 100MB；安装包本身未签名（有证书后见文档第 9 节补签）；升级沿用同一安装目录覆盖。

## D12 答错后停住，不自动跳下一题

- **背景**：旧行为是答错后 900ms 自动 `nextQuestion()`（原来的 R5）。实际用起来来不及看正确答案，更没时间看解析，用户明确要求改成自主前进。
- **决定**：
  - 删掉 PracticePage 里那个 `setTimeout(nextQuestion, 900)`（纸笺界面和原生界面都删）。
  - 答错时反馈面板底部放「下一题」按钮，只有点了才 `nextQuestion()`；同时给出「已排回队尾」的提示——队列已经按 R7/R8 重排好了，只是视图不再自己走。
  - 反馈面板增加「解析」一栏，显示 `question.explanation`（有才显示，保留换行）；答对时也显示。
  - 调度、计星、重排逻辑一律不动（`applyWrong` 未改），所以 R9/I5 等不变量不受影响。
- **代价**：每题答错后多一次点击；第 50 题答错时 `applyWrong` 会直接 `finishIfNeeded` 进结算（既有行为，未改）。

## D13 出题筛选只改「开轮入池」，单选点选即判，进度换成「已做 X · 剩余 Y」

- **背景**：期末刷题要少点两步：快速圈定「只刷错题 / 某学科 / 某星数以上」的池子；单选每道还要「点选项 → 点提交」两次；进度 `12/30` 在 A 模型（移动分母）下会让人看不懂。但不能碰调度规则（R9/I5）。
- **决定**：
  - 新增 `src/app/practiceFilter.ts` 的 `filterPool(questions, {onlyWrong, subject, minStars})`：三者 AND，归档题永远排除；`onlyWrong` 按 `wrongCount > 0`（不是 stars，stars 有 5 星封顶）；`minStars` 取 不限 / ≥1 / ≥3 / ≥5。
  - 筛选只在 `startPractice(filter?)` 决定入池；默认全池；筛完为空返回 `false` 且不建 session、不跳转；「继续练习」永远按原队列继续，只有「重新开一轮」才用当前筛选；scheduler 的 gap/window 与 stars 一律不动。
  - 作答页：单选（`choice && !multi`）点击选项即判分（`judgedRef` 防双击重复写 attempt）；多选与填空保留「提交答案」；不给答错加撤销（R5 不可逆、attempt 只追加）。
  - 进度文案由 `progressLabel(round)` 产出「已做 X · 剩余 Y」：剩余 = 队列剩余 + 正在等二选一的那道；R13 三种终点不变。
  - 触控目标统一 ≥44px；手机端筛选行两列网格（只看错题跨整行，学科/星数各占一列）。
- **代价**：单选误触即计错、计入星数（有 44px 触控兜底，但无法撤销）；A 模型下分母仍是移动的，只是文案改成「已做/剩余」更直白。

## D14 题目互传用文件包，不做手机直连数据线；只带题目、按题目 id 去重合并

- **背景**：用户想在两台设备间互传勾选的错题，原话是「连上数据线后一台选传输、一台选接收」。普通 Android 手机不能当 USB 从设备被另一台识别，裸线互传不是系统标准能力；走 USB 网络共享又要 INTERNET 权限，违反 R14。
- **决定**：
  - 题库列表加勾选框 +「全选 / 清除」；右上角 `⋯` 放两个动作：「导出勾选题（N）」与「接收题目包」。
  - 导出文件 `cuojian-transfer-YYYYMMDD-HHmm.json`：`kind: 'cuojian-transfer'`、`version: 1`、`exportedAt`、`questions`；单次 ≤2000 题；每道题只含题干/解析/学科/难度/多选/锁序/严格度/大小写与选项（2–8 个、至少一个正确、软删除选项不导出）或填空（每空 ≥1 种可接受写法）。**不带星数、错题次数与作答历史**（用户明确选择）。
  - 文件搬运靠任何文件通道：数据线接电脑、微信/QQ、U 盘。
  - 接收端先全量校验（kind/版本/字段类型/题目 id 唯一/题型约束），通过后 `mergeTransferQuestions`：按**题目 id** 去重，本机已有的题整题跳过（不覆盖）；新题 `revision: 1`、`archivedAt: null`、卡片从 0 星重建；选项/答案 id 按题目 id 重新派生、不信任外部 id；单事务批量写入；不碰 `attempt/session/当前队列`。重复导入同一包返回「新增 0，跳过 N」。
- **代价**：同一道题在两台设备上各自手录一遍（id 不同）会被当成两道题——内容指纹去重没做；互传只适合「搬题」，不能替代「整库备份/恢复」（那走 D8 的整库替换）。

## D15 Android 用 Capacitor 6 壳，不申请网络权限，签名材料放仓库外

- **背景**：用户要一个「手机上能下载安装的 APK」，图标用给的那张「错笺」手账图。项目技术栈预设 Capacitor + 包名 `com.cuojian.app`。
- **决定**：
  - 加 `@capacitor/core`、`@capacitor/android`、`@capacitor/cli`（6.x），`capacitor.config.ts`：`appId 'com.cuojian.app'`、`appName '错笺'`、`webDir 'dist'`、`androidScheme 'https'`；`src/` 业务代码一行不改，构建产物原样进壳。
  - 图标：`tools/make-icons.py` 从 `docs/app-icon.jpg` 生成——5 档 mipmap 传统圆形/方形图标；自适应图标（anydpi-v26）用「整图铺满为 background + 全透明 foreground」；11 张启动图。手账图直接铺满，避免安全区裁掉「错笺」两字。
  - **删除** Capacitor 模板默认的 `android.permission.INTERNET`，守住 R14（本地资源由 WebView 拦截，不需要网络权限）。
  - 签名：gradle 从环境变量 `CUOJIAN_KEYSTORE / CUOJIAN_KEYSTORE_PASSWORD / CUOJIAN_KEY_ALIAS` 读取；keystore 与密码放仓库外 `D:\CuoJianAndroid\keys\`，仓库里只有脚本与 `.gitignore` 规则。versionCode 2（0.2.0）→ 3（0.3.0），同一把证书，覆盖升级数据保留。
  - 发布：GitHub Release 上传 `cuojian-<version>.apk`，正文标题正下方直接给下载链接；不放大图（用户嫌巨大影响美观）。SHA-256 写进发布说明。
- **代价**：本机构建要装 JDK 17 + Android SDK 34 + Gradle 8.2.1（放在 D:\CuoJianAndroid）；仓库路径含中文被 AGP 拒绝，构建前用 `subst X:` 映射；keystore 丢了无法覆盖升级；真机安装/升级没在自动化里验过。

## D16 Windows 启动器拆成「ASCII 引导 + PowerShell 逻辑」，`.cmd` 保留 CRLF

- **背景**：别人从 GitHub 下载 ZIP 后双击 `启动.cmd` 窗口闪退。查出来：仓库里的 `.cmd` 被 `core.autocrlf` 规范成 LF（GitHub ZIP 给的是原始 blob），加上批处理里中文与多行括号块在别的机器上解析脆弱；另外 npm 内部还会再调一次 `node`，只找到 node.exe 没设 PATH 也会失败。
- **决定**：
  - `启动.cmd` 只保留纯 ASCII 的引导：找 PowerShell → `-ExecutionPolicy Bypass -File tools\dev.ps1` → 出错 `pause`；找不到 PowerShell 时提示在线版并 `pause`。
  - `tools/dev.ps1`（UTF-8 BOM）放全部逻辑与中文提示：找 Node（PATH / `D:\node.js` / Program Files / LocalAppData）→ 目录加进 PATH → 缺 `node_modules` 自动 `npm install` → 固定 `--port 5173 --strictPort --host 127.0.0.1 --open`；任何失败 `Read-Host` 留窗；缺 Node 时给在线版与 nodejs.org 两条路。
  - `.gitattributes`：`* text=auto` 放最前，`*.cmd -text`、`*.bat -text` 放最后（git 规则后匹配优先）；保证 `.cmd` 以 CRLF 存进仓库，ZIP 下载也拿到 CRLF；`*.ps1 text eol=crlf`。
  - 固定 `127.0.0.1` 而不是 localhost：两者是不同源，IndexedDB 不互通；`strictPort` 防止悄悄换端口后变成空题库。
- **代价**：多维护一个 `.ps1`（依赖 Windows PowerShell，Win10+ 自带）；启动器只面向 Windows，其他系统仍走 `npm run dev`。


