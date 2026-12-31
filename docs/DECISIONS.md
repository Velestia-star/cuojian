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
- **后续更新**：D49（2026-12-31）按用户要求改为星数 / 错题次数参与调度：星数扩大重插尾部窗口，错题次数抬高本轮掌握目标；R9 / I5 同步改写，原「同种子不同 stars 得到相同队列」断言已被新规则取代。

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
- **后续更新**：D36（2026-12-30）经用户确认后把 R14 改为「仅更新检查联网」：应用现在会向 GitHub Releases API 查询最新版本（每天最多一次）、启动时弹更新提示，并在设置 → 关于提供检查更新与自动检查开关。D9 其余决定（版本号构建期注入、设置独立成页）继续有效。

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
- **后续更新**：D36（2026-12-30）为自动检查更新只重新声明 `android.permission.INTERNET`；本地资源仍由 WebViewAssetLoader 拦截，题库 / 备份 / 互传仍不联网上传，不申请其他权限。

## D16 Windows 启动器拆成「ASCII 引导 + PowerShell 逻辑」，`.cmd` 保留 CRLF

- **背景**：别人从 GitHub 下载 ZIP 后双击 `启动.cmd` 窗口闪退。查出来：仓库里的 `.cmd` 被 `core.autocrlf` 规范成 LF（GitHub ZIP 给的是原始 blob），加上批处理里中文与多行括号块在别的机器上解析脆弱；另外 npm 内部还会再调一次 `node`，只找到 node.exe 没设 PATH 也会失败。
- **决定**：
  - `启动.cmd` 只保留纯 ASCII 的引导：找 PowerShell → `-ExecutionPolicy Bypass -File tools\dev.ps1` → 出错 `pause`；找不到 PowerShell 时提示在线版并 `pause`。
  - `tools/dev.ps1`（UTF-8 BOM）放全部逻辑与中文提示：找 Node（PATH / `D:\node.js` / Program Files / LocalAppData）→ 目录加进 PATH → 缺 `node_modules` 自动 `npm install` → 固定 `--port 5173 --strictPort --host 127.0.0.1 --open`；任何失败 `Read-Host` 留窗；缺 Node 时给在线版与 nodejs.org 两条路。
  - `.gitattributes`：`* text=auto` 放最前，`*.cmd -text`、`*.bat -text` 放最后（git 规则后匹配优先）；保证 `.cmd` 以 CRLF 存进仓库，ZIP 下载也拿到 CRLF；`*.ps1 text eol=crlf`。
  - 固定 `127.0.0.1` 而不是 localhost：两者是不同源，IndexedDB 不互通；`strictPort` 防止悄悄换端口后变成空题库。
- **代价**：多维护一个 `.ps1`（依赖 Windows PowerShell，Win10+ 自带）；启动器只面向 Windows，其他系统仍走 `npm run dev`。

## D17 新版「纸笺」界面作为默认 UI，原生界面冻结为快照，设置里运行时切换

- **背景**：用户要 Anthropic Claude 暖纸/墨色、Apple 液态玻璃与 Monet 流动底色的双端界面升级；同时要求保留原界面可切回。旧顶栏在窄屏已排满，不能为切换再加按钮。
- **决定**：
  - 新版为默认 `monet`：暖纸背景（`#f7f2e8`）、墨色（`#141413`）、陶土强调色（`#d97757`）、衬线标题；`AmbientCanvas` 三团模糊色块做莫奈背景，卡片/顶栏用 `backdrop-filter` 玻璃层，双端响应式布局。
  - 原界面整体冻结到 `src/classic/`（页面、组件、`classic.css`），样式全部收在 `.classicRoot` 下；数据层、store、队列与 Repository 两套界面共用，不在 classic 里复制一份业务逻辑。
  - `src/app/uiMode.tsx` 提供 `UiModeProvider` / `useUiMode`；`localStorage` 键 `cuojian:ui`，只有精确等于 `classic` 才进入原生界面，其余默认 `monet`。首帧前 `applyUiMode` 把 `data-ui` 写到 `<html>` 并同步 `theme-color`，避免先闪新版再切原生。
  - 切换入口放在设置的「外观」；两套界面的设置页读取同一个 `UiModeProvider`，切换立即生效，无需刷新。
- **代价**：两套页面、样式与测试面都要维护；classic 是快照，不再同步新版视觉。改共享业务逻辑时两套 UI 的测试都要跑。
- **后续更新**：D33（2026-12-29）取消「原生冻结为独立页面快照」——两套界面共用同一页面树，原生只保留 `.classicRoot` 绿松石色板；设置里仍可运行时切换。

## D18 Web/PWA 与 Windows 的软件图标换成陶土印章「笺」

- **背景**：双端界面完成后，用户要求把软件图标换成另一张陶土印章图。
- **决定**：
  - Web/PWA：`public/favicon.ico`、`favicon-16/32/48.png`、`icons/icon-192/512.png`、`icon-maskable-512.png`、`apple-touch-icon.png` 与 `manifest.webmanifest` 统一使用印章；`index.html` 的 favicon / apple-touch / manifest 引用同步更新。
  - Windows：`build/icon.ico`（exe/安装包）、`electron/assets/icon.ico`（窗口/任务栏）与 `installer/assets/icon.bmp`（安装页中央）换成同源印章。
  - 安装页印章使用象牙白底 `icon.bmp`，由 `public/icons/icon-512.png` 缩放生成；不再使用旧的手账图。
- **代价 / 遗留**：本对话只处理 Web/PWA 与 Windows 图标。仓库原有的 `docs/app-icon.jpg`、`docs/icon-512.png` 仍是旧手账图，`tools/make-icons.py` 也仍从旧图生成；后续若用该脚本重建图标，需要先把源头切到印章，否则会覆盖回旧图。

## D19 Windows 安装器改为用户指定的「B 站式」极简单页，不写额外文字

- **背景**：v0.4.0 最初的安装器是「左品牌 + 右侧卡片 + 标题/说明/路径选项」的富 UI；用户拿 B 站安装器截图纠正：「错了错了，改成这样的，不要写其他字，保持简洁」。
- **决定**：
  - `installer/cuojian.nsi` 改成 800×400 无系统标题栏单页：暖纸/莫奈底 + 中央象牙白面板。默认只显示左上「错笺」、右上最小化/关闭、中央印章 +「一键安装」、左下「阅读并同意《MIT 许可证》」勾选、右下「自定义安装」；不显示标题、说明或默认安装路径文字。
  - 一键安装到 `%LOCALAPPDATA%\Programs\错笺`；「自定义安装」打开系统文件夹选择框，只有选了之后才在按钮下方显示一行截断路径。
  - 未勾选许可证时用一条 MessageBox 阻止；安装中在同一位置显示居中的百分比，完成后只保留「完成」按钮；最小化/关闭/完成都可用。
  - NSIS 交互约束：可点击控件用静态位图 + `${NSD_OnClick}`；「完成」按钮在安装结束后动态创建；关闭/完成给主窗口发 `WM_CLOSE`（自定义页里直接 `Quit` 会被页面框架吞掉）；`Page instfiles` 只给 `/S` 静默安装保留 Section 执行路径；UI 与静默安装共用 `InstallAll`。
  - `scripts/build-desktop.mjs` 生成 `installer/generated-payload.nsh`（按顶层条目分块 + 总字节数/百分比除数，不提交）；新增 `installer/assets/` 下的背景、印章、按钮、窗口图标、自定义安装文字等位图。
- **代价 / 已知限制**：无标题栏意味着当前不能拖动或缩放窗口；自定义页上的原生进度条未稳定显示，进度态目前只有百分比；解压期间 UI 线程阻塞；安装包 100MB 级且 `release/` 不入库；从低完整性工作区启动会报 NSIS 临时文件写入错误，验证要从 `C:\Temp` 或 Downloads 等正常路径启动。

## D20 把 v0.3.0 题目互传并入纸笺界面：协议沿用，入口按新 UI 重排

- **背景**：v0.4.0 的纸笺界面 / 设置中心 / 桌面版与 v0.3.0 的题目互传在两条线上并行开发，合并时题库页、`⋯` 菜单、`package.json`、README 都出现冲突；不能为了新版界面丢掉已经上线的互传，也不能恢复被设置中心收走的旧入口。
- **决定**：
  - 互传的数据语义完全沿用 D14（文件包、只带题目、按题目 id 去重、不碰 attempt / 当前队列），不在合并时改协议。
  - 入口按纸笺 UI 重排：`LibraryPage` 在新卡片上加勾选框、已勾选计数、全选 / 清除；`MoreMenu` 三项：备份与恢复 / 导出勾选题（N）/ 接收题目包；不把「界面风格」加回 `⋯`（仍走设置页）。
  - `package.json` 同时保留纸笺线新增的 Electron 依赖与 v0.3.0 新增的 `@capacitor/*` 依赖，`package-lock.json` 重新生成；README 两节都保留。
  - 合并后版本统一往 0.4.x 走（0.4.0 → 0.4.1 → 0.4.2）；互传入口只在默认（纸笺）界面提供，`src/classic/` 快照不补。
- **代价**：原生界面没有互传菜单，需要时得切回默认界面；两套界面在互传这一块不对称，是「classic 冻结为快照」的必然结果。
- **后续更新**：D33（2026-12-29）把题目互传的勾选、导出、接收入口随共用页面树带入原生界面；D20 的「只在纸笺提供」不对称已结束。
- **后续更新**：D35（2026-12-30）删除顶栏 `⋯` 菜单；题目互传的勾选仍留在题库，导出勾选题 / 接收题目包与备份 / 学科管理一起迁入「设置 → 数据」，不再有独立菜单入口。

## D21 三端同源发布：版本号单一真相、每次三端齐发、逐个核对资产

- **背景**：网页 / Windows / Android 三端用的是同一份前端代码，却走三条独立构建发布路径：v0.4.0、v0.4.1 只发了网页与 Windows，Android 一直停在 v0.3.0，用户装上旧包来报「修了没用」。三端代码没有分叉，是发布流程漏了一端。
- **决定**：
  - **同源**：`npm run build` 的 `dist/` 同时供网页（Pages）、Windows（`desktop:build` 内部重新 build 后由 Electron 加载）、Android（`npx cap sync android` 拷入 `android/app/src/main/assets/public`）；一个功能只写一份代码。
  - **版本号**：`package.json` 仍是唯一手写版本号（界面 `__APP_VERSION__`、安装包文件名 / exe 版本、构建时间都从它来）；Android 的 `versionCode` / `versionName` 在 `android/app/build.gradle` 手动同步——`versionCode` 严格递增（v0.2.0=2、v0.3.0=3、v0.4.1=4、v0.4.2=5、v0.4.3=6、v0.4.4=7），`versionName` 与 `package.json` 一致。
  - **发布**：每个版本在同一个 GitHub Release 里同时挂 `CuoJian-<ver>-Setup.exe` 与 `cuojian-<ver>.apk`；说明固定放三端下载表 + 两个 SHA-256；上传用仓库外 `.tmp/release-upload-*.cjs` 走 GitHub REST API（token 由 `git credential fill` 临时取，不落盘；Node 加 `--use-system-ca`），传完回查资产 size / digest 并核对 CI / Pages。
  - 发版验收里加入「三端是否同版本、同一次构建」一项，不再默认只发两端。
- **代价**：每次发版 Android 要多花约 15–20 分钟（cap sync + 离线 gradle 约 3 分钟 + 三项校验），还要记得手改 `versionCode`；忘记递增会导致覆盖安装失败。发布脚本仍在本机 `.tmp/`，没有进仓库（含 token 获取逻辑，不适合直接入库）。

## D22 「接收题目包」的文件选择框必须常驻：承载系统回调的元素不随菜单卸载

- **背景**：v0.4.1 修的 bug——`MoreMenu` 里隐藏的 `<input type="file">` 原本在 `{open ? … : null}` 分支中；点「接收题目包」会先 `setOpen(false)` 关菜单，输入框随之卸载。用户在系统文件对话框选完文件后，`change` 事件落到一个已脱离 DOM 的 input 上，React 收不到，表现就是「选完文件没反应」，数据也没导入。网页 / Windows / Android（同源）都中招。
- **决定**：
  - 把隐藏 input 移出条件分支、常驻菜单容器（视觉隐藏但始终挂载）；菜单项点击只负责触发它的 `click()`，不再依赖菜单保持打开。
  - 增加 `src/components/MoreMenu.test.tsx` 5 个回归用例：菜单关闭后文件框仍在 DOM、选文件后调用 `importTransferPackage` 等（jsdom 需给 `URL.createObjectURL`、`File.prototype.text` 打桩）。
  - 作为通用规则：文件选择、下载触发、系统分享等由**系统异步回调**驱动的隐藏元素，一律不放进会随瞬时 UI 状态（菜单开关、弹窗显隐）卸载的子树。
- **代价**：菜单关闭后 DOM 里仍留一个隐藏 input（可忽略）；教训是这类 bug 不会被类型检查或逻辑单测发现，必须有「关菜单后元素是否还在」的组件级回归。

## D23 Android 图标统一为陶土印章；Android 构建走 ASCII 临时副本 + node_modules 目录联接

- **背景**：D18 只换了 Web/PWA 与 Windows 图标，Android 还是旧手账插画，三端图标不一致。Android 构建本机还有三个老问题：仓库路径含中文被 AGP 拒绝；`gradlew.bat` 起不来（要联网下载 Gradle 且 TLS 失败）；单拷 `android/` 到 ASCII 路径时 `capacitor.settings.gradle` 用 `../node_modules/...` 相对路径引用插件会找不到模块。
- **决定**：
  - 图标：以 `public/icons/icon-512.png`、`public/icons/icon-maskable-512.png`（陶土印章「笺」）为源，用 Pillow 生成 5 档 mipmap 的 `ic_launcher`（legacy）、`ic_launcher_round`（圆形）与 `ic_launcher_foreground` / `ic_launcher_background`（自适应，前景留安全区），替换 `android/app/src/main/res/mipmap-*/ic_launcher*.png`；与 D18 的 Web/Windows 同源。
  - 构建：`npm run build` → `npx cap sync android` → robocopy `android/` 到 ASCII 路径 `C:\Temp\cuojian-android-<ver>`（排除 `build`、`.gradle`）→ 建目录联接 `C:\Temp\node_modules` → 仓库 `node_modules` → 在副本目录用 `D:\CuoJianAndroid\gradle-dist\bin\gradle.bat -p . assembleRelease --offline --console=plain` 构建（环境变量 `JAVA_HOME`、`ANDROID_HOME`、`ANDROID_SDK_ROOT`、`CUOJIAN_KEYSTORE*`）。完事删联接与副本。
  - 每次构建后校验三件：`aapt2 dump badging`（包名 / versionCode / versionName / 权限）、`apksigner verify --print-certs`（同一张证书 `cc6876…26f8`）、解包读 `assets/public/assets/index-*.js` 确认含新文案且不含旧文案；`cap sync` 带来的 `android/app/capacitor.build.gradle`、`android/capacitor.settings.gradle` 行尾噪声用 `git checkout --` 还原，不提交。
- **代价**：构建要多一步拷贝与清理，且 `C:\Temp\node_modules` 是固定全局路径，与已有同名真实目录冲突时不能建联接；`tools/make-icons.py` 未改源（仍读 `docs/app-icon.jpg` 旧手账图），以后重跑脚本会把旧图重新写回 Android/各端，需要先把脚本源头切到印章。

## D24 学科分组另存 setting.subjectGroups；筛选选择器自建 listbox，不改原生 `<select>`

