import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { SubjectGroupsData } from '../../app/subjectGroups';
import type { QuestionBundle } from '../../types';

const h = vi.hoisted(() => {
  function bundleOf(
    id: string,
    subject: string | null,
    archivedAt: number | null = null,
  ): QuestionBundle {
    return {
      question: {
        id,
        kind: 'blank',
        stem: `题干 ${id}`,
        explanation: null,
        subject,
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
      subjectGroups: { version: 1, groups: [] } as SubjectGroupsData,
      createSubjectGroup: vi.fn<(name: string) => Promise<void>>(),
      renameSubjectGroup: vi.fn<(groupId: string, name: string) => Promise<void>>(),
      deleteSubjectGroup: vi.fn<(groupId: string) => Promise<void>>(),
      assignSubjectToGroup: vi.fn<(subject: string, groupId: string | null) => Promise<void>>(),
      groupSubjectsByPrefix: vi.fn<
        () => Promise<{ addedGroups: number; assignedSubjects: number }>
      >(),
    },
  };
});

vi.mock('../../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { SubjectManagerPage } from './SubjectManagerPage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/subjects']}>
      <Routes>
        <Route path="/subjects" element={<SubjectManagerPage />} />
        <Route path="/" element={<div>题库占位</div>} />
        <Route path="/new" element={<div>录入占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

function setGroups(groups: SubjectGroupsData['groups']): void {
  h.state.subjectGroups = { version: 1, groups };
}

beforeEach(() => {
  h.state.questions = [];
  h.state.subjectGroups = { version: 1, groups: [] };
  h.state.createSubjectGroup.mockReset().mockResolvedValue(undefined);
  h.state.renameSubjectGroup.mockReset().mockResolvedValue(undefined);
  h.state.deleteSubjectGroup.mockReset().mockResolvedValue(undefined);
  h.state.assignSubjectToGroup.mockReset().mockResolvedValue(undefined);
  h.state.groupSubjectsByPrefix.mockReset().mockResolvedValue({ addedGroups: 0, assignedSubjects: 0 });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('原生界面 · 学科管理页', () => {
  it('标题、说明、返回题库入口、删除放心说明齐全；没有原生 select 与文件 input', () => {
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: '学科管理' })).toBeInTheDocument();
    expect(
      screen.getByText(/只改分类展示，不改题目原学科；题目仍按原学科筛选/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回题库' })).toHaveAttribute('href', '/');
    expect(
      screen.getByText(/删除分类只解除归组，不会删除题目，也不改题目原学科/),
    ).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });

  it('新建分类：按钮提交调用 createSubjectGroup，成功后清空输入', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByLabelText('新建父级分类');

    await user.type(input, '高数');
    await user.click(screen.getByRole('button', { name: '新建分类' }));

    expect(h.state.createSubjectGroup).toHaveBeenCalledTimes(1);
    expect(h.state.createSubjectGroup).toHaveBeenCalledWith('高数');
    await waitFor(() => expect(input).toHaveValue(''));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('新建分类：输入框里按 Enter 也能提交并清空', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByLabelText('新建父级分类');

    await user.type(input, '英语语法{Enter}');

    expect(h.state.createSubjectGroup).toHaveBeenCalledTimes(1);
    expect(h.state.createSubjectGroup).toHaveBeenCalledWith('英语语法');
    await waitFor(() => expect(input).toHaveValue(''));
  });

  it('新建失败（空名/重名）：store reject 文案以 role=alert 展示，输入保留、不崩溃', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByLabelText('新建父级分类');

    h.state.createSubjectGroup.mockRejectedValueOnce(new Error('分类名称不能为空'));
    await user.click(screen.getByRole('button', { name: '新建分类' }));
    expect(h.state.createSubjectGroup).toHaveBeenLastCalledWith('');
    expect(await screen.findByRole('alert')).toHaveTextContent('分类名称不能为空');
    expect(input).toHaveValue('');

    h.state.createSubjectGroup.mockRejectedValueOnce(new Error('已存在同名分类「数学」'));
    await user.type(input, '数学');
    await user.click(screen.getByRole('button', { name: '新建分类' }));
    expect(h.state.createSubjectGroup).toHaveBeenLastCalledWith('数学');
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent('已存在同名分类「数学」'),
    );
    expect(input).toHaveValue('数学');
    expect(screen.queryByRole('status')).toBeNull();
    // 页面仍在，没有崩溃
    expect(screen.getByRole('heading', { level: 1, name: '学科管理' })).toBeInTheDocument();
  });

  it('分类列表：显示名称与当前学科交集数（归档/陈旧成员不计）；无分类时给出引导', () => {
    h.state.questions = [
      h.bundleOf('q1', '数学'),
      h.bundleOf('q2', '物理'),
      h.bundleOf('q3', '数学', 1),
      h.bundleOf('q4', null),
    ];
    setGroups([
      { id: 'g-intro', name: '导论', subjects: ['数学', '已不存在的学科'] },
      { id: 'g-empty', name: '空分类', subjects: [] },
    ]);
    renderPage();

    const intro = screen.getByRole('group', { name: '分类 导论' });
    expect(within(intro).getByText('导论')).toBeInTheDocument();
    // 数学 1 个；陈旧学科不计入交集
    expect(within(intro).getByText('1 个学科')).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '分类 空分类' })).toHaveTextContent('0 个学科');
    expect(screen.queryByText('已不存在的学科')).toBeNull();
    // 学科行来自 subjectOptionsOf：物理存在且未分组
    expect(screen.getByText('物理')).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: /调整「物理」的分类，当前：未分组/ }),
    ).toHaveTextContent('未分组');
    // 已划去题的学科不出现
    expect(screen.getByText('数学')).toBeInTheDocument();

    cleanup();
    setGroups([]);
    renderPage();
    expect(screen.getByText(/还没有分类/)).toBeInTheDocument();
  });

  it('内联重命名：保存调用 renameSubjectGroup，成功后退出编辑；取消不调用 action', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学')];
    setGroups([{ id: 'g-intro', name: '导论', subjects: ['数学'] }]);
    renderPage();

    const region = screen.getByRole('group', { name: '分类 导论' });
    await user.click(within(region).getByRole('button', { name: '重命名分类 导论' }));
    const input = screen.getByRole('textbox', { name: '重命名分类 导论' });
    expect(input).toHaveValue('导论');

    await user.clear(input);
    await user.type(input, '数学基础');
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(h.state.renameSubjectGroup).toHaveBeenCalledTimes(1);
    expect(h.state.renameSubjectGroup).toHaveBeenCalledWith('g-intro', '数学基础');
    await waitFor(() =>
      expect(screen.queryByRole('textbox', { name: '重命名分类 导论' })).toBeNull(),
    );
    expect(screen.getByRole('button', { name: '重命名分类 导论' })).toBeInTheDocument();

    // 取消：退出编辑且不调用 action
    await user.click(screen.getByRole('button', { name: '重命名分类 导论' }));
    const again = screen.getByRole('textbox', { name: '重命名分类 导论' });
    await user.clear(again);
    await user.type(again, '改了又取消');
    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('textbox', { name: '重命名分类 导论' })).toBeNull();
    expect(h.state.renameSubjectGroup).toHaveBeenCalledTimes(1);
  });

  it('重命名失败：错误以 role=alert 展示，保持编辑态且输入不丢', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学')];
    setGroups([{ id: 'g-intro', name: '导论', subjects: ['数学'] }]);
    h.state.renameSubjectGroup.mockRejectedValueOnce(new Error('分类名称不能为空'));
    renderPage();

    await user.click(screen.getByRole('button', { name: '重命名分类 导论' }));
    const input = screen.getByRole('textbox', { name: '重命名分类 导论' });
    await user.clear(input);
    await user.click(screen.getByRole('button', { name: '保存' }));

    expect(h.state.renameSubjectGroup).toHaveBeenCalledWith('g-intro', '');
    expect(await screen.findByRole('alert')).toHaveTextContent('分类名称不能为空');
    expect(screen.getByRole('textbox', { name: '重命名分类 导论' })).toHaveValue('');
    expect(screen.getByRole('button', { name: '保存' })).toBeInTheDocument();
  });

  it('删除分类：直接调用 deleteSubjectGroup，不经原生 confirm/alert/prompt', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学')];
    setGroups([
      { id: 'g-intro', name: '导论', subjects: ['数学'] },
      { id: 'g-lang', name: '语言', subjects: [] },
    ]);
    const confirmSpy = vi.spyOn(window, 'confirm');
    const alertSpy = vi.spyOn(window, 'alert');
    const promptSpy = vi.spyOn(window, 'prompt');
    renderPage();

    await user.click(screen.getByRole('button', { name: '删除分类 导论' }));

    expect(h.state.deleteSubjectGroup).toHaveBeenCalledTimes(1);
    expect(h.state.deleteSubjectGroup).toHaveBeenCalledWith('g-intro');
    expect(confirmSpy).not.toHaveBeenCalled();
    expect(alertSpy).not.toHaveBeenCalled();
    expect(promptSpy).not.toHaveBeenCalled();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('学科分组选择器：归入 / 移出分别调用 assignSubjectToGroup(subject, groupId|null)，弹层 portal 到 body', async () => {
    const user = userEvent.setup();
    h.state.questions = [
      h.bundleOf('q1', '数学'),
      h.bundleOf('q2', '物理'),
      h.bundleOf('q3', '历史'),
    ];
    setGroups([
      { id: 'g-intro', name: '导论', subjects: ['数学'] },
      { id: 'g-lang', name: '语言', subjects: [] },
    ]);
    renderPage();

    expect(
      screen.getByRole('combobox', { name: /调整「数学」的分类，当前：导论/ }),
    ).toHaveTextContent('导论');
    expect(
      screen.getByRole('combobox', { name: /调整「历史」的分类，当前：未分组/ }),
    ).toHaveTextContent('未分组');

    // 数学：当前在导论 → 选择语言（移动）
    await user.click(screen.getByRole('combobox', { name: /调整「数学」/ }));
    let listbox = screen.getByRole('listbox', { name: '选择「数学」的分类' });
    expect(document.body.contains(listbox)).toBe(true);
    expect(listbox.closest('.classicRoot')).not.toBeNull();
    expect(screen.getByRole('region', { name: '题目学科' }).contains(listbox)).toBe(false);
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '未分组（移出分类）',
      '导论',
      '语言',
    ]);
    expect(within(listbox).getByRole('option', { name: '导论' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(listbox).getByRole('option', { name: '语言' })).toHaveAttribute(
      'aria-selected',
      'false',
    );
    await user.click(within(listbox).getByRole('option', { name: '语言' }));
    expect(h.state.assignSubjectToGroup).toHaveBeenLastCalledWith('数学', 'g-lang');
    expect(screen.queryByRole('listbox')).toBeNull();

    // 数学：移出分类 → null
    await user.click(screen.getByRole('combobox', { name: /调整「数学」/ }));
    listbox = screen.getByRole('listbox', { name: '选择「数学」的分类' });
    await user.click(within(listbox).getByRole('option', { name: '未分组（移出分类）' }));
    expect(h.state.assignSubjectToGroup).toHaveBeenLastCalledWith('数学', null);
    expect(screen.queryByRole('listbox')).toBeNull();

    // 历史（当前未分组）→ 归入导论
    await user.click(screen.getByRole('combobox', { name: /调整「历史」/ }));
    listbox = screen.getByRole('listbox', { name: '选择「历史」的分类' });
    expect(within(listbox).getByRole('option', { name: '未分组（移出分类）' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(within(listbox).getByRole('option', { name: '导论' }));
    expect(h.state.assignSubjectToGroup).toHaveBeenLastCalledWith('历史', 'g-intro');
    expect(screen.queryByRole('listbox')).toBeNull();
    // 物理仍在未分组，没有原生 select
    expect(
      screen.getByRole('combobox', { name: /调整「物理」的分类，当前：未分组/ }),
    ).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();
  });

  it('学科分组选择器：键盘打开/移动/Space 选中、Esc 回焦点、外部点击关闭；失败用 role=alert', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '历史')];
    setGroups([
      { id: 'g-intro', name: '导论', subjects: [] },
      { id: 'g-lang', name: '语言', subjects: [] },
    ]);
    h.state.assignSubjectToGroup.mockRejectedValueOnce(new Error('分类不存在'));
    renderPage();

    const trigger = screen.getByRole('combobox', { name: /调整「历史」/ });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    let listbox = screen.getByRole('listbox', { name: '选择「历史」的分类' });
    expect(listbox).toHaveFocus();
    const active = () => document.getElementById(listbox.getAttribute('aria-activedescendant') ?? '');
    expect(active()).toHaveTextContent('未分组（移出分类）');
    await user.keyboard('{ArrowDown}');
    expect(active()).toHaveTextContent('导论');
    await user.keyboard(' ');
    expect(h.state.assignSubjectToGroup).toHaveBeenLastCalledWith('历史', 'g-intro');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('分类不存在'));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    // Esc 关闭并把焦点还给触发器
    await user.click(trigger);
    listbox = screen.getByRole('listbox', { name: '选择「历史」的分类' });
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    // 外部点击关闭
    await user.click(trigger);
    expect(screen.getByRole('listbox', { name: '选择「历史」的分类' })).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('按「·」前缀分组：成功显示 role=status 统计（0/0 也显示），失败显示 role=alert', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '导论·数学'), h.bundleOf('q2', '导论·物理')];
    h.state.groupSubjectsByPrefix.mockResolvedValueOnce({ addedGroups: 1, assignedSubjects: 2 });
    renderPage();
    const button = screen.getByRole('button', { name: '按「·」前缀分组' });

    await user.click(button);
    expect(h.state.groupSubjectsByPrefix).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole('status')).toHaveTextContent('新增 1 个分类，归组 2 个学科');

    h.state.groupSubjectsByPrefix.mockResolvedValueOnce({ addedGroups: 0, assignedSubjects: 0 });
    await user.click(button);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('新增 0 个分类，归组 0 个学科'),
    );
    expect(screen.queryByRole('alert')).toBeNull();

    h.state.groupSubjectsByPrefix.mockRejectedValueOnce(new Error('写库失败'));
    await user.click(button);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('写库失败'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('空题库：显示「题库里还没有学科」空态，不崩溃；已有分类与新建分类仍可用', async () => {
    const user = userEvent.setup();
    h.state.questions = [];
    setGroups([{ id: 'g-intro', name: '导论', subjects: [] }]);
    renderPage();

    expect(screen.getByText('题库里还没有学科')).toBeInTheDocument();
    expect(screen.getByText(/先录入带学科的题目/)).toBeInTheDocument();
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(screen.getByRole('group', { name: '分类 导论' })).toHaveTextContent('0 个学科');

    await user.type(screen.getByLabelText('新建父级分类'), '新分类');
    await user.click(screen.getByRole('button', { name: '新建分类' }));
    expect(h.state.createSubjectGroup).toHaveBeenCalledWith('新分类');

    // 空题库 + 无分类：仍给引导文案
    cleanup();
    h.state.subjectGroups = { version: 1, groups: [] };
    renderPage();
    expect(screen.getByText('题库里还没有学科')).toBeInTheDocument();
    expect(screen.getByText(/还没有分类/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '按「·」前缀分组' })).toBeInTheDocument();
  });
});
