import { useSyncExternalStore } from 'react';

/**
 * 配色偏好：只替换强调色系（accent），不改底色、墨色与语义色。
 * D41 起界面风格统一为「纸笺」，原「原生」绿松石色板并入这里的「松石」。
 */
export type PaletteId =
  | 'terracotta'
  | 'turquoise'
  | 'mist-blue'
  | 'dusk-purple'
  | 'amber'
  | 'graphite';

export interface PaletteOption {
  id: PaletteId;
  label: string;
  /** 设置页小圆点用的代表色；真正生效的明暗两套 token 在 global.css */
  swatch: string;
}

/** 改名等于清空所有人的配色偏好，所以单独定常量并锁进测试。 */
export const PALETTE_STORAGE_KEY = 'cuojian:palette';
/** D41 之前的界面模式偏好：只读一次用于迁移，不再写。 */
export const LEGACY_UI_STORAGE_KEY = 'cuojian:ui';

export const PALETTE_OPTIONS: readonly PaletteOption[] = [
  { id: 'terracotta', label: '陶土', swatch: '#d97757' },
  { id: 'turquoise', label: '松石', swatch: '#2f9c84' },
  { id: 'mist-blue', label: '雾蓝', swatch: '#5c8fc4' },
  { id: 'dusk-purple', label: '暮紫', swatch: '#8d77c1' },
  { id: 'amber', label: '琥珀', swatch: '#c19332' },
  { id: 'graphite', label: '石墨', swatch: '#707a89' },
] as const;

export const DEFAULT_PALETTE: PaletteId = 'terracotta';

export function isPaletteId(value: string | null): value is PaletteId {
  return value !== null && PALETTE_OPTIONS.some((option) => option.id === value);
}

export function paletteLabel(id: PaletteId): string {
  return PALETTE_OPTIONS.find((option) => option.id === id)?.label ?? '陶土';
}

/** 脏数据回默认；没有新配色记录时，旧「原生」用户迁移到松石，其余默认陶土。 */
export function resolvePalette(stored: string | null, legacyUi: string | null): PaletteId {
  if (isPaletteId(stored)) return stored;
  return legacyUi === 'classic' ? 'turquoise' : DEFAULT_PALETTE;
}

function readItem(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    // 隐私模式 / 禁用站点数据：读不到就用默认配色
    return null;
  }
}

let current: PaletteId =
  typeof window === 'undefined'
    ? DEFAULT_PALETTE
    : resolvePalette(readItem(PALETTE_STORAGE_KEY), readItem(LEGACY_UI_STORAGE_KEY));

function applyPalette(id: PaletteId): void {
  if (typeof document === 'undefined') return;
  document.documentElement.dataset.palette = id;
}

const listeners = new Set<() => void>();

export function setPalette(id: PaletteId): void {
  if (!isPaletteId(id)) return;
  current = id;
  applyPalette(id);
  try {
    window.localStorage.setItem(PALETTE_STORAGE_KEY, id);
  } catch {
    // 存不进去也能用，只是下次进来回到默认 / 旧偏好
  }
  listeners.forEach((listener) => listener());
}

// 模块加载即应用：抢在首帧渲染之前，避免先闪一下默认陶土
if (typeof document !== 'undefined') applyPalette(current);

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function getSnapshot(): PaletteId {
  return current;
}

export interface PaletteControl {
  palette: PaletteId;
  label: string;
  setPalette: (id: PaletteId) => void;
}

export function usePalette(): PaletteControl {
  const palette = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  return { palette, label: paletteLabel(palette), setPalette };
}
