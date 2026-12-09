import { useSyncExternalStore } from 'react';

export type Theme = 'light' | 'dark';

/**
 * 用户在设置里选的偏好：显式浅色 / 显式深色 / 交给系统。
 * 和 Theme 分开是因为「跟随系统」不是一种颜色，它随时会变。
 */
export type ThemePreference = 'light' | 'dark' | 'auto';

/** 改名等于清空所有人的主题偏好，所以单独定个常量，测试里也锁住它。 */
export const THEME_STORAGE_KEY = 'cuojian:theme';

/** 浏览器地址栏/状态栏颜色，跟页面底色保持一致，避免切主题时上下两条边露馅 */
const THEME_COLOR: Record<Theme, Record<'monet' | 'classic', string>> = {
  light: { monet: '#f7f2e8', classic: '#f7f6f2' },
  dark: { monet: '#141413', classic: '#121316' },
};

/** 存了 light/dark 就听用户的；没存、存了 auto 或脏数据都算「跟随系统」。 */
export function resolvePreference(stored: string | null): ThemePreference {
  return stored === 'light' || stored === 'dark' ? stored : 'auto';
}

/** 有记录就听记录；没记录（auto）才跟系统。 */
export function resolveInitialTheme(stored: string | null, prefersDark: boolean): Theme {
  const preference = resolvePreference(stored);
  return preference === 'auto' ? (prefersDark ? 'dark' : 'light') : preference;
}

export function toggleTheme(current: Theme): Theme {
  return current === 'dark' ? 'light' : 'dark';
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    // 隐私模式 / 禁用站点数据：读不到就跟随系统，不能让整个应用起不来
    return null;
  }
}

function systemPrefersDark(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches
  );
}

export function applyTheme(
  theme: Theme,
  root: HTMLElement = document.documentElement,
): void {
  root.dataset.theme = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  const ui = root.dataset.ui === 'classic' ? 'classic' : 'monet';
  if (meta) meta.setAttribute('content', THEME_COLOR[theme][ui]);
}

/* ==========================================================================
   全局主题状态
   顶栏的月亮按钮和设置页的「主题」改的是同一份偏好：如果各自用 useState，
   会出现「设置页切了、顶栏图标没变」这种两个真相。所以放进模块级 store，
   组件用 useSyncExternalStore 订阅。
   ========================================================================== */

let preference: ThemePreference =
  typeof window === 'undefined' ? 'auto' : resolvePreference(readStored());
let theme: Theme =
  preference === 'auto' ? (systemPrefersDark() ? 'dark' : 'light') : preference;

const listeners = new Set<() => void>();
let snapshot: { theme: Theme; preference: ThemePreference } = { theme, preference };

function publish(): void {
  // 快照必须是稳定引用：引用不变 useSyncExternalStore 就不会重渲染
  snapshot = { theme, preference };
  applyTheme(theme);
  listeners.forEach((listener) => listener());
}

export function setThemePreference(next: ThemePreference): void {
  preference = next;
  theme = next === 'auto' ? (systemPrefersDark() ? 'dark' : 'light') : next;
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, next);
  } catch {
    // 存不进去也能用，只是下次进来回到跟随系统
  }
  publish();
}

/** 顶栏按钮：在当前生效的颜色上取反，并落成显式偏好。 */
export function toggleThemePreference(): void {
  setThemePreference(theme === 'dark' ? 'light' : 'dark');
}

function onSystemSchemeChange(): void {
  // 只有「跟随系统」时才跟着系统换色；用户显式选过就不该被系统抢走
  if (preference !== 'auto') return;
  const next = systemPrefersDark() ? 'dark' : 'light';
  if (next === theme) return;
  theme = next;
  publish();
}

if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', onSystemSchemeChange);
  } else if (typeof media.addListener === 'function') {
    // 老 Safari 只认 addListener
    media.addListener(onSystemSchemeChange);
  }
}

// 模块加载即应用一次：抢在首帧渲染之前，深色用户不会先看到一屏白闪。
// 放在模块顶层是刻意的，别挪进 effect——那时已经画过一帧了。
if (typeof document !== 'undefined') {
  applyTheme(theme);
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): { theme: Theme; preference: ThemePreference } {
  return snapshot;
}

export interface ThemeControl {
  theme: Theme;
  preference: ThemePreference;
  setPreference: (next: ThemePreference) => void;
  toggle: () => void;
}

export function useTheme(): ThemeControl {
  const state = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    theme: state.theme,
    preference: state.preference,
    setPreference: setThemePreference,
    toggle: toggleThemePreference,
  };
}
