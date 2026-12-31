# 错笺 Windows 桌面版：方案与构建手册

目标：给错笺出一个 **单文件 `setup.exe`**，双击就有安装向导（默认一键安装，也可自定义目录），装完在开始菜单和桌面各有一个快捷方式，像普通 Windows 软件一样双击启动；可以从「设置 → 应用 → 已安装的应用」卸载并清掉安装目录；安装包带名称、版本、图标、发布者；不需要用户额外装任何环境。

安装器外观是自绘的极简单页：无系统标题栏，暖纸/莫奈背景 + 中央象牙白面板 + 陶土印章；默认只显示「一键安装」、MIT 许可证勾选和「自定义安装」，安装时同一位置切换为进度条。

---

## 1. 技术方案

```
npm run build                     Vite → dist/（和网页版完全相同的业务代码）
        │
        ▼
npm run desktop:pack              electron-builder --win dir --x64
        │                         → release/win-unpacked/
        │                           ├─ 错笺.exe（Electron 宿主，已写入图标/版本/公司名）
        │                           ├─ resources/app.asar（dist + 主进程，约 0.8MB）
        │                           ├─ *.dll / *.pak（Chromium 运行时）
        │                           └─ locales/（只留 zh-CN、en-US）
        ▼
makensis installer/cuojian.nsi    NSIS 3
        │
        ▼
release/CuoJian-0.4.0-Setup.exe   单文件安装向导（约 100MB）
```

**为什么是 Electron**

| 方案 | 安装包 | 运行依赖 | 本机构建前提 | 结论 |
| --- | --- | --- | --- | --- |
| **Electron + NSIS** | ~100MB | 无（自带 Chromium + Node） | 只需 Node.js | ✅ 采用 |
| Tauri v2 | 3–6MB | WebView2 运行时 | Rust **且** MSVC 生成工具（本机没有，装 VS Build Tools 要 1GB+） | 不采用 |
| 自写 WebView2 壳（.NET） | 8–15MB | .NET Framework 4.8 + WebView2 | 要自己维护 C# 壳，还要装 Inno Setup | 备选 |

错笺是本地优先的 IndexedDB 应用，最怕「运行时行为和浏览器不一样」。
Electron 自带 Chromium，IndexedDB / CSS / 字体和 Chrome 完全一致，且**不依赖用户机器上的任何运行时**——这是选它的核心理由。
代价是体积（见第 8 节），已经用「只留两种语言包 + asar + 最大压缩」压到 100MB。

**为什么没用 electron-builder 自带的 `nsis` 目标**

它生成卸载器时要先运行一遍安装器 stub。本机（非管理员、且项目位于低完整性目录）在这一步会以 `exit 2` 失败。
换成仓库里的 `installer/cuojian.nsi` 后：安装向导、目录页、快捷方式、注册表项、卸载逻辑全部可见可控，还顺手支持 `/S` 静默安装。

**渲染层与数据**

- 主进程用自定义协议 `app://cuojian/` 提供 `dist/` 文件（不是 `file://`）。注册成 standard + secure 后，IndexedDB 按稳定 origin 持久化，升级/重装都不会丢。
- 渲染进程完全沙箱化：`sandbox: true`、`contextIsolation: true`、无 `preload`，它就是一个纯网页。
- 外链（更新详情里的「打开发布页 / 完整更新日志」、给错笺点个 star、开源许可中的许可证链接）交给系统浏览器打开；更新检查由渲染层向 GitHub API 发只读 GET（D36 / D43 / R14 仅更新相关联网）；用户确认应用内更新后由主进程下载固定 Release 的 Setup（D50 起优先 `gh-proxy.com` 镜像，失败自动回退 GitHub）、校验 SHA-256，退出后静默安装并重新打开新版本。不上传本地数据。
- 单实例锁：重复双击只会把已有窗口提到前台。

---

## 2. 验收对照

| 需求 | 实现 | 证据 |
| --- | --- | --- |
| 双击 setup.exe 出现安装页、可选安装位置 | 自绘极简单页：**一键安装**；「自定义安装」打开系统目录选择框；安装时同位置显示进度 | `shots/installer-simple-welcome.png`、`shots/installer-simple-progress.png` |
| 开始菜单 + 桌面快捷方式，双击能启动 | `CreateShortCut` 两处，指向 `$INSTDIR\错笺.exe` | 安装后 `Desktop\错笺.lnk`、`Start Menu\Programs\错笺.lnk` 存在；启动后 CDP 检查 DOM |
| 装完不需要额外环境 | Electron 运行时随包安装 | 安装目录 311MB 自包含；应用在干净目录启动成功 |
| 「应用和功能」可卸载，删安装目录 | HKCU Uninstall 键 + 卸载段 `RMDir /r $INSTDIR` | 卸载后目录、快捷方式、注册表项全部消失 |
| 名称 / 版本 / 图标 / 发布者 | `VIProductVersion` + `VIAddVersionKey` + `Icon` / `UninstallIcon` | `(Get-Item setup.exe).VersionInfo`：错笺 CuoJian / 0.4.0 / Velestia-star |
| 单文件 setup.exe，体积合理 | NSIS 单 exe，LZMA 整包压缩 | 104,896,310 字节（100.0 MB） |

