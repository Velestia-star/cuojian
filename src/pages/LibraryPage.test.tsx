import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { PracticeFilter } from '../app/practiceFilter';
import { emptySubjectGroups, type SubjectGroupsData } from '../app/subjectGroups';
import type { QuestionBundle, RoundState } from '../types';

/**
 * 页面测试只验「筛选控件 ↔ 开始按钮 ↔ 路由」这条线，不重复 store 的建轮逻辑
 * （那由 startPractice.test.ts 覆盖）。所以这里把 useAppStore 换成一个读固定
 * 假状态的 hook：状态在 beforeEach 里重置，每个用例互不影响。
 */
const h = vi.hoisted(() => {
  function bundleOf(
    id: string,
    subject: string | null,
    wrongCount = 0,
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
        wrongCount,
        stars: Math.min(5, wrongCount),
        lastResult: wrongCount > 0 ? 'wrong' : null,
        lastSeenAt: null,
        inQueue: true,
      },
    };
  }

  return {
    bundleOf,
    state: {
      questions: [] as QuestionBundle[],
      round: null as RoundState | null,
      sessionFinished: false,
      busy: false,
      subjectGroups: { version: 1, groups: [] } as SubjectGroupsData,
      startPractice: vi.fn<(filter?: PracticeFilter) => Promise<boolean>>(),
      archiveQuestion: vi.fn<(questionId: string) => Promise<void>>(),
      restoreQuestion: vi.fn<(questionId: string) => Promise<void>>(),
      selectedQuestionIds: [] as string[],
      toggleQuestionSelected: vi.fn<(questionId: string) => void>(),
      selectAllQuestions: vi.fn<() => void>(),
      clearQuestionSelection: vi.fn<() => void>(),
    },
  };
});

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { LibraryPage } from './LibraryPage';

function roundOf(): RoundState {
  return {
    sessionId: 's1',
    pending: ['q1'],
    served: 1,
    total: 2,
    correct: 1,
    startedAt: 1,
    pendingChoice: null,
    finishedAt: null,
  };
}

/** 同一个页面结构：rerender 时原样传回去，React 才会复用同一个 LibraryPage 实例、保住 filter state */
function pageElement() {
  return (
    <MemoryRouter initialEntries={['/']}>
      <Routes>
        <Route path="/" element={<LibraryPage />} />
        <Route path="/practice" element={<div>练习页占位</div>} />
      </Routes>
    </MemoryRouter>
  );
}

function renderLibrary() {
  return render(pageElement());
}

/** 自定义学科选择器：点开 combobox，在弹层的 listbox 里点具体学科（或「全部学科」）。 */
async function chooseSubject(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
): Promise<void> {
  await user.click(screen.getByRole('combobox', { name: /学科/ }));
  const listbox = screen.getByRole('listbox', { name: /学科/ });
  await user.click(within(listbox).getByRole('option', { name }));
}

async function chooseStars(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
): Promise<void> {
  await user.click(screen.getByRole('combobox', { name: /星数/ }));
  const listbox = screen.getByRole('listbox', { name: /星数/ });
  await user.click(within(listbox).getByRole('option', { name }));
}

beforeEach(() => {
  h.state.questions = [];
  h.state.round = null;
  h.state.sessionFinished = false;
  h.state.busy = false;
  h.state.subjectGroups = emptySubjectGroups();
  h.state.startPractice.mockReset();
  h.state.startPractice.mockResolvedValue(true);
  h.state.archiveQuestion.mockReset();
  h.state.archiveQuestion.mockResolvedValue(undefined);
  h.state.restoreQuestion.mockReset();
  h.state.restoreQuestion.mockResolvedValue(undefined);
  h.state.selectedQuestionIds = [];
  h.state.toggleQuestionSelected.mockReset();
  h.state.selectAllQuestions.mockReset();
  h.state.clearQuestionSelection.mockReset();
});

afterEach(cleanup);

describe('题库勾选（互传用）', () => {
  it('显示已勾选数量，点勾选框把题目 id 交给 toggle', async () => {
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', null)];
    const user = userEvent.setup();

    renderLibrary();
    expect(screen.getByText('已勾选 0 题')).toBeInTheDocument();

    await user.click(screen.getAllByRole('checkbox', { name: /勾选题/ })[0]);
    expect(h.state.toggleQuestionSelected).toHaveBeenCalledWith('q1');
  });

  it('全选与清除按钮分别调用 store 动作', async () => {
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', null)];
    const user = userEvent.setup();

    renderLibrary();
    await user.click(screen.getByRole('button', { name: '全选' }));
    expect(h.state.selectAllQuestions).toHaveBeenCalledTimes(1);

    const clear = screen.getByRole('button', { name: '清除' });
    expect(clear).toBeDisabled();
  });
});