- **背景**：题库里的学科是自由文本（如「数学一·高数」），用户想按父级分类（如「数学一」）整理筛选器，但不能因此改动题目数据或筛选语义。同时，原生 `<select>` 在 Android 上会弹出突兀的系统单选列表，长学科名显示难看，也无法带分组、搜索与界面风格；两套界面又各有自己的 CSS 作用域。该改动随 **v0.4.3**（2026-12-25）发布。
- **决定**：
  - **另存而非改建**：分组存 `setting.subjectGroups`（`SETTING_KEYS.subjectGroups`，带版本号 `version: 1` 的 JSON 字符串），不新增 Dexie 表 / 版本，不写进 `question.subject`。分类结构 `{ id, name, subjects[] }`；一个学科最多属于一个分类，允许未分组；删除分类只解除归组、不删题。
  - **纯函数模块** `src/app/subjectGroups.ts` 负责归一化 / 解析 / 增删改 / 归组 / 前缀分组 / 筛选器展示模型（`subjectPickerModel`）；排序一律用默认 `.sort()`（按 UTF-16 码元）保证确定性；脏数据安全回落为空数据不崩（`normalizeSubjectGroups` 从不 throw），非法操作（空名、重名、未知分类、空学科、id 生成耗尽）抛出清晰错误。学科标识（`subjects` 成员、`groupOfSubject`、`setSubjectGroup`、`groupSubjectsByPrefix`、`subjectPickerModel`）一律按原始字符串精确匹配，仅用 trim 判空和提取分类名 / `·` 前缀，不 trim / 改写 subject，因此 `"数学"` 与 `" 数学 "` 是两个不同学科；这保证管理页与筛选器口径一致，也保证归组操作不会误改另一个学科。
  - **筛选语义不变**：原始 `question.subject` 不动；`PracticeFilter` / `filterPool` 仍按精确 `question.subject` 匹配；父级分类只是展示分组、不是筛选值，不能整组出题（只有「全部学科」与具体学科可选）；不改 D13 的「只影响开轮入池」，不动调度 / 计星 / 判重 / 队列。筛选器只显示当前未归档题目里仍存在的学科（`subjectOptionsOf`），空分类 / 失效学科不显示；选中学科失效仍回落「全部学科」。
  - **快速分组**：「按「·」前缀分组」只处理尚未归组的学科，取第一个 `·` 之前的非空 trim 片段为分类名，复用同名分类或新建；不覆盖手动分组，无合适前缀（没有 `·` 或前缀为空）跳过；没有可归组学科时不调用 id 生成器、不写库。
  - **store 与持久化**：store 新增 `subjectGroups` 状态与 5 个动作（`createSubjectGroup` / `renameSubjectGroup` / `deleteSubjectGroup` / `assignSubjectToGroup` / `groupSubjectsByPrefix`），全部先 `putSetting` 成功再更新内存；写库失败不改 UI 状态。`init` 与 `importBackup` 都通过 `loadAll` / `applyLoaded` 读取恢复分组。备份把分类当作普通 setting 行自动随整库导出 / 导入，维持整库替换语义（导入恢复备份里的分类；旧备份无该 key 时分类为空；坏 JSON 不崩）；互传题目包不碰分类，新学科自然未分组。
  - **两套 UI 各自实现自定义选择器**：原因是原生 `<select>` 在 Android 弹出突兀的系统单选列表、长学科名难看；portal 到 `document.body` 避开页面 `backdrop-filter` / `overflow` 裁剪；桌面端锚定触发器的气泡 + 手机端底部抽屉 + 遮罩；带 combobox / listbox ARIA 语义与键盘操作；学科选择器含分组折叠、搜索、未分组兜底与固定「全部学科」，星数仍四档。实现落点：`src/app/subjectGroups.ts`；`src/components/ListboxPopover|SubjectPicker|StarPicker` 与 `src/classic/components/PickerPopover|SubjectPicker|StarPicker`；两套 `PracticeFilterBar`、两套 `SubjectManagerPage`、两套 `MoreMenu` 与 `App.tsx` 路由 `/subjects`。
- **代价**：
  - 两套视觉组件与测试都要维护；classic 是快照，但仍共享 `subjectGroups` 纯逻辑与 store，不复制业务。
  - portal 需要处理定位 / 视口夹紧 / resize 与捕获 scroll 重算、移动端安全区；原生界面的 classic 变量作用域在 `.classicRoot` 上，portal 必须额外包 `.portalRoot` 才能让 CSS 变量生效。
  - 真实浏览器（Puppeteer + Edge）已独立验证两套界面的 390×844 深色移动端、1280×900 浅色桌面与深色主题（179/179 断言通过，含底部抽屉 / 锚定气泡、44px 触控、持久化与零外部请求）；Android WebView / 真机、真实软键盘与 safe-area、屏幕阅读器不在本轮验证范围。
- **后续更新**：D26（v0.4.4）起大类后可勾选并把该大类全部当前有效小类展开进具体学科集合；大类本身仍不是独立筛选值。
- **后续更新**：D33（2026-12-29）后原生界面不再保留独立的 SubjectPicker / StarPicker / PickerPopover / PracticeFilterBar / SubjectManagerPage / MoreMenu；两套界面共用纸笺目录下的同一套组件，仅色板不同。

## D25 验证通过后自动 commit + push + 发版；默认 patch 版本、三端同发

> 2026-12-29 更新：自动发版部分已由 D31 取代；验证通过后自动 commit + push 保留。

- **背景**：用户 2026-12-25 明确授权：改完都自动推送，随后确认「发版全部确定」，把原来「push / 发版须逐次确认」的流程约束改为自动执行，减少每轮回合。
- **决定**：
  - 每轮需求改完并通过验证门禁（`npm run typecheck`、`npm test`、`npm run build` 全绿；涉及 UI 时用 Puppeteer + Edge 真实浏览器实测；遵循 R1–R16 / I1–I6 / D21）后，**本轮全部改动（代码、测试、文档）一次性自动 commit + push 到 `origin/main`，并自动发版**，不再逐次询问；若验证或构建失败，先修复，不发布半成品、不只发部分端。
  - 默认版本策略：沿用当前 0.4.x 线递增 patch（用户另行指定版本时除外）；同步 `package.json` / `package-lock.json` 与 `android/app/build.gradle` 的 `versionCode`（严格递增）/ `versionName`。
  - 三端同版本发布（D21）：网页经 `main` 的 GitHub Pages 自动部署；Windows 构建 `CuoJian-<ver>-Setup.exe`；Android 构建签名 `cuojian-<ver>.apk`（keystore 与密码只在仓库外，不进仓库/对话）；上传同一个 GitHub Release，说明附三端下载表与 SHA-256。
  - 发布后核对 CI 与 Deploy to GitHub Pages 成功、GitHub Release 资产 size / SHA-256 与本地一致；文档同步当前版本、产物与真实未验证项（如 Android 真机、Windows 代码签名）。
- **代价**：每轮合入都会发布新版本，验证门禁必须严格且不可跳过；Android / Windows 构建耗时与发布凭据必须可用；若某端构建环境缺失，只能如实停在未完成并报告，不能伪造发布结果。

## D26 学科筛选改为大类 / 小类圆形多选；按具体学科并集开轮

- **背景**：v0.4.3 的学科选择器仍是单选，用户 2026-12-27 截图指出「将大类和每一个小类后面加一个小圆按钮，能够勾选哪些大类或哪些小类这样开始刷题」，需要一次选多个大类/小类并按其并集开始练习。
- **决定**：
  - **多选集合**：`PracticeFilter.subject: string | null` 改为 `subjects: string[]`；新增纯函数模块 `src/app/subjectSelection.ts` 负责归一化与勾选集合运算。空数组表示「全部学科」；选中集合覆盖全部当前有效学科也归一为空数组；全部学科状态下取消某小类/大类得到「全部有效学科减去它」的显式补集；取消最后一个选中项回到全部学科。集合去重、默认 `.sort()`（UTF-16）排序，`question.subject` 仍按原始字符串精确匹配、不 trim。
  - **入池语义**：`filterPool` 在 `subjects` 非空时仅保留 `question.subject` 属于该集合的题（并集），空数组不限学科；与 `onlyWrong`、`minStars` 仍 AND；归档题永远排除。只影响开轮入池；「继续练习」不受筛选影响，「重新开一轮」用 effectiveFilter；不改调度 / 计星 / 判重 / 队列 / 存储 / 备份格式（D13 的入池范围延续，筛选字段扩展为多选）。
  - **大类勾选**：这是对 D24「父级分类只是展示分组、不能整组出题」的**部分更新**——大类本身仍不是独立筛选值（不存 group id），但每个大类后有圆形 checkbox，勾选时把该大类全部当前有效小类展开进 `subjects` 集合，取消时移除该组全部小类；部分选中显示 mixed（indeterminate），点一下补齐全选。搜索或折叠状态下勾大类仍作用于该大类完整有效成员。未分组只提供小类勾选，不设大类 checkbox。
  - **UI / 交互**：顶部「全部学科」、每个大类、每个小类后都有圆形勾选按钮（视觉约 22px 圆，外层按钮/整行热区 ≥44px）；小类整行可点；大类折叠按钮与圆形勾选按钮分离、互不触发；勾选时弹层保持打开，底部显示已选数量与「完成」按钮，遮罩/外部/Esc 也能关闭并还焦点；`aria-checked` 使用 true/false/mixed，可访问名称区分「勾选分类 X」/「勾选学科 Y」/「全部学科」。两套界面（`src/components/SubjectPicker.tsx` 与 `src/classic/components/SubjectPicker.tsx`）同步实现，共用 `subjectSelection` 纯逻辑与 `subjectPickerModel` 分组。
  - **触发器与回落**：触发器显示「全部学科」/ 单个学科原名 /「已选 N 个学科」；`LibraryPage`（两套）用 `sanitizeSubjectSelection` 剔除失效学科，剔除后为空回落「全部学科」；命中数与 `startPractice(effectiveFilter)` 用同一结果。
- **代价**：取消「单选」后勾选行为与旧习惯不同（默认全部勾选、取消勾选即排除）；一次勾多个学科会增加 pool 的不确定性（仍受单轮 50 题与冷却调度约束）；测试需覆盖归一化、半选、补集与两套 UI；多选状态仍是页面本地 state，不跨刷新持久化（与旧筛选一致）。
- **已否决**：继续保留单选再加二次确认（多一步且不符合截图里直接勾大类/小类的要求）；把父级分类或分组 id 当作独立筛选值持久化（会引入「选整组」与「选具体学科」两套语义及分类调整后的歧义）；给「未分组」也加父级 checkbox（未分组是系统兜底展示，不是用户创建的大类）。
- **后续更新**：D33（2026-12-29）后两套界面共用同一套多选选择器与题库组件，原生只换绿松石色板；多选语义与持久化范围不变。

## D27 交接收敛：STATE.md 只写当前结论，过程交给 git / CHANGELOG / DECISIONS

- **背景**：STATE.md 累积了多轮长篇过程、历史数字与已过期的现状，交接前难以快速读出当前权威状态。
- **决定**：`STATE.md` 固定为七段——目标 / 验收、现状、下一步、关键文件、有效命令、坑、未决问题；只写当前结论。过程、历史数据、已替换的中间实现交给 `git log`、`CHANGELOG.md` 与 `docs/DECISIONS.md`；DECISIONS 记录取舍与已否决方案，不写流水账。
- **代价**：不再在 STATE 里保留历史交接全文，查旧细节需翻 git / CHANGELOG / DECISIONS；每次交接需更新当前结论而不是追加历史段。
- **已否决**：继续在 STATE 顶部不断追加历史段（信息重复，过期数字与当前状态冲突）。
- **后续更新**：D30（2026-12-29）把交接结构收敛为六段：关键文件与命令合并、坑与已否决合并。

## D28 撤销提示条跟随主题，不再用 ink / bg 反转配色

- **背景**：v0.4.5 用户反馈深色模式下点「划去这题」后，底部「已划去「…」撤销」提示条是浅色弹窗。原因是两套界面的 `UndoToast` 都用 `background: var(--ink)` + `color: var(--bg)` 做反色提示条；深色主题里 `--ink` 是浅米色、`--bg` 是深墨色，于是深色模式弹出浅底条。
- **决定**：两套 `UndoToast.module.css` 改用随主题的语义 token——纸笺用 `background: color-mix(in srgb, var(--bg-soft) 94%, transparent)`、`color: var(--ink)`，边框 `color-mix(line-strong, glass-border)`，阴影 `var(--shadow-lg), var(--glass-highlight)`，保留 18px 玻璃模糊；原生用 `background: var(--card)`、`color: var(--ink)`、`border: var(--line)`、`box-shadow: var(--shadow)`。撤销按钮仍用 `var(--accent)` / `var(--accent-ink)`；纸笺 5 秒进度条、撤销计时与恢复逻辑不变；不新增 token、不改 JS / 存储 / 调度，主题切换时随 `data-theme` 即时变化。
- **结果**：浅色模式 → 浅色提示条深字，深色模式 → 暗底浅字。Puppeteer + Edge 实测：纸笺深色合成亮度 0.009 / 对比度 15.66，浅色 0.9301 / 17.21；原生深色 0.0115 / 14.05，浅色 1.0 / 17.05；划去后归档 1 题、点撤销后恢复 0 题。
- **代价**：浅色模式下提示条也从「黑底浅字」改为「浅底深字」，与周围玻璃卡片更一致，但不再有反色 toast 的强对比；由 `undoToastTheme.test.ts` 锁住 token 用法。
- **已否决**：只用 `:root[data-theme='dark']` 给 UndoToast 打补丁单独换色（两套界面都要写主题特例，容易遗漏 light / auto）；保留反色 toast 但把深色下的 ink / bg 对调（两套主题都变成深底提示条，不再跟随主题）；新增专门的 toast 背景 token（现有表面 token 已足够，不为单个组件扩令牌）。

## D29 设置页改为分组列表卡片（参考移动端分组设置页）

- **背景**：用户希望设置页参考其提供的分组设置样式（很多板块、圆角列表卡片、行内左侧圆形图标、右侧控件 / 数值 / 箭头）。旧设置页是「大标题 + 大段说明 + 三张大卡片」，与移动端设置习惯差异较大；该改动随 **v0.4.6**（2026-12-29）发布。
- **决定**：两套界面（`src/pages/SettingsPage.*` 与 `src/classic/pages/SettingsPage.*`）同步重排为：顶部 44px 圆形返回钮（`Link to="/"`，可访问名「返回题库」）+ 居中「设置」标题，去掉旧眉题与副标题；正文固定三个 `<section aria-labelledby>` 板块——「外观」「数据」「关于」，每组为小标题 + 圆角列表卡片，行间 1px 分隔线，行内左侧 34–38px 圆形色调图标、中间标题 + 说明、右侧分段控件 / 数值 / 箭头。
  - **外观**：保留 `界面风格`（2 项）与 `主题`（3 项）的 `role="group"` 与 `aria-pressed`；≤620px 时把分段控件放到说明下方并铺满整行（按钮 44px 高），桌面端在行右侧。切换逻辑继续走 `useUiMode` / `useTheme`，不改 localStorage 键。
  - **数据**：题目 / 在池 / 已划去 / 最近备份保持 `dt/dd` 结构与原口径；备份与恢复改为整行 `Link`（`aria-label` 保留原名，说明用 `aria-describedby`）。
  - **关于**：版本号与构建时间、检查更新 / 更新日志 / 开源地址整行入口（仍 `target="_blank"` + `rel="noreferrer noopener"`）；底部脚注保留零网络与本地数据文案。
  - 图标：纸笺在 `src/components/Icons.tsx` 新增 `ChevronRightIcon / InfoIcon / LayersIcon` 并复用原图标；原生不引入新版组件，在设置页内定义一套本地 SVG，圆形底色用 `--accent-soft` / `--right-soft` / `--gold` 16% / `--ink` 6% 等现有 token。不新增依赖、不改 store / 路由 / 数据库 / 备份 / 调度。