---

## 3. 新增文件

```
cuojian/
├─ electron/
│  ├─ main.cjs                 # 主进程：app:// 协议、单实例、外链、窗口状态、权限
│  └─ assets/icon.ico          # 窗口/任务栏图标
├─ build/
│  └─ icon.ico                 # exe + 安装包图标（16–256 多尺寸）
├─ installer/
│  ├─ cuojian.nsi              # 自绘单页安装器（一键安装/自定义目录/进度/卸载）
│  ├─ assets/                  # bg.bmp / icon.bmp / btn-install.bmp / btn-done.bmp
│  └─ generated-payload.nsh    # 构建时生成：分块 File 宏 + 总字节数
├─ scripts/
│  └─ build-desktop.mjs        # 一条命令跑完三步构建
├─ electron-builder.yml        # Electron 打包配置（只产出 win-unpacked）
└─ package.json                # main / author / desktop:* 脚本 / version
```

`installer/generated-config.nsh`（版本号与绝对路径）和 `installer/generated-payload.nsh`（分块 File 宏 + 总字节数）都是构建时生成的，已在 `.gitignore` 里。

---

## 4. 构建

### 4.1 前置条件

- Node.js 18+（本机用 `D:\node.js`，不在 PATH 时用绝对路径）
- `npm install`（会安装 electron 45 与 electron-builder 26）
- NSIS 3（只需构建机有，安装包的使用者不需要）：
  - 已装：`winget install NSIS.NSIS`，或从 <https://nsis.sourceforge.io/Download> 安装
  - 没装也行：构建脚本会自动复用 electron-builder 缓存里的 `%LOCALAPPDATA%\electron-builder\Cache\nsis-*\...\makensis.exe`
  - 自定义路径：设环境变量 `MAKENSIS`

### 4.2 一条命令

```powershell
cd cuojian
npm run desktop:build
```

成功后会打印：

```
[build-desktop] 完成
  安装包：...\release\CuoJian-0.4.0-Setup.exe
  体积：100.0 MB（安装后约 311 MB）
  版本：0.4.0 · 主程序：错笺.exe
  SHA-256：866FEFB4...
```

只想要免安装目录（调试用）：

```powershell
npm run desktop:dir     # → release/win-unpacked/错笺.exe
```

### 4.3 国内网络注意事项

electron 二进制与 electron-builder 的 NSIS/7zip 工具默认从 GitHub 下载，经常卡在 0 字节。构建前设置镜像：

```powershell
$env:ELECTRON_MIRROR = "https://npmmirror.com/mirrors/electron/"
$env:ELECTRON_BUILDER_BINARIES_MIRROR = "https://npmmirror.com/mirrors/electron-builder-binaries/"
npm run desktop:build
```

`electron-dist` 已经指向 `node_modules/electron/dist`（配置项 `electronDist`），所以打包阶段不会再下一次 158MB 的 Electron。

### 4.4 在 Electron 宿主的终端里构建

某些 Electron 应用（包括本仓库的开发终端）会把 `ELECTRON_RUN_AS_NODE=1` 传给子进程，这会让 `electron.exe` 变成纯 Node。构建脚本已主动清掉这个变量；手动跑 `electron .` 时记得：

```powershell
Remove-Item Env:ELECTRON_RUN_AS_NODE
```

---

## 5. 安装包行为

- **向导**：无系统标题栏的单页。默认一键安装到 `%LOCALAPPDATA%\Programs\错笺`；点「自定义安装」可改目录；勾选 MIT 许可证后点「一键安装」，同位置变为进度条，完成后显示「完成」。右上角可最小化/关闭。
- **权限**：按当前用户安装，**不弹 UAC**。想装到 `Program Files`、对全机生效：把 `installer/cuojian.nsi` 里的 `RequestExecutionLevel user` 改成 `admin`、`InstallDir` 改成 `$PROGRAMFILES64\错笺`，并把所有 `HKCU` 换成 `HKLM`。
- **快捷方式**：桌面 `错笺.lnk` + 开始菜单 `错笺.lnk`，都指向 `错笺.exe`。
- **卸载**：控制面板 / 设置 →「应用」→ 已安装的应用 →「错笺 CuoJian」→ 卸载（HKCU Uninstall 键）；或运行安装目录里的 `Uninstall 错笺.exe`。
- **升级**：新版本直接覆盖安装，安装目录沿用上次的选择，快捷方式与注册表项更新；**用户数据保留**。
- **卸载不会删数据**：题库在 `%APPDATA%\CuoJian`，卸载只删安装目录、快捷方式、注册表项。要彻底清空请手动删该目录（或把脚本改成 `deleteAppDataOnUninstall` 逻辑）。
- **静默安装**（给脚本/批量部署用）：

