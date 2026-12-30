import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

// 与 App.test.tsx 相同：用内存仓库替换真实 IndexedDB 组合根。
vi.mock('./deps', async () => {
  const { createAppStore } = await import('./store');
  const { MemoryRepository } = await import('../db/memoryRepository');
  const { mulberry32 } = await import('../core/rng');
  const store = createAppStore({
    repo: new MemoryRepository(),
    rng: mulberry32(1),
    now: () => 1_700_000_000_000,
    newId: () => 'session-1',
  });
  return { appStore: store, appDeps: {} };
});

import App from '../App';
import { useUpdateStore } from './updateStore';

const pressAndroidBack = (): boolean | undefined => window.__cuojianHandleBack?.();

afterEach(cleanup);

beforeEach(() => {
  window.localStorage.clear();
  window.location.hash = '';
  // 显式关闭自动检查，避免单元测试通过 AppLayout 挂载发起真实网络请求。
  useUpdateStore.setState({
    autoCheck: false,
    lastCheckedAt: null,
    checking: false,
    status: 'idle',
    release: null,
    error: null,
    promptOpen: false,
  });
});

describe.each(['monet', 'classic'] as const)('Android 系统返回（%s 界面）', (mode) => {
  it('外观 → 设置 → 题库逐级返回，到题库后再返回交给原生退出', async () => {
    window.localStorage.setItem('cuojian:ui', mode);
    window.location.hash = '#/settings/appearance';
    render(<App />);

    expect(await screen.findByRole('heading', { name: '外观' })).toBeInTheDocument();
    expect(pressAndroidBack).toBeTypeOf('function');

    expect(pressAndroidBack()).toBe(true);
    expect(await screen.findByRole('heading', { name: '设置' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/settings');

    expect(pressAndroidBack()).toBe(true);
    expect(await screen.findByRole('heading', { name: '错笺' })).toBeInTheDocument();
    expect(window.location.hash).toBe('#/');

    // false 表示前端不消费这次返回：MainActivity 会结束 Activity 退出 App
    expect(pressAndroidBack()).toBe(false);
    expect(window.location.hash).toBe('#/');
  });
});
