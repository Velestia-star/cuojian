import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { QuestionBundle, RoundState } from '../types';

/**
 * 练习页「答错不再自动跳题」的回归测试：
 * 以前答错后 900ms 的 setTimeout 会自动 nextQuestion，用户来不及看答案/解析；
 * 现在必须停在反馈面板上，只有点「下一题」才前进。
 */
const h = vi.hoisted(() => {
  function bundleOf(id: string, explanation: string | null): QuestionBundle {
    return {
      question: {
        id,
        kind: 'choice',
        stem: '题干：HTTP 404 表示什么？',
        explanation,
        subject: '网络',
        difficulty: 3,
        multi: false,
        shuffleLocked: false,
        blankStrict: false,
        ignoreCase: true,
        revision: 1,
        archivedAt: null,
        createdAt: 1,
        updatedAt: 1,
      },
      options: [
        { id: `${id}-o0`, questionId: id, ord: 0, text: '服务器错误', isCorrect: false, positional: false, deletedAt: null },
        { id: `${id}-o1`, questionId: id, ord: 1, text: '资源不存在', isCorrect: true, positional: false, deletedAt: null },
      ],
      blanks: [],
      card: { questionId: id, wrongCount: 1, stars: 1, lastResult: 'wrong', lastSeenAt: 1, inQueue: true },
    };
  }

  function roundOf(): RoundState {
    return {
      sessionId: 's1',
      pending: ['q1', 'q2', 'q3'],
      served: 1,
      total: 3,
      correct: 0,
      startedAt: 1,
      pendingChoice: null,
      finishedAt: null,
    };
  }

  return {
    bundleOf,
    roundOf,
    state: {
      round: null as RoundState | null,
      sessionFinished: false,
      viewQuestionId: 'q1' as string | null,
      viewNonce: 1,
      questions: [] as QuestionBundle[],
      feedback: null as { isCorrect: boolean; correctText: string; userText: string } | null,
      undo: null as { questionId: string; expiresAt: number } | null,
      renderedOptionIds: ['q1-o0', 'q1-o1'],
      blankInputs: [] as string[],
      nextQuestion: vi.fn<() => void>(),
      answerChoice: vi.fn<(ids: readonly string[]) => Promise<void>>(),
      answerBlank: vi.fn<(values: readonly string[]) => Promise<void>>(),
      chooseKeep: vi.fn<() => Promise<void>>(),
      chooseArchive: vi.fn<() => Promise<void>>(),
      undoArchive: vi.fn<() => Promise<void>>(),
      clearUndo: vi.fn<() => void>(),
      finishRound: vi.fn<() => Promise<void>>(),
    },
  };
});

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { PracticePage } from './PracticePage';

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/practice']}>
      <Routes>
        <Route path="/practice" element={<PracticePage />} />
        <Route path="/" element={<div>题库页占位</div>} />
        <Route path="/summary" element={<div>结算页占位</div>} />
      </Routes>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  h.state.round = h.roundOf();
  h.state.sessionFinished = false;
  h.state.viewQuestionId = 'q1';
  h.state.questions = [h.bundleOf('q1', '先算 2+2 得 4，再乘 3。'), h.bundleOf('q2', null), h.bundleOf('q3', null)];
  h.state.feedback = { isCorrect: false, correctText: 'B. 资源不存在', userText: 'A' };
  h.state.undo = null;
  h.state.nextQuestion.mockReset();
  h.state.answerChoice.mockReset();
  h.state.answerChoice.mockResolvedValue(undefined);
  h.state.answerBlank.mockReset();
  h.state.chooseKeep.mockReset();
  h.state.chooseArchive.mockReset();
  h.state.finishRound.mockReset();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('答错后的反馈面板', () => {
  it('答错后不会自动跳题：等 5 秒 nextQuestion 也不会被调用', () => {
    vi.useFakeTimers();
    renderPage();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(h.state.nextQuestion).not.toHaveBeenCalled();
    expect(screen.getByRole('status')).toHaveAttribute('data-state', 'wrong');
  });

  it('显示「下一题」按钮，点了才前进（且只调用一次）', async () => {
    const user = userEvent.setup();
    renderPage();

    const next = screen.getByRole('button', { name: '下一题' });
    expect(h.state.nextQuestion).not.toHaveBeenCalled();

    await user.click(next);

    expect(h.state.nextQuestion).toHaveBeenCalledTimes(1);
  });

  it('正确答案、你的作答、题目解析都显示在反馈里，还提示已排回队尾', () => {
    renderPage();

    expect(screen.getByText('B. 资源不存在')).toBeInTheDocument();
    // 「你的作答」那一行里是 A（选项列表里也有字母 A，所以按标签定位这一行）
    expect(screen.getByText('你的作答').closest('p')).toHaveTextContent('A');
    expect(screen.getByText('解析')).toBeInTheDocument();
    expect(screen.getByText('先算 2+2 得 4，再乘 3。')).toBeInTheDocument();
    expect(screen.getByText(/已排回队尾/)).toBeInTheDocument();
    // 旧文案 / 倒计时条不应该再出现
    expect(screen.queryByText('马上出下一题')).toBeNull();
  });

  it('答对时仍然是「保留 / 划去」二选一，没有「下一题」按钮', () => {
    h.state.feedback = { isCorrect: true, correctText: 'B. 资源不存在', userText: 'B' };
    renderPage();

    expect(screen.queryByRole('button', { name: '下一题' })).toBeNull();
    expect(screen.getByRole('button', { name: '保留在错题集' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '划去这题' })).toBeInTheDocument();
  });
});
