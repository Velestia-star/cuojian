import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 回归：撤销提示条曾用「ink 做底、bg 做字」的反转配色，
 * 深色模式下 ink 是浅米色、bg 是深墨色，于是弹出一条浅底弹窗。
 * 两套界面共用同一份 UndoToast；这里锁住它改用随主题变化的表面色 / 墨色，
 * 并确认纸笺与原生色板都提供成对的表面 / 墨色 token。
 */
function read(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');
}

/** 取某个类选择器的规则体（CSS module 中 .toast 只有一条规则）。 */
function ruleBody(source: string, selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const match = source.match(new RegExp(`${escaped}\\s*\\{([^}]*)\\}`));
  if (!match) throw new Error(`没找到选择器 ${selector}`);
  return match[1];
}

describe('UndoToast 跟随主题（深色模式不再弹浅色条）', () => {
  it('共用 UndoToast：背景取随主题的 --bg-soft，文字取 --ink，不反转 ink/bg', () => {
    const rule = ruleBody(read('./UndoToast.module.css'), '.toast');
    expect(rule).toMatch(/background:\s*color-mix\(in srgb, var\(--bg-soft\)/);
    expect(rule).toMatch(/(?<!-)\bcolor:\s*var\(--ink\)/);
    expect(rule).not.toMatch(/background:[^;]*var\(--ink\)/);
    expect(rule).not.toMatch(/(?<!-)\bcolor:\s*var\(--bg\)/);
  });

  it('纸笺色板：浅色亮底深字、深色暗底浅字', () => {
    const global = read('../styles/global.css');
    const lightPaper = ruleBody(global, ':root');
    expect(lightPaper).toMatch(/--bg:\s*#f7f2e8/);
    expect(lightPaper).toMatch(/--bg-soft:\s*#fbf7ef/);
    expect(lightPaper).toMatch(/--ink:\s*#141413/);

    const darkPaper = ruleBody(global, ":root[data-theme='dark']");
    expect(darkPaper).toMatch(/--bg:\s*#141413/);
    expect(darkPaper).toMatch(/--bg-soft:\s*#191816/);
    expect(darkPaper).toMatch(/--ink:\s*#f5f0e6/);
  });

  it('原生色板：同样提供成对的表面 / 墨色 token，供共用 UndoToast 跟随主题', () => {
    const classic = read('../classic/classic.css');
    const lightClassic = ruleBody(classic, '.classicRoot');
    expect(lightClassic).toMatch(/--bg:\s*#f7f6f2/);
    expect(lightClassic).toMatch(/--bg-soft:\s*#fbfaf7/);
    expect(lightClassic).toMatch(/--card:\s*rgba\(255, 255, 255, 0\.68\)/);
    expect(lightClassic).toMatch(/--ink:\s*#1b1c1e/);

    const darkClassic = ruleBody(classic, ":root[data-theme='dark'] .classicRoot");
    expect(darkClassic).toMatch(/--bg:\s*#121316/);
    expect(darkClassic).toMatch(/--bg-soft:\s*#17191d/);
    expect(darkClassic).toMatch(/--card:\s*#1a1c20/);
    expect(darkClassic).toMatch(/--ink:\s*#e8e9ec/);
  });
});
