import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { PracticeFilter } from '../../app/practiceFilter';
import type { SubjectGroupsData } from '../../app/subjectGroups';
import type { QuestionBundle, RoundState } from '../../types';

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
    },
  };
});

vi.mock('../../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { LibraryPage } from './LibraryPage';

/** 每次 rerender 用同一结构，React 才会复用 LibraryPage 实例、保住筛选 state */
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

beforeEach(() => {
  h.state.questions = [];
  h.state.round = null;
  h.state.sessionFinished = false;
  h.state.busy = false;
  h.state.subjectGroups = { version: 1, groups: [] };
  h.state.startPractice.mockReset().mockResolvedValue(true);
  h.state.archiveQuestion.mockReset().mockResolvedValue(undefined);
  h.state.restoreQuestion.mockReset().mockResolvedValue(undefined);
});

afterEach(cleanup);

describe('原生界面 · 题库页与学科分组筛选', () => {
  it('从 store 读取 subjectGroups 传给筛选栏：按分类展示，选中后命中数与开始参数同步', async () => {
    const user = userEvent.setup();
    h.state.questions = [
      h.bundleOf('q1', '数学'),
      h.bundleOf('q2', '英语', 2),
      h.bundleOf('q3', '物理'),
    ];
    h.state.subjectGroups = {
      version: 1,
      groups: [
        { id: 'g-intro', name: '导论', subjects: ['数学', '物理'] },
        { id: 'g-lang', name: '语言', subjects: ['英语'] },
      ],
    };
    render(pageElement());

    expect(screen.queryByText(/命中 \d+ 题/)).toBeNull();
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.getByRole('button', { name: '折叠分类 导论' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: '折叠分类 语言' })).toHaveTextContent('1');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '物理',
      '英语',
    ]);

    await user.click(screen.getByRole('option', { name: '数学' }));
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();

    // 只看错题与学科都生效：数学里没有错题 → 空池提示并禁用开始
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    expect(screen.getByText('当前筛选下没有题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始练习' })).toBeDisabled();

    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    await user.click(screen.getByRole('button', { name: '开始练习' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: '数学',
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('选中的学科被划空：回落「全部学科」，命中与开始都用回落后的筛选', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语')];
    h.state.subjectGroups = {
      version: 1,
      groups: [{ id: 'g-intro', name: '导论', subjects: ['数学'] }],
    };
    const view = render(pageElement());

    const trigger = screen.getByRole('combobox', { name: /学科/ });
    await user.click(trigger);
    await user.click(screen.getByRole('option', { name: '数学' }));
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();
    expect(trigger).toHaveTextContent('数学');

    // 「数学」最后一题被划去：题库变了但 filter 仍是「数学」
    h.state.questions = [h.bundleOf('q1', '数学', 0, 1), h.bundleOf('q2', '英语')];
    view.rerender(pageElement());

    expect(screen.getByRole('combobox', { name: /学科/ })).toHaveTextContent('全部学科');
    expect(screen.queryByText('命中 1 题')).toBeNull();
    expect(screen.queryByText('当前筛选下没有题')).toBeNull();
    const start = screen.getByRole('button', { name: '开始练习' });
    expect(start).toBeEnabled();

    await user.click(start);
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: null,
    });
  });

  it('store 里的分组变化后重新渲染：筛选选择器立即按新分组展示', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语')];
    h.state.subjectGroups = {
      version: 1,
      groups: [{ id: 'g-old', name: '旧分类', subjects: ['数学'] }],
    };
    const view = render(pageElement());

    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.getByRole('button', { name: '折叠分类 旧分类' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // 模拟在学科管理页改名/重新归组后 store 更新
    h.state.subjectGroups = {
      version: 1,
      groups: [{ id: 'g-new', name: '新分类', subjects: ['数学', '英语'] }],
    };
    view.rerender(pageElement());

    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.queryByRole('button', { name: /旧分类/ })).toBeNull();
    expect(screen.getByRole('button', { name: '折叠分类 新分类' })).toHaveTextContent('2');
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '英语',
    ]);
  });
});