- **代价**：两套设置页 DOM 与样式几乎全部重写并需分别维护；手机端外观两行因分段控件换行而变高（约 126px）；以后新增设置项要沿用分组结构；旧大卡片类名删除。
- **已否决**：保留旧大卡片布局只补图标（不符合「很多板块」的参考样式）；只在纸笺界面改、原生界面保留旧设置页（切界面后观感割裂）；加开关（toggle）控件模拟参考图的开关（当前是三项偏好，分段按钮更准确且不需要新交互）；拆成多个设置子路由（三组一页即可完整展示，避免多余层级）。
- **后续更新**：D32（2026-12-29）按用户新要求把设置拆为首页三个独立入口 + 外观 / 数据 / 关于三个子页；D29 中「拆成多个设置子路由」的已否决项随之更新，分组列表卡片、44px 圆钮、图标与控件规范继续沿用。D33 后两套界面共用同一套设置页面组件，原生不再单独维护 DOM / CSS / 本地 SVG。

## D30 交接版 STATE.md 固定为六段，并把「已否决」收进交接

- **背景**：新对话需要先粘贴一段开场提示词再继续开发；七段版 STATE 把「关键文件」和「有效命令」、「坑」和「已否决」分散在不同位置，读交接文件时无法一屏确认约束、现状、下一步和不要重走的方案。
- **决定**：`STATE.md` 改固定六段——目标 / 验收、现状、下一步、关键文件 / 命令、坑与已否决、未决问题；只写当前结论，并把 DECISIONS 中关键已否决项压缩成清单放进「坑与已否决」；新对话先读 `STATE.md` → `README.md` → `docs/DECISIONS.md`，开场提示词随交接给出。纯文档整理只 commit / push，不 bump 版本、不发版。
- **代价**：STATE 的「已否决」只是 DECISIONS 摘要，细节仍需回查 DECISIONS；每次交接必须同步六段内容，不能让现状 / 资产 / 测试数与实际漂移。
- **已否决**：继续保留七段结构（关键文件 / 命令、坑 / 已否决分离，交接时信息割裂）；把过程流水账重新塞回 STATE；在 STATE 里复制整份 DECISIONS。
- **后续更新**：D34（2026-12-29）按用户要求把 `STATE.md` 恢复为七段（目标 / 验收、现状、下一步、关键文件、有效命令、坑、未决问题），已否决方案只留在 DECISIONS；六段合并结构改由 D34 记录为已否决。

## D31 每轮自动 commit + push，发版须等用户明确下令（更新 D25）

- **背景**：用户 2026-12-29 要求「每次都先不发布，等我下令」，将发版从每轮验证后的自动动作改为人工决策。提交与推送仍用于保存、交接和触发 Pages 校验，不需要每轮单独询问；需要收紧的是版本号、三端构建与 GitHub Release 的发布门槛。
- **决定**：
  - D25 中「验证通过后自动发版」的部分由本条取代；每轮需求改完并验证通过后，仍按 D25 自动把本轮全部改动（代码、测试、文档）一次性 `git commit` + `git push` 到 `origin/main`，保持本地 `main` 与 `origin/main` 一致。
  - **未经用户在本轮明确下令，不发版**：不自动 bump `package.json` / `package-lock.json` 版本或 Android `versionCode`，不打 tag，不构建或上传 Windows Setup / Android APK 发布资产，不创建或更新 GitHub Release。验证完成后只汇报改动、验证结果和「等待发版指令」；纯文档提交不 bump 版本、不发版。
  - 收到用户明确发版指令后，按 D21 / D25 的发版规则执行：默认在当前 0.4.x 线递增 patch（用户另行指定时除外），`versionCode` 严格 +1，三端同版本、同一个 GitHub Release，发布说明附三端下载表与 SHA-256；发版后回查 CI / Pages success 及资产 size / SHA-256，失败先修复，不发半成品、不只发部分端。
- **代价**：`main` 上会先存在尚未发版的改动，README / STATE 必须区分「当前已发布版本」与「未发布改动」；每次发版需要用户另行下令，发版说明和产物也要在实际下令后生成与核对。
- **已否决**：继续每次验证通过就自动发版（与用户新要求冲突）；把 `commit` + `push` 也改成逐次确认（本次只收紧发布门槛，不改变已授权的自动提交 / 推送）；为尚未下令发布的每轮改动提前 bump 版本或预造发布资产（会产生没有 Release 对应的版本噪音）。

## D32 设置页拆为首页三入口 + 外观 / 数据 / 关于三个独立子页（更新 D29）

- **背景**：v0.4.6 按 D29 把「外观 / 数据 / 关于」三组全部铺在同一设置页。用户 2026-12-29 给出移动端分组设置列表截图，要求「把外观，数据，关于要做成独立的按钮和界面」；此前 D29 为减少层级否决了拆子路由，现按用户新要求改为两级导航。
- **决定**：
  - **设置首页（`/#/settings`）**只保留三个独立入口行：「外观」「数据」「关于」。每行整行可点，左侧 32–38px 圆形色调图标、标题、右侧当前摘要（纸笺 / 原生 + 主题；题目数 N 题；版本号）与箭头，行高 ≥56px；参考截图的分组设置列表样式。首页不再直接渲染界面风格 / 主题分段按钮、统计数值、备份或关于外链。每个入口用 `aria-label` 声明名称、`aria-describedby` 关联右侧摘要。
  - **三个独立子页**：`/#/settings/appearance`（界面风格 + 主题）、`/#/settings/data`（题目 / 在池 / 已划去 / 最近备份 + 备份与恢复）、`/#/settings/about`（版本 / 构建时间 + 检查更新 / 更新日志 / 开源地址 + 零网络说明）。子页顶部为 44px 圆形返回按钮 → `/#/settings`，标题为对应名称；设置首页返回题库。直接刷新子页路由保持页面与偏好。各子页沿用 D29 的控件、`dt/dd`、链接属性和响应式规则，不复制或改写业务状态。
  - **路由与双界面**：`src/App.tsx` 与 `src/classic/App.tsx` 同时注册 `/settings`、`/settings/appearance`、`/settings/data`、`/settings/about` 四个路由；两套 `SettingsPage.tsx` 各自导出首页与三个子页，共用 `useUiMode` / `useTheme` / store / `appInfo`，不互引组件或图标；原生继续使用本地 SVG。纸笺 `AppLayout` 的齿轮对 `/settings` 与 `/settings/*` 保持 `aria-current="page"`；原生仍从 `⋯` →「设置」进入。
  - **不改动范围**：不改 store、Dexie 表 / 版本、备份格式、localStorage 键、调度 / 计星 / 判重 / 队列或 R14 零网络；不改偏好持久化语义。本次按 D31 不 bump 版本、不构建发布资产、不创建 GitHub Release；已验证并 push 后等用户明确下令再发版。
- **结果**：`npm run typecheck` 通过；`npm test` 35 文件 / 370 例全绿；`npm run build` 通过；Puppeteer + Edge 真实浏览器 97/97 断言、24 张截图、0 外部请求 / console error / pageerror，覆盖两套界面 × 390×844 深浅色手机与 1280×900 深色桌面。
- **代价**：多三个路由和三个子页面组件 / 样式，顶栏与返回结构要分别在两套界面维护；首页不再一屏看全所有偏好，需要一次点击进入；后续新增设置项要先决定是否单独建子页。
- **已否决**：保留 v0.4.6 单页三组只加锚点 / 滚动定位（不符合「独立界面」）；首页继续展开全部控件再附「更多」链接（信息重复且首页仍是长设置页）；把三个子页做成弹层或折叠面板（不是独立界面，不能直接刷新 / 分享子页路由）；只改纸笺不改原生（两套界面行为割裂）；把三个子页抽成两套界面共用 UI 组件（破坏两套样式与图标独立，沿用 D17 / D29 的隔离原则）。
- **后续更新**：D33（2026-12-29）后两套界面共用同一套设置页组件与路由，原生只换绿松石色板；D32 的分层路由、入口摘要与三个子页交互保持不变，「仅纸笺 / 原生分别维护」的代价与隔离理由由 D33 更新。

## D33 原生界面复用纸笺页面树，只保留绿松石色板；补齐题目互传（更新 D17 / D20 / D29 / D32）

- **背景**：用户 2026-12-29 要求「把原生页面的排版改成和纸笺一样的排版」，并指出原生界面找不到接收 / 导出错题入口。根因是 D17 把原生冻结为独立旧页面快照、D20 把互传只并进纸笺 UI，两套页面与 CSS 长期分叉，导致排版不一致与功能缺口。用户在澄清中选择「全部原生页面」。
- **决定**：
  - **共用页面树**：新增 `src/app/MainRoutes.tsx` 作为唯一页面树；纸笺 `App.tsx` 直接渲染 `MainRoutes`，`src/classic/App.tsx` 只在 `.classicRoot` 容器内渲染同一个 `MainRoutes`。题库、录入、作答、结算、备份、学科管理、设置首页及外观 / 数据 / 关于子页共用同一套组件、顶栏、底坞、路由与交互。
  - **原生只换色板**：`src/classic/classic.css` 只定义 `.classicRoot` 的浅 / 深色 token（`--bg`、`--surface*`、`--ink*`、`--line*`、`--accent*`、语义色、玻璃、阴影）及主按钮 / 选区配色；不覆盖字号、间距、圆角、字体或 `.btn` 尺寸。`.classicRoot` 不做 flex 撑高（`min-height:100vh` 只保背景），避免短页面把页脚推到底部而与纸笺不一致。
  - **旧快照清理**：删除 `src/classic/pages/**` 与 `src/classic/components/**` 旧快照及重复测试；`src/classic/` 只保留容器、色板与 1 个容器测试。`undoToastTheme.test.ts` 改为验证共用 UndoToast 与纸笺 / 原生两套色板 token。
  - **原生题目互传**：随共用 `LibraryPage` / `MoreMenu` 自动获得每题勾选框、「全选 / 清除」、已勾选计数与 `⋯` 四项菜单（备份与恢复 / 学科管理 / 导出勾选题 / 接收题目包）；隐藏文件输入框常驻 DOM（D22）。互传协议、按题目 id 去重、不带星数 / 历史、不碰队列沿用 D14。界面风格仍写 `cuojian:ui`，切换只换色板并保留路由 / 状态。
  - 不改 store、Dexie、备份格式、localStorage 键、调度 / 计星 / 判重 / 队列或 R14 零网络；按 D31 不 bump 版本、不构建 / 上传发布资产、不创建 GitHub Release，验证后 push，等用户明确下令再发版。
- **结果**：`npm run typecheck`、`npm run build` 通过；`npm test` **31 文件 / 335 例全绿**；Puppeteer + Edge 真实浏览器 **119/119 断言**、60 张截图、0 外部请求 / console error / pageerror。三组同视口同主题（390×844 深 / 浅手机、1280×900 深色桌面）下 10 个页面 DOM 结构逐节点一致、外壳 / 主内容 / 底坞 / 页脚尺寸全部一致；原生勾选 1 题、真实下载导出 JSON 并校验，再真实选文件导入合并 1 题（列表 3 → 4、勾选清零）。
- **代价**：原生界面不再是独立旧 UI 快照，两种模式只剩绿松石 / 陶土色板差异；以后若需回退旧原生布局须重新分叉；共享组件使 DOM / 行为变化同时影响双方，必须做双模式真实浏览器 QA；测试数从 370 降到 335（删除重复测试，公共逻辑仍由共用组件测试覆盖）。
- **已否决**：只把原生设置页排版对齐纸笺（用户选择全部页面）；逐页复制纸笺 JSX / CSS 到 `src/classic` 并保留两套（维护两份布局，互传仍要另写）；保留旧原生组件只加互传入口（不满足全部页面排版要求且留下死代码）；在 `.classicRoot` 覆盖 `.btn` / 标题字体 / 撑高布局来近似纸笺（改变尺寸与页脚位置）；只共享色板不共享页面树（排版继续漂移）。
- **后续更新**：D35（2026-12-30）删除 `MoreMenu` 与顶栏 `⋯`；四项功能（备份与恢复 / 学科管理 / 导出勾选题 / 接收题目包）迁入「设置 → 数据」；D39（2026-12-30）再把导出勾选题 / 接收题目包移到设置首页，备份与学科管理仍在数据子页；D41 删除「纸笺 / 原生」切换与 `src/classic/**`，界面统一为纸笺单一风格，原绿松石配色并入「松石」配色；D42 把学科管理也移到设置首页。共用页面树、题库勾选与互传协议保持不变。

## D34 STATE.md 按用户指定恢复为七段，已否决方案只留在 DECISIONS（更新 D30）

- **背景**：用户 2026-12-29 要求在 `/compact` 前整理交接：`STATE.md` 明确按「目标 / 验收、现状、下一步、关键文件、有效命令、坑、未决问题」七段列出，并把新决策与原因、已否决方案统一放进 `DECISIONS.md`。D30 曾为缩短交接把「关键文件 / 命令」和「坑 / 已否决」合并成六段；实际查阅时需要跨段定位命令和坑。
- **原因**：把「改哪些文件」「跑什么命令」「有哪些坑」拆成独立段，下一轮可直接按标题定位；已否决方案只在 DECISIONS 维护一份，避免 STATE 摘要过期或与 DECISIONS 重复。
- **决定**：`STATE.md` 固定七段——目标 / 验收、现状、下一步、关键文件、有效命令、坑、未决问题；只写当前结论，不写过程。「已否决」不设栏目，只在 `docs/DECISIONS.md` 对应决策中记一句；过程仍交给 `git log` / `CHANGELOG.md` / `DECISIONS.md`。新对话先读顺序不变（STATE → README → DECISIONS）；纯文档整理按 D31 只 commit / push，不 bump 版本、不发版。
- **代价**：比六段多一段，每次交接要同步七段内容并确保测试数、版本 / 发布状态、命令与坑不过期；已否决方案的速查需打开 DECISIONS。
- **已否决**：继续使用 D30 的六段合并结构（关键文件 / 命令、坑 / 已否决混排，查阅时需跨段）；在 STATE 重复抄录已否决清单（与 DECISIONS 双写易过期）。

## D35 删除顶栏三个点菜单，备份 / 学科管理 / 题目互传并入「设置 → 数据」（更新 D20 / D33）

- **背景**：用户 2026-12-30 给出顶栏 `⋯` 展开菜单的截图（备份与恢复 / 学科管理 / 题目互传：导出勾选题、接收题目包），要求「三个点出的页面直接删了吧，把这些功能也搬进设置里」。当时顶栏已有主题切换与设置齿轮，三个点菜单与设置中心重复承载低频数据动作。
- **决定**：
  - 删除顶栏 `⋯` 按钮与 `MoreMenu` 弹层，删除 `src/components/MoreMenu.tsx` / `.module.css` / `.test.tsx` 及 `MoreIcon`；`AppLayout` 顶栏右侧只留主题切换与设置齿轮。
  - 四项功能全部进入 `/#/settings/data`：原有「备份与恢复」链接保留；新增「学科管理」链接（→ `/#/subjects`）；新增「题目互传」卡片，含「导出勾选题（N）」（未勾选时只提示不导出）与「接收题目包」两个整行按钮。卡片分为数据与备份 / 学科分类 / 题目互传三张；沿用 D32 行式排版、圆形色调图标与整行点按区域。
  - 设置首页仍只有「外观 / 数据 / 关于」三个入口；题库页保留勾选框、「全选 / 清除」与已勾选计数（导出前先选题），移动底坞「备份」和 `/#/backup` 页面不变。
  - 互传实现从 `MoreMenu` 移到 `SettingsDataPage`：导出调用 `exportSelectedTransfer` + `downloadText`，导入调用 `parseTransferPackage` + `importTransferPackage`，结果与错误仍用系统 `alert`；隐藏 `<input type=file>` 常驻数据页 DOM（D22）。互传协议、按 id 去重、不碰星数 / 历史 / 队列，以及 store / 数据库 / localStorage 键全部不变。
  - 两套界面共用同一页面树（D33），原生只换绿松石色板；按 D31 不 bump 版本 / `versionCode`、不构建发布资产、不创建 Release，验证后 commit / push，等用户明确下令再发版。
