import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import {
  DEFAULT_PALETTE,
  PALETTE_OPTIONS,
  PALETTE_STORAGE_KEY,
  setPalette,
} from '../app/palette';
import { DEFAULT_FONT_SIZE, FONT_SIZE_STORAGE_KEY, setFontSize } from '../app/fontSize';
import { setThemePreference } from '../app/useTheme';
import { useUpdateStore } from '../app/updateStore';
import {
  APP_VERSION,
  AUTHOR_BILIBILI_URL,
  AUTHOR_GITHUB_URL,
  REPO_URL,
  versionLabel,
} from '../features/about/appInfo';
import type { QuestionBundle } from '../types';

/**
 * 设置页只验「显示什么、点了之后偏好变成什么、入口通向哪里」，不重复 store 的数据逻辑。
 * 假状态在 beforeEach 里重置，主题是模块级全局状态，afterEach 也要还原。
 */
const h = vi.hoisted(() => {
  function bundleOf(id: string, archivedAt: number | null = null): QuestionBundle {
    return {
      question: {
        id,
        kind: 'choice',
        stem: `题干 ${id}`,
        explanation: null,
        subject: null,
        difficulty: 3,
        multi: false,
        shuffleLocked: false,
        blankStrict: false,
        ignoreCase: true,
        revision: 1,
        archivedAt,
        createdAt: 1,
        updatedAt: 1,
      },
      options: [],
      blanks: [],
      card: {
        questionId: id,
        wrongCount: 0,
        stars: 0,
        lastResult: null,
        lastSeenAt: null,
        inQueue: true,
      },
    };
  }

  return {
    bundleOf,
    state: {
      questions: [] as QuestionBundle[],
      lastBackupAt: null as number | null,
      selectedQuestionIds: [] as string[],
      exportSelectedTransfer: vi.fn<
        () => Promise<{ filename: string; json: string; count: number }>
      >(),
      importTransferPackage: vi.fn<(pkg: unknown) => Promise<{ added: number; skipped: number }>>(),
    },
  };
});

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import {
  SettingsAboutPage,
  SettingsAppearancePage,
  SettingsDataPage,
  SettingsPage,
} from './SettingsPage';

const PACKAGE = {
  kind: 'cuojian-transfer',
  version: 1,
  exportedAt: 1700000000000,
  questions: [
    {
      id: 'browser-q1',
      kind: 'choice',
      stem: '浏览器端导出的题',
      explanation: null,
      subject: '网络',
      difficulty: 3,
      multi: false,
      shuffleLocked: false,
      blankStrict: false,
      ignoreCase: true,
      options: [
        { id: 'browser-q1-o0', ord: 0, text: '对', isCorrect: true, positional: false },
        { id: 'browser-q1-o1', ord: 1, text: '错', isCorrect: false, positional: false },
      ],
      blanks: [],
    },
  ],
};

function renderSettings(initialEntry = '/settings') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/settings/appearance" element={<SettingsAppearancePage />} />
        <Route path="/settings/data" element={<SettingsDataPage />} />
        <Route path="/settings/about" element={<SettingsAboutPage />} />
        <Route path="/settings/guide" element={<div>使用指南页占位</div>} />
        <Route path="/settings/update" element={<div>更新详情页占位</div>} />
        <Route path="/settings/licenses" element={<div>开源许可页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  h.state.questions = [];
  h.state.lastBackupAt = null;
  h.state.selectedQuestionIds = [];
  h.state.exportSelectedTransfer.mockReset();
  h.state.exportSelectedTransfer.mockResolvedValue({
    filename: 'cuojian-transfer-20261211-2358.json',
    json: '{}',
    count: 0,
  });
  h.state.importTransferPackage.mockReset();
  h.state.importTransferPackage.mockResolvedValue({ added: 1, skipped: 0 });
  vi.spyOn(window, 'alert').mockImplementation(() => {});
  // jsdom 没有 Blob URL 实现；真实代码里 downloadText 会用到，不补会在「导出」路径上抛错
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:cuojian-mock'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
  window.localStorage.clear();
  setPalette(DEFAULT_PALETTE);
  setFontSize(DEFAULT_FONT_SIZE);
  window.localStorage.clear();
  useUpdateStore.setState({
    autoCheck: true,
    lastCheckedAt: null,
    checking: false,
    status: 'idle',
    release: null,
    error: null,
    promptOpen: false,
  });
  setThemePreference('auto');
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  setPalette(DEFAULT_PALETTE);
  setFontSize(DEFAULT_FONT_SIZE);
  setThemePreference('auto');
});

