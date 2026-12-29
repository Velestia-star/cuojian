// 更新检查的全局状态：启动自动检查 / 手动检查 / 启动弹窗 / 关于页与更新详情页共用。
// 只把「自动检查开关」和「上次检查时间」写 localStorage；不缓存 release，不碰 IndexedDB / 备份。

import { create } from 'zustand';
import { APP_VERSION } from '../features/about/appInfo';
import {
  fetchLatestRelease,
  isNewerVersion,
  shouldAutoCheckUpdate,
  type UpdateRelease,
} from '../features/update/update';

export const UPDATE_AUTO_KEY = 'cuojian:update:auto';
export const UPDATE_LAST_CHECKED_KEY = 'cuojian:update:lastCheckedAt';

export type UpdateStatus = 'idle' | 'checking' | 'up-to-date' | 'available' | 'error';

export interface UpdateCheckOutcome {
  status: UpdateStatus;
  release: UpdateRelease | null;
  /** 自动检查因关闭开关 / 未满 24 小时被跳过时为 true */
  skipped: boolean;
}

export interface UpdateStoreState {
  autoCheck: boolean;
  lastCheckedAt: number | null;
  checking: boolean;
  status: UpdateStatus;
  release: UpdateRelease | null;
  error: string | null;
  promptOpen: boolean;
  setAutoCheck: (enabled: boolean) => void;
  checkNow: (options?: { manual?: boolean }) => Promise<UpdateCheckOutcome>;
  runAutoCheck: () => Promise<void>;
  dismissPrompt: () => void;
}

function storage(): Storage | null {
  try {
    return typeof window === 'undefined' ? null : window.localStorage;
  } catch {
    return null;
  }
}

function readAutoCheck(): boolean {
  try {
    return storage()?.getItem(UPDATE_AUTO_KEY) !== '0';
  } catch {
    return true;
  }
}

function readLastCheckedAt(): number | null {
  try {
    const raw = storage()?.getItem(UPDATE_LAST_CHECKED_KEY);
    if (raw === null || raw === undefined || raw.trim() === '') return null;
    const value = Number(raw);
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function writeAutoCheck(enabled: boolean): void {
  try {
    storage()?.setItem(UPDATE_AUTO_KEY, enabled ? '1' : '0');
  } catch {
    // 隐私模式 / 禁用站点数据：存不进也不影响本次使用
  }
}

function writeLastCheckedAt(value: number): void {
  try {
    storage()?.setItem(UPDATE_LAST_CHECKED_KEY, String(value));
  } catch {
    // 同上
  }
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

let inflight: Promise<UpdateCheckOutcome> | null = null;

export const useUpdateStore = create<UpdateStoreState>((set, get) => ({
  autoCheck: readAutoCheck(),
  lastCheckedAt: readLastCheckedAt(),
  checking: false,
  status: 'idle',
  release: null,
  error: null,
  promptOpen: false,

  setAutoCheck(enabled) {
    writeAutoCheck(enabled);
    set(enabled ? { autoCheck: true } : { autoCheck: false, promptOpen: false });
  },

  async checkNow(options = {}) {
    if (inflight) return inflight;
    const manual = options.manual === true;
    if (!manual) {
      const now = Date.now();
      const due = shouldAutoCheckUpdate({
        autoCheck: get().autoCheck,
        now,
        lastCheckedAt: get().lastCheckedAt,
      });
      if (!due) {
        return { status: get().status, release: get().release, skipped: true };
      }
    }

    const task = (async (): Promise<UpdateCheckOutcome> => {
      // 无论成功失败都记为「检查过」：自动模式下明天再试，避免离线时每次启动都请求。
      // 在发请求前落盘，也让 StrictMode / 界面模式切换导致的重复挂载不再重复请求。
      const startedAt = Date.now();
      writeLastCheckedAt(startedAt);
      set({ checking: true, lastCheckedAt: startedAt, error: null });
      try {
        const release = await fetchLatestRelease();
        const available = isNewerVersion(APP_VERSION, release.tagName);
        const status: UpdateStatus = available ? 'available' : 'up-to-date';
        set({
          checking: false,
          status,
          release,
          error: null,
          // 只有自动检查会弹启动提示；手动检查由关于页 / 更新详情页直接展示结果
          promptOpen: available && !manual,
        });
        return { status, release, skipped: false };
      } catch (error) {
        set({
          checking: false,
          status: 'error',
          error: messageOf(error),
          promptOpen: false,
        });
        return { status: 'error', release: null, skipped: false };
      }
    })();

    inflight = task;
    try {
      return await task;
    } finally {
      if (inflight === task) inflight = null;
    }
  },

  async runAutoCheck() {
    await get().checkNow({ manual: false });
  },

  dismissPrompt() {
    set({ promptOpen: false });
  },
}));
