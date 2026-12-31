# 错笺 CuoJian

把错题记下来、排好队、反复磨。**本地优先**：无账号、无统计，数据只在你自己的浏览器里；仅在更新相关操作时联网。

> 背答案没用，因为选项顺序骗了你。错笺每次作答都重新打乱选项，正确答案按**选项身份**判定；
> 答错的题自动回到队列后方，隔几道再出现；答对的题会按用时和历史错误积累掌握点，达到目标就从本轮移出（下一轮仍会出现），也可以直接「划去」。

当前最新已发布版本：**v0.4.11**（应用内更新下载优先使用 `gh-proxy.com` 镜像，失败自动回退 GitHub，校验不变；并包含 v0.4.10 的题目轮换掌握点与答题用时、设置首页三组与字号、六种新配色、关于页底部提示、使用指南、背景光晕跟随配色，以及 v0.4.9 的 Android / Windows 应用内更新）。

v0.4.11 包含 D50：应用内更新下载优先使用 `gh-proxy.com` 镜像加速，失败自动回退 GitHub 固定 Release 地址；仍以 GitHub API 的 SHA-256 校验安装包，不上传任何本地数据。v0.4.10 汇总了 D44（关于页检查更新底部 Snackbar）/ D45（六种新配色并去掉色点下方名称）/ D46（设置首页三组 + 字号）/ D47（使用指南）/ D48（背景左上角光晕跟随配色）/ D49（题目轮换加入本轮掌握点与答题用时：星数 / 错题次数参与调度，答对达标移出本轮、下一轮仍会入池，R9 / I5 已更新）。

## 下载 Android 版

