import { describe, expect, it } from 'vitest';
import type { RoundState } from '../types';
import { progressLabel } from './progressLabel';

const T0 = 1_700_000_000_000;

function roundOf(patch: Partial<RoundState>): RoundState {
  return {
    sessionId: 'session-1',
    pending: ['q1', 'q2', 'q3'],
    served: 0,
    total: 3,
    correct: 0,
    startedAt: T0,
    pendingChoice: null,
    finishedAt: null,
    mastery: {},
    timing: null,
    ...patch,
  };
}

describe('progressLabel 进度口径', () => {
  it('没有待选择时：剩余 = 队列剩余', () => {
    expect(progressLabel(roundOf({ served: 2, pending: ['q3'] }))).toBe('已做 2 · 剩余 1');
  });

  it('正在等二选一的那道也要算进剩余（否则答对后进度会倒退）', () => {
    // 队列 2 道 + 待选择 1 道 = 3；漏掉 pendingChoice 会算成 2，答完这题剩余就会回落
    expect(
      progressLabel(
        roundOf({
          served: 2,
          pending: ['q3', 'q4'],
          pendingChoice: { questionId: 'q2', askedAt: T0 },
        }),
      ),
    ).toBe('已做 2 · 剩余 3');
  });

  it('队列走空且没有待选择：剩余 0', () => {
    expect(
      progressLabel(roundOf({ served: 4, pending: [], finishedAt: T0 + 1000 })),
    ).toBe('已做 4 · 剩余 0');
  });

  it('常规档：有队列且已作答若干', () => {
    expect(progressLabel(roundOf({ served: 3, pending: ['q4', 'q5'] }))).toBe(
      '已做 3 · 剩余 2',
    );
  });

  it('纯函数：传入的 round 内容一个字段都不改', () => {
    const round = roundOf({
      served: 2,
      pending: ['q3', 'q4'],
      pendingChoice: { questionId: 'q2', askedAt: T0 },
    });
    const snapshot = structuredClone(round);
    progressLabel(round);
    expect(round).toEqual(snapshot);
  });
});
