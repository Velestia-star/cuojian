import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useUpdateStore } from '../app/updateStore';
import { UpdatePrompt } from './UpdatePrompt';

const RELEASE = {
  tag_name: 'v9.9.9',
  name: '错笺 v9.9.9',
  body: '- 新版本说明',
  published_at: '2026-12-30T00:00:00Z',
};

function resetStore(autoCheck = true): void {
  useUpdateStore.setState({
    autoCheck,
    lastCheckedAt: null,
    checking: false,
    status: 'idle',
    release: null,
    error: null,
    promptOpen: false,
  });
}

function renderPrompt() {
  return render(
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route
          path="/"
          element={
            <>
              <UpdatePrompt />
              <div>题库占位</div>
            </>
          }
        />
        <Route path="/settings/update" element={<div>更新详情页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function stubFetch(payload: unknown = RELEASE) {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => payload,
  }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

beforeEach(() => {
  window.localStorage.clear();
  resetStore();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  resetStore();
});

describe('启动更新提示', () => {
  it('挂载即自动检查，发现新版本弹出「更新 / 暂不更新」', async () => {
    const fetchMock = stubFetch();
    renderPrompt();

    const dialog = await screen.findByRole('dialog');
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveAccessibleName('发现新版本 v9.9.9');
    expect(screen.getByRole('button', { name: '更新' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '暂不更新' })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(screen.getByText('题库占位')).toBeInTheDocument();
  });

  it('「暂不更新」关闭弹窗并留在当前页；本次启动不会重复请求', async () => {
    const fetchMock = stubFetch();
    const user = userEvent.setup();
    renderPrompt();

    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: '暂不更新' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('题库占位')).toBeInTheDocument();
    expect(useUpdateStore.getState().promptOpen).toBe(false);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // 模拟界面模式切换 / 组件重挂载：仍在 24 小时内，不应再次请求或弹窗
    cleanup();
    renderPrompt();
    await act(async () => {
      await Promise.resolve();
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('「更新」关闭弹窗并进入更新详情页', async () => {
    stubFetch();
    const user = userEvent.setup();
    renderPrompt();

    await screen.findByRole('dialog');
    await user.click(screen.getByRole('button', { name: '更新' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('更新详情页占位')).toBeInTheDocument();
  });

  it('按 Esc 等同「暂不更新」', async () => {
    stubFetch();
    const user = userEvent.setup();
    renderPrompt();

    await screen.findByRole('dialog');
    await user.keyboard('{Escape}');

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('题库占位')).toBeInTheDocument();
  });

  it('关闭自动检查后启动不请求、不弹窗', async () => {
    resetStore(false);
    const fetchMock = stubFetch();
    renderPrompt();

    await waitFor(() => expect(screen.getByText('题库占位')).toBeInTheDocument());
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('直接打开更新详情页时不触发自动检查，避免与详情页自己的查询和弹窗重复', async () => {
    const fetchMock = stubFetch();
    render(
      <MemoryRouter initialEntries={['/settings/update']}>
        <Routes>
          <Route
            path="/settings/update"
            element={
              <>
                <UpdatePrompt />
                <div>更新详情页占位</div>
              </>
            }
          />
        </Routes>
      </MemoryRouter>,
    );

    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('已是最新版本时静默，不弹窗', async () => {
    stubFetch({ ...RELEASE, tag_name: 'v0.4.6', name: '错笺 v0.4.6' });
    renderPrompt();

    await waitFor(() => expect(useUpdateStore.getState().status).toBe('up-to-date'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('检查失败时静默，不弹窗也不影响页面', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    renderPrompt();

    await waitFor(() => expect(useUpdateStore.getState().status).toBe('error'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('题库占位')).toBeInTheDocument();
  });
});
