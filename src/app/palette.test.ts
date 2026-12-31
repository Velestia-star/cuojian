import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_PALETTE,
  PALETTE_OPTIONS,
  PALETTE_STORAGE_KEY,
  paletteLabel,
  resolvePalette,
  setPalette,
} from './palette';

function read(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');
}

afterEach(() => {
  setPalette(DEFAULT_PALETTE);
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-palette');
});

describe('配色偏好', () => {
  it('默认是胭脂；存了合法配色就听存的', () => {
    expect(DEFAULT_PALETTE).toBe('rouge');
    expect(resolvePalette(null, null)).toBe('rouge');
    expect(resolvePalette('', null)).toBe('rouge');
    expect(resolvePalette('indigo', null)).toBe('indigo');
    expect(resolvePalette('slate', 'classic')).toBe('slate');
  });

  it('D41 旧配色按色系迁移，旧「原生」偏好迁移到苔绿，脏数据回到默认胭脂', () => {
    expect(resolvePalette('terracotta', null)).toBe('rouge');
    expect(resolvePalette('turquoise', null)).toBe('moss');
    expect(resolvePalette('mist-blue', null)).toBe('indigo');
    expect(resolvePalette('dusk-purple', null)).toBe('plum');
    expect(resolvePalette('amber', null)).toBe('chestnut');
    expect(resolvePalette('graphite', null)).toBe('slate');
    expect(resolvePalette(null, 'classic')).toBe('moss');
    expect(resolvePalette('purple', 'classic')).toBe('moss');
    expect(resolvePalette('monet', 'classic')).toBe('moss');
    expect(resolvePalette('purple', 'monet')).toBe('rouge');
  });

  it('存储键固定，改名会让所有人的配色偏好失效', () => {
    expect(PALETTE_STORAGE_KEY).toBe('cuojian:palette');
  });

  it('六个配色都有名字；选择后落到 html data-palette 与 localStorage', () => {
    expect(PALETTE_OPTIONS.map((option) => option.label)).toEqual([
      '胭脂',
      '苔绿',
      '靛蓝',
      '紫檀',
      '栗棕',
      '青灰',
    ]);
    expect(new Set(PALETTE_OPTIONS.map((option) => option.id)).size).toBe(6);
    expect(new Set(PALETTE_OPTIONS.map((option) => option.swatch)).size).toBe(6);
    for (const option of PALETTE_OPTIONS) {
      setPalette(option.id);
      expect(document.documentElement.dataset.palette).toBe(option.id);
      expect(window.localStorage.getItem(PALETTE_STORAGE_KEY)).toBe(option.id);
      expect(paletteLabel(option.id)).toBe(option.label);
    }
  });

  it('global.css 为每个非默认配色都声明了明暗两套 token', () => {
    const css = read('../styles/global.css');
    for (const option of PALETTE_OPTIONS) {
      if (option.id === DEFAULT_PALETTE) continue;
      expect(css).toContain(`:root[data-palette='${option.id}']:not([data-theme='dark'])`);
      expect(css).toContain(`:root[data-theme='dark'][data-palette='${option.id}']`);
    }
  });

  it('背景左上角色球跟随 --accent，不再写死陶土色（D48）', () => {
    const css = read('../components/AmbientCanvas.module.css');
    const accentRule = css.match(/\.accent\s*\{([^}]*)\}/s)?.[1] ?? '';
    expect(accentRule).toContain('var(--accent)');
    expect(css).not.toContain('rgba(217, 119, 87');
    expect(css).not.toContain('rgba(236, 167, 132');

    const tsx = read('../components/AmbientCanvas.tsx');
    expect(tsx).toContain('styles.accent');
    expect(tsx).not.toContain('styles.terracotta');
  });

  it('body 左上角径向渐变在浅 / 深主题都跟随 --accent（D48）', () => {
    const css = read('../styles/global.css');
    const lightBody = css.match(/\nbody\s*\{([^}]*)\}/s)?.[1] ?? '';
    const darkBody = css.match(/:root\[data-theme='dark'\] body\s*\{([^}]*)\}/s)?.[1] ?? '';
    expect(lightBody).toContain('color-mix(in srgb, var(--accent)');
    expect(darkBody).toContain('color-mix(in srgb, var(--accent)');
    expect(lightBody).not.toContain('243, 226, 203');
    expect(darkBody).not.toContain('84, 49, 35');
  });
});
