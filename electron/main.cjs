'use strict';

/**
 * 错笺 Windows 桌面版主进程。
 *
 * 设计要点（对应 README「Windows 桌面版」一节）：
 * 1. 渲染层就是 `dist/` 里的同一个 Web 构建，不复制业务代码。
 * 2. 用自定义协议 `app://cuojian/` 提供文件，而不是 file://：
 *    file:// 在 Chromium 里是特殊源，IndexedDB 会受限；注册成 standard + secure 的
 *    自定义协议后，数据按稳定 origin 持久化，重装/升级都不会丢。
 * 3. 渲染进程完全沙箱化（sandbox + contextIsolation + 无 preload），它只是一个网页。
 * 4. 外链交给系统浏览器打开，应用内不开新窗口。
 */

const { app, BrowserWindow, Menu, protocol, session, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');

const APP_ID = 'com.cuojian.desktop';
const APP_NAME = 'CuoJian';
const APP_TITLE = '错笺';
const APP_SCHEME = 'app';
const APP_HOST = 'cuojian';
const APP_ORIGIN = `${APP_SCHEME}://${APP_HOST}`;
const DIST_DIR = path.join(__dirname, '..', 'dist');
const ICON_PATH = path.join(__dirname, 'assets', 'icon.ico');

// 数据目录固定成 ASCII 路径：%APPDATA%\CuoJian。
// 不跟着中文产品名走，卸载、备份、排查问题时都不用猜路径。
app.setName(APP_NAME);
app.setAppUserModelId(APP_ID);
app.setPath('userData', path.join(app.getPath('appData'), APP_NAME));

const stateFile = () => path.join(app.getPath('userData'), 'window-state.json');

/**
 * 自定义协议必须在 app ready 之前注册权限。
 * standard 让它有正常 origin；secure 让 IndexedDB / crypto 等按安全上下文工作。
 */
protocol.registerSchemesAsPrivileged([
  {
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true },
  },
]);

function isExternalUrl(url) {
  return /^(https?:\/\/|mailto:)/i.test(url);
}

/** 静态资源的 Content-Type：自建协议不会替我们猜类型，漏一个就会让浏览器按纯文本渲染。 */
const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
};

function responseForFile(filePath) {
  // 用 fs 读而不是 net.fetch(file://)：打包后文件在 app.asar 里，
  // 只有 Electron 打过补丁的 fs 能读进去，Chromium 的 file 加载器进不了 asar。
  let body;
  try {
    body = fs.readFileSync(filePath);
  } catch {
    return new Response('Not Found', { status: 404 });
  }
  const type = MIME_TYPES[path.extname(filePath).toLowerCase()] ?? 'application/octet-stream';
  return new Response(new Uint8Array(body), {
    status: 200,
    headers: {
      'content-type': type,
      // 本地文件随包更新，不缓存：升级后不会拿到上一版 JS
      'cache-control': 'no-cache',
    },
  });
}

/** 把请求路径映射到 dist/ 下的文件；所有越界路径与不存在路径都回 index.html（HashRouter 不需要服务端路由）。 */
function registerAppProtocol() {
  const indexFile = path.join(DIST_DIR, 'index.html');

  protocol.handle(APP_SCHEME, (request) => {
    let pathname = '/';
    try {
      pathname = new URL(request.url).pathname;
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    let relative;
    try {
      relative = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
    } catch {
      return new Response('Bad Request', { status: 400 });
    }

    const filePath = path.normalize(path.join(DIST_DIR, relative));
    const insideDist = filePath === DIST_DIR || filePath.startsWith(DIST_DIR + path.sep);

    if (!insideDist) return new Response('Forbidden', { status: 403 });
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      return responseForFile(indexFile);
    }
    return responseForFile(filePath);
  });
}

function readWindowState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
    const width = Number(parsed.width);
    const height = Number(parsed.height);
    const maximized = parsed.maximized === true;
    if (!Number.isFinite(width) || !Number.isFinite(height)) return null;
    return {
      width: Math.min(Math.max(Math.round(width), 940), 4000),
      height: Math.min(Math.max(Math.round(height), 620), 3000),
      maximized,
    };
  } catch {
    // 第一次启动 / 文件损坏：用默认尺寸，不因为记不住窗口大小就起不来
    return null;
  }
}

function saveWindowState(win) {
  try {
    const bounds = win.getNormalBounds();
    fs.mkdirSync(path.dirname(stateFile()), { recursive: true });
    fs.writeFileSync(
      stateFile(),
      JSON.stringify({
        width: bounds.width,
        height: bounds.height,
        maximized: win.isMaximized(),
      }),
    );
  } catch {
    // 写不进去不影响使用
  }
}

function createWindow() {
  const state = readWindowState();

  const win = new BrowserWindow({
    width: state?.width ?? 1180,
    height: state?.height ?? 820,
    minWidth: 940,
    minHeight: 620,
    title: APP_TITLE,
    icon: ICON_PATH,
    backgroundColor: '#f7f2e8',
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      // 渲染层就是个普通网页，拿不到 Node，也不需要 preload
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
      spellcheck: false,
    },
  });

  if (state?.maximized) win.maximize();

  let saveTimer = null;
  const scheduleSave = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => saveWindowState(win), 400);
  };
  win.on('resize', scheduleSave);
  win.on('maximize', scheduleSave);
  win.on('unmaximize', scheduleSave);
  win.on('close', () => {
    clearTimeout(saveTimer);
    saveWindowState(win);
  });

  win.once('ready-to-show', () => win.show());

  // 外链（GitHub 发布页等）交给系统浏览器：应用内开新窗口会变成一个没有地址栏的迷你浏览器
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternalUrl(url)) void shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-navigate', (event, url) => {
    if (url.startsWith(APP_ORIGIN)) return;
    event.preventDefault();
    if (isExternalUrl(url)) void shell.openExternal(url);
  });

  // 只有显式带环境变量时才给开发者工具，普通用户拿到的是干净的窗口
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type === 'keyDown' && input.key === 'F12' && process.env.CUOJIAN_DEVTOOLS === '1') {
      win.webContents.toggleDevTools();
      event.preventDefault();
    }
  });

  void win.loadURL(`${APP_ORIGIN}/`);
  return win;
}

const hasLock = app.requestSingleInstanceLock();

if (!hasLock) {
  // 第二个实例直接退出：两个窗口各自持有 IndexedDB 连接，容易出现写冲突
  app.quit();
} else {
  let mainWindow = null;

  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    Menu.setApplicationMenu(null);

    // 错笺不需要摄像头/麦克风/通知等任何权限，一律拒绝
    session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => {
      callback(false);
    });

    // 导出（JSON 备份 / CSV）直接落到系统「下载」目录，和网页版行为一致。
    // 不弹系统的另存为：备份页在下载开始时就提示「已导出」，弹窗会让提示和实际落盘不一致。
    session.defaultSession.on('will-download', (_event, item) => {
      if (item.getSavePath()) return;
      const filename = path.basename(item.getFilename() || 'cuojian-export');
      item.setSavePath(path.join(app.getPath('downloads'), filename));
    });

    registerAppProtocol();
    mainWindow = createWindow();

    mainWindow.on('closed', () => {
      mainWindow = null;
    });

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) mainWindow = createWindow();
    });
  });

  app.on('window-all-closed', () => {
    app.quit();
  });
}