describe('设置首页 · 三个板块', () => {
  it('外观 / 功能 / 帮助与关于三组顺序正确，条目分组与摘要齐全', () => {
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2'), h.bundleOf('q3', 1)];
    setThemePreference('dark');

    renderSettings();

    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回题库' })).toHaveAttribute('href', '/');
    expect(screen.getAllByRole('heading', { level: 2 }).map((h2) => h2.textContent?.trim())).toEqual([
      '外观',
      '功能',
      '帮助与关于',
    ]);

    const appearanceGroup = screen.getByRole('region', { name: '外观' });
    const appearance = within(appearanceGroup).getByRole('link', { name: '外观' });
    expect(appearance).toHaveAttribute('href', '/settings/appearance');
    expect(appearance).toHaveAttribute('aria-describedby', 'settings-appearance-summary');
    expect(within(appearance).getByText('胭脂 · 深色')).toBeInTheDocument();

    const fontSizeGroup = within(appearanceGroup).getByRole('group', { name: '字号' });
    expect(within(fontSizeGroup).getAllByRole('button').map((b) => b.textContent)).toEqual([
      '小',
      '标准',
      '大',
    ]);
    expect(within(fontSizeGroup).getByRole('button', { name: '标准' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const features = screen.getByRole('region', { name: '功能' });
    const data = within(features).getByRole('link', { name: '数据' });
    expect(data).toHaveAttribute('href', '/settings/data');
    expect(data).toHaveAttribute('aria-describedby', 'settings-data-summary');
    expect(within(data).getByText('3 题')).toBeInTheDocument();
    expect(within(features).getByRole('button', { name: /^接收题目包/ })).toBeInTheDocument();
    expect(within(features).getByRole('button', { name: /^导出勾选题/ })).toBeInTheDocument();
    expect(within(features).getByRole('link', { name: '学科管理' })).toHaveAttribute(
      'href',
      '/subjects',
    );
    const featureRows = [...features.querySelectorAll('a, button')];
    expect(featureRows.map((row) => row.getAttribute('aria-label') || row.textContent || '')).toEqual([
      '数据',
      expect.stringContaining('接收题目包'),
      expect.stringContaining('导出勾选题'),
      '学科管理',
    ]);

    const help = screen.getByRole('region', { name: '帮助与关于' });
    const helpLinks = within(help).getAllByRole('link');
    expect(helpLinks.map((link) => link.getAttribute('aria-label'))).toEqual(['使用指南', '关于']);
    expect(helpLinks[0]).toHaveAttribute('href', '/settings/guide');
    const about = helpLinks[1];
    expect(about).toHaveAttribute('href', '/settings/about');
    expect(within(about).getByText(versionLabel(APP_VERSION))).toBeInTheDocument();
    expect(within(help).queryByRole('button')).not.toBeInTheDocument();

    expect(screen.queryByRole('navigation', { name: '设置分类' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '界面风格' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '主题' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '备份与恢复' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '检查更新' })).not.toBeInTheDocument();
    expect(
      document.querySelector('input[type="file"][aria-label="选择题目包文件"]'),
    ).not.toBeNull();
  });

  it('三个入口分别打开独立子页，子页标题正确且返回键回到设置首页', async () => {
    const user = userEvent.setup();
    renderSettings();

    for (const label of ['外观', '数据', '关于']) {
      await user.click(screen.getByRole('link', { name: label }));
      expect(screen.getByRole('heading', { level: 1, name: label })).toBeInTheDocument();
      const back = screen.getByRole('link', { name: '返回设置' });
      expect(back).toHaveAttribute('href', '/settings');
      await user.click(back);
      expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    }
  });

  it('使用指南入口可进入；关于仍排在帮助与关于最后', async () => {
    const user = userEvent.setup();
    renderSettings();

    const help = screen.getByRole('region', { name: '帮助与关于' });
    await user.click(within(help).getByRole('link', { name: '使用指南' }));
    expect(screen.getByText('使用指南页占位')).toBeInTheDocument();
  });

  it('字号三档：点了立即生效、更新选中态并落盘', async () => {
    const user = userEvent.setup();
    renderSettings();

    const group = screen.getByRole('group', { name: '字号' });
    expect(within(group).getByRole('button', { name: '标准' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(group).getByRole('button', { name: '大' }));
    expect(document.documentElement.dataset.fontSize).toBe('large');
    expect(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY)).toBe('large');
    expect(within(group).getByRole('button', { name: '大' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(group).getByRole('button', { name: '标准' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    await user.click(within(group).getByRole('button', { name: '小' }));
    expect(document.documentElement.dataset.fontSize).toBe('small');
    expect(window.localStorage.getItem(FONT_SIZE_STORAGE_KEY)).toBe('small');
    expect(within(group).getByRole('button', { name: '小' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});

describe('设置子页 · 数据', () => {
  it('题目、在池、已划去按归档状态分开统计', () => {
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2'), h.bundleOf('q3', 1)];

    renderSettings('/settings/data');

    expect(screen.getByText('题目').nextSibling).toHaveTextContent('3');
    expect(screen.getByText('在池').nextSibling).toHaveTextContent('2');
    expect(screen.getByText('已划去').nextSibling).toHaveTextContent('1');
  });

  it('从没备份过时显示「还没有」，不显示 1970 年', () => {
    renderSettings('/settings/data');
    expect(screen.getByText('最近备份').nextSibling).toHaveTextContent('还没有');
  });

  it('备份与恢复仍在数据子页，学科管理已移到设置首页', () => {
    renderSettings('/settings/data');
    expect(screen.getByRole('link', { name: '备份与恢复' })).toHaveAttribute('href', '/backup');
    expect(screen.queryByRole('link', { name: '学科管理' })).not.toBeInTheDocument();
  });

  it('题目互传按钮与文件选择框已移到设置首页，数据子页不再出现', () => {
    renderSettings('/settings/data');
    expect(screen.queryByRole('button', { name: /^导出勾选题/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^接收题目包/ })).not.toBeInTheDocument();
    expect(document.querySelector('input[type="file"][aria-label="选择题目包文件"]')).toBeNull();
  });
});

describe('设置首页 · 题目互传', () => {
  it('文件选择框默认常驻 DOM，选文件后交给 store 合并并提示新增数量', async () => {
    renderSettings('/settings');

    const input = document.querySelector('input[type="file"][aria-label="选择题目包文件"]');
    expect(input).not.toBeNull();

    const file = new File([JSON.stringify(PACKAGE)], 'cuojian-transfer-20261211-2358.json', {
      type: 'application/json',
    });
    // jsdom 的 File 没有实现 text()（线上浏览器有），这里补一个与真实文件等价的读法
    Object.defineProperty(file, 'text', {
      configurable: true,
      value: () => Promise.resolve(JSON.stringify(PACKAGE)),
    });
    fireEvent.change(input as HTMLInputElement, { target: { files: [file] } });

    await waitFor(() => expect(h.state.importTransferPackage).toHaveBeenCalledTimes(1));
    expect(h.state.importTransferPackage.mock.calls[0][0]).toMatchObject({ kind: 'cuojian-transfer' });
    await waitFor(() =>
      expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('新增 1 道题')),
    );
  });

  it('没有勾选题目时导出：只提示先勾选，不调用 store', async () => {
    const user = userEvent.setup();
    renderSettings('/settings');

    await user.click(screen.getByRole('button', { name: /^导出勾选题/ }));

    expect(h.state.exportSelectedTransfer).not.toHaveBeenCalled();
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('先在题库列表里勾选'));
  });

  it('勾选后显示「导出勾选题（2）」，点击导出调用 store 并提示道数', async () => {
    h.state.selectedQuestionIds = ['q1', 'q2'];
    h.state.exportSelectedTransfer.mockResolvedValue({
      filename: 'cuojian-transfer-20261211-2358.json',
      json: '{}',
      count: 2,
    });
    const user = userEvent.setup();
    renderSettings('/settings');

    await user.click(screen.getByRole('button', { name: /^导出勾选题（2）/ }));

    await waitFor(() => expect(h.state.exportSelectedTransfer).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('已导出 2 道题')),
    );
  });
});

describe('设置子页 · 外观', () => {
  it('从上到下是明暗 / 配色 / 界面风格；界面风格只有纸笺一项，没有自定义与导入', () => {
    renderSettings('/settings/appearance');

    expect(screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent?.trim())).toEqual([
      '明暗',
      '配色',
      '界面风格',
    ]);

    const toneGroup = screen.getByRole('group', { name: '明暗' });
    expect(within(toneGroup).getAllByRole('button').map((b) => b.textContent?.trim())).toEqual([
      '浅色',
      '深色',
      '跟随系统',
    ]);

    const paletteGroup = screen.getByRole('group', { name: '配色' });
    expect(within(paletteGroup).getAllByRole('button')).toHaveLength(PALETTE_OPTIONS.length);
    for (const option of PALETTE_OPTIONS) {
      const button = within(paletteGroup).getByRole('button', { name: option.label });
      expect(button).toBeInTheDocument();
      // D45：色点下方不再显示名称；名称只作为无障碍标签与 title
      expect(button.textContent).toBe('');
      expect(button).toHaveAttribute('title', option.label);
    }
    expect(within(paletteGroup).queryByText('胭脂')).not.toBeInTheDocument();
    expect(within(paletteGroup).getByRole('button', { name: '胭脂' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(within(paletteGroup).queryByText('自定义')).not.toBeInTheDocument();

    const styleSection = screen.getByRole('region', { name: '界面风格' });
    expect(within(styleSection).getByText('纸笺')).toBeInTheDocument();
    expect(within(styleSection).queryByRole('button')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '原生' })).not.toBeInTheDocument();
    expect(screen.queryByText(/自定义并创建主题包/)).not.toBeInTheDocument();
    expect(screen.queryByText(/导入主题包/)).not.toBeInTheDocument();
  });

  it('明暗可选浅色 / 深色 / 跟随系统，点了立刻生效并落盘', async () => {
    const user = userEvent.setup();
    renderSettings('/settings/appearance');

    const group = screen.getByRole('group', { name: '明暗' });
    expect(within(group).getByRole('button', { name: '跟随系统' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(group).getByRole('button', { name: '深色' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('dark');

    await user.click(within(group).getByRole('button', { name: '浅色' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('light');

    await user.click(within(group).getByRole('button', { name: '跟随系统' }));
    expect(window.localStorage.getItem('cuojian:theme')).toBe('auto');
  });

  it('配色可选六个颜色小圈，点了立刻生效并落盘', async () => {
    const user = userEvent.setup();
    renderSettings('/settings/appearance');

    const group = screen.getByRole('group', { name: '配色' });
    const rouge = within(group).getByRole('button', { name: '胭脂' });
    const moss = within(group).getByRole('button', { name: '苔绿' });

    expect(rouge).toHaveAttribute('aria-pressed', 'true');
    expect(moss).toHaveAttribute('aria-pressed', 'false');

    await user.click(moss);

    expect(moss).toHaveAttribute('aria-pressed', 'true');
    expect(rouge).toHaveAttribute('aria-pressed', 'false');
    expect(document.documentElement.dataset.palette).toBe('moss');
    expect(window.localStorage.getItem(PALETTE_STORAGE_KEY)).toBe('moss');
  });
});

describe('设置子页 · 关于', () => {
  it('显示构建期注入的版本号，和 package.json 同源', () => {
    renderSettings('/settings/about');
    expect(screen.getByText(versionLabel(APP_VERSION))).toBeInTheDocument();
    expect(screen.getByText(/^构建 \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it('关于页有错笺作者区，GitHub 与 B站主页外链正确且在新窗口打开', () => {
    renderSettings('/settings/about');

    expect(screen.getByRole('heading', { level: 2, name: '错笺作者' })).toBeInTheDocument();

    const github = screen.getByRole('link', { name: 'GitHub 主页' });
    expect(github).toHaveAttribute('href', AUTHOR_GITHUB_URL);
    expect(github).toHaveAttribute('target', '_blank');
    expect(github.getAttribute('rel')).toContain('noreferrer');
    expect(within(github).getByText('@Velestia-star')).toBeInTheDocument();

    const bilibili = screen.getByRole('link', { name: 'B站主页' });
    expect(bilibili).toHaveAttribute('href', AUTHOR_BILIBILI_URL);
    expect(bilibili).toHaveAttribute('target', '_blank');
    expect(bilibili.getAttribute('rel')).toContain('noreferrer');
    expect(within(bilibili).getByText('beckam-')).toBeInTheDocument();
  });

  it('检查更新 / 自动检查更新开关 / 点 star / 开源许可四个入口齐全', () => {
    renderSettings('/settings/about');

    expect(screen.getByRole('button', { name: '检查更新' })).toBeEnabled();

    const auto = screen.getByRole('switch', { name: '自动检查更新' });
    expect(auto).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('每天检查一次')).toBeInTheDocument();

    const star = screen.getByRole('link', { name: '给错笺点个 star' });
    expect(star).toHaveAttribute('href', REPO_URL);
    expect(star).toHaveAttribute('target', '_blank');
    expect(star.getAttribute('rel')).toContain('noreferrer');

    const licenses = screen.getByRole('link', { name: '开源许可' });
    expect(licenses).toHaveAttribute('href', '/settings/licenses');

    expect(screen.queryByRole('link', { name: '更新日志' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '开源地址' })).not.toBeInTheDocument();
  });

  it('自动检查更新默认开启，开关会落盘并更新 aria-checked', async () => {
    const user = userEvent.setup();
    renderSettings('/settings/about');
    const toggle = screen.getByRole('switch', { name: '自动检查更新' });

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(window.localStorage.getItem('cuojian:update:auto')).toBe('0');

    await user.click(toggle);
    expect(toggle).toHaveAttribute('aria-checked', 'true');
    expect(window.localStorage.getItem('cuojian:update:auto')).toBe('1');
  });

  it('手动检查发现新版本：请求 GitHub 并进入更新详情页', async () => {
    const fetchMock = vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v9.9.9',
        name: '错笺 v9.9.9',
        body: '- 新版本说明',
        published_at: '2026-12-30T00:00:00Z',
      }),
    }));
    vi.stubGlobal('fetch', fetchMock);
    const user = userEvent.setup();
    renderSettings('/settings/about');

    await user.click(screen.getByRole('button', { name: '检查更新' }));

    expect(await screen.findByText('更新详情页占位')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String((fetchMock.mock.calls[0] as unknown[])[0])).toBe(
      'https://api.github.com/repos/Velestia-star/cuojian/releases/latest',
    );
  });

  it('手动检查已是最新版本会留在关于页；失败时提示检查失败', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: `v${APP_VERSION}`,
          name: `错笺 v${APP_VERSION}`,
          body: '',
          published_at: '',
        }),
      })),
    );
    const user = userEvent.setup();
    renderSettings('/settings/about');

    await user.click(screen.getByRole('button', { name: '检查更新' }));
    expect(await screen.findByText(`已是最新版本 ${versionLabel(APP_VERSION)}`)).toBeInTheDocument();
    expect(screen.queryByText('更新详情页占位')).not.toBeInTheDocument();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await user.click(screen.getByRole('button', { name: '检查更新' }));
    expect(await screen.findByText('检查失败，请检查网络后重试')).toBeInTheDocument();
    expect(screen.queryByText('更新详情页占位')).not.toBeInTheDocument();
  });

  it('手动检查结果同时用底部 Snackbar 提示：最新 / 失败，初始不显示', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => ({
          tag_name: `v${APP_VERSION}`,
          name: `错笺 v${APP_VERSION}`,
          body: '',
          published_at: '',
        }),
      })),
    );
    const user = userEvent.setup();
    renderSettings('/settings/about');

    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '检查更新' }));
    const upToDate = await screen.findByRole('status');
    expect(upToDate).toHaveTextContent('已是最新版本');
    // 行内说明仍然保留（与 Snackbar 同时存在）
    expect(screen.getByText(`已是最新版本 ${versionLabel(APP_VERSION)}`)).toBeInTheDocument();
    expect(screen.queryByText('更新详情页占位')).not.toBeInTheDocument();

    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('offline');
      }),
    );
    await user.click(screen.getByRole('button', { name: '检查更新' }));
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('检查更新失败，请检查网络后重试'),
    );
    expect(screen.getByText('检查失败，请检查网络后重试')).toBeInTheDocument();
    expect(screen.queryByText('更新详情页占位')).not.toBeInTheDocument();
  });
});