[![下载 APK](https://img.shields.io/badge/下载-cuojian--0.4.11.apk-0e6b58)](https://github.com/Velestia-star/cuojian/releases/latest)

- 到 [Releases](https://github.com/Velestia-star/cuojian/releases/latest) 下载 `cuojian-0.4.11.apk`（约 3.96 MB，Android 6.0+，通用包，`versionCode 14`）。v0.4.9 起已支持应用内更新，可直接在 App 内下载并安装 v0.4.11；v0.4.8 及更早版本首次升级仍需在发布页下载安装一次。
- 安装：手机浏览器打开下载链接 → 允许「安装未知来源应用」→ 安装。
- **仅申请 `INTERNET`（检查更新 / 下载安装包）与 `REQUEST_INSTALL_PACKAGES`（把已校验的 APK 交给系统安装器）**，不申请存储权限；不登录、不采集、不上传题库，离线也能正常使用。支持应用内下载并安装更新（D43）。数据存在手机本机，**卸载会清空**，升级前先在 App 里导出 JSON 备份。
- 不想装 App：网页版 <https://Velestia-star.github.io/cuojian/>，功能一致。

<p>
  <img src="docs/screenshots/library-mobile.png" width="300" alt="题库与筛选" />
  <img src="docs/screenshots/practice-mobile.png" width="300" alt="作答与判定" />
</p>


---

## 快速开始

需要 Node.js 18 或更高版本。

```bash
npm install
npm run dev        # 开发服务器
npm test           # 单元测试
npm run typecheck  # 类型检查
npm run build      # 生产构建（产物在 dist/）
npm run desktop:build   # Windows 桌面版：一键出 release/CuoJian-<version>-Setup.exe
```

> 本机 Node 不在 PATH 上时，用绝对路径：`D:\node.js\npm.cmd run dev`。
>
> **Windows 用户**：直接双击根目录的 `启动.cmd`。它会自动找 Node（含
> `D:\node.js`、`C:\Program Files\nodejs` 等常见位置）、缺依赖时自动 `npm install`、
> 启动后自动打开浏览器；关掉那个黑窗口就停止服务。失败时窗口会停住并告诉你原因。
>
> ⚠️ 从 GitHub 下载 ZIP 的**非开发者**：本机运行需要先装 [Node.js 18+](https://nodejs.org/)。
> 不想装环境就直接用在线版：<https://Velestia-star.github.io/cuojian/>（功能完全一样，数据存在你自己浏览器里，不上传题库；仅在检查 / 下载更新时联网）。

> 数据都在本机浏览器里。换设备或清缓存前，打开右上角齿轮 →「设置 → 功能 → 数据」→「备份与恢复」（`/#/backup`）导出 JSON。

### 发布到 GitHub Pages

推上 GitHub 后，在仓库 **Settings → Pages → Source** 里选 **GitHub Actions**，
之后每次 push 到 `main`，`.github/workflows/pages.yml` 会自动跑测试、构建并部署。
构建用 `base: './'` + `HashRouter`，所以子路径 `/cuojian/` 下刷新不会 404。

---

## v0.1 做了什么

| 规则 | 实现情况 |
| --- | --- |
| R1 选择题 / 填空题 | ✅ 录入表单支持两种题型；选择题 2–8 个选项 |
| R2 答案存选项 id | ✅ `option.isCorrect` + `correctOptionIds` 由选项行推导，不存字母 |
| R3 每次作答洗牌一次 | ✅ 进入作答态时 `shuffleOptions()` 一次，字母按渲染顺序现算 |
| R4 位置相关选项锁定 | ✅ 录入时自动识别「以上都对」等，整题 `shuffleLocked` |
| R5 答错计星并重排 | ✅ `wrongCount+1`、`stars=min(5,wrongCount)`、本轮掌握点清零、自动重新排队（星数扩大尾部窗口）；反馈面板停住不自动跳题，点「下一题」才继续（可停下来看解析） |
| R6 答对二选一 | ✅ 按有效作答用时和历史错误次数积累本轮掌握点；未达标时「保留在错题集」重插 /「划去」；达到目标后按钮变成「下一题」，移出本轮但不归档，下一轮仍会入池 |
| R7 尾部窗口重插 | ✅ `window = max(3, ceil(0.25 × 剩余题数)) + 2 × stars`（0–5 星封顶），星数越高越有机会排到更靠前 |
| R8 冷却间隔 | ✅ `gap = max(5, ceil(0.15 × 剩余题数))`，池子不足时排到队尾；星数扩大窗口也不会突破冷却 |
| R9 星数 / 错题次数参与调度 | ✅ 星数扩大尾部窗口，错题次数抬高本轮掌握目标；随机仍由注入 RNG 决定、同种子可复现（D49 更新，原「星数不参与调度」已废弃） |
| R10 填空归一化判定 | ✅ NFKC → 删零宽 → 空白 → 大小写 → 句末标点；严格/宽松、大小写分别开关 |
| R11 数据表 | ✅ question / option / answer / card / attempt / session / tag / setting / queue_item |
| R12 队列持久化 | ✅ 每次作答后写回 `queue_item` + `setting`，重进接着刷，不重新打乱 |
| R13 一轮可结束 | ✅ 队列空 / 用户点结束 / 50 题上限，三种终点都进结算页；进度常显 |
| R14 仅更新相关联网 | ✅ 仅手动 / 自动检查更新时向 GitHub 查询最新 Release（每天最多一次），以及用户确认应用内更新后下载固定命名安装包：优先经 `https://gh-proxy.com/` 镜像转发固定 GitHub Release 资产，失败自动回退 GitHub；下载后校验 GitHub API 返回的 SHA-256；不上传题库、无第三方 SDK、无统计；Android 申请 `INTERNET` 与 `REQUEST_INSTALL_PACKAGES`，不申请存储权限 |
| R15 划去可撤销 | ✅ 软删除 `archivedAt`，5 秒内可撤销；没选就退出按「保留」恢复 |
| R16 编辑不破坏历史 | ✅ 题目 `revision` 递增、选项软删除、attempt 只追加 |

### v0.1 明确没做

- CSV / 批量导入（CSV **导出**已经能用了，但只读、不能导回）、图片题（这是录入成本的真正杀手，留到下一版）
- 标签、统计图表、复习提醒
- PWA 安装、Capacitor 套壳 APK、iOS
- 「练到一半改题目」的编辑页（数据结构已就位，界面没做）

### 备份与恢复（v0.2 P0-A）

- 右上角齿轮 →「设置 → 功能 → 数据」→「备份与恢复」（`/#/backup`）；手机底坞的「备份」仍可直接进入。
- **导出 JSON**：9 张表全量，文件名 `cuojian-backup-YYYYMMDD-HHmm.json`，2 空格缩进，这是唯一能恢复的格式。
- **导出 CSV**：题目级表格（题干/题型/选项/答案/学科/星数/错次），带 UTF-8 BOM，Excel 直接打开不乱码。
  **仅可读，不可导入**——列是为人看的，不是为机器恢复的。
- **导入 JSON**：先全量校验（版本、字段类型、counts 对账、引用完整性、队列位置、`setting.activeRound`），
  再用 `confirm` 让你看清每个表的条数。确认后**先自动下载一份当前库的 JSON 备份**，然后才整表替换。
  导入是「恢复/整表替换」，不合并、不逐条改写 `attempt`、不动 `graderVersion`；失败整体回滚，原数据不变。
- 上次备份时间记在 `setting.lastBackupAt`；超过 7 天没备份，题库页顶部会出一条可关闭的提醒。

### 出题筛选（v0.2 P0-B；选择器样式见 v0.4.3；学科多选见 v0.4.4）

- 题库页 hero（标题与开始按钮）**下方**、题目列表**上方**有一行紧凑筛选：**只看错题** / **学科** / **星数**（不限 / ≥1 / ≥3 / ≥5）。
- 学科选项从现有题目去重生成：不含已划去的题、不含无学科的题，首项固定「全部学科」，按默认 `sort()` 固定排序。
- 学科 / 星数不再使用原生 `<select>`，改为与界面风格一致的自定义选择器（v0.4.3）：触发器按钮 + portal 到 `document.body` 的弹层；桌面端气泡锚定触发器（视口内夹紧、下方放不下改放上方），手机端底部抽屉 + 遮罩（≤620px，所有页面共用）；支持键盘（↑/↓/Home/End/Enter/Space/Esc/Tab）、焦点管理和 ARIA combobox/listbox 语义；星数仍是 不限 / ≥1 / ≥3 / ≥5 四档。
- 学科选择器顶部固定「全部学科」+ 搜索框；有分类时按父级分类分组（可折叠/展开、显示该组当前学科数量、搜索分类名或学科名、未分组兜底），空分类、已不在当前题库的学科不显示；没有任何分类时平铺学科。搜索命中分类名显示整组，只命中学科名则只显示命中项。
- **学科多选（v0.4.4）**：顶部「全部学科」、每个大类、每个小类后面都有圆形勾选按钮（视觉约 22px 圆，可点热区 ≥44px）。大类可展开/折叠；勾大类 = 选中该大类全部当前有效小类，再点取消；小类可单独勾/取消，可跨大类任意组合；部分选中的大类显示半选（mixed）。勾选时弹层保持打开，点「完成」/遮罩/外部/Esc 关闭；搜索时点大类仍作用于该大类完整成员（不只是搜索命中的小类）。
- **多选归一与显示**：学科筛选状态是具体 `question.subject` 数组（不是分类 id）；没有任何具体勾选 = 「全部学科」，选满全部当前有效学科也归一为「全部学科」。全部学科状态下取消某个小类/大类 = 选中其余有效学科；取消最后一个已选小类也回到全部。触发器显示「全部学科」/ 单个学科原名 /「已选 N 个学科」。
- 筛选语义：仍只影响开轮入池；多选学科取**并集**（精确匹配 `question.subject` 原值，不 trim），与「只看错题」「星数」仍 AND；父级分类本身不是独立筛选值，只是勾选大类时把其全部小类展开进学科集合；归档题永不入池；失效学科（被划空 / 已不存在）自动剔除，剔除后为空回落「全部学科」。
- 默认**全池**。筛选只决定「这一轮从哪些题里抽」，不改题目、不改排队规则、不影响正在进行的一轮。
- 有筛选时显示「命中 N 题」；筛完一道不剩时提示「当前筛选下没有题」并禁用开始按钮。
- 有可恢复的一轮时，「继续练习」始终按原队列继续（不受筛选影响）；「重新开一轮」才用当前筛选。
- 「开始练习」/「重新开一轮」把当前筛选交给 `startPractice(filter)`；空池不会创建 session，也不会跳转。

### 学科管理（v0.4.3）

> 自 v0.4.3 起提供；只改筛选器的展示分组，不改题目原始 `subject`。

- **入口**（v0.4.7 / D35；D42 调整）：右上角齿轮 →「设置」→「学科管理」，页面路由 `/#/subjects`。顶栏三个点菜单已删除。
- **能做什么**：新建 / 重命名 / 删除父级分类；把学科归入分类、在分类之间移动、移出到未分组；「按「·」前缀分组」自动把名称形如「数学一·高数」的学科归到「数学一」分类（只处理尚未归组的学科，不覆盖手动分组；无 `·` 或前缀为空的跳过）。
- **只改分类展示，不改题目原学科**：题目仍按原 `question.subject` 精确筛选；v0.4.4 起筛选器勾选大类会把该大类的全部小类加入多选集合（状态仍是具体学科数组，不是分类 id）。删除分类只解除归组、不删除题目；删除后成员回到未分组。
- **存储**：分组另存为 `setting.subjectGroups`（带版本号的 JSON 字符串），不新增 Dexie 表 / 版本，不写入 `question.subject`；一个学科最多属于一个分类，允许未分组。刷新后保留；所有页面与配色共用同一个 store。
- **备份 / 恢复 / 互传**：分类作为普通 setting 行随整库备份自动导出 / 导入（整库替换语义：导入恢复备份里的分类；旧备份没有这个 key 时分类为空；坏 JSON 不崩）。互传题目包不碰分类；互传进来的新学科自然落在未分组。
- **验证状态**：v0.4.3 以 Puppeteer + Edge 完成 179/179 断言验收；v0.4.4 多选筛选 35/35；v0.4.5 撤销提示条主题 61/61；v0.4.6 设置页分组卡片改版 **109/109**（两套界面 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面：三板块行数 2/5/4、11 个圆形图标、44px 分段按钮、行高 ≥54px、深色卡片对比度 14.27 / 14.06、主题与界面切换、返回题库、外链属性，0 外部请求、0 console error / pageerror；6 张截图，脚本与结果在仓库外 `.tmp/qa-v046/`）。Android WebView / 真机、真实软键盘、safe-area 与屏幕阅读器仍未验证。

### 界面风格、配色与字号（D17 / D33 → D41；D45 / D46 / D48）

- **唯一界面风格：纸笺（D41）**：Claude 暖纸色板 + 苹果液态玻璃 + 莫奈流动背景；桌面端悬浮玻璃导航与双列题笺，移动端玻璃底坞、固定判题反馈层与 44px 触控目标。D33 把原生界面并入同一页面树后，D41 确认两者只差配色，于是删除「纸笺 / 原生」切换与 `src/classic/**`、`src/app/uiMode.tsx`；所有页面共用同一套纸笺版式、路由与功能。
- **明暗**：浅色 / 深色 / 跟随系统（`cuojian:theme`、`html[data-theme]`）；顶栏月亮按钮与外观页改的是同一份偏好；选「跟随系统」时随系统深浅色实时切换，不需要刷新。
- **配色（D41；D45 换新）**：胭脂（默认）/ 苔绿 / 靛蓝 / 紫檀 / 栗棕 / 青灰六个小圆点，外观页只显示色点与选中勾，不显示名称（`aria-label` / `title` 保留名称，设置首页摘要仍显示如「胭脂 · 深色」）；写 `cuojian:palette` 与 `html[data-palette]`。只替换 accent 色系（`--accent` / strong / soft / ink），底色、墨色与语义色不变（背景左上角光晕见 D48，跟随 accent）；没有自定义调色、色相滑杆、壁纸或主题包导入。D41 旧配色 id 首次解析按色系迁移到新配色（陶土→胭脂、松石→苔绿、雾蓝→靛蓝、暮紫→紫檀、琥珀→栗棕、石墨→青灰），旧 `cuojian:ui=classic` 迁移到「苔绿」，不再进入经典 DOM。
- **字号（D46）**：设置首页「外观」组提供「小 / 标准 / 大」三档（默认标准），点击立即生效并写入 `cuojian:fontSize` 与 `html[data-font-size]`，刷新后保留；脏值回落到标准。`global.css` 定义 `--font-scale`（0.9 / 1 / 1.15），全套 CSS 的 `font-size` 都写成 `calc(Npx * var(--font-scale, 1))`，只缩放文字，不改间距、图标与控件尺寸；`fontSize.test.ts` 扫描全部 `src/**/*.css`，新样式漏乘 `--font-scale` 会失败。
- **背景左上角跟随配色（D48）**：`AmbientCanvas` 左上方色球（原 `.terracotta` 改为 `.accent`）与 `body` 左上角径向渐变改用 `color-mix(in srgb, var(--accent) …)` 派生，切到粉 / 绿 / 蓝 / 紫 / 棕 / 灰配色后这一区域显示对应色；浅 / 深主题分别使用各自的 `--accent`。右下绿色、中央琥珀、右上暖色等其余环境色保持不变；只改 CSS 表达，不新增 token / 存储 / 联网。
- **界面风格**：外观页底部只有「纸笺」一项（竖排列表），不提供自定义 / 导入；切换明暗或配色不丢数据、当前一轮或筛选。
- **撤销提示条跟随主题（v0.4.5 / D28）**：共用 `UndoToast` 用随主题的 `--bg-soft` 作底、`--ink` 作字，不再反转 `--ink` / `--bg`；撤销按钮与 5 秒进度条行为不变。

### 手机系统返回（v0.4.8 / D38）

- **Android 左右边缘滑动返回与三键返回键**统一按页面层级退回「上一级」：外观 / 数据 / 关于 / 使用指南 → 设置 → 题库；更新 / 开源许可 → 关于 → 设置 → 题库；学科管理 / 备份 / 录入 / 作答 / 结算等一级页 → 题库。**回到题库后再返回才退出 App**。
- 所有页面共用同一套行为：`src/app/backNavigation.ts` 维护显式父级表，`src/app/BackButtonBridge.tsx` 挂在 `HashRouter` 内，把处理函数交给原生壳 `MainActivity`；Android `OnBackPressedCallback` 拦截系统返回后调用该函数，返回 `false` 时由原生结束 Activity 退出 App。
- 用显式层级而不是 WebView / 浏览器历史：从底部导航跳转、深链刷新或跨页跳转后，历史栈并不等于肉眼看到的「上一级」。网页端的浏览器返回行为不变；不改数据、R14 联网边界、权限或依赖；以后新增页面要同步补父级。
- **验证**：`npm test`（当前基线 36 个文件 / 396 例）、`npm run build`；D38 当时的返回流程验收为 74/74 断言（6 种界面 / 主题组合），D41 统一为纸笺后复跑为 **50/50 断言**（4 种手机 / 桌面 × 浅 / 深色组合、12 张截图），v0.4.8 最终构建再复跑通过；Android 离线 debug 构建与 v0.4.8 正式 APK 均核对到 `__cuojianHandleBack` 桥接。**未验证**：Android 真机左右边缘手势返回 / 硬件返回键（本机无连接设备 / 模拟器）。

### 设置与版本（v0.4.7，设置中心；D32 / D33 / D35 / D36；D39 / D40 / D41 / D42 / D44–D47 调整）

- 顶栏右侧是 **齿轮按钮** → `/#/settings`；共用同一套顶栏（主题切换 + 设置齿轮，D35 起不再有三个点菜单）。
- **设置首页 + 子页（v0.4.7，D32 / D33；D39 / D42、D46 / D47 调整）**：`/#/settings` 分成「外观」「功能」「帮助与关于」三组卡片，组标题在卡片外，卡片内用分隔线隔开各行。外观组是外观入口（摘要「配色 · 明暗」）与字号三档（小 / 标准 / 大，行内切换）；功能组按顺序是数据入口（N 题）、接收题目包、导出勾选题（N）与学科管理，隐藏文件选择框常驻设置首页；帮助与关于组是使用指南（D47）在前、关于（版本摘要）最后。子页有 `/#/settings/appearance`、`/#/settings/data`、`/#/settings/about`、`/#/settings/guide`（使用指南，D47），关于页再进入 `/#/settings/update` 与 `/#/settings/licenses`；各子页顶部是 44px 圆形返回按钮回上级，顶栏齿轮在全部 `/settings*` 子路由保持选中态。
- **手机系统返回（v0.4.8 / D38）**：在设置子页从屏幕左 / 右边缘滑动返回（或按返回键）时逐级回退——外观 / 数据 / 关于 / 使用指南 → 设置 → 题库；更新 / 开源许可 → 关于 → 设置 → 题库；在题库再返回才退出 App。见上方「手机系统返回」。
- **历史（v0.4.6 / D29）**：v0.4.6 是单页三组分组卡片；v0.4.7 起改为上述分层设置页。
- **外观子页（D41；D45 调整）**：从上到下是「明暗」（浅色 / 深色 / 跟随系统，三张带纸笺预览的按钮卡片）、「配色」（胭脂 / 苔绿 / 靛蓝 / 紫檀 / 栗棕 / 青灰六个只显示圆点、不显示名称的色点按钮；`aria-label` / `title` 保留名称，每个热区至少 44×44px）、「界面风格」（竖排列表，唯一一项「纸笺」并带勾选标记）。没有自定义调色、色相滑杆、壁纸、主题包或导入入口。明暗与配色都是全局状态，点选后立即生效并落盘；不丢当前一轮与数据。详见上方「界面风格与配色」。
- **数据子页（D35；D39 / D42 调整）**：题目 / 在池 / 已划去 / 最近备份四个统计数字；只保留「数据与备份」卡片（含「备份与恢复」入口）。题目互传（D39）与「学科管理」（D42）已移到设置首页，数据子页不再出现。设置页只读 store 里已有的快照，不直接读写数据库。
- **关于子页（D36；D40 加作者区；D44 加底部提示）**：版本号与构建时间、检查更新、自动检查更新开关（每天检查一次）、给错笺点个 star、开源许可（`/#/settings/licenses`）；「关于错笺」卡片下方是「错笺作者」区：GitHub 主页 `@Velestia-star` 与 B站主页 `beckam-` 两条外链，点击在新窗口 / 系统浏览器打开。手动点「检查更新」后，行内结果保留，同时在底部弹出 Snackbar（「已是最新版本」或「检查更新失败，请检查网络后重试」，约 2.4 秒自动消失）；发现新版本仍直接进入更新页。版本号构建期从 `package.json` 注入（`__APP_VERSION__`），构建时间是打包那一刻（`__APP_BUILD_TIME__`），所以不会出现「关于页写的版本」和「实际发版」对不上。旧「更新日志 / 开源地址」行不再单独列出：完整更新日志在更新详情页，开源许可入口替代开源地址行。
- **使用指南子页（D47）**：`/#/settings/guide`，入口在设置首页「帮助与关于」组、关于之前；页面按「录入题目 / 练习与题库 / 备份与迁移 / 外观与字号 / 检查更新」五节给出简洁操作说明，顶部返回设置；无联网、无数据写入。**以后新增或改动功能时须同步更新本页**（`src/pages/SettingsGuidePage.tsx`），文案保持用户向、简洁，并按 `lieflat-less-ai-tone` skill 做去 AI 味检查。
- **更新检查与应用内更新（v0.4.7 / D36；D43 加应用内更新；D44 加底部提示）**：应用唯一联网的功能。手动点「检查更新」或启动时自动检查（默认开启、24 小时最多一次）向 GitHub Releases API 查询最新版本；手动检查为最新或失败时在底部弹出 Snackbar，发现新版本仍直接进入 `/#/settings/update` 更新详情页（启动自动检查的新版本仍弹「更新 / 暂不更新」），显示新版本、当前版本、发布时间与本次更新说明；Android / Windows 可直接在更新页下载、校验并安装，浏览器版仍打开 GitHub 发布页。详见下方「更新检查与应用内更新」。
- **验证状态（v0.4.7，D36）**：Puppeteer + Edge **173/173 断言**、76 张截图、0 预期外 console error / pageerror、0 其他外部请求（GitHub API 由验收脚本请求拦截注入合成 v9.9.9 响应）；覆盖纸笺 / 原生 × 深 / 浅色 390×844 手机 + 两套 1280×900 深色桌面，12 个页面（新增更新详情 / 开源许可）DOM 结构逐节点一致、外壳 / 主内容 / 底坞 / 页脚尺寸在 1.5px 容差内一致；自动检查弹窗在两种界面的深色手机上验证「更新 / 暂不更新」、24 小时节流、关闭自动检查；浅色手机两种界面验证已是最新 / 503 失败；脚本 / 结果在仓库外 `.tmp/qa-update-check/`（D35 的 143/143 记录保留在 `.tmp/qa-settings-actions/`），v0.4.7 最终构建复跑 173/173 通过（`.tmp/qa-v047/`）。
- **验证状态（D38–D42，v0.4.8）**：`npm test` **36 个文件 / 396 例**；外观专项 Puppeteer + Edge **36/36 断言**、17 张截图（`.tmp/qa-appearance/`：纸笺单一风格 × 手机 / 桌面 × 浅 / 深色、明暗 3 项 / 配色 6 个逐个换色并落盘、明暗切换保留配色、设置首页外观摘要、旧 classic 偏好迁移松石、学科管理真实点击、数据子页清理、界面风格仅纸笺一项且无自定义 / 导入）；全量页面回归 **123/123**、52 张截图（`.tmp/qa-appearance-full/`，4 组合 × 12 页 + 自动检查流程）；返回手势回归 **50/50**（`.tmp/qa-back-appearance/`）；v0.4.8 最终版本构建上复跑三套验收全部通过（**合计 209 断言、81 张截图**，`.tmp/qa-v048/`）；全部 0 console error / pageerror / 外部请求。
- **验证状态（D43，v0.4.9）**：`npm run typecheck`、`npm test` **38 个文件 / 406 例**、`npm run build` 通过；Puppeteer + Edge 应用内更新专项 **21/21 断言**、8 张截图（`.tmp/qa-v049/native/`：Android 深 / 浅色手机 + Windows 浅 / 深色桌面，注入 Android / Windows 原生桥，验证下载参数、进度、下载完成状态、安装未知应用授权后继续安装、Windows 退出并安装，0 console error / pageerror / 外部请求）；全量页面回归 **123/123**、52 张截图（`.tmp/qa-v049/full/`）；返回手势回归 **50/50**、12 张截图（`.tmp/qa-v049/back/`）；合计 **194 断言、72 张截图**。Android 离线 release 编译通过：APK `versionCode 12` / `versionName 0.4.9`，权限为 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 自动添加的动态接收器权限，签名证书与之前一致，内置 bundle `index-B3IpN2T4.js` 含 0.4.9 与应用内更新文案；Windows `npm run desktop:build` 通过，asar 包含 `preload.cjs` / `updater.cjs`，Setup PE `ProductVersion 0.4.9`。**未验证**：真实 Android 设备的下载 / 安装 / 「安装未知应用」授权，真实 Windows 的下载 / 静默安装 / 自动重启，以及真实全量 GitHub Setup 下载（本机只确认 302→200 与首包可达；所有 QA 用请求拦截注入合成 `v9.9.9` 与假原生桥）。
- **验证状态（D44–D48，`main` 未发版）**：`npm run typecheck`、`npm test` **41 个文件 / 421 例**、`npm run build` 通过；Puppeteer + Edge 最新 D48 专项 **107/107 断言**、24 张截图（`.tmp/qa-ambient/`：6 配色 × 浅 / 深色 × 手机 / 桌面，左上角色球与 body 渐变随配色变化、实际计算样式互不相同，截图像素采样也显示左上角颜色不同）；在最终构建上复跑全量 13 页回归 **143/143**、56 张截图（`.tmp/qa-settings-d46/full/`）；合计 **250 断言、80 张截图**，0 预期外 console error / pageerror / 外部请求。此前 D46 / D47 专项 74/74、20 张截图（`.tmp/qa-settings-d46/`），D44 / D45 专项 131/131、24 张（`.tmp/qa-snackbar/`）。**未验证**：Android 真机 / Electron 壳的实际观感与字号 / 指南 / 背景配色（浏览器模拟手机 / 桌面；本轮未改原生代码，无需原生编译）。
- **验证状态（D49，v0.4.10 发布）**：`npm run typecheck`、`npm test` **42 个文件 / 445 例**、`npm run build` 通过（CSS 约 99.9 KB、JS 约 419.2 KB）；Puppeteer + Edge D49 专用验收 **32/32 断言**、20 张截图（`.tmp/qa-d49/`，手机 / 桌面 × 浅 / 深色：计时暂停 / 恢复、掌握点持久化、达标按钮变「下一题」、未归档且下一轮重新入池、0 外部请求 / console error / pageerror）；指南页浏览器检查 **4/4 断言**、4 张截图（`.tmp/qa-d49/guide-result.json`）。v0.4.10 最终构建上复跑 D49 专项 32/32、指南 4/4；Android `versionCode 13` / `versionName 0.4.10` / bundle `index-Bx6KZEgd.js`、Windows Setup PE `ProductVersion 0.4.10`。本轮未重跑全量 13 页（此前 D48 基线全量 143/143 保留在 `.tmp/qa-settings-d46/full/`）；**未验证**：Android 真机 / Electron 壳的页面可见性事件与强杀进程瞬间计时落库（只在 Edge 与单测模拟环境验证）。
- **验证状态（D50，v0.4.11 发布）**：`npm run typecheck`、`npm test` **42 个文件 / 449 例**、`npm run build` 通过；最终 v0.4.11 构建上 Puppeteer + Edge 镜像 UI **12/12 断言**、8 张截图（`.tmp/qa-d50/`）、指南页 **4/4**、D49 专项 **32/32**，0 外部请求 / console error / pageerror；Android `versionCode 14` / `versionName 0.4.11` / 权限 `INTERNET` + `REQUEST_INSTALL_PACKAGES` + AndroidX 动态接收器权限 / 签名证书 `cc6876…26f8` / bundle `index-B3qpWZq4.js`；Windows Setup PE `ProductVersion 0.4.11`，asar 含 `preload.cjs` / `updater.cjs`（含镜像回退）。**未验证**：真实 Android / Windows 设备上的 gh-proxy.com 速度与回退体验。
- **入口整理（D35；D39 / D42 / D46 调整）**：顶栏三个点菜单及其「备份与恢复 / 学科管理 / 导出勾选题（N）/ 接收题目包」四项已删除，不再有全局快捷菜单；备份与恢复在「设置 → 功能 → 数据」，题目互传与学科管理在「设置 → 功能」。

### 更新检查与应用内更新（v0.4.7 / D36；D43 加应用内更新；D50 加镜像回退）

- **关于页五个入口 + 作者区**：版本（含构建时间）、检查更新、自动检查更新开关（每天检查一次）、给错笺点个 star（GitHub 仓库外链）、开源许可（`/#/settings/licenses`，列出本应用 MIT 与直接依赖的许可证）；D40 起卡片下方新增「错笺作者」区，GitHub 主页 `@Velestia-star`（`https://github.com/Velestia-star`）与 B站主页 `beckam-`（`https://space.bilibili.com/494890811`）两条外链在新窗口 / 系统浏览器打开。
- **自动检查**：默认开启；进入软件（共用 `AppLayout` 挂载）时触发，`localStorage` 记录 `cuojian:update:lastCheckedAt`，未满 24 小时不重复请求；手动「检查更新」不受节流限制。关闭开关写入 `cuojian:update:auto = 0`，重启后不请求、不弹窗；开启后从下次进入软件起按节流检查。检查无论成功失败都记录时间，自动模式下失败等到 24 小时后再试。
- **启动弹窗**：仅自动检查发现新版本时弹出，显示新版本号与当前版本，两个按钮「更新」/「暂不更新」；Esc / 点遮罩等同暂不更新；焦点默认在「更新」，Tab 在弹窗内循环。「暂不更新」只关闭本次，不永久忽略该版本；24 小时后再次自动检查时还会提示。
- **更新详情页 `/#/settings/update`**：显示新版本 / 当前版本 / 发布时间 / GitHub Release 的本次更新说明（标题、列表、粗体、行内代码、链接；全部 React 节点渲染，不执行响应里的 HTML）；`已是最新版本` / `检查失败` 时显示状态与「重新检查」。直接刷新更新页会重新查询一次。
- **应用内更新（D43；D50 镜像回退）**：Android 原生桥（`AppUpdateInstaller`）后台下载固定命名的 `cuojian-<版本>.apk` 到应用缓存，边下边算 SHA-256，核对 GitHub API 的 `digest` 与大小后经 FileProvider 打开**系统安装器**（仍需用户在系统确认框点安装）；Android 8.0+ 未授权「安装未知应用」时页面显示「去允许安装」，授权返回后继续安装。Windows 由 Electron 主进程（`electron/updater.cjs`）下载 `CuoJian-<版本>-Setup.exe` 到 `%APPDATA%\CuoJian\updates`，校验 SHA-256 后由用户点击「退出并安装更新」：应用退出、静默运行现有 NSIS Setup 并重新打开新版本。两端都**优先经 `https://gh-proxy.com/` 镜像下载同一固定 GitHub Release 地址**，镜像 HTTP 失败、内容大小 / SHA-256 不符或其他错误时自动回退 GitHub 直连；最终一律以 GitHub API 返回的 SHA-256 为准。主按钮按平台显示「下载更新」「打开安装界面」/「退出并安装更新」或「去允许安装」；下载 / 校验过程有进度条、取消与重试；浏览器版没有原生安装器，仍是「前往 GitHub 下载」。保留「完整更新日志」与发布页外链兜底。断点续传 / 增量补丁暂未做。
- **联网边界**：查询仍是向 `https://api.github.com/repos/Velestia-star/cuojian/releases/latest` 发 GET（`Accept: application/vnd.github+json`、`credentials: omit`、`referrerPolicy: no-referrer`、`cache: no-store`、12 秒超时，只读公开的 tag / 标题 / 说明 / 发布时间）；D43 起，仅在用户确认应用内更新后，由 Android 原生 / Electron 主进程下载固定命名安装包；D50 起下载会先尝试 `https://gh-proxy.com/https://github.com/Velestia-star/cuojian/releases/download/<tag>/<固定文件名>` 镜像，失败自动回退 `https://github.com/...` 直连（Windows 可能重定向到 `release-assets.githubusercontent.com` / `objects.githubusercontent.com`）；镜像不接收账号 / 题库 / 本地数据，只转发安装包请求，最终仍以 GitHub API 的 SHA-256 校验。仍不上传任何本地数据、不引入第三方 SDK / 统计；自动检查失败静默，手动检查显示「检查失败，请检查网络后重试」。渲染层不直接下载安装包。
- **Android 权限**：manifest 声明 `android.permission.INTERNET`（检查更新 / 下载安装包 / 镜像回退）与 `android.permission.REQUEST_INSTALL_PACKAGES`（把已校验的 APK 交给系统安装器）；本地资源仍走 WebViewAssetLoader，离线功能不受影响；不申请存储权限。Windows Electron / Web / Android 共用同一套前端页面。
- **未验证边界**：真实 GitHub API / 真实 Release 资产在 Electron 壳 / Android WebView 中的下载与外链行为、`gh-proxy.com` 镜像在真实 Android / Windows 设备上的下载速度与回退表现、Android 真机应用内安装与「安装未知应用」授权、Windows 实际静默安装 / 自动重新打开（构建与桥接 / 模拟环境验证；真机与真实安装未做）。

### Windows 桌面版（v0.4）

- 一条命令出安装包：`npm run desktop:build` → `release/CuoJian-<version>-Setup.exe`（单文件，约 100MB）。
- 安装向导可选安装目录；装完在**开始菜单和桌面**各有一个「错笺」快捷方式，双击即启动；「应用和功能」里可卸载并清掉安装目录。
- 自带 Electron 运行时，**不需要用户装 Node/浏览器/WebView2**；渲染层就是网页版同一份 `dist/`，IndexedDB 行为与 Chrome 一致。
- 数据在 `%APPDATA%\CuoJian`；卸载**不会删**题库，换设备前照旧用「备份与恢复」导出 JSON。
- 为什么不用 electron-builder 自带 nsis、体积怎么来的、怎么签名、常见报错：见 [docs/WINDOWS-DESKTOP.md](docs/WINDOWS-DESKTOP.md)。

### 题目互传（v0.3）

- **纸笺界面（v0.4.7，D33 / D35；D41 统一为纸笺单一风格；D39 入口移到设置首页）**：题库有题目勾选、「全选 / 清除」，设置首页里有导出勾选题与「接收题目包」。
- 题库列表每条题目前有勾选框，配合「全选 / 清除」挑题；随后打开右上角齿轮 →「设置」→「导出勾选题（N）」生成 `cuojian-transfer-YYYYMMDD-HHmm.json`。
- 把文件用数据线拷到电脑再传、或微信/QQ/U 盘发到另一台设备；那边打开「设置」→「接收题目包」选这个文件。
- 导入按**题目 id 去重合并**：只补本机没有的题，不动已有题库、复习记录与当前队列；重复导入同一包会显示「新增 0，跳过 N」。
- 互传包只带题目本身（题干 / 选项 / 可接受答案），不带星数、错题次数和作答历史。
- 为什么不用「一根线直连两台手机」：普通 Android 手机不能当 USB 从设备被另一台识别，裸线互传不是系统标准能力；用文件中转在任何设备上都可靠。


---

## 行为约定

### 一轮怎么走

```
开始练习 → 整池打乱（最多取 50 道）
      ↓
   取队首作答（只累计作答页前台可见时间；切后台 / 离开 / 退出暂停，回来继续）
      ├─ 答错 → 星数 +1、本轮该题掌握点清零 → 按冷却 + 星数扩大后的尾部窗口插回队列 → 停在反馈面板（正确答案 / 你的作答 / 解析）→ 点「下一题」才继续
      └─ 答对 → 按用时（单选 / 多选 / 填空三档）增加本轮掌握点
              ├─ 未达目标 → 「保留在错题集」插回队列（同样受冷却与星数窗口约束）/「划去」全局归档
              └─ 达到目标 → 按钮变成「下一题」，移出本轮（不归档，下一轮仍会入池）/「划去」全局归档
      ↓
 队列空 / 点「结束本轮」/ 已做 50 题 → 结算页
```

- 进度条旁显示 `已做 X · 剩余 Y`：X 是已判定的题数，Y 是队列剩余 + 正在等二选一的那道，分母是移动的，所以数字不会倒挂。
- 单选**点选即判**：点中选项立刻判定，不再需要点「提交答案」；多选和填空仍要点「提交答案」。
- **答错不再自动跳题**：反馈面板会一直停着（显示正确答案、你的作答和题目解析），由你点「下一题」再继续；想中途歇一会也可以直接关页面，进度已落库。
- 同一轮里被重新插回的题不会立刻出现：至少要隔 `max(5, ceil(0.15 × 剩余))` 道。
- 池子不够长时，冷却会让位，题目排到队尾——`I2` 的边界就是这样定义的。
- **掌握目标**由历史错误次数决定：`目标 = 4 × (2 + min(4, floor(wrongCount / 2)))`，即 8 / 12 / 16 / 20 / 24 点。单次答对按有效用时得分：快速 6 / 正常 4 / 偏慢 3，单选阈值 6 / 18 秒、多选 10 / 25 秒、填空 12 / 30 秒。答错清零本轮掌握点。
- 本轮掌握点与当前题累计用时写入 `activeRound`；旧备份缺这两个字段时按空掌握 / 无计时兼容，备份 `schemaVersion` 仍为 1。

### 不变量与测试

| 不变量 | 落点 |
| --- | --- |
| I1 取走的题不会同一轮立即重插 | `src/core/scheduler.test.ts` 长跑用例 |
| I2 冷却间隔 | `src/core/scheduler.test.ts`（含池子不足排队尾） |
| I3 尾部重插位置随机且不总在最后 | 200 个种子断言下标集合 > 1 |
| I4 洗牌前后正确选项 id 集合不变 | `src/core/shuffle.test.ts` |
| I5 星数 / 错题次数按新公式参与调度且结果可复现 | `src/core/scheduler.test.ts` fast-check 属性测试（星数窗口边界、同种子可复现）+ `engine.test.ts` / `mastery.test.ts` |
| I6 划去后不再出题、历史保留、可恢复 | `src/app/store.test.ts` |

---

## 架构

```
src/
├─ core/        纯函数：rng / shuffle / grade / scheduler / mastery / stars / positional（零 UI、零 DB 依赖）
├─ db/          Repository 接口 + Dexie 实现 + 内存实现（测试用）
├─ features/    练习引擎（开轮、答错重排、掌握移出、答对二选一、结束条件）+ 备份（序列化 / CSV / 提醒）+ about（版本 / 链接 / 许可）+ update（更新检查）
├─ app/         Zustand store、组合根、主题（useTheme）、配色（palette）、共用路由 MainRoutes
├─ components/  通用组件（选项列表、进度条、撤销条、备份提醒…）
├─ pages/       纸笺界面（唯一风格）：题库 / 录入 / 作答 / 结算 / 备份与恢复 / 设置 / 学科管理
└─ styles/      全局变量与基础样式（CSS Modules，无 Tailwind）

electron/       Windows 桌面版主进程（app:// 协议、单实例、外链、窗口状态）
installer/      NSIS 安装包脚本（向导 / 目录 / 快捷方式 / 卸载）
scripts/        build-desktop.mjs：Web 构建 → electron-builder → makensis 一条龙
```

三个刻意的设计：

1. **业务层只认 `Repository` 接口**，组件不许直接调 Dexie。以后换 SQLite 只加一个实现。
2. **随机与时间全靠注入**：`Rng` 是 mulberry32，`now` 是 `() => number`，测试用假时钟 + 固定种子。
3. **`core/` 只放纯函数**，任何依赖 UI 或数据库的代码都不许进来。

更多取舍写在 [`docs/DECISIONS.md`](docs/DECISIONS.md)。

---

## 测试

```bash
npm test
```

当前基线：**42 个文件 / 449 例**（2027-01-01，v0.4.11 发布；v0.4.10 发布时为 42 个文件 / 445 例，v0.4.9 发布时为 38 个文件 / 406 例）。D41 起删除 `src/app/uiMode.tsx`、`src/classic/**` 与对应 4 个旧测试，新增 `src/app/palette.test.ts` 5 例；当前 `SettingsPage.test.tsx` 21 例、`palette.test.ts` 7 例、`fontSize.test.ts` 4 例、`SettingsGuidePage.test.tsx` 2 例、`Snackbar.test.tsx` 3 例、`backNavigation.test.ts` 15 例、`undoToastTheme.test.ts` 2 例、`BackButtonBridge.test.tsx` 1 例。D39 / D40 新增 3 例（设置首页互传 / 数据子页清空、关于作者外链、appInfo 作者 URL）；D38 新增返回层级 16 例；D36 新增更新检查 41 例；D43 新增 10 例（更新资产解析 2、更新页 Android / Windows 流程 3、原生状态解析 3、Electron 请求校验 2）；D44 新增 4 例（Snackbar 显示与自动收起 / 卸载清理 / 主题 token 3 例、设置页手动检查底部提示 1 例）；D45 换新配色并隐藏色点名称（修改既有 `palette.test.ts` 与 `SettingsPage.test.tsx` 断言，不增用例）；D46 新增 5 例（字号偏好 4 例、设置页字号切换 1 例）；D47 新增 4 例（设置页指南入口 1 例、使用指南页 2 例、返回层级 1 例）；D48 新增 2 例（左上角色球与 body 渐变跟随 `--accent`）；D49 新增 `src/core/mastery.test.ts` 5 例，并扩充 scheduler / engine / store / PracticePage / backup 回归（掌握点目标与用时计分、星数窗口与冷却、答错清零、达标移出本轮且下一轮入池、计时暂停恢复与持久化、旧备份兼容；合计 42 文件 / 445 例）。

覆盖重点：

- Fisher–Yates 分布均匀（8 选项 × 20000 次，容差 ±0.02）、同种子可复现、不修改入参
- 选择题集合判等、漏选/多选/空选判错
- 填空归一化：全角、零宽、空白、大小写开关、句末标点、幂等性、`1/2 = 0.5`、`15 ≠ 1.5`
- 调度：`gap`/`window` 公式（含星数 `+2×stars` 窗口）、重插区间、池子不足排队尾、随机性、星数窗口不破冷却、3000 次长跑不变量、新 I5 可复现属性
- 掌握与用时（D49）：掌握目标 8–24 点、单选 / 多选 / 填空三档用时计分、答错清零、答对达标移出本轮不归档且下一轮入池、未达标保留重插、R15 恢复、本轮掌握点与有效用时随 `activeRound` 持久化、暂停 / 恢复 / 重开计时、旧备份缺字段归一化
- store：队列持久化、答错重排、答对保留/划去、撤销恢复（I6）、跨进程默认保留（R15）、D49 掌握与计时持久化
- 备份：序列化条数/文件名、CSV 转义与 BOM、`parseBackup` 的 7 类拒绝、dump→parse→replace 往返、
  导入失败回滚；提醒阈值（从未备份 / 6 天 / 7 天 / 8 天 / 时钟回拨）；进度口径（含 pendingChoice）
- 筛选：错题/学科/星数三者 AND、归档题永不入池、`subjectOptionsOf` 去重与排除规则、
  `startPractice(filter)` 空池不建 session；题库页筛选行（空池提示 + 禁用 + 命中数 + false 不跳转）
- 设置：版本号补 `v` 前缀与脏数据兜底、构建时间本地格式化、外部链接同源；
  数据概况三档统计（总/在池/已划去）；明暗与配色切换落盘并即时生效（共用设置页组件测试）
- 学科分组（v0.4.3）：`subjectGroups` 纯函数（归一化 / 解析 / 脏数据回落、单学科单分类、按「·」前缀分组、确定性排序、非法输入抛错）；store 5 个动作先写库后改内存、写库失败不改内存、非法输入不写库、`init` 与 `importBackup` 恢复；备份往返、旧备份无该 key 为空、坏 JSON 不崩、`counts.setting` 对账；与调度 / 计星 / 队列无关
- 自定义选择器与学科管理页（v0.4.3）：共用 `PracticeFilterBar` 的 combobox/listbox 语义、portal 弹层、键盘 / 焦点、分组折叠、搜索、星数四档；`LibraryPage` / `SubjectManagerPage` 组件交互
- 学科多选筛选（v0.4.4）：`subjectSelection` 纯函数（合法子集归一、空集合/全选为全部学科、全部下取消单个得到补集、大类全选/取消/半选、原始字符串精确匹配）；`filterPool` 与 `startPractice` 按多学科并集入池、与只看错题/星数 AND；多选选择器（顶部/大类/小类圆形勾选、aria-checked=true/false/mixed、弹层勾选不关闭、完成/Esc/外部关闭、搜索与折叠、失效回落）及 `LibraryPage` 多选命中/开轮/计数/重置/继续练习交互
- 撤销提示条主题（v0.4.5 / D28）：`src/components/undoToastTheme.test.ts`（2 例）锁住共用 `UndoToast` 用随主题的 `--bg-soft` 作底、`--ink` 作字，禁止再反转 ink/bg，并核对浅 / 深色色板都提供成对 token
- 配色与界面统一（D41；D45 换新；D48 背景跟随）：`src/app/palette.test.ts` 7 例，锁住默认胭脂、`cuojian:palette` 键、六个新配色名称 / 落盘 / `data-palette`、D41 旧配色 id 按色系迁移与旧 `cuojian:ui=classic` 迁移苔绿、脏数据回默认、`global.css` 为五个非默认配色声明明暗两套 token，以及背景左上角色球 / body 渐变使用 `var(--accent)` 且不含旧陶土暖色常量；`SettingsPage.test.tsx` 验证明暗 / 配色 / 界面风格三个区块顺序、色点无可见文字但保留 aria-label / title、界面风格只有纸笺一项、无自定义 / 导入 / 原生按钮
- 设置页与字号（v0.4.7，D32 / D33 / D35 / D36；D39 / D40 / D42 / D44 / D46 / D47 调整）：`src/pages/SettingsPage.test.tsx` 21 例，覆盖设置首页「外观 / 功能 / 帮助与关于」三组顺序与摘要、字号三档切换与落盘、题目互传两个按钮与常驻隐藏文件框、学科管理入口、数据子页不再有互传按钮 / 文件框 / 学科管理、选文件导入合并、未勾选导出只提示、勾选后显示「导出勾选题（2）」并调用 store 导出、入口进入独立子页并返回、使用指南入口且关于最后、明暗与配色切换落盘、数据页统计与备份入口、关于页自动检查开关与手动检查成功 / 最新 / 失败 / 底部 Snackbar 提示、作者区 GitHub / B站 外链属性（`target=_blank`、`rel` 含 `noreferrer`）
- 字号（D46）：`src/app/fontSize.test.ts` 4 例，锁住默认标准、三档名称与缩放系数、`cuojian:fontSize` 存储键、落盘 `html[data-font-size]`、`global.css` 的 `--font-scale` 声明，并扫描全部 `src/**/*.css` 确认每个 `font-size` 都乘 `--font-scale`；`SettingsPage.test.tsx` 验证三档按钮的选中态、点击生效与落盘
- 使用指南（D47）：`src/pages/SettingsGuidePage.test.tsx` 2 例，锁住标题 / 返回设置 / 五节顺序 / 新设置分组与字号说明 / 用户向且长度有上限；`SettingsPage.test.tsx` 校验使用指南在「帮助与关于」组且关于排在最后；`src/app/backNavigation.test.ts` 加 `/settings/guide → /settings`
- 作者静态信息（D40，v0.4.8）：`src/features/about/appInfo.test.ts` 7 例，锁住 `AUTHOR_GITHUB_URL = https://github.com/Velestia-star` 与按 UID 固定的 `AUTHOR_BILIBILI_URL = https://space.bilibili.com/494890811`
- 顶栏入口整理（v0.4.7，D35）：`src/App.test.tsx` 2 例，验证空题库引导之外，顶栏不再有「更多功能」按钮或 `role=menu`，保留主题切换按钮与设置齿轮；旧 `MoreMenu` 组件、样式与 6 例测试已删除
- 更新检查（v0.4.7，D36；D43 扩展；D44 加底部提示）：`src/features/update/update.test.ts` 16 例（版本号比较、24 小时节流、Release 响应校验、只读 GET 与错误；D43 加固定命名安装包 / digest / 大小解析与拒绝）、`src/app/updateStore.test.ts` 12 例（自动 / 手动检查、节流落盘、并发共用请求、最新 / 失败静默、暂不更新）、`src/components/UpdatePrompt.test.tsx` 8 例（启动弹窗、更新 / 暂不更新 / Esc、关闭自动检查、静默、更新页不触发自动检查）、`src/pages/SettingsUpdatePage.test.tsx` 8 例（更新说明 Markdown、空说明、已是最新、直接打开查询、失败重试；D43 加 Android 进度 / 安装、授权引导、Windows 退出并安装）、`src/features/update/nativeUpdate.test.ts` 3 例（Android / Windows 状态解析与平台判定）、`src/features/update/electronUpdater.test.ts` 2 例（Electron 更新请求校验）、`src/pages/SettingsLicensesPage.test.tsx` 2 例；`src/pages/SettingsPage.test.tsx` D36 时为 15 例（补自动检查开关与手动检查成功 / 最新 / 失败），D39 / D40 后 17 例，D41 / D42 后 18 例，D44 后共 19 例；`src/App.test.tsx` 仍为 2 例，测试里关闭自动检查避免触网
- 底部 Snackbar（D44）：`src/components/Snackbar.test.tsx` 3 例，锁住 `role=status` / `aria-live=polite`、2.4 秒后自动调用 `onDismiss`、卸载清理计时器、随主题的 `--bg-soft` / `--ink` 玻璃底且不反转配色；`SettingsPage.test.tsx` 另验手动检查最新 / 失败时底部提示、初始不显示，行内说明保留，发现新版本仍进入更新页
- 界面统一（D41）：删除 `src/app/uiMode.tsx`、`src/app/uiMode.test.ts`、`src/classic/**`（含 `classic.css` 与旧 `ClassicApp` 测试）；所有页面统一为纸笺风格，原「原生」绿松石配色并入「松石」配色；`main.tsx` 不再加载 `classic.css`，`useTheme` 只同步当前主题的 `theme-color`
- Android 系统返回层级（D38，v0.4.8；D47 加使用指南）：`src/app/backNavigation.test.ts`（15 例）锁住全部路由的父级映射、末尾斜杠与未知路径兜底；`src/app/BackButtonBridge.test.tsx`（1 例）从 `/#/settings/appearance` 调 `window.__cuojianHandleBack()` 验证「外观 → 设置 → 题库 → 返回 false 交给原生退出」与 hash 变化；浏览器验收另覆盖更新 / 开源许可 → 关于 → 设置 → 题库、使用指南 → 设置、学科管理 / 备份 / 录入 → 题库及 0 外部请求

---

## 已知限制

- **导入是整表替换，不做合并**。想合并两台设备的题库只能手改 JSON（比较容易改坏引用）。
- 备份是手动的：超过 7 天没导出，题库页顶部会提醒，但不会自动上传 / 自动同步（R14 仅更新相关联网，题库不上传）。
- 题库列表一次性读全表，题库上千条后会卡，需要虚拟列表 + 分页。
- 作答页刷新会重新洗一次选项（已提交的答案不会丢，因为作答记录是作答那一刻落库的）。
- 没有 E2E（Playwright 留到有稳定 UI 之后再补，先保证纯函数与 store 的测试绿）。

---

## 路线图

- [x] 纯函数内核 + 调度不变量测试
- [x] 题库列表 / 录入表单 / 作答闭环 / 结算页
- [x] 队列持久化、划去撤销
- [x] 导出 / 导入 JSON 备份（v0.2 第一件事：导出全量 9 表、导入整表替换、导入前自动备份、7 天提醒）
- [ ] 批量导入 CSV、题干配图
- [ ] 题目编辑页（保留 revision 与 attempt 历史）
- [x] 出题筛选：只看错题 / 学科 / 星数（v0.2 P0-B，仅影响入池）
- [x] 学科管理与自定义筛选选择器（v0.4.3）
- [x] 学科多选筛选：大类 / 小类圆形勾选，按所选学科并集开始刷题（v0.4.4）
- [x] 撤销提示条跟随主题：深色模式不再弹浅色条（v0.4.5）
- [x] 设置页分组卡片改版：外观 / 数据 / 关于三组列表 + 顶部返回圆钮（v0.4.6）
- [x] 设置页分层改版：设置首页三个独立入口 + 外观 / 数据 / 关于三个子页（D32，v0.4.7）
- [x] 删除顶栏三个点菜单，备份 / 学科管理 / 题目互传并入设置（D35，v0.4.7；D39 / D42 再把题目互传 / 学科管理移到设置首页）
- [x] 题目互传（导出勾选题 / 接收题目包）从数据子页移到设置首页（D39，v0.4.8）
- [x] 自动检查更新、启动更新弹窗、更新详情页、关于页改版与开源许可（D36，v0.4.7）
- [x] 应用内下载 / SHA-256 校验 / 安装更新（Android 系统安装器、Windows Setup；D43，v0.4.9）
- [x] 双端界面重构（v0.2 P0-C）；D33 共用页面树，D41 统一为纸笺单一风格
- [x] 原生界面排版对齐纸笺 + 补齐题目互传入口（D33，v0.4.7；D41 删除单独模式）
- [x] 外观页重排为明暗 / 配色 / 界面风格；六种配色；删除原生模式与自定义 / 导入入口（D41，v0.4.8）
- [x] 学科管理从数据子页移到设置首页（D42，v0.4.8）
- [x] 关于页新增「错笺作者」区：GitHub / B站 个人主页外链（D40，v0.4.8）
- [x] Android 系统返回（左右边缘滑动 / 返回键）按页面层级逐级退回，到题库后再退出 App（D38，v0.4.8）
- [x] 设置首页重排为外观 / 功能 / 帮助与关于三组，外观组加入字号（D46）
- [x] App 内使用指南页，约定随功能更新并做去 AI 味检查（D47）
- [x] 背景左上角光晕跟随当前配色（D48）
- [x] 设置中心：外观（D41：明暗 / 配色 / 界面风格）、数据概况、版本显示与检查更新入口（v0.4）
- [x] Windows 桌面版：单文件 setup.exe（安装向导 / 快捷方式 / 卸载 / 版本与发布者信息）（v0.4）
- [x] 题目互传：勾选打包 → 另一台导入合并（v0.3）
- [ ] 标签、星数总览
- [ ] PWA 安装 + 离线缓存
- [ ] Capacitor 套壳 Android（`com.cuojian.app`）

---

## 数据与隐私

- 所有数据存在浏览器 IndexedDB（库名 `cuojian`），不经过任何服务器。
- 备份是你自己在「备份与恢复」页导到本机下载目录的 JSON 文件，导出这一动作本身也不联网。
- 更新相关是应用唯一的联网功能：仅在手动「检查更新」或自动检查开启时请求 GitHub Releases API（`api.github.com`，每天最多一次），以及用户确认应用内更新后下载对应平台的安装包（Android APK / Windows Setup）。D50 起安装包优先经用户指定的 `gh-proxy.com` 镜像转发固定 GitHub Release 地址，失败自动回退 GitHub；镜像只看到安装包请求与 IP，不接收账号 / 题库 / 本地数据，下载后仍校验 GitHub API 返回的 SHA-256；不带账号 / Cookie / 凭据，referrer 不发送，不上传任何本地数据，不埋点；自动检查可在「设置 → 关于」关闭。关于页的作者 GitHub / B站 主页只是外部链接，点击由浏览器 / 系统浏览器打开，应用本身不发起这些请求（D40）；浏览器版更新按钮仍只是打开 GitHub 发布页。
- 没有账号、没有遥测、没有崩溃上报、没有广告 SDK。
- Android 只申请 `INTERNET`（更新检查 / 下载安装包）与 `REQUEST_INSTALL_PACKAGES`（系统安装器）权限；不申请位置 / 存储 / 通知等其他权限（D36 / D43 / R14）。

---

## 贡献

欢迎 issue 和 PR。动手前请先开 issue 对齐范围；PR 需要 `npm run typecheck`、`npm test`、`npm run build` 全绿。

不要提交：`node_modules/`、`dist/`、任何签名文件（`*.keystore` / `*.jks`）、真实题库数据。

### 自动推送与发版约定（2026-12-29 更新，D31）

- 每轮需求改完并验证通过（`npm run typecheck`、`npm test`、`npm run build` 全绿；涉及 UI 时还要用 Puppeteer + Edge 真实浏览器实测）后，**本轮全部改动（代码、测试、文档）一次性自动 `git commit` + `git push` 到 `origin/main`**，不遗漏文件；推送后保持本地 `main` 与 `origin/main` 一致。
- **不自动发版**：即使验证通过，也不自动 bump 版本号 / `versionCode`、不 tag、不构建三端发布资产、不创建或更新 GitHub Release、不上传资产。必须等用户在当轮**明确下令发版**后才执行；纯文档提交不 bump 版本、不发版。
- 收到明确发版指令后，默认沿用当前 0.4.x 线递增 patch 版本（用户另行指定时除外）：`package.json` / `package-lock.json` 与 Android `versionCode`（严格递增）/ `versionName` 同步；网页（GitHub Pages）、Windows `CuoJian-<ver>-Setup.exe`、Android `cuojian-<ver>.apk` 三端同版本构建，上传到同一个 GitHub Release（按 D21 附三端下载表与 SHA-256）。
- 发版推送后核对 GitHub Actions 的 CI 与 Deploy to GitHub Pages 成功，并回查 Release 资产大小 / SHA-256 与本地一致；任一项失败先修复再重推或重发，不得只发部分端。
- 发布说明与文档必须如实标注未验证项（如 Android 真机、Windows 代码签名）；每次改动仍须同步 README / CHANGELOG / DECISIONS / STATE 与回归测试；不得把 keystore、token、真实题库写进仓库或对话。
- 新增或改动功能时同步更新 App 内「使用指南」（`src/pages/SettingsGuidePage.tsx`），保持用户向、简洁；每次改完使用 `lieflat-less-ai-tone` skill 检查文案（D47）。
- 字号相关的 CSS 必须写成 `calc(Npx * var(--font-scale, 1))`；`src/app/fontSize.test.ts` 会扫描所有 `src/**/*.css`（D46）。
- 背景左上角光晕必须用 `var(--accent)` 派生（`color-mix`），不要再写死暖色 / 陶土色常量；`src/app/palette.test.ts` 会检查（D48）。

---

## 许可证

[MIT](LICENSE)。允许商用与再分发；如果你打算把改进版原样打包上架，也请保留原项目链接。
