import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it } from 'vitest';
import {
  DEFAULT_FONT_SIZE,
  FONT_SIZE_OPTIONS,
  FONT_SIZE_STORAGE_KEY,
  resolveFontSize,
  setFontSize,
} from './fontSize';

/** 用运行时变量拼路径，避免 Vite 把 new URL 字面量改写成资源 URL。 */
function filePath(relativePath: string): string {
  return fileURLToPath(new URL(relativePath, import.meta.url));
}

function read(relativePath: string): string {
  return readFileSync(filePath(relativePath), 'utf8');
}

function cssFilesIn(directory: string): string[] {
  const result: string[] = [];
  for (const name of readdirSync(directory)) {
    const full = path.join(directory, name);
    if (statSync(full).isDirectory()) {
      result.push(...cssFilesIn(full));
    } else if (name.endsWith('.css')) {
      result.push(full);
    }
  }
  return result;
}

afterEach(() => {
  setFontSize(DEFAULT_FONT_SIZE);
  window.localStorage.clear();
  document.documentElement.removeAttribute('data-font-size');
});

describe('字号偏好（D46）', () => {
  it('默认标准；三档名称与存储键固定；脏数据回标准', () => {
    expect(DEFAULT_FONT_SIZE).toBe('standard');
    expect(FONT_SIZE_OPTIONS.map((option) => [option.id, option.label, option.scale])).toEqual([
      ['small', '小', 0.9],
      ['standard', '标准', 1],
      ['large', '大', 1.15],
    ]);
    expect(FONT_SIZE_STORAGE_KEY).toBe('cuojian:fontSize');
    expect(resolveFontSize(null)).toBe('standard');
    expect(resolveFontSize('')).toBe('standard');
    expect(resolveFontSize('large')).toBe('large');
    expect(resolveFontSize('huge')).toBe('standard');
  });

  it('选择后落到 html data-font-size 与 localStorage', () => {
    for (const option of FONT_SIZE_OPTIONS) {
      setFontSize(option.id);
      expect(document.documentElement.dataset.fontSize).toBe(option.id);
      expect(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY)).toBe(option.id);
    }
  });

  it('global.css 为小 / 大字号声明 --font-scale，标准字号默认 1', () => {
    const css = read('../styles/global.css');
    expect(css).toMatch(/--font-scale:\s*1\s*;/);
    expect(css).toMatch(/:root\[data-font-size='small'\]\s*\{[^}]*--font-scale:\s*0\.9\s*;/s);
    expect(css).toMatch(/:root\[data-font-size='large'\]\s*\{[^}]*--font-scale:\s*1\.15\s*;/s);
  });

  it('src 下所有 CSS 的 font-size 都乘 --font-scale，新增样式不能漏掉', () => {
    const srcDir = path.resolve(path.dirname(filePath('fontSize.test.ts')), '..');
    const missing: string[] = [];
    for (const file of cssFilesIn(srcDir)) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      lines.forEach((line, index) => {
        const match = line.match(/^\s*font-size\s*:\s*([^;]+);/);
        if (match && !match[1].includes('var(--font-scale, 1)')) {
          missing.push(
            `${file.slice(srcDir.length + 1)}:${index + 1}: ${line.trim()}`,
          );
        }
      });
    }
    expect(missing).toEqual([]);
  });
});
