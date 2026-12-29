import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * 回归：撤销提示条曾用「ink 做底、bg 做字」的反转配色，
 * 深色模式下 ink 是浅米色、bg 是深墨色，于是弹出一条浅底弹窗。
 * 这里锁住两套界面都改用随主题变化的表面色 / 墨色，禁止再反转 ink 与 bg。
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
  it('纸笺：背景取随主题的 --bg-soft，文字取 --ink，不反转 ink/bg', () => {
    const rule = ruleBody(read('./UndoToast.module.css'), '.toast');
    expect(rule).toMatch(/background:\s*color-mix\(in srgb, var\(--bg-soft\)/);
    expect(rule).toMatch(/(?<!-)\bcolor:\s*var\(--ink\)/);
    expect(rule).not.toMatch(/background:[^;]*var\(--ink\)/);
    expect(rule).not.toMatch(/(?<!-)\bcolor:\s*var\(--bg\)/);
  });

  it('原生：背景取随主题的 --card，文字取 --ink，不反转 ink/bg', () => {
    const rule = ruleBody(read('../classic/components/UndoToast.module.css'), '.toast');
    expect(rule).toMatch(/background:\s*var\(--card\)/);
    expect(rule).toMatch(/(?<!-)\bcolor:\s*var\(--ink\)/);
    expect(rule).not.toMatch(/background:\s*var\(--ink\)/);
    expect(rule).not.toMatch(/(?<!-)\bcolor:\s*var\(--bg\)/);
  });

  it('两套主题令牌确实是表面 / 墨色成对反转：纸笺深色是暗底浅字，原生同样', () => {
    const global = read('../styles/global.css');
    const darkPaper = ruleBody(global, ":root[data-theme='dark']");
    expect(darkPaper).toMatch(/--bg:\s*#141413/);
    expect(darkPaper).toMatch(/--bg-soft:\s*#191816/);
    expect(darkPaper).toMatch(/--ink:\s*#f5f0e6/);

    const classic = read('../classic/classic.css');
    const darkClassic = ruleBody(classic, ":root[data-theme='dark'] .classicRoot");
    expect(darkClassic).toMatch(/--bg:\s*#121316/);
    expect(darkClassic).toMatch(/--card:\s*#1a1c20/);
    expect(darkClassic).toMatch(/--ink:\s*#e8e9ec/);
  });
});
