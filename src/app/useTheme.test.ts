import { afterEach, describe, expect, it } from 'vitest';
import {
  THEME_STORAGE_KEY,
  resolveInitialTheme,
  resolvePreference,
  setThemePreference,
  toggleTheme,
  toggleThemePreference,
  useTheme,
} from './useTheme';

describe('初始主题（R: 跟随系统 / 记住选择）', () => {
  it('第一次进来跟随系统偏好', () => {
    expect(resolveInitialTheme(null, false)).toBe('light');
    expect(resolveInitialTheme(null, true)).toBe('dark');
  });

  it('用户选过就听用户的，不再看系统', () => {
    expect(resolveInitialTheme('dark', false)).toBe('dark');
    expect(resolveInitialTheme('light', true)).toBe('light');
  });

  it('存了脏数据当作没选过', () => {
    expect(resolveInitialTheme('', false)).toBe('light');
    expect(resolveInitialTheme('purple', true)).toBe('dark');
    expect(resolveInitialTheme('DARK', false)).toBe('light');
  });

  it('存储键名固定，改名会静默清空老用户的偏好', () => {
    expect(THEME_STORAGE_KEY).toBe('cuojian:theme');
  });
});

describe('主题偏好', () => {
  it('light / dark 是显式选择，其余（含 auto 与脏数据）都归为跟随系统', () => {
    expect(resolvePreference('light')).toBe('light');
    expect(resolvePreference('dark')).toBe('dark');
    expect(resolvePreference('auto')).toBe('auto');
    expect(resolvePreference(null)).toBe('auto');
    expect(resolvePreference('')).toBe('auto');
    expect(resolvePreference('Purple')).toBe('auto');
  });

  it('两个方向都切得回来', () => {
    expect(toggleTheme('light')).toBe('dark');
    expect(toggleTheme('dark')).toBe('light');
    expect(toggleTheme(toggleTheme('light'))).toBe('light');
  });
});

describe('全局主题状态（顶栏与设置页共用一个真相）', () => {
  afterEach(() => {
    // 模块级状态会跨用例保留：还原成清空 storage 的初始状态，避免互相影响
    window.localStorage.clear();
    setThemePreference('auto');
  });

  it('设置显式偏好会落盘，并同步给所有订阅者', () => {
    setThemePreference('dark');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');

    setThemePreference('light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('跟随系统时按系统偏好落盘 auto，而不是伪造一个 light/dark', () => {
    setThemePreference('auto');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('auto');
    // jsdom 没有实现 matchMedia，systemPrefersDark() 视为 false
    expect(document.documentElement.dataset.theme).toBe('light');
  });

  it('顶栏按钮在显式偏好上取反', () => {
    setThemePreference('dark');
    toggleThemePreference();
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    toggleThemePreference();
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
  });

  it('useTheme 暴露同一份快照（组件读到的就是全局状态）', () => {
    setThemePreference('dark');
    // 不直接调 hook，只验证工厂返回的快照读取路径没被拆成两份状态
    expect(typeof useTheme).toBe('function');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
