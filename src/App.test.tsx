import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';

// 用内存仓库替换真实 IndexedDB 组合根：这里验的是「启动 → 路由 → 首屏」，
// 不是 Dexie 本身（Dexie 的读写由 store.test.ts 的内存实现以同一语义覆盖）。
vi.mock('./app/deps', async () => {
  const { createAppStore } = await import('./app/store');
  const { MemoryRepository } = await import('./db/memoryRepository');
  const { mulberry32 } = await import('./core/rng');
  const store = createAppStore({
    repo: new MemoryRepository(),
    rng: mulberry32(1),
    now: () => 1_700_000_000_000,
    newId: () => 'session-1',
  });
  return { appStore: store, appDeps: {} };
});

import App from './App';
import { useUpdateStore } from './app/updateStore';

afterEach(cleanup);

beforeEach(() => {
  window.localStorage.clear();
  // 启动自动检查在 AppLayout 挂载时触发；这里显式关闭，避免单元测试发起真实网络请求。
  // 自动检查的行为由 UpdatePrompt / updateStore 的专门测试覆盖。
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

describe('应用启动', () => {
  it('题库为空时给出录入引导，而不是白屏', async () => {
    render(<App />);
    expect(await screen.findByText('录入第一道错题')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '错笺' })).toBeInTheDocument();
  });

  it('顶栏不再有三个点菜单入口，只保留主题切换与设置齿轮', async () => {
    render(<App />);
    await screen.findByText('录入第一道错题');

    expect(screen.queryByRole('button', { name: '更多功能' })).not.toBeInTheDocument();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: '设置' })).toHaveAttribute('href', '#/settings');
    expect(screen.getByRole('button', { name: /主题/ })).toBeInTheDocument();
  });
});
