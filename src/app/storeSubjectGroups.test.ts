import { describe, expect, it, vi } from 'vitest';
import { mulberry32 } from '../core/rng';
import { TABLE_NAMES, parseBackup, type BackupTables } from '../db/backupTypes';
import { MemoryRepository } from '../db/memoryRepository';
import { SETTING_KEYS } from '../db/repository';
import { serializeBackup } from '../features/backup/backup';
import type { NewQuestionInput } from '../types';
import { createAppStore, type AppDeps, type AppStore } from './store';
import {
  emptySubjectGroups,
  groupOfSubject,
  parseSubjectGroups,
  serializeSubjectGroups,
  type SubjectGroupsData,
} from './subjectGroups';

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

interface Harness {
  repo: MemoryRepository;
  deps: AppDeps;
  store: AppStore;
  /** deps.newId 被调用的次数（固定返回 id-1、id-2…） */
  idCalls: { count: number };
}

async function seedQuestions(
  repo: MemoryRepository,
  subjects: Array<string | null>,
): Promise<void> {
  for (let i = 0; i < subjects.length; i += 1) {
    await repo.createQuestion(choiceInput(`第 ${i + 1} 题的题干`, subjects[i]), T0 + i);
  }
}

async function boot(repo: MemoryRepository): Promise<Harness> {
  const idCalls = { count: 0 };
  let seq = 0;
  const deps: AppDeps = {
    repo,
    rng: mulberry32(2024),
    now: () => T0,
    newId: () => {
      idCalls.count += 1;
      seq += 1;
      return `id-${seq}`;
    },
  };
  const store = createAppStore(deps);
  await store.getState().init();
  return { repo, deps, store, idCalls };
}

async function makeHarness(subjects: Array<string | null>): Promise<Harness> {
  const repo = new MemoryRepository();
  await seedQuestions(repo, subjects);
  return boot(repo);
}

function bundleWithSubject(store: AppStore, subject: string) {
  const bundle = store
    .getState()
    .questions.find((item) => item.question.subject === subject);
  if (!bundle) throw new Error(`找不到学科为 ${subject} 的题`);
  return bundle;
}

/** 同时核对内存状态、setting 原始字符串、JSON 解析结果与重新解析结果。 */
async function expectPersisted(
  { repo, store }: Harness,
  expected: SubjectGroupsData,
): Promise<void> {
  expect(store.getState().subjectGroups).toEqual(expected);
  const raw = await repo.getSetting(SETTING_KEYS.subjectGroups);
  expect(raw).toBe(serializeSubjectGroups(expected));
  expect(JSON.parse(raw ?? 'null')).toEqual(expected);
  expect(parseSubjectGroups(raw)).toEqual(expected);
}

describe('init 加载学科分组', () => {
  it('没有 setting.subjectGroups（首次启动 / 旧数据）时为空分组，bootError 为 null', async () => {
    const { store } = await makeHarness(['数学']);
    expect(store.getState().subjectGroups).toEqual({ version: 1, groups: [] });
    expect(store.getState().bootError).toBeNull();
    expect(store.getState().ready).toBe(true);
  });

  it('从 setting 读取合法分组并放进 state', async () => {
    const repo = new MemoryRepository();
    await seedQuestions(repo, ['习概·导论', '数学']);
    const data: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g-p', name: '思政', subjects: ['习概·导论'] },
        { id: 'g-m', name: '数学类', subjects: ['数学', '数学·分析'] },
      ],
    };
    await repo.putSetting(SETTING_KEYS.subjectGroups, JSON.stringify(data));
    const { store } = await boot(repo);
    expect(store.getState().subjectGroups).toEqual(data);
    expect(store.getState().bootError).toBeNull();
  });

  it('setting 里是坏 JSON：不崩，归为空分组，ready 仍为 true', async () => {
    const repo = new MemoryRepository();
    await repo.putSetting(SETTING_KEYS.subjectGroups, '{这不是合法 JSON');
    const { store } = await boot(repo);
    expect(store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(store.getState().bootError).toBeNull();
    expect(store.getState().ready).toBe(true);
  });

  it('setting 里是可解析但形状脏的数据：按归一化规则加载（重名合并、坏 id 用确定性兜底）', async () => {
    const repo = new MemoryRepository();
    await repo.putSetting(
      SETTING_KEYS.subjectGroups,
      JSON.stringify({
        version: 99,
        groups: [
          null,
          { id: 'g-m', name: ' 数学类 ', subjects: ['数学', '数学', ' ', 42] },
          { id: 'g-m', name: '数学类', subjects: ['数学·分析'] },
          { name: '  ', subjects: ['英语'] },
          { id: '', name: '英语类', subjects: ['英语'] },
        ],
      }),
    );
    const { store } = await boot(repo);
    expect(store.getState().subjectGroups).toEqual({
      version: 1,
      groups: [
        { id: 'g-m', name: '数学类', subjects: ['数学', '数学·分析'] },
        { id: 'subject-group-1', name: '英语类', subjects: ['英语'] },
      ],
    });
    expect(store.getState().bootError).toBeNull();
  });
});