- **结果**：`npm run typecheck`、`npm run build` 通过；`npm test` **30 个文件 / 333 例全绿**；Puppeteer + Edge 真实浏览器 **143/143 断言**、60 张截图、0 外部请求 / console error / pageerror。6 种组合均无「更多功能」按钮 / `role=menu`，设置首页仍三入口，数据子页两项链接 / 两个动作按钮 / 隐藏文件框常驻且学科管理真实跳转；原生手机与纸笺桌面端到端完成勾选 → 齿轮 → 设置 → 数据 → 真实下载导出 JSON → 接收文件合并 1 题（统计 3 → 4、勾选清零）→ 回题库 4 题可见；三组跨模式 10 页 DOM 结构与尺寸一致。
- **代价**：备份 / 学科管理 / 互传都要多走一层（齿轮 → 数据），不再有全局快捷菜单；数据子页比原来长；以后新增低频动作要先决定是否继续放进数据子页。
- **已否决**：保留三个点按钮只去掉部分菜单项；把四项直接搬到设置首页（破坏 D32 三入口结构）；只删备份 / 学科管理、把互传留在题库页（不符合「这些功能也搬进设置」）；把题目互传拆成新的设置子页（本轮未要求，数据子页已能承载且不新增路由）。
- **后续更新**：D39（2026-12-30）按用户新要求把题目互传的导出勾选题 / 接收题目包从数据子页移到设置首页（隐藏文件框随迁，D22），备份与学科管理仍在数据子页；设置首页不再只有三入口。D35「把四项一起搬到设置首页」的否决只针对当时 D35 的整体搬迁，D39 只移动互传两项。D42（2026-12-30）再把学科管理移到设置首页，数据子页只剩统计与备份与恢复；并见 D41（界面统一为纸笺单一风格，删除 `src/classic/**` 与 `uiMode`）。

## D36 R14 调整为「仅更新检查联网」：自动检查、启动更新弹窗、更新详情页与关于页改版（更新 D9 / D15 / D35）

- **背景**：用户 2026-12-30 给出另一款应用「关于」页截图（版本、检查更新、自动检查更新开关「每天检查一次」、给作者点个 star、开源许可），要求照做并增加：进入软件时自动检查、发现新版本弹出「更新 / 暂不更新」按钮、在更新页面显示本次更新详情，这几个按钮都复刻。该需求与 README 的 R14 零网络（应用不发任何请求、Android 不申请 INTERNET 权限）直接冲突；经用户明确选择：允许**仅更新检查联网**、自动检查默认**开启**、每天检查一次、点下载只打开 GitHub 发布页（不自动下载安装）。
- **决定**：
  - **R14 改写为「仅更新检查联网」**：除手动 / 自动检查更新时向 GitHub 查询最新 Release 外，应用不发任何网络请求；不上传题库或任何本地数据、无第三方 SDK / 统计；Android manifest 只新增 `android.permission.INTERNET` 用于更新检查（D15 的「不申请网络权限」由本条更新，本地资源仍由 WebViewAssetLoader 拦截）。
  - **更新检查内核**（`src/features/update/update.ts`）：固定请求 `https://api.github.com/repos/Velestia-star/cuojian/releases/latest` 的只读 GET，`Accept: application/vnd.github+json`、`credentials: omit`、`referrerPolicy: no-referrer`、`cache: no-store`、12 秒 AbortController 超时；只解析并保留 `tag_name` / 标题 / 说明（最多 20,000 字符）/ 发布时间，发布页链接由合法 tag 拼出，不信任响应里的任意链接 / 资源 URL。版本号只认 `vX.Y.Z`（预发布 / 脏 tag 不提示更新），逐段数字比较。24 小时节流纯函数 `shouldAutoCheckUpdate`；关闭开关、从没查过、时间坏掉或记录在未来说明需查，未满 24 小时不查。
  - **状态与持久化**（`src/app/updateStore.ts`）：Zustand store 保存 `autoCheck`（默认 true）、`lastCheckedAt`、`checking`、`status`（idle / up-to-date / available / error）、`release`、`error`、`promptOpen`。仅写两个 localStorage 键：`cuojian:update:auto`（'1' / '0'，缺省为开）与 `cuojian:update:lastCheckedAt`；**不缓存 release**，不碰 IndexedDB / 备份 / 设置表。检查在发请求前记录时间（成败都记），自动模式失败静默、等下一日再试；同一时刻的自动 / 手动检查共享一个 in-flight 请求；只有自动检查发现新版本才 `promptOpen = true`，手动检查不弹启动弹窗。
  - **启动弹窗**（`src/components/UpdatePrompt.tsx`，挂在共用 `AppLayout`）：挂载即调 `runAutoCheck`；`promptOpen` 时显示模态 `role=dialog aria-modal=true`，标题「发现新版本 vX」、当前版本、按钮「更新」/「暂不更新」；Esc / 点遮罩等同暂不更新；焦点默认在「更新」，Tab 在弹窗内循环。「暂不更新」只关闭本次，不永久忽略版本。「更新」关闭弹窗并跳 `/#/settings/update`。弹窗不自动下载 / 安装。
  - **更新详情页**（`src/pages/SettingsUpdatePage.tsx`，路由 `/#/settings/update`）：显示新版本 / 当前版本 / 发布时间 / 「本次更新」说明；Markdown 只渲染标题、列表、粗体、行内代码、http(s) 链接，全部 React 节点，不使用 `dangerouslySetInnerHTML`；按钮「前往 GitHub 下载」（由 tag 拼出的 release 页，新窗口 + noreferrer）与「完整更新日志」。已是最新版本 / 检查失败、重试状态有对应页面；直接打开或刷新更新页且没有内存 release 时自动手动查询一次。不自动下载 / 安装。
  - **关于页改版**（`SettingsAboutPage`）：五行为版本（版本号 + 构建时间）、检查更新、自动检查更新开关（`role=switch`，默认 `aria-checked=true`，说明「每天检查一次」）、给错笺点个 star（GitHub 仓库外链）、开源许可（`/#/settings/licenses`）。移除旧「更新日志 / 开源地址」行；更新日志在更新详情页，开源许可页（`src/pages/SettingsLicensesPage.tsx` + `features/about/licenses.ts`）列出本应用 MIT 与直接依赖的组件 / 许可证（Dexie Apache-2.0，其余 MIT；构建测试工具单列）。手动「检查更新」发现新版本直接进更新详情页；已是最新 / 失败在关于页行内提示。关于页脚注与首页 / 备份页 / 底栏文案统一改为「数据只在本机；仅更新检查联网」。
  - **文案与权限**：README R14 / 数据与隐私 / Android 说明，`docs/WINDOWS-DESKTOP.md` 渲染层说明，应用 `appInfo` / `download.ts` 注释与 `BackupPage` 隐私脚注同步；Android manifest 加 INTERNET 权限并改注释。两套界面共用同一页面树 / update store，没有第二份实现。
  - 不改 store / Dexie / 备份格式 / 互传协议 / 调度 / 计星 / 判重 / 队列；不新增依赖。按 D31 不 bump 版本 / `versionCode`、不构建发布资产、不创建 Release；验证后 commit / push，等用户明确下令再发版。
- **结果**：`npm run typecheck`、`npm run build` 通过（CSS 约 86 KB）；`npm test` **35 个文件 / 377 例全绿**（更新相关新增 41 例 + 设置页补 3 例；`App.test.tsx` 显式关闭自动检查避免单测触网）。Puppeteer + Edge 真实浏览器 **173/173 断言**、76 张截图、0 预期外 console error / pageerror、0 其他外部请求；每种模式 × 视图覆盖 12 个页面并做三组同视口同主题 DOM 结构与外壳尺寸对照；自动检查弹窗在纸笺 / 原生深色手机验证「更新 / 暂不更新」、24 小时节流、满 24 小时再弹、刷新详情、关闭自动检查后不请求而手动仍可用；两种界面浅色手机验证手动检查已是最新与模拟 503 失败；所有 API 由请求拦截注入合成 v9.9.9 响应（故意 503 产生的浏览器资源错误单独剔除）。脚本与结果在仓库外 `.tmp/qa-update-check/`。
- **发布**：随 **v0.4.7**（2026-12-30）三端同版本上线：`package.json` / `package-lock.json` = 0.4.7，Android `versionCode 10` / `versionName "0.4.7"`；GitHub Release `v0.4.7` 同时提供 `CuoJian-0.4.7-Setup.exe`（105,277,637 字节，SHA-256 `0C8A91243FD918A6708C01EF26F094B03A6FC0F477FE79AC801D400D36022989`）与 `cuojian-0.4.7.apk`（3,946,369 字节，SHA-256 `84F1E3E9034E6C946CBC9816B18BE1B222DA97F024F1804FE6907BDDB6FA48C9`），APK 已核对签名证书仍为 `cc6876…26f8`、权限仅 `INTERNET`（另含 AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`），远端资产 size / SHA-256 与本地一致。
- **代价**：R14 不再是零网络，应用默认每天至少会访问一次 GitHub API，离线启动时自动检查失败但静默；GitHub API 的可用性 / 限流会影响检查；`暂不更新` 不永久忽略版本，次日仍会提示；没有应用内下载 / 自动安装，Android 用户仍需在浏览器下载 APK 并覆盖安装（APK 需在真机重新验证更新检查与打开外链）；Electron 壳 / Android WebView 的真实联网行为未在本轮实测；新增 2 个 localStorage 键和 Android INTERNET 权限；首次请求时间在失败时也记下，极端离线用户要等约一天才重试自动检查。
- **已否决**：保持零网络只复刻界面（用户明确选择「仅更新检查联网」）；自动检查默认关闭（用户明确选择默认开启）；应用内自动下载并安装更新（需 Android 安装权限、Windows 未签名 SmartScreen，本轮不在范围）；把更新检查放到 Electron 主进程 / Android 原生插件（三端会分叉，且 Android 仍需 INTERNET，统一走前端 fetch 更简单）；缓存完整 release 到 localStorage（说明可能几十 KB，且刷新详情页重新查询即可）；永久忽略某版本 / 不再提示（需求只要求「暂不更新」）；用 `dangerouslySetInnerHTML` 渲染 Release 说明（XSS 风险）；自动检查失败也每次启动重试（离线时每次启动都请求，选择失败也记时间、次日重试）。
- **后续更新**：D43（2026-12-31）按用户新要求加入应用内下载、SHA-256 校验与系统安装（Android / Windows）；D36 当时「应用内自动下载并安装更新」的否决只对当轮范围有效。R14 的联网范围亦由 D43 补充为「仅更新相关联网」。

## D37 发版前在最终版本构建上复跑浏览器验收，并核对 APK 权限 / 签名 / 内置版本

- **背景**：v0.4.7 发布时，版本号 bump 会改变 `__APP_VERSION__`、Android `versionCode` / `versionName`、APK 内 bundle hash 和三端产物；只沿用上一轮（v0.4.6 构建）的 QA 结果，不能证明实际发布出去的包行为一致。D36 又把 R14 改为仅更新检查联网、Android manifest 新增 INTERNET，发布前必须确认 APK 权限没有多申请。
- **原因**：发版验收对象应是最终会被用户下载的构建，而不是上一个提交的构建；权限 / 签名 / 内置版本是用户更新时直接依赖的事实，必须在发布前从最终 APK 中核对，不能靠源码推断。
- **决定**：
  - 收到用户当轮明确发版指令后，先 bump 版本并重建三端；在无空格副本中以最终版本构建复跑 Puppeteer + Edge 真实浏览器验收（允许只替换版本相关断言 / 期望值，不改断言逻辑），记录断言数、截图数、console / pageerror / 外部请求结果。
  - Android 发布前必须核对：`aapt2 dump badging`（包名 `com.cuojian.app`、`versionCode` / `versionName`、权限清单仅有 `INTERNET` 网络权限，另记 AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`）；`apksigner verify --print-certs`（签名证书 SHA-256 与既有证书一致）；APK 内 `assets/public` 的版本号与关键文案；Windows Setup 的 PE `ProductVersion`。发布后核对 Release 资产 size / SHA-256、latest 标签、CI 与 Deploy to GitHub Pages。
  - QA 结果、最终构建路径、发布说明与资产校验结论写回 STATE / CHANGELOG / DECISIONS；QA 仍不访问真实 GitHub API，使用请求拦截注入合成版本响应（真实联网 / 真机由单独未验证边界标注）。
  - 该流程随 **v0.4.7**（2026-12-30）首次执行：最终 v0.4.7 构建 QA **173/173 断言、76 张截图**，0 预期外 console error / pageerror / 其他外部请求（`.tmp/qa-v047/`）；APK 确认 `versionCode 10` / `versionName 0.4.7` / 网络权限仅 `INTERNET` / 签名证书 `cc6876615ec1763302a8d29a103b8c0450ad766810ddc61c894b7019319926f8` / bundle `index-DhzFH3un.js` 含 0.4.7 与「自动检查更新」；Setup PE `ProductVersion 0.4.7`；发布后 CI / Pages success、Release 资产远端 size / SHA-256 与本地一致。
- **代价**：每次发版多一轮最终构建 QA（数分钟）和一次版本断言替换；QA 脚本目前硬编码版本号，复制替换时要用 `v0.4.x` → 目标版本并核对，存在漏改风险；最终构建 QA 仍使用合成的 GitHub API 响应，不能替代 Android 真机 / Electron 真实联网验证。
- **已否决**：直接复用上一轮构建的 173/173 结果作为 v0.4.7 发版验收；只跑单测与构建就发版；只看 APK 文件名 / 大小而不核对权限、签名与内置版本；为了让旧 QA 脚本原样复用而不再对最终版本复跑。
- **后续更新**：v0.4.8（2026-12-30）发布前同样在最终版本构建上复跑：外观专项 36/36、全量页面回归 123/123、返回手势 50/50（合计 209 断言、81 张截图，`.tmp/qa-v048/`），APK `versionCode 11` / `versionName 0.4.8`、仅 `INTERNET` 网络权限、签名证书 `cc6876…26f8`、内置 bundle `index-CSMw2vvY.js` 与 Setup PE `0.4.8` 均核对通过；Release 资产远端 size / SHA-256 与本地一致。

## D38 Android 系统返回（左右边缘滑动 / 返回键）按页面层级逐级退回，题库再返回才退出