```powershell
.\CuoJian-0.4.0-Setup.exe /S /D=C:\Apps\CuoJian
# /D= 必须是最后一个参数，路径不能带引号
```

  静默卸载：

```powershell
& "C:\Apps\CuoJian\Uninstall 错笺.exe" /S
```

---

## 6. 元数据：改哪里

| 项 | 位置 | 当前值 |
| --- | --- | --- |
| 产品名 / 快捷方式名 | `installer/cuojian.nsi` 的 `PRODUCT_NAME` / `PRODUCT_FULL_NAME` | 错笺 / 错笺 CuoJian |
| 版本号 | **`package.json` 的 `version`**（构建时注入安装包、exe、设置页） | 0.4.0 |
| 发布者（安装包 + exe 公司名） | `package.json` 的 `author.name` + `cuojian.nsi` 的 `PRODUCT_PUBLISHER` | Velestia-star |
| 图标 | `build/icon.ico`（≥256px 多尺寸）与 `electron/assets/icon.ico`（窗口图标） | 陶土印章「笺」 |
| 应用 ID（任务栏/通知身份） | `electron-builder.yml` 的 `appId`、`electron/main.cjs` 的 `APP_ID` | com.cuojian.desktop |
| 项目主页 | `cuojian.nsi` 的 `PRODUCT_WEB_SITE` | GitHub 仓库 |

改版本时只动 `package.json` 一处：设定页 `v0.4.0`、`错笺.exe` 的文件版本、`setup.exe` 的版本、安装包文件名都会跟着变。

---

## 7. 数据与迁移

- **桌面版数据目录**：`%APPDATA%\CuoJian`
  - `IndexedDB/`：题库（9 张表）
  - `window-state.json`：窗口大小/最大化状态
  - `Local Storage/`：界面风格（纸笺/原生）、主题偏好
- **从网页版 / 安卓版迁过来**：旧端 → 设置 → 备份与恢复 → 导出 JSON；桌面版 → 设置 → 备份与恢复 → 选择 JSON → 整表替换（导入前会自动再导出一份当前库）。
- **桌面版导出位置**：点「导出 JSON 备份」后文件直接保存到系统「下载」文件夹（和网页版体验一致，不弹另存为框），设置页的「最近备份」同步更新。
- **卸载/重装**：数据目录不受影响；但**卸载程序不会替你备份**，重装系统前请手动导出 JSON。

---

## 8. 体积构成与进一步瘦身

| 部分 | 大小 |
| --- | --- |
| Electron 运行时（Chromium + V8 + Node） | ~250MB 解压后 |
| app.asar（错笺业务代码 + 主进程） | 0.8MB |
| 语言包（只留 zh-CN / en-US） | ~1MB |
| 压缩后 setup.exe | **100.0MB** |

已在配置里做的瘦身：`asar`、`compression: maximum`、`electronLanguages: [zh-CN, en-US]`、排除 `node_modules`（业务依赖已打进 dist）。
想再小一个数量级只能换运行时：Tauri（3–6MB，但依赖 WebView2 且需要 Rust + MSVC）或自写 WebView2 壳（8–15MB，要维护 C# 壳）。对「零运行依赖、行为与 Chrome 一致」这个目标，100MB 是这类方案的下限。

---

## 9. 代码签名与 SmartScreen

**没有证书时**：Windows 10/11 首次运行会提示「Windows 已保护你的电脑 / 未知发布者」，SmartScreen 可能拦截。这是所有未签名安装包的通病，不是打包问题。

**有证书后**（OV/EV 代码签名证书）：

```powershell
# 方式一：环境变量（electron-builder 会自动签 exe）
$env:CSC_LINK = "C:\path\to\cert.pfx"
$env:CSC_KEY_PASSWORD = "你的密码"
npm run desktop:build
```

```yaml
# 方式二：写进 electron-builder.yml（不要把 pfx 提交进仓库）
win:
  signtoolOptions:
    certificateFile: build/cert.pfx
    certificatePassword: ${env.CSC_KEY_PASSWORD}
    rfc3161TimeStampServer: http://timestamp.digicert.com
```

注意：**签名只签了 `错笺.exe`**。安装包 `setup.exe` 由 NSIS 直接生成，未签名——如果发布想连安装包一起签，构建完后额外跑一次：