describe('分组动作：先写库再 set，setting 值与内存状态一致', () => {
  it('创建 / 重命名 / 删除 都写入 setting.subjectGroups 并与内存一致', async () => {
    const h = await makeHarness(['数学', '英语']);
    const { store } = h;
    expect(await h.repo.getSetting(SETTING_KEYS.subjectGroups)).toBeNull();

    await store.getState().createSubjectGroup(' 数学类 ');
    await expectPersisted(h, {
      version: 1,
      groups: [{ id: 'id-1', name: '数学类', subjects: [] }],
    });

    await store.getState().createSubjectGroup('思政');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '思政', subjects: [] },
        { id: 'id-1', name: '数学类', subjects: [] },
      ],
    });

    await store.getState().renameSubjectGroup('id-1', ' 自然科学 ');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '思政', subjects: [] },
        { id: 'id-1', name: '自然科学', subjects: [] },
      ],
    });

    await store.getState().assignSubjectToGroup('数学', 'id-1');
    await store.getState().assignSubjectToGroup('英语', 'id-1');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '思政', subjects: [] },
        { id: 'id-1', name: '自然科学', subjects: ['数学', '英语'] },
      ],
    });

    await store.getState().deleteSubjectGroup('id-1');
    await expectPersisted(h, {
      version: 1,
      groups: [{ id: 'id-2', name: '思政', subjects: [] }],
    });
    expect(h.idCalls.count).toBe(2);
  });

  it('归入 / 移动 / 移出 都写入 setting 且内存一致', async () => {
    const h = await makeHarness(['习概·导论', '数学', '英语']);
    const { store } = h;
    await store.getState().createSubjectGroup('数学类'); // id-1
    await store.getState().createSubjectGroup('政治'); // id-2

    await store.getState().assignSubjectToGroup('习概·导论', 'id-2');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '政治', subjects: ['习概·导论'] },
        { id: 'id-1', name: '数学类', subjects: [] },
      ],
    });

    await store.getState().assignSubjectToGroup('数学', 'id-1');
    await store.getState().assignSubjectToGroup('英语', 'id-1');
    // 移动到政治：从数学类移除，只留在政治
    await store.getState().assignSubjectToGroup('数学', 'id-2');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '政治', subjects: ['习概·导论', '数学'] },
        { id: 'id-1', name: '数学类', subjects: ['英语'] },
      ],
    });

    // 移出到未分组
    await store.getState().assignSubjectToGroup('数学', null);
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '政治', subjects: ['习概·导论'] },
        { id: 'id-1', name: '数学类', subjects: ['英语'] },
      ],
    });
  });

  it('双值：「数学」与「 数学 」各自归组互不影响，原始字符串写库后再读不丢空格', async () => {
    const h = await makeHarness(['数学', ' 数学 ', '英语']);
    const { store } = h;
    await store.getState().createSubjectGroup('A类'); // id-1
    await store.getState().createSubjectGroup('B类'); // id-2
    await store.getState().assignSubjectToGroup('数学', 'id-1');
    await store.getState().assignSubjectToGroup(' 数学 ', 'id-2');
    const expected: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'id-1', name: 'A类', subjects: ['数学'] },
        { id: 'id-2', name: 'B类', subjects: [' 数学 '] },
      ],
    };
    await expectPersisted(h, expected);
    expect(groupOfSubject(store.getState().subjectGroups, '数学')).toBe('id-1');
    expect(groupOfSubject(store.getState().subjectGroups, ' 数学 ')).toBe('id-2');
    // 重新 init（模拟重启）从 setting 读回：带空白的原始学科仍在原分类，未与「数学」合并
    const rebooted = await boot(h.repo);
    expect(rebooted.store.getState().subjectGroups).toEqual(expected);
  });
});