- **背景**：用户 2026-12-30 反馈在「设置 / 外观」等页面时，手机上从屏幕左侧或右侧边缘滑动会直接退出应用。原因是 Capacitor 壳（`BridgeActivity`）默认不接管系统返回，也没有注册返回插件，Android 直接把 Activity 结束掉。
- **原因**：手机用户习惯用系统返回手势（手势导航下左右边缘都是返回）或返回键回上一页；直接退出既丢当前页面上下文，也和页面左上角的返回按钮不一致。用户要求「退回上一级，直到回到题库页面，再滑动才退出 App」。
- **决定**：
  - 原生 `android/app/src/main/java/com/cuojian/app/MainActivity.java` 通过 `getOnBackPressedDispatcher().addCallback(...)` 注册 `OnBackPressedCallback`，拦截系统返回（三键返回键 / 左右边缘滑动手势 / 硬件键）；随后在 WebView 执行 `window.__cuojianHandleBack()`，只有结果不是 `true` 才 `finish()` 退出 App；WebView 尚未就绪时也直接结束 Activity。
  - 前端 `src/app/backNavigation.ts` 维护显式父级表：`/settings` → `/`；`/settings/appearance|data|about` → `/settings`；`/settings/update|licenses` → `/settings/about`；`/new`、`/practice`、`/summary`、`/backup`、`/subjects` → `/`；`/` 返回 `null` 表示再返回就退出。末尾斜杠归一；未知路径回题库而不是退出。
  - `src/app/BackButtonBridge.tsx` 挂在 `App.tsx` 的 `HashRouter` 内、`AppRoutes` / 界面模式之外，向 `window.__cuojianHandleBack` 注册处理函数：有父级则 `navigate(target, { replace: true })` 并返回 `true`；题库首页返回 `false`，由原生壳退出。卸载 / 路由变化时更新或清理；纸笺与原生共用。
  - 不改网页端浏览器返回、不拦截 JS 触摸事件、不新增 npm 依赖（未引入 `@capacitor/app`）、不改数据 / R14 联网 / Android 权限；以后新增页面必须同步在 `PARENT_ROUTE` 补父级。
  - 按 D31 本轮只提交 / 推送，不 bump 版本、不构建发布资产、不创建 Release。
- **结果**：`npm run typecheck`、`npm test` **37 文件 / 393 例全绿**（新增 `backNavigation.test.ts` 14 例与 `BackButtonBridge.test.tsx` 2 例）、`npm run build` 通过；Puppeteer + Edge 返回流程验收 **74/74 断言**、18 张截图（纸笺 / 原生 × 深浅色 390×844 手机 + 两套 1280×900 深色桌面，含点击进入、逐级返回、题库 `false`、更新 / 许可 → 关于 → 设置 → 题库、学科管理 / 备份 / 录入 → 题库，0 console error / pageerror / 外部请求；脚本与结果在仓库外 `.tmp/qa-back/`）；原有全量浏览器验收 **173/173** 无回归（`.tmp/qa-back-full/`）。Android 离线 `assembleDebug` 构建成功，`javap` 确认 `MainActivity` 注册了 `OnBackPressedCallback`、内部类调用 `handleWebBack`，`handleWebBack` 调用 `evaluateJavascript` 并比较 `"true"`；APK 的 `classes4.dex` 含 `__cuojianHandleBack`、debug 包权限仍只有 `INTERNET` 与 AndroidX 动态接收器权限、bundle 含桥接代码。
- **代价**：页面层级表是手写映射，新页面漏补会退回题库而不是报错；系统返回不再走 WebView 历史，改为按显式层级 `replace` 跳转，浏览器前进/后退历史与 App 内系统返回从此是两条独立语义；前端处理是异步的 `evaluateJavascript`，极端情况下 WebView 无响应时返回不生效；真机手势与硬件键尚未实测。
- **已否决**：在 `MainActivity` 里直接 `webView.goBack()` / 依赖浏览器历史（从底部导航跳到别的页再返回可能回到非预期页面；深链刷新或在题库首页仍可能退出；不满足「在题库再返回才退出」）；引入 `@capacitor/app` 插件（官方方案但要新增依赖与原生插件、APK 体积增加，本需求用 `OnBackPressedCallback` 已足够）；只在 JS 监听 `popstate` / `hashchange`（系统返回从未到达 WebView 就退出了）；所有页面一律一键回题库（用户要求逐级上一级）；只处理设置页面（其他页面仍直接退出，行为不一致）；用 JS 监听屏幕边缘触摸来模拟滑动返回（会与 WebView 滚动、输入和系统手势冲突，且系统手势本来就是返回事件）；调用 `onBackPressed()` 弃用路径而不注册 `OnBackPressedCallback`（新版 Android 预测性返回不保证触发）。

## D39 题目互传（导出勾选题 / 接收题目包）从数据子页移到设置首页（更新 D35）

- **背景**：用户 2026-12-30 指出当前入口在「设置 → 数据」里，要求「把接收和导出题包两个按钮从数据里移出去，放设置里」。D35 曾把两项动作随备份 / 学科管理一起放进 `/#/settings/data` 的「题目互传」卡片；用起来要先齿轮 → 设置 → 数据两跳。
- **原因**：用户希望这两个常用数据动作在「设置」首页就能直接看到、直接点击；数据子页只承载统计、备份与恢复、学科管理。若两处都放会重复且易失配，若再开子页反而层级更深。
- **决定**：
  - `SettingsPage`（`/#/settings`）在「外观 / 数据 / 关于」导航卡片下方渲染一张 `aria-label="题目互传"` 的卡片：「导出勾选题（N）」与「接收题目包」两个整行按钮 + 常驻隐藏 `<input type=file>`；导出前仍需先在题库列表勾选题目，未勾选只提示不导出；导出完成提示里的路径从「设置 → 数据」改为「设置」。导出 / 接收逻辑、D22 常驻文件框、按题目 id 去重合并、不碰星数 / 错题次数 / 历史 / 队列等语义从 `SettingsDataPage` 原样迁移，不改 store / 数据库 / 互传协议 / 路由 / localStorage / 调度 / 计星 / R14，不新增依赖 / 权限 / 路由。
  - `SettingsDataPage`（`/#/settings/data`）移除题目互传卡片、导出 / 接收函数与隐藏文件框，只保留数据统计、备份与恢复、学科管理；设置首页三个入口行与子页层级不变（D32），但首页不再只有三个入口，而是多出两个动作按钮。
  - 两套界面共用同一个 `SettingsPage`；补测试：设置首页有互传按钮 / 文件框 / 导出与导入逻辑，数据子页没有；浏览器 QA 在设置首页完成真实导出下载与选文件合并。
- **结果**：`npm run typecheck`、`npm run build` 通过；`npm test` **37 个文件 / 396 例全绿**（`SettingsPage.test.tsx` 17 例）；Puppeteer + Edge 设置 / 作者专项 **43/43 断言**（6 种界面 / 主题组合、18 张截图、`.tmp/qa-settings/`）：设置首页三入口 + 「导出勾选题（1）」+「接收题目包」+ 常驻文件框；真实下载 JSON 含 1 道勾选题；真实上传互传包新增 1 题、设置首页数据摘要从 3 题变 4 题、勾选清零；数据子页不再有互传按钮 / 文件框且备份 / 学科管理仍在。全量回归 179/179、返回手势回归 74/74，0 console error / pageerror / 外部请求。
- **代价**：设置首页从此不只是三入口导航，视觉上多一张动作卡片；D35 文档 / 旧截图中的「设置 → 数据里的互传」描述成为历史；导出提示文案与 README / CHANGELOG / DECISIONS / STATE 需要同步；以后如果再加动作，设置首页会继续变长，需要再评估分组。
- **已否决**：在数据子页与设置首页同时保留互传入口（重复动作、状态与文案需两处维护）；给题目互传再开一个三级设置子页（用户明确要求放设置里，而且层级更深）；只移动按钮、把隐藏文件框留在数据子页（用户选完文件后 change 事件送不到已卸载 / 另一路由的 input，D22 会回归为「选完没反应」）；顺带改互传协议 / 合并去重 / 清空勾选 / 队列语义（本轮只要求移动入口）。

## D40 关于页新增「错笺作者」区：GitHub 与 B站 个人主页外链

- **背景**：用户 2026-12-30 给出 DSH Go 的关于页截图（顶部 检查更新 / 自动检查更新 / 点 star / 开源许可，下方「DSH Go 原作者」卡片带个人主页外链），要求在关于下面「像图中这样加上作者，点击可以跳转到浏览器的 github 或 b站对应的个人主页」；GitHub 是仓库 owner `Velestia-star`，B站是图 2 搜索结果的第一个用户 `beckam-`。
- **原因**：给作者署名并提供联系 / 关注入口；外链应与现有「给错笺点个 star」「下载更新」保持一致的外部打开方式，不把 `about` 页面的网络 / SDK 边界扩大；用 UID 而不是昵称搜索链接，避免同名或改名后指错人。
- **决定**：
  - `src/features/about/appInfo.ts` 新增 `AUTHOR_GITHUB_URL = 'https://github.com/Velestia-star'` 与 `AUTHOR_BILIBILI_URL = 'https://space.bilibili.com/494890811'`。B站账号核对（2026-12-30 通过 B站用户搜索接口）：第一个结果 `beckam-`，`mid=494890811`，LV5，6 粉丝，1 个视频，与图 2 完全一致；不使用 `search.bilibili.com` 或昵称 URL。
  - `SettingsAboutPage` 在「关于错笺」卡片（`section[aria-label="关于错笺"]`）下方、页脚说明上方新增 `<section aria-labelledby="settings-author-title">`：可见标题 `错笺作者`（`h2`）+ 一张卡片，两行外链「GitHub 主页」/ 提示 `@Velestia-star` 与「B站主页」/ 提示 `beckam-`；每行 `target="_blank" rel="noreferrer noopener"`，右侧用 `ExternalLinkIcon`（`Icons.tsx` 新增）；用设置页既有 `linkRow` 整行点按样式，新增小号 `.sectionTitle` 与 `.authorSection` 布局，不改其它页面。
  - 外链沿用既有机制：网页新标签页；Electron `setWindowOpenHandler` / `will-navigate` 调 `shell.openExternal`；Android Capacitor `BridgeWebViewClient.shouldOverrideUrlLoading` → `bridge.launchIntent` 由系统浏览器打开。应用内不 fetch / 不内嵌这两个主页，不新增权限 / 依赖 / R14 联网请求。
  - 验证：`src/features/about/appInfo.test.ts` 7 例（含两个作者 URL）；`src/pages/SettingsPage.test.tsx` 17 例（作者区 `h2`、两条链接 `href` / `target` / `rel` / 文案）；Puppeteer + Edge 专项 43/43 断言确认作者区位于关于卡片之后、两条外链属性正确、6 种组合 0 外部请求。真机 / Electron 点击外链实际打开系统浏览器未实测。
- **代价**：作者账号 / 主页 URL 硬编码在常量，换账号或平台改 UID 需要改代码并发版；依赖第三方主页可用性；关于页多一个区块；未实现截图里的「4/6 枚藏品」之类数据（错笺没有对应功能，不编造）。
- **已否决**：GitHub 外链指到仓库 `Velestia-star/cuojian` 而不是个人主页（用户明确要个人主页）；B站用搜索页 / 昵称拼 URL（不稳定、可能指错）；在应用内用 WebView / fetch 打开或抓取主页（违反 R14、无必要且增加权限 / 复杂度）；照搬截图的「藏品数」行（没有对应功能与数据）；同时加 X、个人网站等（用户只要求 GitHub 与 B站）；把作者区放进设置首页或开源许可页（用户要求在关于下面）；使用内联 SVG / 新图标库代替现有 `Icons.tsx` 加一个 `ExternalLinkIcon`（无必要新依赖）。

## D41 外观页重排为「明暗 / 配色 / 界面风格」；统一为纸笺单一风格，原「原生」并入「松石」配色

- **背景**：用户 2026-12-30 给出两张参考截图（一张是竖排主题包列表，一张是顶部明暗大按钮 + 配色小圆 + 功能图标），要求外观页顶部放明暗按钮、然后放配色（不要照搬图，不用自定义调色，只放几个带名字的颜色小圈），再下面放界面风格（竖排、不做自定义 / 导入、只放目前唯一风格），并指出纸笺与原生好像只有颜色不一样，风格应该是一样的。
- **原因**：现有外观页把「界面风格（纸笺 / 原生）」与「主题（明暗）」并列，实际两套界面共用同一页面树、仅色板不同；继续把颜色差异当风格会重复。用户要的是：明暗、配色、界面风格三个角色清晰，配色只要少量预设，不要主题包工坊的复杂度。
- **决定**：
  - **统一界面风格**：删除 `src/classic/**`（`App.tsx` / `classic.css` / `App.test.tsx`）、`src/app/uiMode.tsx` 与 `uiMode.test.ts`；`App.tsx` 不再包 `UiModeProvider`、不再选 `ClassicApp`，直接渲染 `MainRoutes`；`main.tsx` 不再加载 `classic.css`；`useTheme.ts` 不再按 `data-ui` 切 `theme-color`，只按 light / dark；页面不再出现「原生」切换或 `.classicRoot`。
  - **配色模块**：新增 `src/app/palette.ts`，`PALETTE_STORAGE_KEY = 'cuojian:palette'`，默认 `terracotta`；六个配色 陶土 / 松石 / 雾蓝 / 暮紫 / 琥珀 / 石墨，模块加载即写 `html[data-palette]`；`usePalette()` 提供 palette / label / setPalette；脏数据回默认；旧 `cuojian:ui === 'classic'` 且没有新配色记录时解析为 `turquoise`（松石），不再写 `cuojian:ui`。
  - **CSS 配色 token**：`global.css` 为五个非默认配色各声明 `:root[data-palette='…']:not([data-theme='dark'])` 与 `:root[data-theme='dark'][data-palette='…']` 的 `--accent` / `--accent-strong` / `--accent-soft` / `--accent-ink`；只换 accent 系，底色 / 墨色 / 语义色不变。`btnPrimary`、`bootSeal`、`seal`、选择项与结算环等原来的陶土渐变 / 阴影改用 `color-mix` 跟随 accent。
  - **外观页结构**：`SettingsAppearancePage` 改为三个纵向区块（各带 `h2` `sectionTitle` + 卡片）：① **明暗**：`role="group" aria-label="明暗"`，三张带纸笺预览的按钮卡片（浅色 / 深色 / 跟随系统），与顶栏月亮按钮共用 `useTheme`；② **配色**：`role="group" aria-label="配色"`，六个带名字的小圆点按钮（`aria-pressed`、选中圈 + 对勾，内联 `palette.swatch`），无颜色选择器 / 滑杆 / 导入；③ **界面风格**：竖排列表只有静态一项「纸笺」+ 勾选标记，无按钮 / 自定义 / 导入，页面不出现「原生」字样。设置首页外观摘要改为「配色 · 明暗」（如「陶土 · 浅色」）。
  - 不改 store / 数据库 / 备份 / 调度 / 计星 / R14 / 权限 / 依赖；新配色仅新增 1 个 localStorage 键 `cuojian:palette`，`cuojian:ui` 只读用于迁移。
