import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SNACKBAR_DURATION_MS, Snackbar } from './Snackbar';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** 用运行时变量拼路径，避免 Vite 把 new URL 字面量改写成资源 URL。 */
function readCss(relativePath: string): string {
  return readFileSync(fileURLToPath(new URL(relativePath, import.meta.url)), 'utf8');
}

describe('Snackbar 底部提示条（D44）', () => {
  it('以 status 角色显示消息，到点后调用 onDismiss', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    render(<Snackbar message="已是最新版本" onDismiss={onDismiss} />);

    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('已是最新版本');
    expect(status).toHaveAttribute('aria-live', 'polite');

    act(() => {
      vi.advanceTimersByTime(SNACKBAR_DURATION_MS - 1);
    });
    expect(onDismiss).not.toHaveBeenCalled();

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('卸载时清理计时器，不会再调用 onDismiss', () => {
    vi.useFakeTimers();
    const onDismiss = vi.fn();
    const { unmount } = render(<Snackbar message="已是最新版本" onDismiss={onDismiss} />);

    unmount();
    act(() => {
      vi.advanceTimersByTime(SNACKBAR_DURATION_MS + 1000);
    });
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('用随主题的 --bg-soft 玻璃底与 --ink 字，不反转配色（D28 / D44）', () => {
    const css = readCss('./Snackbar.module.css');
    const match = css.match(/\.snackbar\s*\{([^}]*)\}/);
    expect(match).not.toBeNull();
    const rule = match?.[1] ?? '';
    expect(rule).toMatch(/background:\s*color-mix\(in srgb, var\(--bg-soft\)/);
    expect(rule).toMatch(/(?<!-)\bcolor:\s*var\(--ink\)/);
    expect(rule).not.toMatch(/background:[^;]*var\(--ink\)/);
    expect(rule).not.toMatch(/(?<!-)\bcolor:\s*var\(--bg\)/);
  });
});