describe('groupSubjectsByPrefix 动作', () => {
  it('按当前题库学科（排除归档题）分组：只处理未分组、写入 setting 与内存一致，无变更时不写库', async () => {
    const h = await makeHarness([
      '习概·导论',
      '习概·第1章',
      '数学·分析',
      '数学',
      '英语',
      '无分隔',
      '·空前缀',
      '物理·力学',
    ]);
    const { store, repo } = h;
    // 归档「物理·力学」：归档题不贡献 subjectOptions，自动分组不能把它拉进分类
    await store.getState().archiveQuestion(bundleWithSubject(store, '物理·力学').question.id);

    await store.getState().createSubjectGroup('数学类'); // id-1
    await store.getState().assignSubjectToGroup('数学·分析', 'id-1');
    expect(h.idCalls.count).toBe(1);

    const result = await store.getState().groupSubjectsByPrefix();
    expect(result).toEqual({ addedGroups: 1, assignedSubjects: 2 });
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'id-2', name: '习概', subjects: ['习概·导论', '习概·第1章'] },
        { id: 'id-1', name: '数学类', subjects: ['数学·分析'] },
      ],
    });
    expect(h.idCalls.count).toBe(2);

    // 第二次没有可归组的学科：返回 0/0，不写库、不调用 newId、不改内存
    const putSpy = vi.spyOn(repo, 'putSetting');
    const before = structuredClone(store.getState().subjectGroups);
    const again = await store.getState().groupSubjectsByPrefix();
    expect(again).toEqual({ addedGroups: 0, assignedSubjects: 0 });
    expect(putSpy).not.toHaveBeenCalled();
    expect(h.idCalls.count).toBe(2);
    expect(store.getState().subjectGroups).toEqual(before);
    putSpy.mockRestore();
  });

  it('题库里没有带「·」的未分组学科时返回 0/0 且完全不写库', async () => {
    const h = await makeHarness(['数学', '英语', null]);
    const putSpy = vi.spyOn(h.repo, 'putSetting');
    const result = await h.store.getState().groupSubjectsByPrefix();
    expect(result).toEqual({ addedGroups: 0, assignedSubjects: 0 });
    expect(putSpy).not.toHaveBeenCalled();
    expect(h.idCalls.count).toBe(0);
    expect(h.store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(await h.repo.getSetting(SETTING_KEYS.subjectGroups)).toBeNull();
    putSpy.mockRestore();
  });
});

class FailingGroupWriteRepository extends MemoryRepository {
  failGroupWrites = false;
  override async putSetting(key: string, value: string): Promise<void> {
    if (this.failGroupWrites && key === SETTING_KEYS.subjectGroups) {
      throw new Error('写库失败：磁盘已满');
    }
    return super.putSetting(key, value);
  }
}

class DeferredGroupWriteRepository extends MemoryRepository {
  pendingWrites: Array<() => void> = [];
  override async putSetting(key: string, value: string): Promise<void> {
    if (key !== SETTING_KEYS.subjectGroups) {
      await super.putSetting(key, value);
      return;
    }
    await new Promise<void>((resolve) => {
      this.pendingWrites.push(resolve);
    });
    await super.putSetting(key, value);
  }
}