- **结果**：`npm run typecheck`、`npm run build` 通过（CSS 约 89 KB、JS 约 401 KB）；`npm test` **36 个文件 / 396 例全绿**（删除 `uiMode.test.ts` 3 例与 `classic/App.test.tsx` 1 例，`undoToastTheme.test.ts` 3 → 2 例，`BackButtonBridge.test.tsx` 2 → 1 例，`SettingsPage.test.tsx` 17 → 18 例，新增 `palette.test.ts` 5 例）；Puppeteer + Edge 外观专项 **36/36 断言**、17 张截图（`.tmp/qa-appearance/`：4 组合 + 旧 classic 迁移；三区块顺序、6 个配色逐个换色与落盘、明暗切换保留配色、外观摘要、无自定义 / 导入 / 原生）、全量页面回归 **123/123**、52 张截图（`.tmp/qa-appearance-full/`）、返回手势回归 **50/50**（`.tmp/qa-back-appearance/`）；全部 0 console error / pageerror / 外部请求。
- **发布**：随 **v0.4.8**（2026-12-30）三端同版本上线：`package.json` / `package-lock.json` = 0.4.8，Android `versionCode 11` / `versionName "0.4.8"`；GitHub Release `v0.4.8` 同时提供 `CuoJian-0.4.8-Setup.exe`（105,248,065 字节，SHA-256 `B90F2006884D215A8F5A597B7835A50332517500C4EF8708B2F5708D4388C748`）与 `cuojian-0.4.8.apk`（3,948,458 字节，SHA-256 `14D03E16B592ED765E717A1E2917032045867CC7AFDE877089188AA856F60472`）；最终构建复跑外观 36/36、全量 123/123、返回 50/50（合计 209 断言、81 张截图，`.tmp/qa-v048/`）；APK 已核对签名证书仍为 `cc6876…26f8`、权限仅 `INTERNET`（另含 AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`），Windows Setup PE `ProductVersion 0.4.8`；发布提交 `bffaa3c` 的 CI / Deploy to GitHub Pages 均 success，Release 两资产远端 size / SHA-256 与本地一致，`latest` = v0.4.8。
- **代价**：删除经典界面代码与相关测试（`classic.css` 约 112 行）；旧「原生」用户迁到松石配色后底色 / 玻璃差异不再保留（纸笺版式 + 松石 accent）；`cuojian:ui` 变为只读迁移线索；后续新增配色需同时改 `palette.ts` 与 `global.css`；主题语义中不再有 `data-ui`。
- **已否决**：保留「纸笺 / 原生」两项当界面风格（用户已指出只有颜色不同）；把「原生」做成配色之外的独立模式（与统一风格冲突）；照搬图 2 的明暗卡片 / 配色滑杆 / 自定义调色 / 跟随壁纸（用户明确不要一模一样、不要自主调色）；照搬图 1 的主题包、自定义创建与导入（用户明确不要自定义导入）；只做静态展示而不让配色生效；配色同时改背景 / 墨色 / 语义色（范围过大、对比度难保证）；保留 `classic.css` 只隐藏切换入口（仍留下两套色板与旧偏好不确定性）。

## D42 学科管理从数据子页移到设置首页

- **背景**：D39 刚把题目互传的两个按钮移到设置首页，用户同日又要求「数据里的那个学科管理也放出去」。
- **原因**：数据子页只承载统计与备份恢复；学科管理是页面导航入口，与题目互传动作一样不应多走一层（设置 → 数据）。与 D39 保持入口一致。
- **决定**：
  - `SettingsDataPage` 移除「学科分类」卡片与「学科管理」`Link`（保留数据统计与「数据与备份」卡片里的「备份与恢复」）。
  - `SettingsPage`（设置首页）在「题目互传」卡片下方新增 `section aria-label="学科分类"` + `Link to="/subjects"` 整行入口（BookIcon + 标题 + 说明 + 右箭头，`aria-describedby` 指向说明），与 D39 的互传卡片成组；三入口导航行仍为 外观 / 数据 / 关于。
  - `/subjects` 路由、学科分组逻辑、`setting.subjectGroups`、备份 / 恢复、权限 / 数据 / R14 均不变；不新增依赖或路由。`SettingsPage.test.tsx` 验证首页有学科管理入口、数据子页无学科管理 / 互传按钮 / 文件框；浏览器 QA 点击首页入口真实跳转 `/#/subjects`。
- **结果**：随 D41 一起 `npm run typecheck`、`npm test` **36 个文件 / 396 例**、`npm run build` 通过；外观专项 **36/36**（含学科管理真实点击与数据页清理）、全量回归 **123/123**、返回回归 **50/50**、0 console error / pageerror / 外部请求；随 v0.4.8（2026-12-30）发布。
- **代价**：设置首页更长（三入口 + 题目互传卡片 + 学科管理卡片），以后新增入口需评估是否继续堆首页；数据子页内容变少；文档 / 截图中的「设置 → 数据 → 学科管理」路径成为历史。
- **已否决**：数据子页和设置首页同时保留入口（重复、路径不明）；把学科管理留在数据子页只换标题；为学科管理新增设置子页（已有 `/subjects` 页面）；把备份与恢复也一并移到首页（用户未要求，备份仍在数据子页）；改动学科分组逻辑 / 数据模型（入口调整不碰实现）。

## D43 应用内更新：Android / Windows 在 App 内下载、校验并安装；Release 正文只写用户向更新简介

- **背景**：用户 2026-12-31 给出更新详情页截图，指出两件事：GitHub Release 正文里的 SHA-256、断言数、APK 校验、未验证等内部信息不该出现在给用户看的更新简介里；更新按钮只是跳 GitHub 发布页，用户希望像 dsh-go 那样在 App 内查 GitHub Release、下载、校验并调系统安装器。
- **原因**：更新详情页直接渲染 GitHub Release body；此前的发布说明按内部验收写成，不适合用户阅读。用户既然点了「更新」，应尽量在 App 内完成，不应迫使用户去浏览器找对应安装包；Android 与 Windows 有系统安装器，浏览器没有该能力。dsh-go 的做法（App 自己查 Release、下载、SHA-256 校验、系统安装器）可以借鉴思路，但不照搬其 AGPL 代码、增量补丁与多线路体系。
- **决定**：
  - **Release 正文只写用户可读内容**：`.tmp/release-notes-v*.md` 只保留摘要 / 变更 / 修复等用户内容，不写内部验证、断言数、SHA、测试细节；这些留在 `CHANGELOG.md` / `STATE.md` / 发布日志。v0.4.8 的 GitHub Release 正文已回填为纯用户向说明（资产文件与 SHA-256 不变）。
  - **资产解析**：`parseReleasePayload` 读取 `assets`，只认固定命名 `cuojian-<tag>.apk` / `CuoJian-<tag>-Setup.exe`、正大小与 `sha256:<hex>` digest；下载地址由 `REPO_URL + /releases/download/<tag>/<name>` 拼出，不信任 API 的 `browser_download_url`；缺 digest 则该平台退回发布页链接。
  - **Android（`AppUpdateInstaller` + MainActivity 的 `CuojianUpdater` JS 桥）**：后台下载到应用 `cache/updates/`，边下边算 SHA-256，校验大小与摘要后经 FileProvider 启动系统安装器；manifest 新增 `REQUEST_INSTALL_PACKAGES`（不申请存储权限）；Android 8+ 未授权「安装未知应用」时返回 `needsPermission`，更新页引导去系统设置，返回后继续安装；不覆盖 / 不自动接受安装，用户仍要在系统确认框点安装。
  - **Windows（`electron/preload.cjs` + `electron/updater.cjs` + main.cjs IPC）**：主进程从固定 GitHub Release 地址下载 `CuoJian-<ver>-Setup.exe` 到 `%APPDATA%\CuoJian\updates`，校验大小与 SHA-256；用户确认「退出并安装更新」后主进程延迟启动 PowerShell：`Start-Process setup -ArgumentList '/S' -Wait` 运行现有 NSIS 安装器，再重新打开 `process.execPath`，随后 quit。渲染层只通过 preload 暴露的 `cuojianDesktop` API；`nodeIntegration:false` / `contextIsolation:true` / `sandbox:true` 保持。下载、取消与状态由主进程持有，页面卸载 / 返回仍可恢复读取。
  - **更新页（`SettingsUpdatePage` + `useNativeUpdate`）**：Android / Windows 有 asset 时主按钮为「下载更新」→ 下载 / 校验进度（可取消）→「打开安装界面」/「退出并安装更新」；`needs-permission` 引导；`error` 可重试；浏览器版仍为「前往 GitHub 下载」；「完整更新日志」和发布页外链保留。页脚 / 设置 / 备份页的联网文案改为「仅更新相关联网」。
  - **R14 边界**：联网仍仅限更新相关：`api.github.com` 只读 GET（原有）+ 用户确认更新后下载固定 GitHub Release 资产（`github.com/Velestia-star/cuojian/releases/download/...`，Windows 可重定向 `release-assets.githubusercontent.com`）；不新增第三方统计 / SDK，不上传题库；下载在 Android 原生 / Electron 主进程而非渲染层 fetch。
  - **不改**：数据模型、数据库、备份格式、题目互传、调度 / 计星 / 判重 / 队列；Android `versionCode` / 版本号只在用户当轮明确下令的发布提交里变更（D31）。
- **验证**：`npm run typecheck`、`npm test` **38 个文件 / 406 例**、`npm run build` 通过（CSS 约 90 KB、JS 约 409 KB）；Puppeteer + Edge 应用内更新专项 **21/21 断言**、8 张截图（`.tmp/qa-inapp-update/native/`：Android 深 / 浅色手机 + Windows 浅 / 深色桌面，注入假原生桥，验证固定下载地址 / SHA / 大小、进度、完成状态、未知来源授权后继续安装、Windows 退出安装）；全量页面回归 **123/123**、52 张截图（`.tmp/qa-inapp-update/full/`）；返回手势回归 **50/50**、12 张截图（`.tmp/qa-inapp-update/back/`）；全部 0 console error / pageerror / 外部请求。Android 离线 debug 编译通过，`aapt2` 权限为 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`，dex 含 `CuojianUpdater` / `startDownload`；`javap` 核对 `@JavascriptInterface` 方法齐全。Windows `npm run desktop:build` 通过，asar 包含 `main.cjs` / `preload.cjs` / `updater.cjs`；本地集成测试 5/5（302 重定向、300KB 下载、SHA 不符 / 大小不符拒绝并清理、外部地址拒绝），32.3 秒持续下载不会被 30 秒空闲超时误杀。真实 v0.4.8 Setup 的 GitHub 全量下载在本机网络下未能完成（302→200 与首包可达，但速率约每秒几十 KB），真实 Windows 静默安装 / 自动重启与 Android 真机下载 / 系统安装器 / 授权流程**未验证**；v0.4.8 Release 正文已回填并确认不含 SHA-256 / 「其它」等内部段落。
- **代价**：Android 新增 `REQUEST_INSTALL_PACKAGES` 权限，用户需在系统设置允许「安装未知应用」；Windows 更新会退出并静默安装（失败时用户可能看不到具体原因），且 Setup 仍未签名；下载文件留在应用缓存 / `%APPDATA%\CuoJian\updates`（启动时清理 24 小时前的旧文件）；仍需用户确认系统安装框；Release 正文不再包含校验信息（需要校验值的人看 GitHub Assets 或 `STATE.md`）。
- **已否决**：继续只外链 GitHub（用户明确要求像 dsh-go 一样应用内更新）；照搬 dsh-go 的增量补丁、多线路镜像与 PackageInstaller 会话（体量过大，错笺先做整包 + SHA-256 + 系统安装器；也不照搬其 AGPL 代码）；在渲染层直接 fetch 大文件并写文件（Android WebView / Electron 沙箱权限不同）；把 Release 正文里的「校验 / 其它」在渲染时过滤掉（发布说明本身应是用户向，过滤会掩盖问题）；Windows 引入 electron-updater / 自动签名更新（未签名，需新增依赖与配置，先走现有 NSIS Setup）；下载后未经摘要校验就安装（哈希不匹配必须拒绝）。
- **发布**：随 **v0.4.9**（2026-12-31）三端同版本上线：`package.json` / `package-lock.json` = 0.4.9，Android `versionCode 12` / `versionName "0.4.9"`；GitHub Release `v0.4.9` 同时提供 `CuoJian-0.4.9-Setup.exe`（105,255,835 字节，SHA-256 `C9A0192E5BF2B5D1288DD364671E656432DD7B57B3DEAC88648D3E8B69867791`）与 `cuojian-0.4.9.apk`（3,955,768 字节，SHA-256 `C6B8CDE79845607C44FB7D1410C8365EDCADB8106DC09D59233DC17DEED5BF51`）；最终构建复跑应用内更新 21/21、全量 123/123、返回 50/50（合计 194 断言、72 张截图，`.tmp/qa-v049/`）；APK 已核对 `versionCode 12` / `versionName 0.4.9` / 权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` / 签名证书 `cc6876…26f8` / bundle `index-B3IpN2T4.js`；Windows Setup PE `ProductVersion 0.4.9`；发布提交 `1a79ca5` 的 CI / Deploy to GitHub Pages 均 success（回填提交 `2659d4c` 亦 success），Release 两资产远端 size / SHA-256 与本地一致，`latest` = v0.4.9；Release 正文已确认只保留用户向说明；v0.4.8 及更早版本仍没有应用内更新，首次升级到 v0.4.9 需手动下载（Release 说明中已写明）。

## D44 关于页手动检查更新的结果改用底部 Snackbar 提示

- **背景**：用户 2026-12-31 给出 DSH Go 关于页截图：点「检查更新」后页面底部弹出「已是最新版本」轻提示，希望错笺也在底部弹出。当时错笺关于页只在行内说明里显示结果。
- **原因**：行内说明字小、在手机上容易被忽略；底部 Snackbar 更醒目、会自动消失，符合移动端一次性反馈习惯；用现有主题 token 做玻璃底，与纸笺风格一致。用户只要求手动点检查后的底部提示，不涉及更新检查逻辑。
- **决定**：
  - 新增共用 `src/components/Snackbar.tsx` + `Snackbar.module.css`：`position: fixed` 底部居中，`role="status"` / `aria-live="polite"` / `aria-atomic="true"`，显示 **2.4 秒** 后自动调用 `onDismiss`；卸载时清理计时器；同一提示重新弹出由调用方换 `key` 重新挂载。桌面距底 28px、宽最多 560px；手机（≤760px）位于底坞上方 `calc(88px + env(safe-area-inset-bottom))`，宽 `calc(100vw - 24px)`。
  - 视觉沿用 D28：`background: color-mix(in srgb, var(--bg-soft) 94%, transparent)` + `color: var(--ink)` + 玻璃模糊 / 边框 / 阴影；不反转配色、不新增 token。
  - 关于页手动检查：`up-to-date` → 「已是最新版本」；`error` → 「检查更新失败，请检查网络后重试」；`available` 仍直接 `navigate('/settings/update')`；自动检查不弹 Snackbar；行内说明保留。
  - 不改 `updateStore`、联网范围、存储键、权限、数据或 Android / Electron 原生代码；版本号不变（D31 等待发版指令）。
- **验证**：`npm run typecheck`、`npm test` **39 个文件 / 410 例**、`npm run build` 通过（`Snackbar.test.tsx` 3 例 + `SettingsPage.test.tsx` 手动检查底部提示 1 例）；Puppeteer + Edge 专项 **131/131 断言**、24 张截图与全量 12 页回归 **123/123**、52 张截图（合计 254 断言、76 张截图，`.tmp/qa-snackbar/`）；手机 390×844 实测 Snackbar 位于底坞上方、桌面距底 28px；浅 / 深色背景与文字随主题变化；点击后约 2.5 秒自动消失（含 0.2 秒入场动画）；失败 503 时同时保留行内说明并弹出提示，发现新版本仍进入更新页且不弹提示；0 预期外 console error / pageerror / 外部请求（仅模拟 503 的预期资源报错）。**未发版**。
- **代价**：提示只停留 2.4 秒，错过时仍可查看行内说明；`role=status` 会被读屏播报；没有手动关闭按钮（短句不需要）；仅手动检查触发，自动检查不弹。
- **已否决**：只保留行内说明（用户明确要求像截图那样在底部弹出）；`window.alert`（阻塞操作、系统弹窗风格不统一）；直接复用 `UndoToast`（带撤销按钮与 5 秒倒计时，语义不同）；为单点需求引入全局通知队列 / 依赖；自动检查也弹 Snackbar（启动时打扰）。

## D45 外观页配色换成六种新颜色并去掉色点下方名称

