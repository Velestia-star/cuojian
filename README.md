# 错笺 CuoJian

把错题记下来、排好队、反复磨。**本地优先**：无账号、不联网、无统计，数据只在你自己的浏览器里。

> 背答案没用，因为选项顺序骗了你。错笺每次作答都重新打乱选项，正确答案按**选项身份**判定；
> 答错的题自动回到队列后方，隔几道再出现；答对的题由你决定「保留」还是「划去」。

当前版本：**v0.3.0**（网页 / Android APK），一个能自己每天用的最小闭环。

## 下载 Android 版

[![下载 APK](https://img.shields.io/badge/下载-cuojian--0.3.0.apk-0e6b58)](https://github.com/Velestia-star/cuojian/releases/latest)

- 到 [Releases](https://github.com/Velestia-star/cuojian/releases/latest) 下载 `cuojian-0.3.0.apk`（约 3.5 MB，Android 6.0+，通用包）。
- 安装：手机浏览器打开下载链接 → 允许「安装未知来源应用」→ 安装。
- **不申请网络权限**（R14），装完完全离线；数据存在手机本机，**卸载会清空**，升级前先在 App 里导出 JSON 备份。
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
```

> 本机 Node 不在 PATH 上时，用绝对路径：`D:\node.js\npm.cmd run dev`。
>
> **Windows 用户**：直接双击根目录的 `启动.cmd`。它会自动找 Node（含
> `D:\node.js`、`C:\Program Files\nodejs` 等常见位置）、缺依赖时自动 `npm install`、
> 启动后自动打开浏览器；关掉那个黑窗口就停止服务。失败时窗口会停住并告诉你原因。
>
> ⚠️ 从 GitHub 下载 ZIP 的**非开发者**：本机运行需要先装 [Node.js 18+](https://nodejs.org/)。
> 不想装环境就直接用在线版：<https://Velestia-star.github.io/cuojian/>（功能完全一样，数据存在你自己浏览器里，不联网上传）。

> 数据都在本机浏览器里。换设备或清缓存前，走顶栏 `⋯` →「备份与恢复」（`/#/backup`）导出 JSON。

### 发布到 GitHub Pages

推上 GitHub 后，在仓库 **Settings → Pages → Source** 里选 **GitHub Actions**，
之后每次 push 到 `main`，`.github/workflows/pages.yml` 会自动跑测试、构建并部署。
构建用 `base: './'` + `HashRouter`，所以子路径 `/cuojian/` 下刷新不会 404。

### 构建 Android APK

需要 JDK 17、Android SDK 34、Gradle 8.2（Capacitor 6 的要求）。

```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleRelease   # Windows: gradlew.bat
```

签名材料用环境变量注入，**密钥库不进仓库**：
`CUOJIAN_KEYSTORE`、`CUOJIAN_KEYSTORE_PASSWORD`（可选 `CUOJIAN_KEY_ALIAS`、`CUOJIAN_KEY_PASSWORD`）。
不设置这些变量时构建出的是未签名包，只能本机调试。

---

## 规则实现情况

| 规则 | 实现情况 |
| --- | --- |
| R1 选择题 / 填空题 | ✅ 录入表单支持两种题型；选择题 2–8 个选项 |
| R2 答案存选项 id | ✅ `option.isCorrect` + `correctOptionIds` 由选项行推导，不存字母 |
| R3 每次作答洗牌一次 | ✅ 进入作答态时 `shuffleOptions()` 一次，字母按渲染顺序现算 |
| R4 位置相关选项锁定 | ✅ 录入时自动识别「以上都对」等，整题 `shuffleLocked` |
| R5 答错计星并重排 | ✅ `wrongCount+1`、`stars=min(5,wrongCount)`、自动重新排队、900ms 后自动下一题 |
| R6 答对二选一 | ✅ 「保留在错题集」/「划去」 |
| R7 尾部窗口重插 | ✅ `window = max(3, ceil(0.25 × 剩余题数))` |
| R8 冷却间隔 | ✅ `gap = max(5, ceil(0.15 × 剩余题数))`，池子不足时排到队尾 |
| R9 星数不参与调度 | ✅ 调度函数签名里没有 stars，有专门的不变量测试 |
| R10 填空归一化判定 | ✅ NFKC → 删零宽 → 空白 → 大小写 → 句末标点；严格/宽松、大小写分别开关 |
| R11 数据表 | ✅ question / option / answer / card / attempt / session / tag / setting / queue_item |
| R12 队列持久化 | ✅ 每次作答后写回 `queue_item` + `setting`，重进接着刷，不重新打乱 |
| R13 一轮可结束 | ✅ 队列空 / 用户点结束 / 50 题上限，三种终点都进结算页；进度常显 |
| R14 零网络 | ✅ 无任何网络请求、无第三方 SDK、无统计 |
| R15 划去可撤销 | ✅ 软删除 `archivedAt`，5 秒内可撤销；没选就退出按「保留」恢复 |
| R16 编辑不破坏历史 | ✅ 题目 `revision` 递增、选项软删除、attempt 只追加 |

### 明确没做

- CSV / 批量导入（CSV **导出**已经能用了，但只读、不能导回）、图片题（这是录入成本的真正杀手，留到下一版）
- 标签、统计图表、复习提醒
- PWA 安装、iOS（Android APK 已在 v0.2.0 起提供）
- 「练到一半改题目」的编辑页（数据结构已就位，界面没做）

### 备份与恢复（v0.2 P0-A）

- 顶栏右上角 `⋯` →「备份与恢复」（`/#/backup`）。
- **导出 JSON**：9 张表全量，文件名 `cuojian-backup-YYYYMMDD-HHmm.json`，2 空格缩进，这是唯一能恢复的格式。
- **导出 CSV**：题目级表格（题干/题型/选项/答案/学科/星数/错次），带 UTF-8 BOM，Excel 直接打开不乱码。
  **仅可读，不可导入**——列是为人看的，不是为机器恢复的。
- **导入 JSON**：先全量校验（版本、字段类型、counts 对账、引用完整性、队列位置、`setting.activeRound`），
  再用 `confirm` 让你看清每个表的条数。确认后**先自动下载一份当前库的 JSON 备份**，然后才整表替换。
  导入是「恢复/整表替换」，不合并、不逐条改写 `attempt`、不动 `graderVersion`；失败整体回滚，原数据不变。
- 上次备份时间记在 `setting.lastBackupAt`；超过 7 天没备份，题库页顶部会出一条可关闭的提醒。

### 出题筛选（v0.2 P0-B）

- 题库页「开始练习」上方有一行紧凑筛选：**只看错题** / **学科** / **星数**（不限 / ≥1 / ≥3 / ≥5）。
- 学科下拉从现有题目去重生成：不含已划去的题、不含无学科的题，首项「全部学科」，按默认 `sort()` 固定排序。
- 默认**全池**。筛选只决定「这一轮从哪些题里抽」，不改题目、不改排队规则、不影响正在进行的一轮。
- 有筛选时显示「命中 N 题」；筛完一道不剩时提示「当前筛选下没有题」并禁用开始按钮。
- 有可恢复的一轮时，「继续练习」始终按原队列继续（不受筛选影响）；「重新开一轮」才用当前筛选。
- 「开始练习」/「重新开一轮」把当前筛选交给 `startPractice(filter)`；空池不会创建 session，也不会跳转。

### 题目互传（v0.3）

- 题库列表每条题目前有勾选框，配合「全选 / 清除」挑题；右上角 `⋯` →「导出勾选题（N）」生成 `cuojian-transfer-YYYYMMDD-HHmm.json`。
- 把文件用数据线拷到电脑再传、或微信/QQ/U 盘发到另一台设备；那边 `⋯` →「接收题目包」选这个文件。
- 导入按**题目 id 去重合并**：只补本机没有的题，不动已有题库、复习记录与当前队列；重复导入同一包会显示「新增 0，跳过 N」。
- 互传包只带题目本身（题干 / 选项 / 可接受答案），不带星数、错题次数和作答历史。
- 为什么不用「一根线直连两台手机」：普通 Android 手机不能当 USB 从设备被另一台识别，裸线互传不是系统标准能力；用文件中转在任何设备上都可靠。

---

## 行为约定

### 一轮怎么走

```
开始练习 → 整池打乱（最多取 50 道）
      ↓
   取队首作答
      ├─ 答错 → 星数 +1 → 按冷却 + 尾部窗口插回队列 → 短暂反馈 → 自动下一题
      └─ 答对 → 二选一
              ├─ 保留 → 插回队列（同样受冷却约束）
              └─ 划去 → archivedAt 软删除，5 秒内可撤销
      ↓
 队列空 / 点「结束本轮」/ 已做 50 题 → 结算页
```

- 进度条旁显示 `已做 X · 剩余 Y`：X 是已判定的题数，Y 是队列剩余 + 正在等二选一的那道，分母是移动的，所以数字不会倒挂。
- 单选**点选即判**：点中选项立刻判定，不再需要点「提交答案」；多选和填空仍要点「提交答案」。
- 同一轮里被重新插回的题不会立刻出现：至少要隔 `max(5, ceil(0.15 × 剩余))` 道。
- 池子不够长时，冷却会让位，题目排到队尾——`I2` 的边界就是这样定义的。

### 不变量与测试

| 不变量 | 落点 |
| --- | --- |
| I1 取走的题不会同一轮立即重插 | `src/core/scheduler.test.ts` 长跑用例 |
| I2 冷却间隔 | `src/core/scheduler.test.ts`（含池子不足排队尾） |
| I3 尾部重插位置随机且不总在最后 | 200 个种子断言下标集合 > 1 |
| I4 洗牌前后正确选项 id 集合不变 | `src/core/shuffle.test.ts` |
| I5 星数不改变调度 | `pickNext` 签名 + fast-check 属性测试 |
| I6 划去后不再出题、历史保留、可恢复 | `src/app/store.test.ts` |

---

## 架构

```
src/
├─ core/        纯函数：rng / shuffle / grade / scheduler / stars / positional（零 UI、零 DB 依赖）
├─ db/          Repository 接口 + Dexie 实现 + 内存实现（测试用）
├─ features/    练习引擎（开轮、答错重排、答对二选一、结束条件）+ 备份（序列化 / CSV / 提醒）
├─ app/         Zustand store、组合根（唯一读真实时间/随机源的地方）
├─ components/  通用组件（选项列表、进度条、撤销条、更多菜单、备份提醒…）
├─ pages/       题库 / 录入 / 作答 / 结算 / 备份与恢复
└─ styles/      全局变量与基础样式（CSS Modules，无 Tailwind）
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

覆盖重点：

- Fisher–Yates 分布均匀（8 选项 × 20000 次，容差 ±0.02）、同种子可复现、不修改入参
- 选择题集合判等、漏选/多选/空选判错
- 填空归一化：全角、零宽、空白、大小写开关、句末标点、幂等性、`1/2 = 0.5`、`15 ≠ 1.5`
- 调度：`gap`/`window` 公式、重插区间、池子不足排队尾、随机性、3000 次长跑不变量
- store：队列持久化、答错重排、答对保留/划去、撤销恢复（I6）、跨进程默认保留（R15）
- 备份：序列化条数/文件名、CSV 转义与 BOM、`parseBackup` 的 7 类拒绝、dump→parse→replace 往返、
  导入失败回滚；提醒阈值（从未备份 / 6 天 / 7 天 / 8 天 / 时钟回拨）；进度口径（含 pendingChoice）
- 筛选：错题/学科/星数三者 AND、归档题永不入池、`subjectOptionsOf` 去重与排除规则、
  `startPractice(filter)` 空池不建 session；题库页筛选行（空池提示 + 禁用 + 命中数 + false 不跳转）

---

## 已知限制

- **导入是整表替换，不做合并**。想合并两台设备的题库只能手改 JSON（比较容易改坏引用）。
- 备份是手动的：超过 7 天没导出，题库页顶部会提醒，但不会自动上传/自动同步（R14 零网络）。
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
- [x] 题目互传：勾选打包 → 另一台导入合并（v0.3）
- [ ] 标签、星数总览
- [ ] PWA 安装 + 离线缓存
- [ ] Capacitor 套壳 Android（`com.cuojian.app`）

---

## 数据与隐私

- 所有数据存在浏览器 IndexedDB（库名 `cuojian`），不经过任何服务器。
- 备份是你自己在「备份与恢复」页导到本机下载目录的 JSON 文件，导出这一动作本身也不联网。
- 没有账号、没有遥测、没有崩溃上报、没有广告 SDK。
- 以后打包成 Android 时不申请 `INTERNET` 权限（R14）。

---

## 贡献

欢迎 issue 和 PR。动手前请先开 issue 对齐范围；PR 需要 `npm run typecheck`、`npm test`、`npm run build` 全绿。

不要提交：`node_modules/`、`dist/`、任何签名文件（`*.keystore` / `*.jks`）、真实题库数据。

---

## 许可证

[MIT](LICENSE)。允许商用与再分发；如果你打算把改进版原样打包上架，也请保留原项目链接。