describe('putSetting 失败：内存 subjectGroups 不变且 Promise reject', () => {
  it('5 个动作写库抛错时都不 set、库里 setting 也未变；恢复后写入正常', async () => {
    const repo = new FailingGroupWriteRepository();
    await seedQuestions(repo, ['数学', '习概·导论', '英语']);
    const initial: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学'] }],
    };
    await repo.putSetting(SETTING_KEYS.subjectGroups, JSON.stringify(initial));
    const h = await boot(repo);
    expect(h.store.getState().subjectGroups).toEqual(initial);

    repo.failGroupWrites = true;
    const storedBefore = await repo.getSetting(SETTING_KEYS.subjectGroups);
    const snapshot = structuredClone(initial);
    const putSpy = vi.spyOn(repo, 'putSetting');

    const attempts: Array<{ name: string; run: () => Promise<unknown> }> = [
      { name: 'createSubjectGroup', run: () => h.store.getState().createSubjectGroup('英语类') },
      {
        name: 'renameSubjectGroup',
        run: () => h.store.getState().renameSubjectGroup('g1', '理科'),
      },
      { name: 'deleteSubjectGroup', run: () => h.store.getState().deleteSubjectGroup('g1') },
      {
        name: 'assignSubjectToGroup(归入)',
        run: () => h.store.getState().assignSubjectToGroup('英语', 'g1'),
      },
      {
        name: 'assignSubjectToGroup(移出)',
        run: () => h.store.getState().assignSubjectToGroup('数学', null),
      },
      { name: 'groupSubjectsByPrefix', run: () => h.store.getState().groupSubjectsByPrefix() },
    ];

    for (const attempt of attempts) {
      const callsBefore = putSpy.mock.calls.length;
      await expect(attempt.run(), attempt.name).rejects.toThrow('写库失败：磁盘已满');
      expect(h.store.getState().subjectGroups, attempt.name).toEqual(snapshot);
      expect(await repo.getSetting(SETTING_KEYS.subjectGroups), attempt.name).toBe(storedBefore);
      expect(putSpy.mock.calls.length, attempt.name).toBe(callsBefore + 1);
    }

    // 失败的 create 与 groupSubjectsByPrefix 在写库前各要过一个 id，但都没落进状态
    expect(h.idCalls.count).toBe(2);

    repo.failGroupWrites = false;
    await h.store.getState().createSubjectGroup('英语类');
    await expectPersisted(h, {
      version: 1,
      groups: [
        { id: 'g1', name: '数学类', subjects: ['数学'] },
        { id: 'id-3', name: '英语类', subjects: [] },
      ],
    });
    putSpy.mockRestore();
  });

  it('写库尚未完成时内存不变：putSetting 成功返回后才 set', async () => {
    const repo = new DeferredGroupWriteRepository();
    const h = await boot(repo);

    const pending = h.store.getState().createSubjectGroup('数学类');
    await Promise.resolve();
    expect(repo.pendingWrites).toHaveLength(1);
    expect(h.store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(await repo.getSetting(SETTING_KEYS.subjectGroups)).toBeNull();

    repo.pendingWrites.shift()?.();
    await pending;

    const expected: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'id-1', name: '数学类', subjects: [] }],
    };
    await expectPersisted(h, expected);
  });
});

describe('非法输入：throw 固定文案且不调用 putSetting', () => {
  it('空名 / 重名 / 未知分类 / 空学科 都在写库前被拦下', async () => {
    const h = await makeHarness(['数学', '英语', '习概·导论']);
    const { store, repo } = h;
    await store.getState().createSubjectGroup('数学类'); // id-1
    await store.getState().createSubjectGroup('英语类'); // id-2

    const putSpy = vi.spyOn(repo, 'putSetting');
    const snapshot = structuredClone(store.getState().subjectGroups);
    const storedBefore = await repo.getSetting(SETTING_KEYS.subjectGroups);

    await expect(store.getState().createSubjectGroup('   ')).rejects.toThrow(
      '分类名称不能为空',
    );
    await expect(store.getState().createSubjectGroup('数学类')).rejects.toThrow(
      '已存在同名分类「数学类」',
    );
    await expect(store.getState().createSubjectGroup(' 数学类 ')).rejects.toThrow(
      '已存在同名分类「数学类」',
    );
    await expect(store.getState().renameSubjectGroup('nope', '新名字')).rejects.toThrow(
      '分类不存在',
    );
    await expect(store.getState().renameSubjectGroup('id-1', '')).rejects.toThrow(
      '分类名称不能为空',
    );
    await expect(store.getState().renameSubjectGroup('id-2', '数学类')).rejects.toThrow(
      '已存在同名分类「数学类」',
    );
    await expect(store.getState().deleteSubjectGroup('nope')).rejects.toThrow('分类不存在');
    await expect(store.getState().assignSubjectToGroup('   ', 'id-1')).rejects.toThrow(
      '学科不能为空',
    );
    await expect(store.getState().assignSubjectToGroup('数学', 'nope')).rejects.toThrow(
      '分类不存在',
    );

    expect(putSpy).not.toHaveBeenCalled();
    expect(store.getState().subjectGroups).toEqual(snapshot);
    expect(await repo.getSetting(SETTING_KEYS.subjectGroups)).toBe(storedBefore);
    // 非法创建/重命名不消耗 newId：只有前面两次成功创建消耗了
    expect(h.idCalls.count).toBe(2);
    putSpy.mockRestore();
  });
});

