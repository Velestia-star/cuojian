import { describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/rng';
import { MemoryRepository } from '../db/memoryRepository';
import type { NewQuestionInput } from '../types';
import { DEFAULT_PRACTICE_FILTER, type PracticeFilter } from './practiceFilter';
import { createAppStore, type AppDeps, type AppStore } from './store';

const T0 = 1_700_000_000_000;

function choiceInput(stem: string, subject: string | null): NewQuestionInput {
  return {
    kind: 'choice',
    stem,
    explanation: null,
    subject,
    difficulty: 3,
    multi: false,
    shuffleLocked: false,
    blankStrict: false,
    ignoreCase: true,
    options: [
      { text: '正确项', isCorrect: true, positional: false },
      { text: '干扰项', isCorrect: false, positional: false },
    ],
    blanks: [],
  };
}

/** 固定时钟 + 固定种子：时间和随机都要从注入的 deps 来，测试里不读真实时钟、不取真随机 */
function makeStore(repo: MemoryRepository): AppStore {
  const deps: AppDeps = {
    repo,
    rng: mulberry32(2024),
    now: () => T0,
    newId: () => 'session-test',
  };
  return createAppStore(deps);
}

async function seedQuestion(
  repo: MemoryRepository,
  stem: string,
  subject: string | null,
): Promise<string> {
  const bundle = await repo.createQuestion(choiceInput(stem, subject), T0);
  return bundle.question.id;
}

function pendingOf(store: AppStore): string[] {
  const round = store.getState().round;
  if (!round) throw new Error('没有进行中的一轮');
  return round.pending;
}

describe('P0-B startPractice 按筛选开轮', () => {
  it('空池：返回 false，且一次 createSession 都不该发生', async () => {
    const repo = new MemoryRepository();
    const store = makeStore(repo);
    await store.getState().init();
    const createSession = vi.spyOn(repo, 'createSession');

    const started = await store.getState().startPractice(DEFAULT_PRACTICE_FILTER);

    expect(started).toBe(false);
    expect(createSession).toHaveBeenCalledTimes(0);
    // 没开轮就不能留下队列：否则下次启动会恢复出一个空轮次直接进结算页
    expect(store.getState().round).toBeNull();
    expect(await repo.loadRound()).toBeNull();
  });

  it('筛选后一道都不剩：同样返回 false，且不建 session', async () => {
    const repo = new MemoryRepository();
    await seedQuestion(repo, '英语题', '英语');
    const store = makeStore(repo);
    await store.getState().init();
    const createSession = vi.spyOn(repo, 'createSession');
    const filter: PracticeFilter = { onlyWrong: false, subjects: ['数学'], minStars: null };

    const started = await store.getState().startPractice(filter);

    expect(started).toBe(false);
    expect(createSession).toHaveBeenCalledTimes(0);
    expect(store.getState().round).toBeNull();
  });

  it('按 subject 筛：队列只含被选中的题，数量正确', async () => {
    const repo = new MemoryRepository();
    const math1 = await seedQuestion(repo, '数学一', '数学');
    const math2 = await seedQuestion(repo, '数学二', '数学');
    await seedQuestion(repo, '英语一', '英语');
    const store = makeStore(repo);
    await store.getState().init();
    const filter: PracticeFilter = { onlyWrong: false, subjects: ['数学'], minStars: null };

    const started = await store.getState().startPractice(filter);

    expect(started).toBe(true);
    const pending = pendingOf(store);
    expect(pending).toHaveLength(2);
    // 双向断言：没有多出来的英语题，也没有漏掉任何一道数学题
    for (const id of pending) expect([math1, math2]).toContain(id);
    for (const id of [math1, math2]) expect(pending).toContain(id);
    expect(store.getState().round?.total).toBe(2);
  });

  it('多选学科取并集：队列只含所选学科的题，其他学科不漏进', async () => {
    const repo = new MemoryRepository();
    const math = await seedQuestion(repo, '数学一', '数学');
    const english = await seedQuestion(repo, '英语一', '英语');
    await seedQuestion(repo, '物理一', '物理');
    const store = makeStore(repo);
    await store.getState().init();
    const filter: PracticeFilter = {
      onlyWrong: false,
      subjects: ['英语', '数学'],
      minStars: null,
    };

    const started = await store.getState().startPractice(filter);

    expect(started).toBe(true);
    expect(pendingOf(store).slice().sort()).toEqual([math, english].sort());
    expect(store.getState().round?.total).toBe(2);
  });

  it('无参调用仍走全池（默认行为不变）', async () => {
    const repo = new MemoryRepository();
    const ids = [
      await seedQuestion(repo, '题一', '数学'),
      await seedQuestion(repo, '题二', '英语'),
      await seedQuestion(repo, '题三', null),
      await seedQuestion(repo, '题四', '数学'),
    ];
    const store = makeStore(repo);
    await store.getState().init();

    const started = await store.getState().startPractice();

    expect(started).toBe(true);
    expect(pendingOf(store).slice().sort()).toEqual(ids.slice().sort());
    expect(store.getState().round?.total).toBe(4);
  });

  it('已划去的题不进入队列', async () => {
    const repo = new MemoryRepository();
    const alive1 = await seedQuestion(repo, '留下的题一', '数学');
    const archived = await seedQuestion(repo, '划去的题', '数学');
    const alive2 = await seedQuestion(repo, '留下的题二', '数学');
    await repo.archiveQuestion(archived, T0);
    const store = makeStore(repo);
    await store.getState().init();

    const started = await store.getState().startPractice();

    expect(started).toBe(true);
    const pending = pendingOf(store);
    expect(pending).toHaveLength(2);
    expect(pending).not.toContain(archived);
    expect(pending.slice().sort()).toEqual([alive1, alive2].sort());
  });
});