```powershell
signtool sign /fd SHA256 /tr http://timestamp.digicert.com /td SHA256 /f cert.pfx /p 密码 "release\CuoJian-0.4.0-Setup.exe"
signtool verify /pa /v "release\CuoJian-0.4.0-Setup.exe"
```

EV 证书能立刻获得 SmartScreen 信誉；OV 证书需要累积下载量。没有证书也可以先发布，在 README/Release 里写明校验值（SHA-256）即可。

---

## 10. 常见问题

**Q：双击 `release\...\Setup.exe` 报 “NSIS Error / Error writing temporary file”？**
A：安装包所在目录不允许写临时文件时会出现。最常见的是把项目放在**受控/低完整性目录**（例如某些沙箱工作区、只读同步盘）里直接双击。把 `setup.exe` 复制到普通目录（下载、桌面、`C:\Temp`）再运行即可。判定方法：从 `C:\Temp` 运行同一个文件是否正常。

**Q：构建卡在 “downloading nsis” / “electron” 不动？**
A：GitHub CDN 不通。按 4.3 设置 `ELECTRON_MIRROR` 与 `ELECTRON_BUILDER_BINARIES_MIRROR`；本机已缓存过 Electron/NSIS 时不会再下载。

**Q：`makensis` 找不到？**
A：`winget install NSIS.NSIS`，或设 `MAKENSIS` 环境变量。构建脚本也会自动找 electron-builder 缓存里的 NSIS。

**Q：装完提示“无法验证发布者”？**
A：见第 9 节，未签名的正常现象。

**Q：杀毒软件报毒？**
A：Electron 应用 + 未签名安装包容易被启发式误报。签名是最有效的办法；也可以把 SHA-256 和源码链接写进 Release 说明。

**Q：双击桌面快捷方式没反应？**
A：先用任务管理器确认没有残留的 `错笺.exe`；调试时可以用 `set CUOJIAN_DEVTOOLS=1` 后再启动，按 F12 打开控制台看报错。

---

## 11. 发布流程

1. 改 `package.json` 的 `version`（例如 0.4.0 → 0.4.1）。
2. `npm test` → `npm run desktop:build`。
3. 在干净的 Windows 上跑一遍：安装 → 启动 → 录入/备份 → 卸载。
4. 把 `release/CuoJian-<version>-Setup.exe` 上传到 GitHub Release，附 SHA-256。

> 需要 CI 时：在 GitHub Actions 的 `windows-latest` 上执行 `npm ci && npm run desktop:build`，
> 再把 `release/*Setup.exe` 作为 Release 资产上传即可（NSIS 在 windows runner 上已预装，或用构建脚本的缓存自动发现）。

---

## 12. 本机验证记录（2026-12-10）

- `npm run desktop:build`（极简安装器改版后重建）→ `release/CuoJian-0.4.0-Setup.exe`，105,280,531 字节（100.4 MB），LZMA 整包压缩，SHA-256 `5B4CB4AFCA9A2C57978E60F5FCF05A235E0020B70D870400C6039394C6F65C21`。
- `(Get-Item Setup.exe).VersionInfo`：ProductName `错笺 CuoJian`、FileVersion/ProductVersion `0.4.0`、CompanyName `Velestia-star`、FileDescription `错笺 CuoJian 安装程序`。
- 极简单页 UI 实测（从 `C:\Temp` 启动，避免 NSIS 在低完整性工作区写临时文件失败）：无标题栏、品牌/最小化/关闭、印章图标、一键安装、MIT 勾选、自定义安装；勾选后点「一键安装」，同位置显示进度（截图抓到 11%），完成后显示「完成」，点击后进程退出。右上角关闭同样能退出；「自定义安装」能打开系统目录选择框。
- UI 安装完整 payload 到默认目录：22 个文件 / 310.7 MB；桌面与开始菜单快捷方式生成，HKCU Uninstall 键包含 DisplayName/DisplayVersion/Publisher/InstallLocation/UninstallString/EstimatedSize。
- release 完整版静默安装 `/S /D=C:\Temp\cuojian-release-test` 与静默卸载也验证通过：22 个文件 / 310.7 MB，退出码 0；卸载后安装目录、快捷方式、注册表项全部消失。
- 完整安装的卸载器删除安装目录、两个快捷方式与注册表项，`%APPDATA%\CuoJian` 保留。
- 业务代码未改，上一轮已做的 CDP 启动/IndexedDB/备份导出检查仍适用于同一份 `dist/` 与 Electron 运行时；本轮没有重复跑那组检查。
- 安装器截图：`shots/installer-simple-welcome.png`、`shots/installer-simple-progress.png`、`shots/installer-simple-done.png`；应用截图：`shots/desktop-app-library.png`、`shots/desktop-app-settings.png`。