describe('importBackup 恢复 / 旧备份无 key', () => {
  async function payloadOf(
    subjects: Array<string | null>,
    groups?: SubjectGroupsData,
  ) {
    const repo = new MemoryRepository();
    await seedQuestions(repo, subjects);
    if (groups !== undefined) {
      await repo.putSetting(SETTING_KEYS.subjectGroups, JSON.stringify(groups));
    }
    const tables = await repo.dumpTables();
    return parseBackup(serializeBackup(tables, T0).json);
  }

  it('备份里的分组随 importBackup 恢复到 state 与 repo，重启 init 也能读回', async () => {
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g-p', name: '政治', subjects: ['习概·导论', '习概·第1章'] },
        { id: 'g-m', name: '数学类', subjects: ['数学', '数学·分析'] },
      ],
    };
    const payload = await payloadOf(['习概·导论', '数学', '英语'], groups);
    const h = await makeHarness(['英语']);
    await h.store.getState().createSubjectGroup('旧分类'); // id-1
    expect(h.store.getState().subjectGroups.groups.map((g) => g.name)).toEqual(['旧分类']);

    await h.store.getState().importBackup(payload);

    expect(h.store.getState().subjectGroups).toEqual(groups);
    expect(await h.repo.getSetting(SETTING_KEYS.subjectGroups)).toBe(
      serializeSubjectGroups(groups),
    );
    expect(
      h.store
        .getState()
        .questions.map((b) => b.question.subject)
        .sort(),
    ).toEqual(['习概·导论', '数学', '英语'].sort());

    // 模拟重启：同一个 repo 重新建 store 并 init
    const reopened = await boot(h.repo);
    expect(reopened.store.getState().subjectGroups).toEqual(groups);
  });

  it('旧备份没有 subjectGroups key：导入后分类为空，重启 init 也为空', async () => {
    const payload = await payloadOf(['数学', '英语']);
    expect(payload.tables.setting.some((row) => row.key === SETTING_KEYS.subjectGroups)).toBe(
      false,
    );
    const h = await makeHarness(['数学']);
    await h.store.getState().createSubjectGroup('旧分类');
    expect(h.store.getState().subjectGroups.groups).toHaveLength(1);

    await h.store.getState().importBackup(payload);

    expect(h.store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(await h.repo.getSetting(SETTING_KEYS.subjectGroups)).toBeNull();
    const reopened = await boot(h.repo);
    expect(reopened.store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(reopened.store.getState().bootError).toBeNull();
  });
});

function withoutSubjectGroups(rows: BackupTables['setting']) {
  return rows.filter((row) => row.key !== SETTING_KEYS.subjectGroups);
}

