import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../core/rng';
import type { BackupPayload } from '../db/backupTypes';
import { parseBackup } from '../db/backupTypes';
import { MemoryRepository } from '../db/memoryRepository';
import { SETTING_KEYS } from '../db/repository';
import { ImportAppliedError, serializeBackup } from '../features/backup/backup';
import type { NewQuestionInput, QuestionBundle, RoundState } from '../types';
import { createAppStore, type AppDeps } from './store';

const T0 = 1_700_000_000_000;
const DAY = 86_400_000;

function choiceInput(stem: string): NewQuestionInput {
  return {
    kind: 'choice',
    stem,
    explanation: null,
    subject: null,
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

/** 注入固定时钟：时间只能从 deps.now 来，测试里不许出现 Date.now() */
function makeStore(repo: MemoryRepository, startAt = T0) {
  let t = startAt;
  const deps: AppDeps = {
    repo,
    rng: mulberry32(2024),
    now: () => t,
    newId: () => 'session-test',
  };
  return {
    store: createAppStore(deps),
    clock: {
      set: (value: number): void => {
        t = value;
      },
    },
  };
}

/** 读题库这一步就炸：模拟 IndexedDB 打不开 / 库结构损坏 */
class BrokenReadRepository extends MemoryRepository {
  override async listBundles(): Promise<QuestionBundle[]> {
    throw new Error('读库失败：题库打不开');
  }
}

/** 替换整库没问题，但刷新界面时要读的轮次炸了：模拟「数据已换、界面没刷新」 */
class RefreshFailRepository extends MemoryRepository {
  override async loadRound(): Promise<RoundState | null> {
    throw new Error('刷新时读队列失败');
  }
}

async function payloadOf(stem: string): Promise<BackupPayload> {
  const source = new MemoryRepository();
  await source.createQuestion(choiceInput(stem), T0);
  return parseBackup(serializeBackup(await source.dumpTables(), T0).json);
}

describe('P0-B init 不再吞异常', () => {
  it('init 读库抛错：bootError 记录原因，ready 仍为 true', async () => {
    const repo = new BrokenReadRepository();
    const { store } = makeStore(repo);

    await store.getState().init();

    // 这两条是回归护栏：失败也要 ready，否则界面永远停在加载页、用户看不到 bootError
    expect(store.getState().bootError).toContain('读库失败：题库打不开');
    expect(store.getState().ready).toBe(true);
    expect(store.getState().questions).toEqual([]);
  });

  it('init 正常：bootError 保持 null 且题库进 state', async () => {
    const repo = new MemoryRepository();
    await repo.createQuestion(choiceInput('能读出来的题'), T0);
    const { store } = makeStore(repo);

    await store.getState().init();

    expect(store.getState().bootError).toBeNull();
    expect(store.getState().ready).toBe(true);
    expect(store.getState().questions.map((b) => b.question.stem)).toEqual(['能读出来的题']);
  });
});

describe('P0-B 导入后刷新失败不能报告成功', () => {
  it('loadAll 抛错时 importBackup 抛 ImportAppliedError，且库确实已被替换', async () => {
    const repo = new RefreshFailRepository();
    await repo.createQuestion(choiceInput('导入前的旧题'), T0);
    const payload = await payloadOf('备份里的新题');
    const { store } = makeStore(repo);

    let caught: unknown = null;
    try {
      await store.getState().importBackup(payload);
    } catch (error) {
      caught = error;
    }

    // resolve 成成功就说明「刷新失败但界面看起来好了」，这正是要修掉的假象
    expect(caught).toBeInstanceOf(ImportAppliedError);
    expect((caught as Error).message).toBe('数据已导入，但界面刷新失败，请手动刷新页面');
    // 报错的同时数据已经是备份里的了：不能回滚、也不能说「原数据未变」
    const after = await repo.dumpTables();
    expect(after.question.map((row) => row.stem)).toEqual(['备份里的新题']);
  });
});

describe('P0-B lastBackupAt 只在实际下载成功后落库', () => {
  it('exportBackup 只返回数据：setting 里没有 lastBackupAt，state.lastBackupAt 仍为 null', async () => {
    const repo = new MemoryRepository();
    await repo.createQuestion(choiceInput('要备份的题'), T0);
    const { store } = makeStore(repo);
    await store.getState().init();
    expect(store.getState().lastBackupAt).toBeNull();

    const result = await store.getState().exportBackup();

    // 返回体是页面下载需要的全部数据（含落库用的时间戳）
    expect(result.exportedAt).toBe(T0);
    expect(result.filename).toContain('cuojian-backup-');
    expect(result.counts.question).toBe(1);
    expect(JSON.parse(result.json)).toMatchObject({ exportedAt: T0 });

    // 文件还没下载下去：库和界面都不许出现「已备份」
    expect(await repo.getSetting(SETTING_KEYS.lastBackupAt)).toBeNull();
    expect(store.getState().lastBackupAt).toBeNull();
    expect(store.getState().backupDue).toBe(true);
  });

  it('markBackupDone：写 String(at)、state.lastBackupAt 为 at，并按注入的 now 算提醒', async () => {
    const repo = new MemoryRepository();
    await repo.createQuestion(choiceInput('要备份的题'), T0);
    const { store, clock } = makeStore(repo);
    await store.getState().init();

    // 距上次备份 8 天：标记的仍是 T0，days 由 deps.now() 与 T0 的差算出
    clock.set(T0 + 8 * DAY);
    await store.getState().markBackupDone(T0);

    expect(await repo.getSetting(SETTING_KEYS.lastBackupAt)).toBe(String(T0));
    expect(store.getState().lastBackupAt).toBe(T0);
    expect(store.getState().backupDays).toBe(8);
    expect(store.getState().backupDue).toBe(true);

    // 真正在当下备份成功：天数归零、提醒关闭
    await store.getState().markBackupDone(T0 + 8 * DAY);
    expect(await repo.getSetting(SETTING_KEYS.lastBackupAt)).toBe(String(T0 + 8 * DAY));
    expect(store.getState().lastBackupAt).toBe(T0 + 8 * DAY);
    expect(store.getState().backupDays).toBe(0);
    expect(store.getState().backupDue).toBe(false);
  });
});
