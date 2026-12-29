import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { useUpdateStore } from '../app/updateStore';
import { APP_VERSION, RELEASES_URL, versionLabel } from '../features/about/appInfo';
import { SettingsUpdatePage } from './SettingsUpdatePage';

const NEW_RELEASE = {
  tagName: 'v9.9.9',
  name: '错笺 v9.9.9',
  notes: '- 新版本说明',
  publishedAt: '2026-12-30T00:00:00Z',
  releaseUrl: 'https://github.com/Velestia-star/cuojian/releases/tag/v9.9.9',
};

function resetStore(): void {
  useUpdateStore.setState({
    autoCheck: true,
    lastCheckedAt: null,
    checking: false,
    status: 'idle',
    release: null,
    error: null,
    promptOpen: false,
  });
}

function renderUpdate() {
  return render(
    <MemoryRouter initialEntries={['/settings/update']}>
      <Routes>
        <Route path="/settings/update" element={<SettingsUpdatePage />} />
        <Route path="/settings/about" element={<div>关于页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function stubFetch(payload: unknown) {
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

describe('更新详情页', () => {
  it('展示新版本号、本次更新说明（标题 / 列表 / 粗体 / 代码 / 链接）与下载入口', () => {
    useUpdateStore.setState({
      release: {
        ...NEW_RELEASE,
        notes:
          '## 重点\n- **自动检查更新**\n- 修复 `设置页` 问题\n- [发布说明](https://github.com/Velestia-star/cuojian/releases/tag/v9.9.9)\n\n### 其他\n普通段落',
      },
      status: 'available',
      lastCheckedAt: Date.now(),
    });
    renderUpdate();

    expect(screen.getByRole('heading', { level: 1, name: '更新' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回关于' })).toHaveAttribute(
      'href',
      '/settings/about',
    );
    expect(screen.getByRole('heading', { level: 2, name: '错笺 v9.9.9' })).toBeInTheDocument();
    expect(screen.getByText(`新版本 ${versionLabel('v9.9.9')}`)).toBeInTheDocument();
    expect(screen.getByText(`当前版本 ${versionLabel(APP_VERSION)}`)).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: '本次更新' })).toBeInTheDocument();

    const notesHeading = screen.getByRole('heading', { level: 4, name: '重点' });
    const notesBlock = notesHeading.parentElement as HTMLElement;
    expect(within(notesBlock).getByText('自动检查更新').tagName).toBe('STRONG');
    expect(within(notesBlock).getByText('设置页').tagName).toBe('CODE');
    expect(within(notesBlock).getAllByRole('listitem')).toHaveLength(3);
    const noteLink = within(notesBlock).getByRole('link', { name: '发布说明' });
    expect(noteLink).toHaveAttribute('target', '_blank');
    expect(noteLink.getAttribute('rel')).toContain('noreferrer');
    expect(within(notesBlock).getByText('普通段落')).toBeInTheDocument();

    const download = screen.getByRole('link', { name: '前往 GitHub 下载' });
    expect(download).toHaveAttribute('href', NEW_RELEASE.releaseUrl);
    expect(download).toHaveAttribute('target', '_blank');
    expect(download.getAttribute('rel')).toContain('noreferrer');
    expect(screen.getByRole('link', { name: '完整更新日志' })).toHaveAttribute('target', '_blank');
    expect(screen.getByText(/不会自动下载或安装更新/)).toBeInTheDocument();
  });

  it('更新说明为空时给出占位文案而不是空白', () => {
    useUpdateStore.setState({
      release: { ...NEW_RELEASE, notes: '' },
      status: 'available',
    });
    renderUpdate();
    expect(screen.getByText(/这个版本没有填写更新说明/)).toBeInTheDocument();
  });

  it('已是最新版本：显示当前版本与重新检查按钮，不展示下载入口', () => {
    useUpdateStore.setState({
      release: {
        ...NEW_RELEASE,
        tagName: `v${APP_VERSION}`,
        name: `错笺 v${APP_VERSION}`,
        releaseUrl: `https://github.com/Velestia-star/cuojian/releases/tag/v${APP_VERSION}`,
      },
      status: 'up-to-date',
      lastCheckedAt: Date.now(),
    });
    renderUpdate();

    expect(screen.getByRole('heading', { level: 2, name: '已是最新版本' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '重新检查' })).toBeEnabled();
    expect(screen.queryByRole('link', { name: '前往 GitHub 下载' })).not.toBeInTheDocument();
  });

  it('直接打开更新页且没有缓存的版本信息时，自动向 GitHub 查询一次', async () => {
    const fetchMock = stubFetch({
      tag_name: 'v9.9.9',
      name: '错笺 v9.9.9',
      body: '- 新版本说明',
      published_at: '2026-12-30T00:00:00Z',
    });
    renderUpdate();

    expect(screen.getByText('正在获取更新详情…')).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { level: 2, name: '错笺 v9.9.9' }),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(useUpdateStore.getState().status).toBe('available');
    expect(useUpdateStore.getState().promptOpen).toBe(false);
  });

  it('查询失败显示错误与重试；重试成功后在原地展示更新详情', async () => {
    let fail = true;
    const fetchMock = vi.fn(async () => {
      if (fail) throw new Error('offline');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: 'v9.9.9',
          name: '错笺 v9.9.9',
          body: '- 新版本说明',
          published_at: '2026-12-30T00:00:00Z',
        }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderUpdate();

    expect(await screen.findByRole('heading', { name: '检查更新失败' })).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('请检查网络后重试');
    const releaseLink = screen.getByRole('link', { name: '打开 GitHub 发布页' });
    expect(releaseLink).toHaveAttribute('href', RELEASES_URL);

    fail = false;
    await user.click(screen.getByRole('button', { name: '重新检查' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 2, name: '错笺 v9.9.9' })).toBeInTheDocument(),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
