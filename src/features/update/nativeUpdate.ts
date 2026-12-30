// 应用内更新的原生桥接类型与平台判定。
// Android 由 MainActivity 注入 window.CuojianUpdater；Windows 由 Electron preload 暴露
// window.cuojianDesktop；浏览器里两者都不存在，更新页保留发布页兜底。

export type UpdatePlatform = 'android' | 'windows' | 'web';

export type AndroidUpdatePhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'needsPermission'
  | 'ready'
  | 'error';

export interface AndroidUpdaterState {
  state: AndroidUpdatePhase;
  downloaded: number;
  total: number;
  error: string;
  fileName: string;
  versionName: string;
  canInstall: boolean;
}

export interface AndroidUpdaterBridge {
  startDownload(
    url: string,
    sha256: string,
    fileName: string,
    versionName: string,
    size: number,
  ): void;
  getState(): string;
  install(): void;
  openInstallPermissionSettings(): void;
  cancelDownload(): void;
}

export type DesktopUpdatePhase =
  | 'idle'
  | 'downloading'
  | 'verifying'
  | 'ready'
  | 'installing'
  | 'error';

export interface DesktopUpdateState {
  state: DesktopUpdatePhase;
  version: string;
  downloaded: number;
  total: number;
  error: string;
}

export interface DesktopUpdateRequest {
  url: string;
  sha256: string;
  fileName: string;
  size: number;
  version: string;
}

export interface DesktopUpdateApi {
  platform: string;
  downloadUpdate(request: DesktopUpdateRequest): Promise<DesktopUpdateState>;
  cancelUpdate(): Promise<DesktopUpdateState>;
  installUpdate(): Promise<{ started: boolean; error?: string }>;
  getUpdateState(): Promise<DesktopUpdateState>;
  onUpdateProgress(callback: (state: DesktopUpdateState) => void): () => void;
}

declare global {
  interface Window {
    CuojianUpdater?: AndroidUpdaterBridge;
    cuojianDesktop?: DesktopUpdateApi;
  }
}

export function detectUpdatePlatform(win: Window = window): UpdatePlatform {
  if (win.CuojianUpdater) return 'android';
  if (win.cuojianDesktop) return 'windows';
  return 'web';
}

const ANDROID_PHASES: readonly AndroidUpdatePhase[] = [
  'idle',
  'downloading',
  'verifying',
  'needsPermission',
  'ready',
  'error',
];

const EMPTY_ANDROID: AndroidUpdaterState = {
  state: 'idle',
  downloaded: 0,
  total: 0,
  error: '',
  fileName: '',
  versionName: '',
  canInstall: false,
};

function nonNegativeNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : 0;
}

/** Android 原生 getState() 返回 JSON 字符串；任何脏数据都安全退回 idle。 */
export function parseAndroidUpdaterState(raw: string): AndroidUpdaterState {
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      return EMPTY_ANDROID;
    }
    const record = value as Record<string, unknown>;
    const state = ANDROID_PHASES.includes(record.state as AndroidUpdatePhase)
      ? (record.state as AndroidUpdatePhase)
      : 'idle';
    const downloaded = nonNegativeNumber(record.downloaded);
    const total = nonNegativeNumber(record.total);
    return {
      state,
      downloaded: total > 0 ? Math.min(downloaded, total) : downloaded,
      total,
      error: typeof record.error === 'string' ? record.error : '',
      fileName: typeof record.fileName === 'string' ? record.fileName : '',
      versionName: typeof record.versionName === 'string' ? record.versionName : '',
      canInstall: record.canInstall === true,
    };
  } catch {
    return EMPTY_ANDROID;
  }
}

const DESKTOP_PHASES: readonly DesktopUpdatePhase[] = [
  'idle',
  'downloading',
  'verifying',
  'ready',
  'installing',
  'error',
];

export function normalizeDesktopUpdateState(raw: unknown): DesktopUpdateState {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return { state: 'idle', version: '', downloaded: 0, total: 0, error: '' };
  }
  const record = raw as Record<string, unknown>;
  const state = DESKTOP_PHASES.includes(record.state as DesktopUpdatePhase)
    ? (record.state as DesktopUpdatePhase)
    : 'idle';
  const downloaded = nonNegativeNumber(record.downloaded);
  const total = nonNegativeNumber(record.total);
  return {
    state,
    version: typeof record.version === 'string' ? record.version : '',
    downloaded: total > 0 ? Math.min(downloaded, total) : downloaded,
    total,
    error: typeof record.error === 'string' ? record.error : '',
  };
}
