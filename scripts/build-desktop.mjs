#!/usr/bin/env node
/**
 * 错笺 Windows 桌面版构建脚本。
 *
 * 三步：
 *   1. npm run build                    → dist/（Vite 产物）
 *   2. npm run desktop:pack             → release/win-unpacked/（Electron 运行时 + app.asar + exe 图标/版本信息）
 *   3. makensis installer/cuojian.nsi   → release/CuoJian-<version>-Setup.exe（单文件安装向导）
 *
 * 为什么不用 electron-builder 自带的 nsis 目标：
 * 它生成卸载器时要先运行一遍安装器 stub，本机（非管理员）会在这一步以 exit 2 失败
 * （electron-builder 26.18 的已知行为）。换成我们自己的 NSIS 脚本后完全可控：
 * 安装目录、快捷方式、注册表项、卸载逻辑都写在 installer/cuojian.nsi 里，改起来一目了然。
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;
const releaseDir = path.join(root, 'release');
const payloadDir = path.join(releaseDir, 'win-unpacked');
const iconFile = path.join(root, 'build', 'icon.ico');
const installerDir = path.join(root, 'installer');
const nsiFile = path.join(installerDir, 'cuojian.nsi');
const configFile = path.join(installerDir, 'generated-config.nsh');
const setupFile = path.join(releaseDir, `CuoJian-${version}-Setup.exe`);
const payloadInclude = path.join(installerDir, 'generated-payload.nsh');
const installerAssets = [
  'bg.bmp',
  'icon.bmp',
  'btn-install.bmp',
  'btn-done.bmp',
  'chrome-min.bmp',
  'chrome-close.bmp',
  'custom.bmp',
];

const log = (message) => console.log(`\n[build-desktop] ${message}`);
const fail = (message) => {
  console.error(`\n[build-desktop] 失败：${message}`);
  process.exit(1);
};

/** NSIS 的 VIProductVersion 必须是 4 段数字，这里把 0.4.0 / 0.4.0-beta 统一成 0.4.0.0 */
function toFourPartVersion(raw) {
  const parts = raw
    .split('-')[0]
    .split('.')
    .map((part) => Number.parseInt(part, 10))
    .filter((part) => Number.isFinite(part) && part >= 0);
  while (parts.length < 4) parts.push(0);
  return parts.slice(0, 4).join('.');
}

/** 跑 npm 脚本：Windows 上 npm 是 .cmd，Node 20+ 不允许直接 spawn，统一走 cmd /c */
function runNpmScript(script) {
  log(`npm run ${script}`);
  const env = { ...process.env };
  // 某些 Electron 宿主会把这个变量传给子进程，会让 electron.exe 变成纯 Node
  delete env.ELECTRON_RUN_AS_NODE;
  if (process.platform === 'win32') {
    execFileSync('cmd.exe', ['/d', '/s', '/c', `npm run ${script}`], {
      cwd: root,
      stdio: 'inherit',
      env,
    });
  } else {
    execFileSync('npm', ['run', script], { cwd: root, stdio: 'inherit', env });
  }
}

function directorySize(target) {
  const stat = fs.statSync(target);
  if (stat.isFile()) return stat.size;
  return fs.readdirSync(target).reduce((sum, name) => sum + directorySize(path.join(target, name)), 0);
}

/**
 * 生成 NSIS 的 payload 宏。
 * 按顶层条目拆成小块，安装页可以在每块之后刷新进度；主程序通常最大，放最后。
 */
function writePayloadInclude(payloadDirectory, targetFile) {
  const entries = fs
    .readdirSync(payloadDirectory, { withFileTypes: true })
    .map((entry) => {
      const full = path.join(payloadDirectory, entry.name);
      return {
        name: entry.name,
        dir: entry.isDirectory(),
        bytes: entry.isDirectory() ? directorySize(full) : fs.statSync(full).size,
      };
    })
    .sort((a, b) => a.bytes - b.bytes);

  const total = entries.reduce((sum, entry) => sum + entry.bytes, 0);
  const divisor = Math.max(1, Math.ceil(total / 100));
  const lines = [
    '; 由 scripts/build-desktop.mjs 生成，不要手改，也不要提交',
    `!define PAYLOAD_TOTAL_BYTES ${total}`,
    `!define PAYLOAD_PERCENT_DIVISOR ${divisor}`,
    '!macro INSTALL_PAYLOAD',
  ];

  for (const entry of entries) {
    const source = path.join(payloadDirectory, entry.name);
    if (entry.dir) {
      lines.push(`  SetOutPath "$INSTDIR\\${entry.name}"`);
      lines.push(`  File /r "${path.join(source, '*.*')}"`);
    } else {
      lines.push('  SetOutPath "$INSTDIR"');
      lines.push(`  File "/oname=${entry.name}" "${source}"`);
    }
    lines.push(`  IntOp $BYTES_DONE $BYTES_DONE + ${entry.bytes}`);
    lines.push('  Call UpdateProgress');
  }

  lines.push('!macroend', '');
  fs.writeFileSync(targetFile, lines.join('\r\n'), 'utf8');
  log(`生成 payload 宏：${entries.length} 块 / ${(total / 1024 / 1024).toFixed(1)} MB`);
}

