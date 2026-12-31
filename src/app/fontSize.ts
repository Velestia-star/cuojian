import { useSyncExternalStore } from 'react';

/**
 * 字号偏好（D46）：只缩放 font-size，不改间距、图标和控件尺寸。
 * 小 / 标准 / 大 对应 html[data-font-size] 与 global.css 的 --font-scale。
 */
export type FontSize = 'small' | 'standard' | 'large';

export interface FontSizeOption {
  id: FontSize;
  label: string;
  /** 仅用于界面说明与测试；真正生效的是 global.css 的 --font-scale */
  scale: number;
}

export const FONT_SIZE_STORAGE_KEY = 'cuojian:fontSize';

export const FONT_SIZE_OPTIONS: readonly FontSizeOption[] = [
  { id: 'small', label: '小', scale: 0.9 },
  { id: 'standard', label: '标准', scale: 1 },
  { id: 'large', label: '大', scale: 1.15 },
] as const;

export const DEFAULT_FONT_SIZE: FontSize = 'standard';

export function isFontSize(value: string | null): value is FontSize {
  return value !== null && FONT_SIZE_OPTIONS.some((option) => option.id === value);
}

/** 没有记录或存了脏数据时回到标准，不影响其他偏好。 */
export function resolveFontSize(stored: string | null): FontSize {
  return isFontSize(stored) ? stored : DEFAULT_FONT_SIZE;
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(FONT_SIZE_STORAGE_KEY);
  } catch {
    // 隐私模式 / 禁用站点数据：读不到就用标准字号
    return null;
  }
}

let current: FontSize =
  typeof window === 'undefined' ? DEFAULT_FONT_SIZE : resolveFontSize(readStored());

function applyFontSize(id: FontSize): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.fontSize = id;
}

const listeners = new Set<() => void>();

export function setFontSize(id: FontSize): void {
  if (!isFontSize(id)) return;
  current = id;
  applyFontSize(id);
  try {
    window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, id);
  } catch {
    // 存不进去也能用，只是下次进来回到标准字号
  }
  listeners.forEach((listener) => listener());
}

// 模块加载即应用，抢在首帧渲染之前；全套样式通过 --font-scale 跟着缩放
if (typeof document !== 'undefined') applyFontSize(current);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): FontSize {
  return current;
}

export interface FontSizeControl {
  fontSize: FontSize;
  label: string;
  setFontSize: (id: FontSize) => void;
}

export function useFontSize(): FontSizeControl {
  const fontSize = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return {
    fontSize,
    label: FONT_SIZE_OPTIONS.find((option) => option.id === fontSize)?.label ?? '标准',
    setFontSize,
  };
}
