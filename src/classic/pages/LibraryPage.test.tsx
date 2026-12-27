import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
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

async function openSubjectDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /学科/ }));
  return screen.getByRole('dialog', { name: '选择学科' });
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

describe('原生界面 · 题库页与学科分组多选筛选', () => {
  it('从 store 读取 subjectGroups 按分类展示；多选/取消小类后命中数与开始参数同步', async () => {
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
    const dialog = await openSubjectDialog(user);
    expect(screen.getByRole('button', { name: '折叠分类 导论' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: '折叠分类 语言' })).toHaveTextContent('1');
    expect(within(dialog).getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
      '全部学科',
      '勾选分类 导论',
      '勾选学科 数学',
      '勾选学科 物理',
      '勾选分类 语言',
      '勾选学科 英语',
    ]);

    // 默认全部学科；取消导论（数学+物理）→ 只剩英语，弹层保持打开
    await user.click(screen.getByRole('checkbox', { name: '勾选分类 导论' }));
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('英语');
    // 再单独勾选数学 → 数学+英语；取消数学 → 回到英语
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(screen.getByText('命中 2 题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('已选 2 个学科');
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('英语');
    await user.click(screen.getByRole('button', { name: '完成' }));

    // 只看错题与学科都生效：英语里有一道错题 → 命中 1，取消只看错题后仍正常
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));

    await user.click(screen.getByRole('button', { name: '开始练习' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subjects: ['英语'],
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });

  it('只看错题筛到空池时提示并禁用开始', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语', 2)];
    render(pageElement());
    const dialog = await openSubjectDialog(user);
    // 默认全选；取消英语 → 只勾选数学（数学没有错题）
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(dialog).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('数学');
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    expect(screen.getByText('当前筛选下没有题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始练习' })).toBeDisabled();
  });

  it('选中的学科被划空：回落「全部学科」，命中与开始都用回落后的筛选', async () => {
    const user = userEvent.setup();
    h.state.questions = [h.bundleOf('q1', '数学'), h.bundleOf('q2', '英语')];
    h.state.subjectGroups = {
      version: 1,
      groups: [{ id: 'g-intro', name: '导论', subjects: ['数学'] }],
    };
    const view = render(pageElement());

    const trigger = screen.getByRole('button', { name: /学科/ });
    await openSubjectDialog(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(screen.getByText('命中 1 题')).toBeInTheDocument();
    expect(trigger).toHaveTextContent('数学');

    // 「数学」最后一题被划去：题库变了但 filter 仍是「数学」
    h.state.questions = [h.bundleOf('q1', '数学', 0, 1), h.bundleOf('q2', '英语')];
    view.rerender(pageElement());

    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('全部学科');
    expect(screen.queryByText('命中 1 题')).toBeNull();
    expect(screen.queryByText('当前筛选下没有题')).toBeNull();
    const start = screen.getByRole('button', { name: '开始练习' });
    expect(start).toBeEnabled();

    await user.click(start);
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subjects: [],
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

    await openSubjectDialog(user);
    expect(screen.getByRole('button', { name: '折叠分类 旧分类' })).toBeInTheDocument();
    await user.keyboard('{Escape}');

    // 模拟在学科管理页改名/重新归组后 store 更新
    h.state.subjectGroups = {
      version: 1,
      groups: [{ id: 'g-new', name: '新分类', subjects: ['数学', '英语'] }],
    };
    view.rerender(pageElement());

    const dialog = await openSubjectDialog(user);
    expect(screen.queryByRole('button', { name: /旧分类/ })).toBeNull();
    expect(screen.getByRole('button', { name: '折叠分类 新分类' })).toHaveTextContent('2');
    expect(within(dialog).getAllByRole('checkbox').map((box) => box.getAttribute('aria-label'))).toEqual([
      '全部学科',
      '勾选分类 新分类',
      '勾选学科 数学',
      '勾选学科 英语',
    ]);
  });

  it('有可恢复的一轮：「重新开一轮」使用多选学科集合，继续保留多选状态', async () => {
    const user = userEvent.setup();
    h.state.questions = [
      h.bundleOf('q1', '数学'),
      h.bundleOf('q2', '英语', 2),
      h.bundleOf('q3', '物理'),
    ];
    h.state.round = {
      sessionId: 's1',
      pending: ['q1'],
      served: 0,
      total: 1,
      correct: 0,
      startedAt: 1,
      pendingChoice: null,
      finishedAt: null,
    };
    render(pageElement());
    // 默认全部学科；取消物理 → 数学+英语
    await openSubjectDialog(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 物理' }));
    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('已选 2 个学科');
    expect(screen.getByText('命中 2 题')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '继续练习' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '重新开一轮' }));
    await waitFor(() => expect(h.state.startPractice).toHaveBeenCalledTimes(1));
    expect(h.state.startPractice).toHaveBeenCalledWith({
      onlyWrong: false,
      subjects: ['数学', '英语'],
      minStars: null,
    });
    expect(await screen.findByText('练习页占位')).toBeInTheDocument();
  });
});
