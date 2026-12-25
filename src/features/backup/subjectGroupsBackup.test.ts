import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../../core/rng';
import {
  assertTablesIntegrity,
  parseBackup,
  TABLE_NAMES,
  type BackupPayload,
  type BackupTables,
} from '../../db/backupTypes';
import { MemoryRepository } from '../../db/memoryRepository';
import { SETTING_KEYS } from '../../db/repository';
import type { NewQuestionInput } from '../../types';
import {
  emptySubjectGroups,
  serializeSubjectGroups,
  type SubjectGroupsData,
} from '../../app/subjectGroups';
import { createAppStore, type AppDeps } from '../../app/store';
import { serializeBackup } from './backup';

const T0 = 1_700_000_000_000;

function choiceInput(stem: string, subject: string): NewQuestionInput {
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

function makeStore(repo: MemoryRepository) {
  let seq = 0;
  const deps: AppDeps = {
    repo,
    rng: mulberry32(2024),
    now: () => T0,
    newId: () => `sg-${(seq += 1)}`,
  };
  return createAppStore(deps);
}

/** 通过真实 store 动作落库的分组：数学类=sg-1、思政=sg-2（归一化后思政排前）。 */
const GROUPED: SubjectGroupsData = {
  version: 1,
  groups: [
    { id: 'sg-2', name: '思政', subjects: ['习概·导论', '习概·第1章'] },
    { id: 'sg-1', name: '数学类', subjects: ['数学', '数学·分析'] },
  ],
};

async function groupedRepo(): Promise<{ repo: MemoryRepository; groups: SubjectGroupsData }> {
  const repo = new MemoryRepository();
  await repo.createQuestion(choiceInput('习概题', '习概·导论'), T0);
  await repo.createQuestion(choiceInput('数学题', '数学'), T0 + 1);
  const store = makeStore(repo);
  await store.getState().init();
  await store.getState().createSubjectGroup('数学类'); // sg-1
  await store.getState().createSubjectGroup('思政'); // sg-2
  await store.getState().assignSubjectToGroup('数学', 'sg-1');
  await store.getState().assignSubjectToGroup('数学·分析', 'sg-1');
  await store.getState().assignSubjectToGroup('习概·导论', 'sg-2');
  await store.getState().assignSubjectToGroup('习概·第1章', 'sg-2');
  return { repo, groups: store.getState().subjectGroups };
}

const BROKEN_GROUPS_JSON = '{"version":1,"groups":[';

function withBrokenGroupsRow(tables: BackupTables): BackupTables {
  return {
    ...tables,
    setting: tables.setting.map((row) =>
      row.key === SETTING_KEYS.subjectGroups ? { ...row, value: BROKEN_GROUPS_JSON } : row,
    ),
  };
}

describe('导出：counts.setting 含 subjectGroups 行', () => {
  it('分组作为普通 setting 行进入备份 JSON，counts.setting 与实际行数一致', async () => {
    const plain = new MemoryRepository();
    await plain.createQuestion(choiceInput('数学题', '数学'), T0);
    const plainStore = makeStore(plain);
    await plainStore.getState().init();
    const before = await plainStore.getState().exportBackup();
    expect(before.counts.setting).toBe(0);
    expect(JSON.parse(before.json).tables.setting).toEqual([]);

    const { repo, groups } = await groupedRepo();
    expect(groups).toEqual(GROUPED);
    const store = makeStore(repo);
    await store.getState().init();
    const result = await store.getState().exportBackup();

    expect(result.counts.setting).toBe(1);
    const parsed = JSON.parse(result.json) as BackupPayload;
    expect(parsed.counts.setting).toBe(1);
    expect(parsed.tables.setting).toEqual([
      { key: SETTING_KEYS.subjectGroups, value: serializeSubjectGroups(GROUPED) },
    ]);
    for (const name of TABLE_NAMES) {
      expect(parsed.counts[name]).toBe(parsed.tables[name].length);
    }
  });
});

describe('备份往返恢复学科分组', () => {
  it('serialize→parse→replaceTables→init：分类与成员原样恢复', async () => {
    const { repo: source, groups } = await groupedRepo();
    const sourceStore = makeStore(source);
    await sourceStore.getState().init();
    const exported = await sourceStore.getState().exportBackup();
    const payload = parseBackup(exported.json);
    expect(payload.counts.setting).toBe(1);

    const target = new MemoryRepository();
    await target.replaceTables(payload.tables);
    expect(await target.getSetting(SETTING_KEYS.subjectGroups)).toBe(
      serializeSubjectGroups(GROUPED),
    );

    const restored = makeStore(target);
    await restored.getState().init();
    expect(restored.getState().subjectGroups).toEqual(GROUPED);
    expect(restored.getState().subjectGroups).toEqual(groups);
    expect(restored.getState().bootError).toBeNull();
    expect(restored.getState().ready).toBe(true);
  });

  it('importBackup 恢复备份里的分组（覆盖本机旧分组），重启 init 仍一致', async () => {
    const { repo: source } = await groupedRepo();
    const sourceStore = makeStore(source);
    await sourceStore.getState().init();
    const payload = parseBackup((await sourceStore.getState().exportBackup()).json);

    const target = new MemoryRepository();
    await target.createQuestion(choiceInput('本机旧题', '英语'), T0);
    const targetStore = makeStore(target);
    await targetStore.getState().init();
    await targetStore.getState().createSubjectGroup('本机旧分类');
    expect(targetStore.getState().subjectGroups.groups.map((g) => g.name)).toEqual([
      '本机旧分类',
    ]);

    await targetStore.getState().importBackup(payload);
    expect(targetStore.getState().subjectGroups).toEqual(GROUPED);
    expect(await target.getSetting(SETTING_KEYS.subjectGroups)).toBe(
      serializeSubjectGroups(GROUPED),
    );

    const reopened = makeStore(target);
    await reopened.getState().init();
    expect(reopened.getState().subjectGroups).toEqual(GROUPED);
  });
});

describe('旧备份没有 subjectGroups key', () => {
  it('旧备份可导入，导入后分类为空；init 也得到空分组', async () => {
    const oldRepo = new MemoryRepository();
    await oldRepo.createQuestion(choiceInput('旧备份里的题', '数学'), T0);
    const oldTables = await oldRepo.dumpTables();
    expect(oldTables.setting.some((row) => row.key === SETTING_KEYS.subjectGroups)).toBe(false);
    const payload = parseBackup(serializeBackup(oldTables, T0).json);
    expect(payload.counts.setting).toBe(0);

    const { repo: target } = await groupedRepo();
    const targetStore = makeStore(target);
    await targetStore.getState().init();
    expect(targetStore.getState().subjectGroups).toEqual(GROUPED);

    await targetStore.getState().importBackup(payload);

    expect(targetStore.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(await target.getSetting(SETTING_KEYS.subjectGroups)).toBeNull();
    expect(targetStore.getState().bootError).toBeNull();

    const reopened = makeStore(target);
    await reopened.getState().init();
    expect(reopened.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(reopened.getState().bootError).toBeNull();
  });
});

describe('subjectGroups 值是坏 JSON：现有校验放行，解析防御兜底', () => {
  it('parseBackup / assertTablesIntegrity / replaceTables / loadAll(init) 均不崩，分类为空', async () => {
    const { repo: source } = await groupedRepo();
    const broken = withBrokenGroupsRow(await source.dumpTables());
    // setting 行数没变，counts 仍对得上
    const { json, counts } = serializeBackup(broken, T0);
    expect(counts.setting).toBe(1);

    expect(() => parseBackup(json)).not.toThrow();
    const payload = parseBackup(json);
    expect(payload.counts.setting).toBe(1);
    expect(
      payload.tables.setting.find((item) => item.key === SETTING_KEYS.subjectGroups)?.value,
    ).toBe(BROKEN_GROUPS_JSON);
    expect(() => assertTablesIntegrity(broken)).not.toThrow();

    const target = new MemoryRepository();
    await target.createQuestion(choiceInput('数学题', '数学'), T0);
    await target.putSetting(SETTING_KEYS.subjectGroups, JSON.stringify(GROUPED));
    await expect(target.replaceTables(payload.tables)).resolves.toBeUndefined();
    expect(await target.getSetting(SETTING_KEYS.subjectGroups)).toBe(BROKEN_GROUPS_JSON);

    const store = makeStore(target);
    await store.getState().init();
    expect(store.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(store.getState().bootError).toBeNull();
    expect(store.getState().ready).toBe(true);
  });

  it('importBackup 导入带坏 JSON 的备份不崩，导入后分类为空，重启 init 仍为空', async () => {
    const { repo: source } = await groupedRepo();
    const broken = withBrokenGroupsRow(await source.dumpTables());
    const payload = parseBackup(serializeBackup(broken, T0).json);

    const target = new MemoryRepository();
    await target.createQuestion(choiceInput('本机旧题', '英语'), T0);
    const targetStore = makeStore(target);
    await targetStore.getState().init();
    await targetStore.getState().createSubjectGroup('本机旧分类');
    expect(targetStore.getState().subjectGroups.groups).toHaveLength(1);

    await expect(targetStore.getState().importBackup(payload)).resolves.toBeUndefined();
    expect(targetStore.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(targetStore.getState().bootError).toBeNull();
    expect(await target.getSetting(SETTING_KEYS.subjectGroups)).toBe(BROKEN_GROUPS_JSON);

    const reopened = makeStore(target);
    await reopened.getState().init();
    expect(reopened.getState().subjectGroups).toEqual(emptySubjectGroups());
    expect(reopened.getState().bootError).toBeNull();
  });

  it('其它脏值（顶层数组 / "null" / 非 JSON 文本）在 loadAll 里同样归空不崩', async () => {
    for (const badValue of ['[]', 'null', 'not-json', '"字符串"']) {
      const repo = new MemoryRepository();
      await repo.putSetting(SETTING_KEYS.subjectGroups, badValue);
      const store = makeStore(repo);
      await store.getState().init();
      expect(store.getState().subjectGroups).toEqual(emptySubjectGroups());
      expect(store.getState().bootError).toBeNull();
      expect(store.getState().ready).toBe(true);
    }
  });
});

describe('counts 对账仍然生效', () => {
  it('counts.setting 被改大或改小都被 parseBackup 拒绝', async () => {
    const { repo: source } = await groupedRepo();
    const payload = parseBackup(serializeBackup(await source.dumpTables(), T0).json);
    expect(payload.counts.setting).toBe(1);

    for (const wrong of [0, 2]) {
      const text = JSON.stringify(
        { ...payload, counts: { ...payload.counts, setting: wrong } },
        null,
        2,
      );
      expect(() => parseBackup(text)).toThrow(
        `counts.setting 写的是 ${wrong}，实际有 1 条`,
      );
    }
  });

  it('setting.value 不是字符串时仍按现有字段校验拒绝（没有为 subjectGroups 开特例）', async () => {
    const { repo: source } = await groupedRepo();
    const tables = await source.dumpTables();
    const setting = tables.setting.map((row) =>
      row.key === SETTING_KEYS.subjectGroups ? { ...row, value: 123 } : row,
    );
    const bad = { ...tables, setting } as unknown as BackupTables;

    expect(() => assertTablesIntegrity(bad)).toThrow(/setting\[0\]\.value 必须是字符串/);
    expect(() => parseBackup(serializeBackup(bad, T0).json)).toThrow(
      /setting\[0\]\.value 必须是字符串/,
    );
  });
});
