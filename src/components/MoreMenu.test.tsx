import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

/**
 * MoreMenu 的回归测试，重点盯一个真实踩过的坑：
 * 隐藏的 <input type=file> 不能放在「菜单展开」的条件分支里——
 * 点「接收题目包」会先关菜单，输入框跟着卸载，用户选完文件 change 事件就丢了，
 * 表现是「选了文件没反应」。这里用 DOM 断言把这件事锁住。
 */
const h = vi.hoisted(() => ({
  state: {
    selectedQuestionIds: [] as string[],
    exportSelectedTransfer: vi.fn<() => Promise<{ filename: string; json: string; count: number }>>(),
    importTransferPackage: vi.fn<(pkg: unknown) => Promise<{ added: number; skipped: number }>>(),
  },
}));

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { MoreMenu } from './MoreMenu';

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

function renderMenu() {
  return render(
    <MemoryRouter>
      <MoreMenu />
    </MemoryRouter>,
  );
}

function fileInput(): HTMLInputElement | null {
  return document.querySelector('input[type="file"][aria-label="选择题目包文件"]');
}

beforeEach(() => {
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
  // jsdom 没有 Blob URL 实现；real 代码里 downloadText 会用到，不补会在「导出」路径上抛错
  Object.defineProperty(URL, 'createObjectURL', {
    configurable: true,
    value: vi.fn(() => 'blob:cuojian-mock'),
  });
  Object.defineProperty(URL, 'revokeObjectURL', { configurable: true, value: vi.fn() });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('⋯ 菜单', () => {
  it('默认收起，点开后是四项且顺序为：备份与恢复、学科管理、导出勾选题、接收题目包', async () => {
    const user = userEvent.setup();
    renderMenu();

    expect(screen.queryByRole('menu')).toBeNull();
    await user.click(screen.getByRole('button', { name: '更多功能' }));

    const menu = screen.getByRole('menu');
    const items = [...menu.querySelectorAll('[role="menuitem"]')].map((node) =>
      node.textContent?.replace(/\s+/g, ' ').trim(),
    );
    expect(items).toHaveLength(4);
    expect(items[0]).toContain('备份与恢复');
    expect(items[1]).toContain('学科管理');
    expect(items[2]).toContain('导出勾选题');
    expect(items[3]).toContain('接收题目包');
  });

  it('点「学科管理」关闭菜单并导航到 /subjects', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={['/']}>
        <MoreMenu />
        <Routes>
          <Route path="/" element={<div>题库页占位</div>} />
          <Route path="/subjects" element={<div>学科管理页占位</div>} />
        </Routes>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    expect(screen.getByRole('menuitem', { name: /学科管理/ })).toBeInTheDocument();
    await user.click(screen.getByRole('menuitem', { name: /学科管理/ }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(await screen.findByText('学科管理页占位')).toBeInTheDocument();
    expect(screen.queryByText('题库页占位')).toBeNull();
  });

  it('关掉菜单后文件选择框仍然挂在 DOM 里（选完文件事件才不会丢）', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: /接收题目包/ }));

    expect(screen.queryByRole('menu')).toBeNull();
    expect(fileInput()).not.toBeNull();
  });

  it('选中文件后把互传包交给 store 合并，并提示新增数量', async () => {
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: /接收题目包/ }));

    const input = fileInput();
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
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: /导出勾选题/ }));

    expect(h.state.exportSelectedTransfer).not.toHaveBeenCalled();
    expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('先在题库列表里勾选'));
  });

  it('勾选后导出：调用 store 并在提示里说清道数', async () => {
    h.state.selectedQuestionIds = ['q1', 'q2'];
    h.state.exportSelectedTransfer.mockResolvedValue({
      filename: 'cuojian-transfer-20261211-2358.json',
      json: '{}',
      count: 2,
    });
    const user = userEvent.setup();
    renderMenu();

    await user.click(screen.getByRole('button', { name: '更多功能' }));
    await user.click(screen.getByRole('menuitem', { name: /导出勾选题/ }));

    await waitFor(() => expect(h.state.exportSelectedTransfer).toHaveBeenCalledTimes(1));
    await waitFor(() =>
      expect(window.alert).toHaveBeenCalledWith(expect.stringContaining('已导出 2 道题')),
    );
  });
});
