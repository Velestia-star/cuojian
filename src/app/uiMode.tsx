import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

export type UiMode = 'monet' | 'classic';

/** 改名等于清空所有人的偏好，所以单独定个常量，测试里也锁住它。 */
export const UI_STORAGE_KEY = 'cuojian:ui';

const THEME_COLOR: Record<'light' | 'dark', Record<UiMode, string>> = {
  light: { monet: '#f7f2e8', classic: '#f7f6f2' },
  dark: { monet: '#141413', classic: '#121316' },
};

export function resolveInitialUiMode(stored: string | null): UiMode {
  return stored === 'classic' ? 'classic' : 'monet';
}

function readStored(): string | null {
  try {
    return window.localStorage.getItem(UI_STORAGE_KEY);
  } catch {
    // 隐私模式 / 禁用站点数据：读不到就默认新版，不能让整个应用起不来
    return null;
  }
}

function syncThemeColor(mode: UiMode): void {
  const meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) return;
  const theme = document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  meta.setAttribute('content', THEME_COLOR[theme][mode]);
}

/** 在首帧之前把 data-ui 打到 html 上，避免新版背景闪一下再切到原生。 */
export function applyUiMode(mode: UiMode): void {
  document.documentElement.dataset.ui = mode;
  syncThemeColor(mode);
}

if (typeof document !== 'undefined') {
  applyUiMode(resolveInitialUiMode(readStored()));
}

interface UiModeContextValue {
  mode: UiMode;
  setMode: (mode: UiMode) => void;
  toggle: () => void;
}

const UiModeContext = createContext<UiModeContextValue | null>(null);

export function UiModeProvider({ children }: { children: ReactNode }) {
  const [mode, setModeState] = useState<UiMode>(() => resolveInitialUiMode(readStored()));

  useEffect(() => {
    applyUiMode(mode);
    try {
      window.localStorage.setItem(UI_STORAGE_KEY, mode);
    } catch {
      // 存不进去也能用，只是下次进来回到新版
    }
  }, [mode]);

  const setMode = useCallback((next: UiMode) => {
    setModeState(next);
  }, []);

  const toggle = useCallback(() => {
    setModeState((prev) => (prev === 'monet' ? 'classic' : 'monet'));
  }, []);

  const value = useMemo(() => ({ mode, setMode, toggle }), [mode, setMode, toggle]);

  return <UiModeContext.Provider value={value}>{children}</UiModeContext.Provider>;
}

export function useUiMode(): UiModeContextValue {
  const value = useContext(UiModeContext);
  if (!value) throw new Error('useUiMode 必须在 UiModeProvider 内使用');
  return value;
}