describe('题库页出题筛选', () => {
  it('没有可恢复的一轮：显示「开始练习」，默认全池可用', () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0), h.bundleOf('q2', '英语', 2)];

    renderLibrary();

    expect(screen.getByRole('button', { name: '开始练习' })).toBeEnabled();
    expect(screen.queryByRole('button', { name: '继续练习' })).toBeNull();
    // 默认没有筛选，不显示命中数
    expect(screen.queryByText(/命中 \d+ 题/)).toBeNull();
  });

  it('只看错题筛到空池：提示「当前筛选下没有题」并禁用开始按钮', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0), h.bundleOf('q2', null, 0)];
    const user = userEvent.setup();

    renderLibrary();
    expect(screen.getByRole('button', { name: '开始练习' })).toBeEnabled();

    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));

    expect(screen.getByText('当前筛选下没有题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始练习' })).toBeDisabled();
    expect(h.state.startPractice).not.toHaveBeenCalled();
  });

  it('有错题时筛选后仍可开始：显示命中数，并把当前 filter 交给 startPractice', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0), h.bundleOf('q2', '数学', 3)];
    const user = userEvent.setup();

    renderLibrary();
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));

    expect(screen.getByText('命中 1 题')).toBeInTheDocument();
    const start = screen.getByRole('button', { name: '开始练习' });
    expect(start).toBeEnabled();

    await user.click(start);

    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: true,
      subject: null,
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('startPractice 返回 false（池子为空）：不跳转，留在题库页', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0)];
    h.state.startPractice.mockResolvedValue(false);
    const user = userEvent.setup();

    renderLibrary();
    await user.click(screen.getByRole('button', { name: '开始练习' }));

    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(screen.queryByText('练习页占位')).toBeNull();
    expect(screen.getByRole('button', { name: '开始练习' })).toBeInTheDocument();
  });

  it('有可恢复的一轮：继续练习直接进作答页，不受筛选影响、不重开一轮', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 1), h.bundleOf('q2', '英语', 0)];
    h.state.round = roundOf();
    const user = userEvent.setup();

    renderLibrary();
    const resume = screen.getByRole('button', { name: '继续练习' });
    // 有 round 时「开始练习」改叫「重新开一轮」，两个按钮并存
    expect(screen.getByRole('button', { name: '重新开一轮' })).toBeInTheDocument();

    // 先把学科切到「英语」：筛选把池子缩到 1 题，但继续练习不该被影响
    await chooseSubject(user, '英语');
    await user.click(resume);

    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
    expect(h.state.startPractice).not.toHaveBeenCalled();
  });

  it('有可恢复的一轮：「重新开一轮」用当前筛选开新轮', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 1), h.bundleOf('q2', '英语', 0)];
    h.state.round = roundOf();
    const user = userEvent.setup();

    renderLibrary();
    await chooseSubject(user, '英语');
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '重新开一轮' }));

    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: '英语',
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('学科选择器：顶部「全部学科」，去重、排除无学科与已划去题，按默认 sort 排序', async () => {
    h.state.questions = [
      h.bundleOf('q1', '英语', 0),
      h.bundleOf('q2', '数学', 0),
      h.bundleOf('q3', '英语', 0),
      h.bundleOf('q4', null, 0),
      h.bundleOf('q5', '', 0),
      h.bundleOf('q6', '化学', 0, 1),
    ];
    const user = userEvent.setup();

    renderLibrary();

    const trigger = screen.getByRole('combobox', { name: /学科/ });
    // 未打开时选项不在 DOM 里；打开后弹层挂在 body 上，不在筛选栏内部
    expect(screen.queryByRole('option')).toBeNull();
    await user.click(trigger);
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(document.body).toContainElement(listbox);
    expect(screen.getByRole('group', { name: '出题筛选' })).not.toContainElement(listbox);
    const options = within(listbox)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual(['全部学科', '数学', '英语']);
  });

  it('选中的学科被划空：选择器回落「全部学科」，命中与开始都用回落后的筛选', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0), h.bundleOf('q2', '英语', 0)];
    const user = userEvent.setup();

    const view = renderLibrary();
    await chooseSubject(user, '数学');
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();

    // 模拟「数学」最后一题被划去：直接换掉假状态的 questions 再重渲染。
    // 刻意不用 mock 的 archiveQuestion 改状态（它不碰 state），要覆盖的是「题库变了但 filter 没变」
    h.state.questions = [h.bundleOf('q1', '数学', 0, 1), h.bundleOf('q2', '英语', 0)];
    view.rerender(pageElement());

    // 学科选项里已没有「数学」：受控的自定义触发器回落到「全部学科」，不再有强调态
    const subjectTrigger = screen.getByRole('combobox', { name: /学科/ });
    expect(subjectTrigger).toHaveTextContent('全部学科');
    expect(subjectTrigger).toHaveAttribute('data-active', 'false');
    // 打开后选项里没有失效的「数学」，且「全部学科」是选中项
    await user.click(subjectTrigger);
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(within(listbox).queryByRole('option', { name: '数学' })).toBeNull();
    expect(within(listbox).getByRole('option', { name: '全部学科' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await user.keyboard('{Escape}');
    // 失效学科不再参与过滤：不再提示「当前筛选下没有题」，开始按钮可用
    expect(screen.queryByText('命中 1 题')).toBeNull();
    expect(screen.queryByText('当前筛选下没有题')).toBeNull();
    const start = screen.getByRole('button', { name: '开始练习' });
    expect(start).toBeEnabled();

    await user.click(start);
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    // 开轮拿到的也是回落后的筛选：失效学科不再参与入池
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: null,
    });
  });

  it('选学科后命中数与开始参数更新，触发器显示当前值并带强调态', async () => {
    h.state.questions = [
      h.bundleOf('q1', '数学', 0),
      h.bundleOf('q2', '英语', 2),
      h.bundleOf('q3', '英语', 0),
    ];
    const user = userEvent.setup();

    renderLibrary();
    await chooseSubject(user, '英语');

    const trigger = screen.getByRole('combobox', { name: /学科/ });
    expect(trigger).toHaveTextContent('英语');
    expect(trigger).toHaveAttribute('data-active', 'true');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('命中 2 题')).toBeInTheDocument();

    // 再打开：选中项 aria-selected=true 且有勾选图标
    await user.click(trigger);
    const selected = within(screen.getByRole('listbox', { name: /学科/ })).getByRole('option', {
      name: '英语',
    });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected.querySelector('svg')).not.toBeNull();
    await user.keyboard('{Escape}');

    await user.click(screen.getByRole('button', { name: '开始练习' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: '英语',
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('选星数后命中数与开始参数更新；选回「不限」恢复默认态', async () => {
    h.state.questions = [
      h.bundleOf('q1', '数学', 0),
      h.bundleOf('q2', '英语', 1),
      h.bundleOf('q3', '数学', 3),
      h.bundleOf('q4', '英语', 5),
    ];
    const user = userEvent.setup();

    renderLibrary();
    await chooseStars(user, '≥3 星');

    const starTrigger = screen.getByRole('combobox', { name: /星数/ });
    expect(starTrigger).toHaveTextContent('≥3 星');
    expect(starTrigger).toHaveAttribute('data-active', 'true');
    expect(screen.getByText('命中 2 题')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '开始练习' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: 3,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('星数选择器：选回「不限」→ minStars 为 null 且强调态取消', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 3)];
    const user = userEvent.setup();

    renderLibrary();
    await chooseStars(user, '≥1 星');
    expect(screen.getByRole('combobox', { name: /星数/ })).toHaveAttribute('data-active', 'true');

    await chooseStars(user, '不限');
    const starTrigger = screen.getByRole('combobox', { name: /星数/ });
    expect(starTrigger).toHaveTextContent('不限');
    expect(starTrigger).toHaveAttribute('data-active', 'false');
    expect(screen.queryByText(/命中 \d+ 题/)).toBeNull();

    await user.click(screen.getByRole('button', { name: '开始练习' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: null,
    });
  });

  it('学科选择器键盘操作：↓ 打开并移入搜索框，↓ 移动活动项，Enter 选择；Esc 关闭并回焦，点击外部关闭', async () => {
    h.state.questions = [h.bundleOf('q1', '数学', 0), h.bundleOf('q2', '英语', 0)];
    const user = userEvent.setup();

    renderLibrary();
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    expect(search).toHaveFocus();

    await user.keyboard('{ArrowDown}');
    const activeId = search.getAttribute('aria-activedescendant');
    expect(activeId).not.toBeNull();
    expect(document.getElementById(activeId as string)).toHaveTextContent('数学');

    await user.keyboard('{Enter}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('数学');
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();

    // Esc：关闭并把焦点还给触发器
    await user.click(trigger);
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    // 点击外部（document.body）关闭
    await user.click(trigger);
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('分组显示：传入分类后选项按组出现，未分组兜底，空分类与陈旧学科不显示', async () => {
    h.state.subjectGroups = {
      version: 1,
      groups: [
        { id: 'g-lang', name: '语言', subjects: ['英语', '陈旧学科'] },
        { id: 'g-empty', name: '空分类', subjects: ['不存在的学科'] },
      ],
    };
    h.state.questions = [
      h.bundleOf('q1', '英语', 0),
      h.bundleOf('q2', '数学', 0),
      h.bundleOf('q3', '物理', 0),
    ];
    const user = userEvent.setup();

    renderLibrary();
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const listbox = screen.getByRole('listbox', { name: /学科/ });

    const header = within(listbox).getByRole('button', { name: /语言/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(header.querySelector('span:nth-child(2)')).toHaveTextContent('1');
    expect(within(listbox).queryByRole('button', { name: /空分类/ })).toBeNull();
    expect(within(listbox).getByText('未分组')).toBeInTheDocument();
    expect(within(listbox).queryByRole('option', { name: '陈旧学科' })).toBeNull();

    const options = within(listbox)
      .getAllByRole('option')
      .map((option) => option.textContent);
    expect(options).toEqual(['全部学科', '英语', '数学', '物理']);
  });
});