- **背景**：用户 2026-12-31 给出现有外观页（深色 + 松石配色）截图，要求「把配色下面的字去掉，再换几个你觉得好看的颜色，不要和这个一模一样」。
- **原因**：色点下方重复写颜色名让色板显得拥挤，去掉后更聚焦，用户可以直接按色点挑选；无障碍名称可通过 `aria-label` / `title` 保留，设置首页摘要仍能读出当前配色名。整组全新配色带来新的观感，同时仍要维持纸笺暖底上的对比度。
- **决定**：
  - `PALETTE_OPTIONS` 换为 **胭脂**（`rouge`，默认）/ **苔绿**（`moss`）/ **靛蓝**（`indigo`）/ **紫檀**（`plum`）/ **栗棕**（`chestnut`）/ **青灰**（`slate`），代表色 swatch 同步更换；`DEFAULT_PALETTE = 'rouge'`。
  - 外观页配色分组移除可见 `.paletteLabel`：按钮只显示圆点与选中对勾，保留 `aria-label` / `title`（名称）、`aria-pressed` 选中态与 44px 以上热区；色点 36px（≤620px 时 34px）；设置首页外观摘要继续显示配色名（如「胭脂 · 深色」）。
  - `global.css` 的 `:root` 浅 / 深 accent 改为默认胭脂；五个非默认配色各声明浅 / 深两套 accent token；只换 accent 系（`--accent` / strong / soft / ink），底色 / 墨色 / 语义色不变。六色在浅 / 深主题下 `accent / accent-ink` 与 `accent-strong / bg` 对比度均 ≥ 4.5（实测 4.81–13.13）。
  - D41 旧配色 id 只读迁移：`terracotta→rouge`、`turquoise→moss`、`mist-blue→indigo`、`dusk-purple→plum`、`amber→chestnut`、`graphite→slate`；旧 `cuojian:ui=classic` → `moss`；脏数据 / 空值 → 默认 `rouge`。存储键仍 `cuojian:palette`；旧值在用户下一次选色前留在 localStorage，但每次解析都会迁移。
  - 不改数据模型 / 备份 / 调度 / 联网 / 权限 / 版本号；不新增自定义调色或主题包；不改 Android / Electron 原生代码、应用图标与安装器外观。
- **验证**：`npm run typecheck`、`npm test` **39 个文件 / 410 例**、`npm run build` 通过（`palette.test.ts` 5 例更新默认色 / 新名称 / 旧 id 迁移 / CSS token；`SettingsPage.test.tsx` 验证色点无文字、保留 aria-label / title、新 id 落盘）；Puppeteer + Edge 专项 **131/131 断言**、24 张截图与全量回归 **123/123**、52 张截图（合计 254 断言、76 张截图，`.tmp/qa-snackbar/`）：手机 / 桌面 × 浅 / 深色 6 色逐个点击生效并落盘、对比度达标、无横向溢出、摘要显示新名称、旧 id 刷新后按色系迁移；0 预期外 console error / pageerror / 外部请求。**未发版**。
- **代价**：旧配色偏好会被映射到同色系新色（具体颜色变化），默认用户从陶土变为胭脂；配色名称不再显示在色点下方，只能通过悬停 `title`、读屏或设置首页摘要了解；安装器文案 / 印章与图标等独立视觉仍是旧的陶土色，未在本轮同步。
- **已否决**：只隐藏文字但保留旧六色（用户明确要求换新）；保留旧 id 只改 hex（id 与名称 / 色系错位）；把旧偏好全部重置为默认（丢失原色系选择）；保留少量旧色或改回陶土 / 松石（与「不要一模一样」冲突）；新增自定义调色 / 主题包导入（D41 已否决）；顺手同步修改图标与安装器（需另行构建发布，超出本轮范围）。

## D46 设置首页改为「外观 / 功能 / 帮助与关于」三组，外观组加入字号

- **背景**：用户 2026-12-31 给出 DSH Go 设置页截图（组标题在卡片外、组内多行合并在同一张卡片），要求错笺设置也分成「外观」「功能」「帮助与关于」三大板块：外观组放外观入口并加一个改变字号的设置；功能组放数据、接收题目包、导出勾选题、学科管理；帮助与关于组放使用指南（D47）并把关于放最后。
- **原因**：原设置首页是「外观 / 数据 / 关于」三行入口卡片，下面再堆「题目互传」与「学科管理」两张独立卡片，入口层级混在一起；按用途分组后，设置项更集中，外观相关操作（看样式、调字号）放在同一张卡片也更容易找到。字号是可读性设置，放在设置首页直接切换比再进一层子页省事。
- **决定**：
  - 设置首页改为三组卡片（`SettingsPage`）：组标题（`h2`）在卡片外，`section` 用 `aria-labelledby` 关联；组内行用卡片分隔线隔开。
  - **外观组**：外观入口（`aria-label="外观"`，跳 `/#/settings/appearance`，摘要「配色 · 明暗」）→ 字号行（`Aa` 图标、标题「字号」、说明「调整全应用文字大小」、三档 `role="group"` 行内按钮「小 / 标准 / 大」、`aria-pressed`）。**功能组**（按顺序）：数据（摘要「N 题」）→ 接收题目包 → 导出勾选题（N）→ 学科管理；隐藏文件选择框仍常驻设置首页 DOM（D22）。**帮助与关于组**：使用指南 → 关于（版本摘要，最后一行；D47）。
  - **字号模块**：新增 `src/app/fontSize.ts`：`FontSize = 'small' | 'standard' | 'large'`，`FONT_SIZE_OPTIONS` 为小 0.9 / 标准 1 / 大 1.15，`FONT_SIZE_STORAGE_KEY = 'cuojian:fontSize'`，默认 `standard`；模块加载即把偏好写到 `html[data-font-size]`，`useFontSize()` 用 `useSyncExternalStore` 提供 `{ fontSize, label, setFontSize }`；脏数据 / 缺失回标准。字号只在设置首页外观组切换，不改外观子页原有三块结构（明暗 / 配色 / 界面风格）。
  - **全局缩放**：`global.css` 的 `:root` 定义 `--font-scale: 1`，`html[data-font-size='small' | 'large']` 分别覆盖为 0.9 / 1.15。全部 `src/**/*.css`（27 个文件）里的 `font-size` 字面量改为 `calc(Npx * var(--font-scale, 1))`，`clamp()` 内的像素上下限同样包成 `calc()`；只缩放 font-size，不改 line-height、间距、图标、控件尺寸。`fontSize.test.ts` 扫描全部 `src/**/*.css`，新增字号声明若漏乘 `--font-scale` 会失败。
  - 外观组字号按钮保持 44px 最小热区；不引入滑杆、数值输入、原生 `select`、连续缩放或自定义像素值。
  - 不改数据模型 / 备份 / 题目互传 / 学科分组 / 调度 / 计星 / 联网 / 权限；不改 Android / Electron 原生代码；版本号不变（D31 等用户当轮明确下令再发版）。
- **验证**：`npm run typecheck`、`npm test` **41 个文件 / 419 例**、`npm run build` 通过（CSS 约 99.8 KB、JS 约 414.3 KB）；Puppeteer + Edge 专项 **74/74 断言**、20 张截图（`.tmp/qa-settings-d46/`）与全量 **13 页**回归 **143/143**、56 张截图（`.tmp/qa-settings-d46/full/`），合计 **217 断言、76 张截图**，手机 / 桌面 × 浅 / 深色 4 组合，0 console error / pageerror / 外部请求：三组顺序与条目、字号三档点击生效 / 选中态 / 落盘、标题 / 正文 / 提示 / 按钮文字实测 0.9 / 1 / 1.15 倍、刷新后保留、脏值回落标准、大字号下 10 个静态页面与题库 / 作答 / 结算无横向溢出。**未发版**。
- **代价**：设置首页纵向变长（三组标题 + 三张卡片），不再有单独的三行入口导航；外观相关设置分在设置首页（字号）与外观子页（明暗 / 配色 / 界面风格）两处；27 个 CSS 文件的字号声明都改成了 `calc()`，以后新增样式必须遵守 `var(--font-scale, 1)` 约定（有测试兜底）；字号只分三档，没有连续微调；控件高度与间距不随字号变化，极大字号下仍可能出现文字换行（本轮 1.15 倍实测无横向溢出）。
- **已否决**：保留旧三行入口再加新卡片（层级重复，用户明确要求分组）；把字号只放进外观子页、设置首页不放入口（用户要求「外观组加一个改变字号的」）；用 `zoom` 或改 `html` 根字号来缩放（会连间距 / 图标一起变，或因为现有 px 字号完全不生效）；改成原生 `select` / 数值输入 / 滑杆（与纸笺控件不统一，且用户只要一个简单字号开关）；增加「特大」等第四档（1.15 倍下已实测边界，先保持三档）；把字号写进备份 / 数据库（它只是设备级显示偏好，跟随 localStorage 与主题 / 配色一致）。

## D47 新增 App 内「使用指南」页，并约定随功能更新、写文案前跑去 AI 味 skill

- **背景**：用户 2026-12-31 要求设置首页「帮助与关于」组里把关于放最后，前一个写一份使用指南；指南要简洁，以后更新新功能时也要及时更新，每次写指南都要调用 agent skill 里的去 AI 味 skill。
- **原因**：设置页负责配置，用户还需要一个集中说明「怎么录入、怎么刷、怎么备份 / 迁移」的地方；把指南放在 App 内能随版本离线可读，不必另开网页。指南是给用户看的，不是发布 / 验收记录，所以要简洁并且做 AI 腔检查。
- **决定**：
  - 新增 `src/pages/SettingsGuidePage.tsx` + `SettingsGuidePage.module.css`，路由 `/#/settings/guide`；设置首页「帮助与关于」组的「使用指南」入口放在「关于」之前。顶部返回按钮回设置（`SettingsHeader backTo="/settings"`）；`backNavigation.ts` 增加 `/settings/guide → /settings`，Android 系统返回桥沿用 `BackButtonBridge`。
  - 页面内容分五节：**录入题目 / 练习与题库 / 备份与迁移 / 外观与字号 / 检查更新**，正文为 21 条短列表 + 两段导语 + 一条「本指南会随新功能更新」页脚；说明设置三组与字号位置，只写用户向内容（不写 Dxx 决策编号、断言、校验值等开发细节），页面不联网、不写存储 / 数据。
  - **维护约定（长期）**：以后新增或改动功能时，同步更新 `SettingsGuidePage.tsx`（以及 README / CHANGELOG / DECISIONS / STATE），保持简洁、用户向；每次改指南文案，调用 `lieflat-less-ai-tone` skill 检查。已写入 README 贡献约定与 STATE 坑位，测试 `SettingsGuidePage.test.tsx` 限制正文长度且禁止内部术语。
  - **本轮 skill 记录**：按 skill 跑 `detect.py` 两轮（改前 / 改后 JSON 存在仓库外 `.tmp/guide-detect-before.json` / `.tmp/guide-detect-after.json`）；改前 A/B/C 机械命中 0，语义候选 2 条（同义重命名判「0组」；衔接判「主题跳转缺少说明」）均判非问题；将 2 处提示性分号改成句号后，分号密度 2.37 → 0.0，A/B 机械命中仍为 0；候选标注存在 `.tmp/guide-candidates.json`。指南保持简洁、不使用「翻案腔 / 提示语冒号 / 起手式」等套路。
  - 不改数据、备份、互传、调度、联网、权限与原生代码；版本号不变。
- **验证**：`npm run typecheck`、`npm test` **41 个文件 / 419 例**、`npm run build` 通过（新增 `SettingsGuidePage.test.tsx` 2 例、`SettingsPage.test.tsx` 指南入口用例、`backNavigation.test.ts` 增加 `/settings/guide` 层级）；Puppeteer + Edge 专项 **74/74 断言**、20 张截图与全量 **13 页**回归 **143/143**、56 张截图（合计 217 断言、76 张截图，`.tmp/qa-settings-d46/`）：指南入口顺序、五节标题与 21 条列表、返回设置链接、`window.__cuojianHandleBack()` 从指南退回设置、浅 / 深色与手机 / 桌面下的版式与 1.15 倍大字号均无横向溢出；0 console error / pageerror / 外部请求。**未发版**。
- **代价**：每加功能都要维护一份用户向指南，增加一轮文案与浏览器回归成本；「使用指南」页加长设置首页的帮助组；自动术语 / 长度测试只能兜底明显问题，是否易懂仍需人看；去 AI 味 skill 的人工确认步骤在本轮按用户任务直接完成检测与最小修订，未再单独等待一轮回复。
- **已否决**：只把指南放在 README / GitHub（App 内用户看不到，离线不可读）；把指南塞进关于页或长弹窗（关于页更拥挤，弹窗不适合多节阅读）；外链在线文档（违反离线优先 / 新增联网依赖）；写成大而全的说明书（用户要求简洁）；不跑去 AI 味检查；用自动扫描代替人工 / skill 审查（不知道写作的问题）。

## D48 背景左上角暖色光晕改用当前配色的 --accent

- **背景**：用户 2026-12-31 反馈「改完配色后背景中左上角还是第一版中暖色的配色，改成对应配色的」。原因是 `AmbientCanvas` 左上角色球写死了第一版陶土渐变（`rgba(236, 167, 132, 0.95)` / `rgba(217, 119, 87, 0.7)`），`body` 左上角的径向渐变在浅 / 深主题也都写死了暖色；D41 / D45 只覆盖了 `--accent*`，背景装饰不随配色变化。
- **原因**：用户在设置里切换配色后，按钮、图标、选中态已经变色，但占背景视觉面积最大的左上角仍是旧的暖橙色，看起来像没切换成功。把这两层都改为从当前配色的 `--accent` 派生，才能让配色变化在背景上也成立，同时保留其余两团环境色和莫奈背景的层次。
- **决定**：
  - `AmbientCanvas` 左上色球的 CSS 类从 `.terracotta` 改名为 `.accent`：径向渐变中心用 `color-mix(in srgb, var(--accent) 52%, #fff)`，中段用 `color-mix(in srgb, var(--accent) 72%, transparent)`，尾部透明；位置、尺寸、模糊、透明度、漂移动画、`mix-blend-mode` 均不变。其余 `.sage`（右下）、`.amber`（中央）、`.canvas` 底部渐变与 grain 不动。
  - `global.css` 里 `body` 背景图的第一个径向渐变（浅色 `at 6% -14%`、深色 `at 4% -14%`）的起点颜色改为 `color-mix(in srgb, var(--accent) 16%, var(--bg))`；另外两个渐变（右上暖色、底部绿色）保持原样。
  - 只改 CSS 与一个 class 名：不改配色 token 的定义、`cuojian:palette` 存储、JS 状态、数据 / 备份 / 网络 / 权限，也不新增 token 或依赖；六种配色与明暗主题自动生效。
  - 回归测试：`src/app/palette.test.ts` 增加 2 例（共 7 例），锁住 `AmbientCanvas` 使用 `var(--accent)` 且不再含旧陶土字面量，`body` 浅 / 深主题左上角渐变使用 `var(--accent)` 且不再含旧暖色常量。
