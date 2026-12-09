import { describe, expect, it } from 'vitest';
import { resolveInitialUiMode, UI_STORAGE_KEY } from './uiMode';

describe('界面模式', () => {
  it('没有记录时默认新版纸笺界面', () => {
    expect(resolveInitialUiMode(null)).toBe('monet');
  });

  it('只认 classic，其余脏数据一律回到新版', () => {
    expect(resolveInitialUiMode('classic')).toBe('classic');
    expect(resolveInitialUiMode('monet')).toBe('monet');
    expect(resolveInitialUiMode('')).toBe('monet');
    expect(resolveInitialUiMode('CLASSIC')).toBe('monet');
    expect(resolveInitialUiMode('{}')).toBe('monet');
  });

  it('存储键固定，改名会让所有人的界面偏好失效', () => {
    expect(UI_STORAGE_KEY).toBe('cuojian:ui');
  });
});