describe('分组动作只写 setting.subjectGroups，不碰练习 / 题目 / 会话 / 卡片 / 队列', () => {
  it('进行中的一轮 + 已作答记录下做完全部分组动作：round 与其它 8 张表（除 setting 的该行）不变', async () => {
    const h = await makeHarness(['习概·导论', '习概·第1章', '数学', '英语']);
    const { store, repo } = h;
    await store.getState().startPractice(); // sessionId = id-1
    const roundBefore = structuredClone(store.getState().round);
    expect(roundBefore).not.toBeNull();
    const headId = roundBefore?.pending[0] ?? '';
    const head = store.getState().questions.find((b) => b.question.id === headId);
    const wrong = head?.options.find((option) => !option.isCorrect);
    expect(wrong).toBeDefined();
    await store.getState().answerChoice([wrong?.id ?? '']);
    expect(store.getState().round?.served).toBe(1);
    expect(await repo.listAttempts(headId)).toHaveLength(1);

    const tablesBefore = await repo.dumpTables();
    expect(tablesBefore.setting.some((row) => row.key === SETTING_KEYS.subjectGroups)).toBe(false);
    expect(tablesBefore.setting.some((row) => row.key === SETTING_KEYS.activeRound)).toBe(true);
    const roundSnapshot = structuredClone(store.getState().round);
    const stateBefore = {
      sessionFinished: store.getState().sessionFinished,
      viewQuestionId: store.getState().viewQuestionId,
      feedback: structuredClone(store.getState().feedback),
      pickedOptionIds: [...store.getState().pickedOptionIds],
      questions: structuredClone(store.getState().questions),
    };

    const spies = {
      saveRound: vi.spyOn(repo, 'saveRound'),
      createSession: vi.spyOn(repo, 'createSession'),
      appendAttempt: vi.spyOn(repo, 'appendAttempt'),
      finishSession: vi.spyOn(repo, 'finishSession'),
      clearRound: vi.spyOn(repo, 'clearRound'),
      createQuestion: vi.spyOn(repo, 'createQuestion'),
      archiveQuestion: vi.spyOn(repo, 'archiveQuestion'),
      restoreQuestion: vi.spyOn(repo, 'restoreQuestion'),
      replaceTables: vi.spyOn(repo, 'replaceTables'),
      mergeTransferQuestions: vi.spyOn(repo, 'mergeTransferQuestions'),
      putSetting: vi.spyOn(repo, 'putSetting'),
    };

    await store.getState().createSubjectGroup('数学类'); // id-2
    await store.getState().createSubjectGroup('政治'); // id-3
    await store.getState().assignSubjectToGroup('数学', 'id-2');
    await store.getState().assignSubjectToGroup('习概·导论', 'id-3');
    await store.getState().assignSubjectToGroup('习概·导论', null);
    const grouped = await store.getState().groupSubjectsByPrefix(); // 习概 = id-4
    expect(grouped).toEqual({ addedGroups: 1, assignedSubjects: 2 });
    await store.getState().renameSubjectGroup('id-3', '文科');
    await store.getState().deleteSubjectGroup('id-3');

    expect(store.getState().subjectGroups).toEqual({
      version: 1,
      groups: [
        { id: 'id-4', name: '习概', subjects: ['习概·导论', '习概·第1章'] },
        { id: 'id-2', name: '数学类', subjects: ['数学'] },
      ],
    });

    // 内存里的轮次与界面状态原样不动
    expect(store.getState().round).toEqual(roundSnapshot);
    expect(store.getState().sessionFinished).toBe(stateBefore.sessionFinished);
    expect(store.getState().viewQuestionId).toBe(stateBefore.viewQuestionId);
    expect(store.getState().feedback).toEqual(stateBefore.feedback);
    expect(store.getState().pickedOptionIds).toEqual(stateBefore.pickedOptionIds);
    expect(store.getState().questions).toEqual(stateBefore.questions);

    // 库里的其它 8 张表逐表比对不变
    const tablesAfter = await repo.dumpTables();
    for (const name of TABLE_NAMES) {
      if (name === 'setting') continue;
      expect(tablesAfter[name], `表 ${name} 不应变化`).toEqual(tablesBefore[name]);
    }
    expect(tablesAfter.question.map((row) => row.subject)).toEqual(
      tablesBefore.question.map((row) => row.subject),
    );
    // setting 里除新增的 subjectGroups 行外，其余行（含 activeRound）不变
    expect(withoutSubjectGroups(tablesAfter.setting)).toEqual(
      withoutSubjectGroups(tablesBefore.setting),
    );
    const groupRows = tablesAfter.setting.filter(
      (row) => row.key === SETTING_KEYS.subjectGroups,
    );
    expect(groupRows).toHaveLength(1);
    expect(groupRows[0]?.value).toBe(serializeSubjectGroups(store.getState().subjectGroups));

    // 写路径：只调用了 putSetting(subjectGroups, …)，每步一次，没有碰任何练习/题目写方法
    expect(spies.putSetting).toHaveBeenCalledTimes(8);
    for (const call of spies.putSetting.mock.calls) {
      expect(call[0]).toBe(SETTING_KEYS.subjectGroups);
    }
    for (const name of [
      'saveRound',
      'createSession',
      'appendAttempt',
      'finishSession',
      'clearRound',
      'createQuestion',
      'archiveQuestion',
      'restoreQuestion',
      'replaceTables',
      'mergeTransferQuestions',
    ] as const) {
      expect(spies[name], `不应调用 repo.${name}`).not.toHaveBeenCalled();
    }
    vi.restoreAllMocks();

    // 筛选口径不变：startPractice 仍按精确 question.subject 入池，分组不会把别的学科带进来
    await store.getState().startPractice({
      onlyWrong: false,
      subject: '数学',
      minStars: null,
    });
    expect(store.getState().round?.pending).toEqual([
      bundleWithSubject(store, '数学').question.id,
    ]);
  });
});