/** 找 makensis：环境变量 → PATH → 仓库内 tools → electron-builder 缓存 → 常见安装路径 */
function findMakensis() {
  const candidates = [];
  if (process.env.MAKENSIS) candidates.push(process.env.MAKENSIS);

  try {
    const where = execFileSync(process.platform === 'win32' ? 'where' : 'which', ['makensis'], {
      encoding: 'utf8',
      // Windows 的 where 找不到时会把 "INFO: Could not find..." 打到 stderr，这里直接吞掉
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    const first = where.split(/\r?\n/).map((line) => line.trim()).find(Boolean);
    if (first) candidates.push(first);
  } catch {
    // 没装 NSIS 很正常，后面还会从 electron-builder 缓存里找
  }

  candidates.push(path.join(root, 'tools', 'nsis', 'Bin', 'makensis.exe'));

  const cacheRoot = path.join(process.env.LOCALAPPDATA || '', 'electron-builder', 'Cache');
  if (fs.existsSync(cacheRoot)) {
    for (const entry of fs.readdirSync(cacheRoot)) {
      if (!entry.startsWith('nsis-')) continue;
      const base = path.join(cacheRoot, entry);
      for (const sub of fs.readdirSync(base)) {
        candidates.push(path.join(base, sub, 'Bin', 'makensis.exe'));
        candidates.push(path.join(base, sub, 'Bin', 'makensis'));
      }
    }
  }

  candidates.push(
    'C:\\Program Files (x86)\\NSIS\\makensis.exe',
    'C:\\Program Files\\NSIS\\makensis.exe',
  );

  return candidates.find((candidate) => candidate && fs.existsSync(candidate)) || null;
}

// ---------------------------------------------------------------------------
// 0. 前置检查
// ---------------------------------------------------------------------------
if (!fs.existsSync(path.join(root, 'node_modules', 'electron-builder'))) {
  fail('缺少依赖。先运行：npm install');
}
if (!fs.existsSync(iconFile)) {
  fail(`缺少安装包图标：${path.relative(root, iconFile)}（需要 256px 多尺寸 .ico）`);
}
if (!fs.existsSync(nsiFile)) {
  fail(`缺少安装脚本：${path.relative(root, nsiFile)}`);
}
for (const asset of installerAssets) {
  const file = path.join(installerDir, 'assets', asset);
  if (!fs.existsSync(file)) {
    fail(`缺少安装界面素材：${path.relative(root, file)}`);
  }
}

// ---------------------------------------------------------------------------
// 1. Web 构建 + 2. Electron unpacked 打包
// ---------------------------------------------------------------------------
runNpmScript('build');
runNpmScript('desktop:pack');

if (!fs.existsSync(payloadDir)) fail(`electron-builder 没有产出 ${path.relative(root, payloadDir)}`);

const exeCandidates = fs
  .readdirSync(payloadDir)
  .filter((name) => name.toLowerCase().endsWith('.exe'));
if (exeCandidates.length !== 1) {
  fail(`release/win-unpacked 里应当只有一个主程序 exe，实际：${exeCandidates.join(', ') || '无'}`);
}
const appExe = exeCandidates[0];

// 生成安装页使用的分块 payload 宏（安装时按块刷新进度）
writePayloadInclude(payloadDir, payloadInclude);

// ---------------------------------------------------------------------------
// 3. 生成 NSIS 配置 + 编译安装包
// ---------------------------------------------------------------------------
const makensis = findMakensis();
if (!makensis) {
  fail(
    [
      '没找到 makensis（NSIS 编译器）。三选一：',
      '  1) winget install NSIS.NSIS（或 https://nsis.sourceforge.io/Download 安装）',
      '  2) 设置环境变量 MAKENSIS 指向 makensis.exe',
      '  3) 跑过一次 electron-builder 的 nsis 目标后，它会在 %LOCALAPPDATA%\\electron-builder\\Cache\\nsis-*',
    ].join('\n'),
  );
}

// 路径里可能有空格/中文：写进 !define 字符串最安全；命令行 /D= 遇到空格会被拆断
const quote = (value) => `"${value.replace(/"/g, '$\\"')}"`;
fs.writeFileSync(
  configFile,
  [
    '; 由 scripts/build-desktop.mjs 生成，不要手改，也不要提交',
    `!define APP_VERSION ${quote(version)}`,
    `!define APP_VERSION4 ${quote(toFourPartVersion(version))}`,
    `!define APP_EXE ${quote(appExe)}`,
    `!define PAYLOAD_DIR ${quote(payloadDir)}`,
    `!define OUT_FILE ${quote(setupFile)}`,
    `!define ICON_FILE ${quote(iconFile)}`,
    '',
  ].join('\n'),
  'utf8',
);

// 先清掉上一版安装包，避免构建失败时误把旧文件当新产物
for (const name of fs.readdirSync(releaseDir)) {
  if (/^CuoJian-.*-Setup\.exe$/i.test(name)) fs.unlinkSync(path.join(releaseDir, name));
}

log(`makensis ${path.relative(root, nsiFile)}`);
execFileSync(makensis, ['/INPUTCHARSET', 'UTF8', nsiFile], {
  cwd: installerDir,
  stdio: 'inherit',
  env: { ...process.env },
});

if (!fs.existsSync(setupFile)) fail(`makensis 没有产出安装包：${setupFile}`);

// ---------------------------------------------------------------------------
// 4. 汇报产物
// ---------------------------------------------------------------------------
const bytes = fs.statSync(setupFile).size;
const sha256 = createHash('sha256').update(fs.readFileSync(setupFile)).digest('hex').toUpperCase();
const payloadBytes = directorySize(payloadDir);

log('完成');
console.log(`  安装包：${setupFile}`);
console.log(`  体积：${(bytes / 1024 / 1024).toFixed(1)} MB（安装后约 ${(payloadBytes / 1024 / 1024).toFixed(0)} MB）`);
console.log(`  版本：${version} · 主程序：${appExe}`);
console.log(`  SHA-256：${sha256}`);
