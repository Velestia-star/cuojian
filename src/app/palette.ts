import { useSyncExternalStore } from 'react';

/**
 * 配色偏好：只替换强调色系（accent），不改底色、墨色与语义色。
 * D41 起界面风格统一为「纸笺」；D45 把六色换成
 * 胭脂（默认）/ 苔绿 / 靛蓝 / 紫檀 / 栗棕 / 青灰，外观页只显示色点、不显示名称；
 * 名称仍用于无障碍标签与设置首页摘要。
 */
export type PaletteId =
  | 'rouge'
  | 'moss'
  | 'indigo'
  | 'plum'
  | 'chestnut'
  | 'slate';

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
  { id: 'rouge', label: '胭脂', swatch: '#c05a6f' },
  { id: 'moss', label: '苔绿', swatch: '#7b9159' },
  { id: 'indigo', label: '靛蓝', swatch: '#5679a8' },
  { id: 'plum', label: '紫檀', swatch: '#98607c' },
  { id: 'chestnut', label: '栗棕', swatch: '#a8714c' },
  { id: 'slate', label: '青灰', swatch: '#718893' },
] as const;

export const DEFAULT_PALETTE: PaletteId = 'rouge';

/** D41 的旧配色 id → D45 同色系新配色；只读迁移，不再写入旧 id。 */
export const LEGACY_PALETTE_MAP: Readonly<Record<string, PaletteId>> = {
  terracotta: 'rouge',
  turquoise: 'moss',
  'mist-blue': 'indigo',
  'dusk-purple': 'plum',
  amber: 'chestnut',
  graphite: 'slate',
};

export function isPaletteId(value: string | null): value is PaletteId {
  return value !== null && PALETTE_OPTIONS.some((option) => option.id === value);
}

export function paletteLabel(id: PaletteId): string {
  return PALETTE_OPTIONS.find((option) => option.id === id)?.label ?? '胭脂';
}

/** 脏数据回默认；旧配色 id 按色系迁移；没有新配色记录时，旧「原生」用户迁移到苔绿。 */
export function resolvePalette(stored: string | null, legacyUi: string | null): PaletteId {
  if (isPaletteId(stored)) return stored;
  if (stored !== null) {
    const migrated = LEGACY_PALETTE_MAP[stored];
    if (migrated) return migrated;
  }
  return legacyUi === 'classic' ? 'moss' : DEFAULT_PALETTE;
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

// 模块加载即应用：抢在首帧渲染之前，避免先闪一下默认配色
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