- **验证**：`npm run typecheck`、`npm test` **41 个文件 / 421 例**、`npm run build` 通过（CSS 约 99.9 KB、JS 约 414.3 KB）；Puppeteer + Edge `.tmp/qa-ambient/`：6 配色 × 浅 / 深色 × 手机 / 桌面 **24 个组合**、**107/107 断言**、24 张截图，左上角色球与 `body` 渐变在每个主题 / 视口下六种配色实际计算样式互不相同、浅深主题不同、无旧暖色字面量、无横向溢出，0 console error / pageerror / 外部请求；截图像素采样也显示左上角窄条的平均色随配色变化（如手机浅色左上角：胭脂 (228,203,199)、苔绿 (213,212,195)、靛蓝 (205,207,208)、紫檀 (217,203,200)、栗棕 (220,206,193)、青灰 (209,208,203)）。在最终构建上复跑全量 13 页回归 **143/143**、56 张截图；合计 250 断言、80 张截图。**未发版**。
- **代价**：左上角主光晕现在带当前强调色的色调（默认胭脂时偏粉），不再是固定的暖橙；其余环境色（右下绿、中央琥珀、右上暖）不随配色，若以后想整幅背景联动需要再扩展；`color-mix()` 依赖项目已使用的 Chromium 系浏览器；静态正则测试锁住了 class 名与旧色值，布局改名时需同步更新断言。
- **已否决**：保留原来固定的陶土暖色（用户明确要求跟随配色）；只改 `AmbientCanvas` 不改 `body`（左上角仍会露出暖色底）；把三团色球与 `body` 三个渐变都改成 accent（超出用户指出的左上角范围，会改变整幅纸笺氛围）；为六种配色各写死一套左上角颜色（重复且难维护，`color-mix` 直接跟随 `--accent` 即可）；用 JS 监听配色切换再改背景（CSS 变量已自动更新，无需额外逻辑）。

## D49 本轮掌握点与答题用时：答对达标移出本轮，星数 / 错题次数参与调度（更新 D3 / R9 / I5）

- **背景**：用户指出当前队列模型下只要不点「划去」，同一道题就会在任何一轮里反复出现直到 50 次作答上限，想借鉴墨墨背单词「多次答对就移出」的机制。逐项确认后的边界：自动移出只影响当前这一轮，题目不归档、下一轮重新开轮仍会入池；是否移出由每次答题的有效用时和历史错误次数自适应决定；保留一轮 50 次作答上限；掌握进度与计时要持久化；星数 / 错题次数要参与调度并与自适应规则配合。答对后的二选一保留，但达到掌握目标时「保留在错题集」按钮改为「下一题」。
- **原因**：固定次数会把「3 秒答对」和「20 秒蒙对」当成同等掌握，也无法照顾历史错得多的题；用户明确选择让星数 / 错题次数与用时一起决定轮换。旧 R9 / I5 规定星数永不参与调度，与本轮需求直接冲突，经用户确认后改写。本轮仍保留冷却下限和注入 RNG 的可复现性，避免星数把调度变成不可测的加权抽题。
- **决定**：
  - **掌握目标**（`src/core/mastery.ts`）：`masteryTarget(wrongCount) = 4 × (2 + min(4, floor(wrongCount / 2)))`，即历史错误 0–1 / 2–3 / 4–5 / 6–7 / ≥8 次分别需要 8 / 12 / 16 / 20 / 24 点。
  - **按有效用时计分**：每轮每题有一个掌握点进度；单次答对快速 +6 / 正常 +4 / 偏慢 +3。阈值按题型区分为单选 ≤6 s / ≤18 s、多选 ≤10 s / ≤25 s、填空 ≤12 s / ≤30 s（`answerPoints`）。单次最高 6 点，目标最低 8 点，因此至少需要 2 次答对。
  - **答错**：本轮该题掌握点清零（不计入连续掌握），`wrongCount+1`、`stars=min(5,wrongCount)` 照旧，重插时使用新的星数。
  - **答对与自动移出**：`applyCorrect` 增加掌握点并挂起 `pendingChoice`；未达目标时点「保留在错题集」走 `reinsert`，点「划去」全局归档不变；达到目标时按钮显示「下一题」（提示「已掌握，本轮移出；下一轮仍会出现」），点击调用同一个 `applyKeep`：不再插回本轮队列、删除该题本轮掌握点、不写 `archivedAt`。下一轮 `startRound` 重新初始化掌握点，整池（按筛选）仍包含这道题。R15 未选退出恢复时按同样规则判断是否移出；达到目标且队列空时 `finishIfNeeded` 正常结束本轮。50 次上限与进度口径保持不变。
  - **星数参与尾部窗口**：`windowFor(remaining, cfg, stars) = max(3, ceil(0.25 × 剩余)) + 2 × min(5, stars)`；`gapFor` 仍为 `max(5, ceil(0.15 × 剩余))` 不变；`reinsert` 的插入下界仍为 `lo = min(n, max(gap, n - window))`，高星只会扩大可选尾部窗口、不会突破冷却，也不改变 `pickNext` 只看队首。随机仍由注入 RNG 决定；`stars=0` 时完全退回原窗口公式。
  - **计时与持久化**：只用有效作答时间——答题页在前台可见才累计；`visibilitychange` 隐藏、`pagehide`、离开作答页（PracticePage 卸载）时通过 store 的 `pauseQuestionTimer` 暂停并把累计毫秒写入 `RoundState.timing`（同时落库 `activeRound`）；重新可见 / 回到作答页时 `resumeQuestionTimer` 继续；提交时把累计有效时间写入已有 `attempt.durationMs`，答对后的反馈停留时间、切后台 / 离开 / 关闭期间不计入。`RoundState` 新增 `mastery: Record<string, number>` 与 `timing: { questionId, elapsedMs } | null`；旧队列 / 旧备份缺少这两个字段时由 `normalizeRoundState` 归一为 `{}` / `null`。备份 `schemaVersion` 仍为 1，不新增表；`activeRoundProblems` 对这两个可选字段做形状校验（非负有限数字 / 对象或 null）。
  - **不变量与文档**：R9 / I5 从「星数不参与调度、同种子不同星数队列相同」改为「星数按窗口公式参与、错题次数抬高掌握目标、结果可复现」；D3 增加后续更新说明；fast-check、3000 次长跑与 scheduler / engine / store / backup / PracticePage 测试同步更新；README、CHANGELOG、STATE、使用指南同步。使用指南文案按约定调用 `lieflat-less-ai-tone` skill 做改前 / 改后检测（A/B 机械命中 0；新增长句中的 2 个分号改为句号后分号密度 0.0）。
- **验证**：`npm run typecheck`、`npm test` **42 个文件 / 445 例全绿**、`npm run build` 通过（CSS 约 99.9 KB、JS 约 419.2 KB）；Puppeteer + Edge D49 专用验收 **32/32 断言**、**20 张截图**（`.tmp/qa-d49/`，手机 / 桌面 × 浅 / 深色：1 题快速答对第一次得 6 点仍未掌握、离开作答页 2 秒后回来用时不含离开时段、点保留重插并落库、刷新后掌握点保留、第二次答对达标按钮变为「下一题」、点下一题进结算且题目未归档、attempt 2 条、queue_item 清空、下一轮重新入池且掌握点从头计算；0 外部请求 / 0 API 请求 / 0 console error / 0 pageerror）。指南页浏览器检查 **4/4 断言**、4 张截图（`.tmp/qa-d49/guide-result.json`）；本轮未重跑全量 13 页（D49 专用 + 指南页已覆盖本次 UI 改动；此前 D48 基线全量 143/143 保留在 `.tmp/qa-settings-d46/full/`）。**未验证**：Android 真机 / Electron 壳的页面可见性事件与强杀进程瞬间的计时落库（只在 Chromium / Edge 与单测模拟环境验证；强杀 / 断电时以最近一次暂停落库值为准）。
- **发布**：随 **v0.4.10**（2027-01-01）三端同版本上线：`package.json` / `package-lock.json` = `0.4.10`，Android `versionCode 13` / `versionName "0.4.10"`；GitHub Release `v0.4.10` 同时提供 `CuoJian-0.4.10-Setup.exe`（105,283,202 字节，SHA-256 `F0AC4D1F24DA78E551D3BA2EED5EE06B470FEDC0040170E43AB19C32BFAE6C68`）与 `cuojian-0.4.10.apk`（3,960,494 字节，SHA-256 `D7024CC92936A5EB98A864C61A47CA7A63BC4B3F9C2EDDFB86B6CC647A6917F4`）；最终构建上复跑 D49 专项 32/32（20 张截图）与指南页 4/4（4 张截图）；APK 已核对 `versionCode 13` / `versionName 0.4.10` / 权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` / 签名证书 `cc6876…26f8` / bundle `index-Bx6KZEgd.js`；Windows Setup PE `ProductVersion 0.4.10`，asar 含 `preload.cjs` / `updater.cjs`；发布提交 `afb4408` 的 CI（run 53003090602）与 Deploy to GitHub Pages（run 53003090605）均 success，Release 两资产远端 size / SHA-256 与本地一致，latest = v0.4.10。
- **代价**：规则比固定次数复杂，需要理解「掌握点 / 有效用时」；答题用时受设备与思考状态影响，慢但答对仍会推进（+3）但需要更多次；掌握目标依赖历史 `wrongCount`，老用户错得多的题需要更久移出本轮；`RoundState` JSON 变大且旧备份归一化需要后续维护；页面可见性依赖浏览器 / WebView 事件，未做系统级计时；使用指南变长。**未验证边界**见上。
- **已否决**：自动移出直接归档（用户明确下一轮还会出现，且应与手动划去区分）；只按固定次数（用户要求按用时和错题次数自适应）；只按用时、忽略错题次数（用户第 6 条要求 b）；让星数改 `gap` 冷却下限或 `pickNext` 排序（会破坏冷却不变量 / 增加不可复现性，改为扩大尾部窗口）；把掌握进度写成题卡字段或新表（本轮进度天然属于轮次，改 `RoundState` 可选字段可兼容旧备份）；把切后台 / 退出期间也算进用时（用户明确退出先停止）；达标后仍保留「保留在错题集」按钮（用户要求改为「下一题」）；删改旧备份 `schemaVersion` 或拒绝旧备份（不必要且会破坏恢复）。

## D50 应用内更新下载优先使用 gh-proxy.com 镜像，失败自动回退 GitHub（更新 D43 / R14）

- **背景**：用户反馈 v0.4.10 的 Android APK 仅约 3.8 MB 但应用内更新仍很慢；实测 GitHub Release 资产会 302 到 `release-assets.githubusercontent.com`，在当前网络下 1 MiB 分段下载约 19.5 KB/s（3.96 MB 约需 3 分半）。用户提供了常用镜像 `https://gh-proxy.com/`，要求接入。
- **原因**：现有 Android `AppUpdateInstaller` 与 Windows `electron/updater.cjs` 都是单连接直连 GitHub，慢在资产 CDN 线路而非 APK 体积或 SHA-256 校验；需要一个可选的镜像加速路径，同时保持「只从 GitHub 固定 Release 资产下载、最终用 GitHub API digest 校验」的安全边界。
- **决定**：
  - **固定镜像与顺序**：下载候选固定为 `https://gh-proxy.com/https://github.com/Velestia-star/cuojian/releases/download/<tag>/<固定文件名>` 在前，`https://github.com/...` 直连在后；镜像地址由 Android 原生 / Electron 主进程内部按固定前缀拼接，渲染层仍只传本站 GitHub Release 地址，`validateRequest` / `startDownload` 仍拒绝外部地址与任意文件名。
  - **失败回退**：镜像出现连接 / 超时 / HTTP 非 200 / 大小不符 / SHA-256 不符 / 写文件失败等任意错误时，删除当前 `.part` 后自动从头走 GitHub 直连并重新计算 SHA-256；两端都失败才报错（保留最后一次错误）；镜像成功时不会请求 GitHub 资产。Windows 重定向白名单增加 `gh-proxy.com`，其余仍仅 `github.com` 与 `*.githubusercontent.com`；Android 仍由系统 `HttpURLConnection` 跟随 GitHub / 镜像重定向。
  - **安全与边界**：最终摘要始终来自 GitHub API 的 `sha256:<hex>` digest，镜像不能改变校验目标；镜像只转发同一固定 Release 资产请求，只看到安装包 URL 与 IP，不接收账号 / 题库 / 本地数据；更新检查仍只访问 `api.github.com`。R14 改为「更新检查 + 应用内更新下载（镜像优先、GitHub 回退）」；Android 权限仍只有 `INTERNET` + `REQUEST_INSTALL_PACKAGES`，不新增 SDK / 统计 / 权限。
  - **文案与文档**：更新页提示与使用指南说明「优先镜像加速、失败自动回退 GitHub」；README（R14 / 应用内更新 / 联网边界 / 数据与隐私）、`docs/WINDOWS-DESKTOP.md`、STATE、CHANGELOG 同步。使用指南文案按约定调用 `lieflat-less-ai-tone` skill 做改前 / 改后检测（`.tmp/guide-draft-before-d50.md` / `after` / `guide-detect-*-d50.json`；A/B 机械命中 0，分号 0）。
  - **测试**：`electronUpdater.test.ts` 新增镜像 URL 顺序、镜像 503 回退、镜像内容 SHA 不符回退、双端失败清理临时文件 4 例（共 6 例）；`SettingsUpdatePage.test.tsx` / `SettingsGuidePage.test.tsx` 同步断言镜像提示；Android Java 源与 Electron 主进程通过离线 Gradle / desktop:build 验证。
- **验证**：`npm run typecheck`、`npm test` **42 个文件 / 449 例全绿**、`npm run build` 通过；Puppeteer + Edge 镜像 UI 验收 **12/12 断言**、**8 张截图**（`.tmp/qa-d50/`，Android 手机 / Windows 桌面 × 浅 / 深色：更新页提示与按钮、指南文案、无横向溢出、0 console / pageerror / 外部请求）。Android 离线 `assembleDebug` 编译通过，debug APK 权限仍为 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`，`javap` 确认 `AppUpdateInstaller` 含 `https://gh-proxy.com/`；Windows `npm run desktop:build` 通过，asar 含 `preload.cjs` / `updater.cjs` 且 `updater.cjs` 内含镜像与回退逻辑，Setup PE `ProductVersion 0.4.10`（正式 v0.4.11 发布前重新构建并核对为 0.4.11）。
- **发布**：随 **v0.4.11**（2027-01-01）三端同版本上线：`package.json` / `package-lock.json` = `0.4.11`，Android `versionCode 14` / `versionName "0.4.11"`；GitHub Release `v0.4.11` 同时提供 `CuoJian-0.4.11-Setup.exe`（105,266,537 字节，SHA-256 `33805B88F15DA029B491EA7B7B85F902B68F426D85CA5CBB4623B8EE2FA992C5`）与 `cuojian-0.4.11.apk`（3,960,527 字节，SHA-256 `25791C462E360053DEA61F849445390C6A5E2FCF0A3D4697112C6622D979C557`）；最终构建上复跑 D50 12/12（8 张截图）、指南 4/4（4 张截图）、D49 32/32（20 张截图）；APK 已核对 `versionCode 14` / `versionName 0.4.11` / 权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的 `DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` / 签名证书 `cc6876…26f8` / bundle `index-B3qpWZq4.js`；Windows Setup PE `ProductVersion 0.4.11`，asar 含 `preload.cjs` / `updater.cjs`（含镜像回退）。发布提交 `0306d2e` 的 CI（run 53014514359）与 Deploy to GitHub Pages（run 53014514429）均 success，Release 两资产远端 size / SHA-256 与本地一致，latest = v0.4.11。
- **代价**：用户确认应用内更新后会向第三方 `gh-proxy.com` 发起固定安装包请求（镜像可见 IP）；镜像速度 / 可用性受第三方影响；镜像失败回退会让两端都失败时总耗时增加（先镜像后 GitHub）；仍无断点续传 / 分片并发；真实 Android / Windows 设备上的镜像速度与回退体验未实测。
- **已否决**：信任 API 返回的任意 `browser_download_url` 或允许前端传任意镜像地址（安全边界）；镜像内容不校验直接安装（必须保留 GitHub API SHA-256 校验）；镜像失败直接报错不回退 GitHub（不符合用户常用镜像 + 直连兜底需求）；新增存储权限 / SDK / 统计 / 其他联网；改变 GitHub API 检查路径或上传题库；在镜像侧托管新文件（只转发固定 GitHub Release 资产）；不更新 R14 / README / DECISIONS（新增联网域名必须留档并经用户确认）。
