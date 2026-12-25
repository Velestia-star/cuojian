import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { SubjectGroupsData } from '../app/subjectGroups';
import type { QuestionBundle } from '../types';

/**
 * 页面只验「学科管理 UI ↔ store action」这条线：分组读写与校验在 store / 纯函数里
 * （由 storeSubjectGroups.test.ts / subjectGroups.test.ts 覆盖），这里把 useAppStore
 * 换成固定假状态 + vi.fn actions。
 */
const h = vi.hoisted(() => {
  function bundleOf(
    id: string,
    subject: string | null,
    archivedAt: number | null = null,
  ): QuestionBundle {
    return {
      question: {
        id,
        kind: 'choice',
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

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { SubjectManagerPage } from './SubjectManagerPage';

function groupsOf(
  ...groups: { id: string; name: string; subjects: string[] }[]
): SubjectGroupsData {
  return { version: 1, groups };
}

function pageElement() {
  return (
    <MemoryRouter initialEntries={['/subjects']}>
      <Routes>
        <Route path="/subjects" element={<SubjectManagerPage />} />
        <Route path="/" element={<div>题库页占位</div>} />
      </Routes>
    </MemoryRouter>
  );
}

function renderPage() {
  return render(pageElement());
}

beforeEach(() => {
  h.state.questions = [];
  h.state.subjectGroups = { version: 1, groups: [] };
  h.state.createSubjectGroup.mockReset();
  h.state.createSubjectGroup.mockResolvedValue(undefined);
  h.state.renameSubjectGroup.mockReset();
  h.state.renameSubjectGroup.mockResolvedValue(undefined);
  h.state.deleteSubjectGroup.mockReset();
  h.state.deleteSubjectGroup.mockResolvedValue(undefined);
  h.state.assignSubjectToGroup.mockReset();
  h.state.assignSubjectToGroup.mockResolvedValue(undefined);
  h.state.groupSubjectsByPrefix.mockReset();
  h.state.groupSubjectsByPrefix.mockResolvedValue({ addedGroups: 0, assignedSubjects: 0 });
});

afterEach(cleanup);

describe('学科管理页：标题、说明与返回', () => {
  it('显示 h1「学科管理」与两段说明，返回题库链接回到 /；页面没有原生 select', async () => {
    h.state.questions = [h.bundleOf('q1', '数学')];
    const user = userEvent.setup();
    renderPage();

    expect(screen.getByRole('heading', { level: 1, name: '学科管理' })).toBeInTheDocument();
    expect(
      screen.getByText('只改分类展示，不改题目原学科；题目仍按原学科筛选'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('删除分类只解除归组，不会删除题目，也不改题目原学科'),
    ).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();

    const back = screen.getByRole('link', { name: '返回题库' });
    expect(back).toHaveAttribute('href', '/');
    await user.click(back);
    expect(await screen.findByText('题库页占位')).toBeInTheDocument();
  });
});

describe('学科管理页：新建父级分类', () => {
  it('按钮提交与回车提交都调用 createSubjectGroup（去首尾空白），成功后清空输入并显示状态', async () => {
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByRole('textbox', { name: '新建父级分类' });
    const button = screen.getByRole('button', { name: '新建分类' });

    await user.type(input, '导论');
    await user.click(button);
    await waitFor(() => expect(h.state.createSubjectGroup).toHaveBeenCalledWith('导论'));
    expect(input).toHaveValue('');
    expect(await screen.findByRole('status')).toHaveTextContent('已新建分类「导论」');

    await user.type(input, '代数');
    await user.type(input, '{Enter}');
    await waitFor(() => expect(h.state.createSubjectGroup).toHaveBeenCalledWith('代数'));
    expect(h.state.createSubjectGroup).toHaveBeenCalledTimes(2);
    expect(input).toHaveValue('');
  });

  it('空名与重名：显示 role=alert 且不调用 store，输入保留，页面不崩溃', async () => {
    h.state.subjectGroups = groupsOf({ id: 'g1', name: '导论', subjects: [] });
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByRole('textbox', { name: '新建父级分类' });
    const button = screen.getByRole('button', { name: '新建分类' });

    await user.type(input, '   ');
    await user.click(button);
    expect(screen.getByRole('alert')).toHaveTextContent('分类名称不能为空');
    expect(h.state.createSubjectGroup).not.toHaveBeenCalled();
    expect(input).toHaveValue('   ');

    await user.clear(input);
    await user.type(input, '导论');
    await user.click(button);
    expect(screen.getByRole('alert')).toHaveTextContent('已存在同名分类「导论」');
    expect(h.state.createSubjectGroup).not.toHaveBeenCalled();
    expect(input).toHaveValue('导论');
    expect(screen.getByRole('group', { name: '分类 导论' })).toBeInTheDocument();
  });

  it('store reject（写库失败）：显示 role=alert 的原始错误信息，保留输入，不崩溃', async () => {
    h.state.createSubjectGroup.mockRejectedValueOnce(new Error('写库失败'));
    const user = userEvent.setup();
    renderPage();
    const input = screen.getByRole('textbox', { name: '新建父级分类' });
    await user.type(input, '分析');
    await user.click(screen.getByRole('button', { name: '新建分类' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('写库失败');
    expect(input).toHaveValue('分析');
    expect(screen.queryByRole('status')).toBeNull();
    expect(h.state.createSubjectGroup).toHaveBeenCalledWith('分析');
    expect(screen.getByRole('heading', { level: 1, name: '学科管理' })).toBeInTheDocument();
  });
});

describe('学科管理页：重命名与删除分类', () => {
  it('内联重命名：空名/重名错误可见且不退出编辑；保存成功才退出；取消不写库', async () => {
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语')];
    h.state.subjectGroups = groupsOf(
      { id: 'g1', name: '导论', subjects: ['数学'] },
      { id: 'g2', name: '语言', subjects: ['英语'] },
    );
    const user = userEvent.setup();
    renderPage();
    const region = screen.getByRole('region', { name: '分类 导论' });

    await user.click(within(region).getByRole('button', { name: '重命名分类 导论' }));
    const input = screen.getByRole('textbox', { name: '重命名分类 导论' });
    expect(input).toHaveValue('导论');

    await user.clear(input);
    await user.click(within(region).getByRole('button', { name: '保存' }));
    expect(screen.getByRole('alert')).toHaveTextContent('分类名称不能为空');
    expect(h.state.renameSubjectGroup).not.toHaveBeenCalled();
    expect(screen.getByRole('textbox', { name: '重命名分类 导论' })).toHaveValue('');

    await user.type(input, '语言');
    await user.click(within(region).getByRole('button', { name: '保存' }));
    expect(screen.getByRole('alert')).toHaveTextContent('已存在同名分类「语言」');
    expect(h.state.renameSubjectGroup).not.toHaveBeenCalled();
    expect(input).toHaveValue('语言');

    await user.clear(input);
    await user.type(input, '数学一');
    await user.click(within(region).getByRole('button', { name: '保存' }));
    await waitFor(() => expect(h.state.renameSubjectGroup).toHaveBeenCalledWith('g1', '数学一'));
    expect(await screen.findByRole('status')).toHaveTextContent('已把分类重命名为「数学一」');
    // 成功后退出编辑，回到普通操作按钮（mock 不写回 state，所以名称仍是 store 里的原值）
    expect(screen.queryByRole('textbox', { name: '重命名分类 导论' })).toBeNull();
    expect(within(region).getByRole('button', { name: '重命名分类 导论' })).toBeInTheDocument();

    // 取消：不调用 store
    await user.click(within(region).getByRole('button', { name: '重命名分类 导论' }));
    const again = screen.getByRole('textbox', { name: '重命名分类 导论' });
    await user.clear(again);
    await user.type(again, '不要保存');
    await user.click(within(region).getByRole('button', { name: '取消' }));
    expect(screen.queryByRole('textbox', { name: '重命名分类 导论' })).toBeNull();
    expect(h.state.renameSubjectGroup).toHaveBeenCalledTimes(1);
  });

  it('重命名：输入框里 Enter 保存、Esc 取消；store reject 时显示错误并留在编辑态', async () => {
    h.state.subjectGroups = groupsOf({ id: 'g1', name: '导论', subjects: [] });
    h.state.renameSubjectGroup.mockRejectedValueOnce(new Error('写库失败'));
    const user = userEvent.setup();
    renderPage();
    const region = screen.getByRole('region', { name: '分类 导论' });

    await user.click(within(region).getByRole('button', { name: '重命名分类 导论' }));
    const input = screen.getByRole('textbox', { name: '重命名分类 导论' });
    await user.clear(input);
    await user.type(input, '数学一{Enter}');
    await waitFor(() => expect(h.state.renameSubjectGroup).toHaveBeenCalledWith('g1', '数学一'));
    expect(await screen.findByRole('alert')).toHaveTextContent('写库失败');
    expect(screen.getByRole('textbox', { name: '重命名分类 导论' })).toHaveValue('数学一');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('textbox', { name: '重命名分类 导论' })).toBeNull();
    expect(h.state.renameSubjectGroup).toHaveBeenCalledTimes(1);
  });

  it('删除分类：调用 deleteSubjectGroup 并显示状态；失败显示 role=alert 且分类仍在', async () => {
    h.state.questions = [h.bundleOf('q1', '数学')];
    h.state.subjectGroups = groupsOf({ id: 'g1', name: '导论', subjects: ['数学'] });
    const user = userEvent.setup();
    renderPage();

    expect(
      screen.getByText('删除分类只解除归组，不会删除题目，也不改题目原学科'),
    ).toBeInTheDocument();
    const region = screen.getByRole('region', { name: '分类 导论' });
    // 数量是 group.subjects 与 subjectOptionsOf 的交集
    expect(within(region).getByText('1 个学科')).toBeInTheDocument();

    await user.click(within(region).getByRole('button', { name: '删除分类 导论' }));
    await waitFor(() => expect(h.state.deleteSubjectGroup).toHaveBeenCalledWith('g1'));
    expect(await screen.findByRole('status')).toHaveTextContent('已删除分类「导论」');

    h.state.deleteSubjectGroup.mockRejectedValueOnce(new Error('写库失败'));
    await user.click(within(region).getByRole('button', { name: '删除分类 导论' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('写库失败');
    expect(within(region).getByRole('heading', { name: '导论' })).toBeInTheDocument();
    expect(h.state.deleteSubjectGroup).toHaveBeenCalledTimes(2);
  });
});

describe('学科管理页：学科归入分组（自定义选择器）', () => {
  it('归入分类 / 移到另一分类 / 移出到未分组：通过 listbox 弹层调用 assignSubjectToGroup，支持 Esc 与点击外部关闭', async () => {
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语')];
    h.state.subjectGroups = groupsOf(
      { id: 'g1', name: '导论', subjects: ['英语'] },
      { id: 'g2', name: '语言', subjects: [] },
    );
    const user = userEvent.setup();
    renderPage();

    // 不用原生 select / 原生单选列表
    expect(document.querySelector('select')).toBeNull();
    expect(screen.queryAllByRole('radio')).toHaveLength(0);

    const mathPicker = screen.getByRole('combobox', { name: /归入分组：数学/ });
    expect(mathPicker).toHaveTextContent('未分组');
    expect(mathPicker).toHaveAttribute('data-active', 'false');
    await user.click(mathPicker);
    const listbox = screen.getByRole('listbox', { name: /归入分组：数学/ });
    expect(document.body).toContainElement(listbox);
    expect(
      within(listbox)
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['未分组（移出分类）', '导论', '语言']);
    const ungroupedOption = within(listbox).getByRole('option', { name: '未分组（移出分类）' });
    expect(ungroupedOption).toHaveAttribute('aria-selected', 'true');
    expect(ungroupedOption.querySelector('svg')).not.toBeNull();
    await user.click(within(listbox).getByRole('option', { name: '导论' }));
    await waitFor(() => expect(h.state.assignSubjectToGroup).toHaveBeenCalledWith('数学', 'g1'));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(mathPicker).toHaveFocus();

    // 英语：从「导论」移到空分类「语言」
    const englishPicker = screen.getByRole('combobox', { name: /归入分组：英语/ });
    expect(englishPicker).toHaveTextContent('导论');
    expect(englishPicker).toHaveAttribute('data-active', 'true');
    await user.click(englishPicker);
    let englishList = screen.getByRole('listbox', { name: /归入分组：英语/ });
    expect(within(englishList).getByRole('option', { name: '导论' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.click(within(englishList).getByRole('option', { name: '语言' }));
    await waitFor(() => expect(h.state.assignSubjectToGroup).toHaveBeenCalledWith('英语', 'g2'));

    // 再移出到未分组（null）
    await user.click(englishPicker);
    englishList = screen.getByRole('listbox', { name: /归入分组：英语/ });
    await user.click(within(englishList).getByRole('option', { name: '未分组（移出分类）' }));
    await waitFor(() => expect(h.state.assignSubjectToGroup).toHaveBeenCalledWith('英语', null));
    expect(h.state.assignSubjectToGroup).toHaveBeenCalledTimes(3);

    // Esc 关闭并把焦点还给触发器
    await user.click(mathPicker);
    const mathList = screen.getByRole('listbox', { name: /归入分组：数学/ });
    expect(mathList).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(mathPicker).toHaveFocus();

    // 点击外部关闭
    await user.click(mathPicker);
    expect(screen.getByRole('listbox', { name: /归入分组：数学/ })).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();

    // store reject：显示 role=alert，弹层已关闭，不崩溃
    h.state.assignSubjectToGroup.mockRejectedValueOnce(new Error('写库失败'));
    await user.click(mathPicker);
    await user.click(
      within(screen.getByRole('listbox', { name: /归入分组：数学/ })).getByRole('option', {
        name: '语言',
      }),
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('写库失败');
    expect(screen.queryByRole('listbox')).toBeNull();
  });
});

describe('学科管理页：按「·」前缀自动分组', () => {
  it('按钮调用 groupSubjectsByPrefix，role=status 展示结果数（含 0/0）；失败显示 role=alert', async () => {
    h.state.questions = [h.bundleOf('q1', '数学一·高数')];
    h.state.groupSubjectsByPrefix
      .mockResolvedValueOnce({ addedGroups: 2, assignedSubjects: 3 })
      .mockResolvedValueOnce({ addedGroups: 0, assignedSubjects: 0 })
      .mockRejectedValueOnce(new Error('写库失败'));
    const user = userEvent.setup();
    renderPage();
    const button = screen.getByRole('button', { name: '按「·」前缀分组' });

    await user.click(button);
    expect(await screen.findByRole('status')).toHaveTextContent('新增 2 个分类，归组 3 个学科');

    await user.click(button);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent('新增 0 个分类，归组 0 个学科'),
    );
    expect(screen.getByRole('status')).toHaveTextContent('没有可自动分组的学科');

    await user.click(button);
    expect(await screen.findByRole('alert')).toHaveTextContent('写库失败');
    expect(screen.queryByRole('status')).toBeNull();
    expect(h.state.groupSubjectsByPrefix).toHaveBeenCalledTimes(3);
  });
});

describe('学科管理页：空态与无分类引导', () => {
  it('题库里没有学科：显示空态与无分类引导；已有分类仍展示/可删除（数量按当前学科交集为 0）', async () => {
    h.state.questions = [];
    const user = userEvent.setup();
    const view = renderPage();

    expect(screen.getByText('题库里还没有学科')).toBeInTheDocument();
    expect(screen.getByText('先录入带学科的题目')).toBeInTheDocument();
    expect(screen.getByText(/还没有父级分类/)).toBeInTheDocument();
    expect(screen.queryByRole('combobox', { name: /归入分组/ })).toBeNull();

    // 空题库但 store 里已有分类（含一个陈旧成员）：分类照常展示、可删除
    h.state.subjectGroups = groupsOf({ id: 'g1', name: '导论', subjects: ['数学'] });
    view.rerender(pageElement());

    expect(screen.getByText('题库里还没有学科')).toBeInTheDocument();
    expect(screen.queryByText(/还没有父级分类/)).toBeNull();
    const region = screen.getByRole('region', { name: '分类 导论' });
    expect(within(region).getByText('0 个学科')).toBeInTheDocument();
    await user.click(within(region).getByRole('button', { name: '删除分类 导论' }));
    await waitFor(() => expect(h.state.deleteSubjectGroup).toHaveBeenCalledWith('g1'));
    // 仍无学科可选，空态还在
    expect(screen.getByText('先录入带学科的题目')).toBeInTheDocument();
  });
});
