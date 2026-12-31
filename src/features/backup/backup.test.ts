import { describe, expect, it } from 'vitest';
import type { BackupPayload, BackupTables, TableName } from '../../db/backupTypes';
import {
  BACKUP_SCHEMA_VERSION,
  BackupValidationError,
  TABLE_NAMES,
  countsOf,
  parseBackup,
} from '../../db/backupTypes';
import { MemoryRepository } from '../../db/memoryRepository';
import { SETTING_KEYS } from '../../db/repository';
import type { NewQuestionInput } from '../../types';
import {
  backupFilename,
  csvEscape,
  csvFilename,
  formatStamp,
  serializeBackup,
  toCsv,
} from './backup';

const T0 = 1_700_000_000_000;
const DAY = 86_400_000;

const EMPTY_TABLES: BackupTables = {
  question: [],
  option: [],
  answer: [],
  card: [],
  attempt: [],
  session: [],
  tag: [],
  setting: [],
  queue_item: [],
};

function choiceInput(stem: string): NewQuestionInput {
  return {
    kind: 'choice',
    stem,
    explanation: null,
    subject: '化学',
    difficulty: 3,
    multi: false,
    shuffleLocked: false,
    blankStrict: false,
    ignoreCase: true,
    options: [
      { text: '摩尔', isCorrect: true, positional: false },
      { text: '千克', isCorrect: false, positional: false },
    ],
    blanks: [],
  };
}

function blankInput(stem: string, accepts: string[][]): NewQuestionInput {
  return {
    kind: 'blank',
    stem,
    explanation: null,
    subject: null,
    difficulty: 2,
    multi: false,
    shuffleLocked: false,
    blankStrict: false,
    ignoreCase: true,
    options: [],
    blanks: accepts.map((list) => ({ accepts: list })),
  };
}

/** 一份「什么都有」的库：两种题型、两条 attempt、一个 session、一个有进度的 round、一条设置 */
async function seedRepo(): Promise<MemoryRepository> {
  const repo = new MemoryRepository();
  const choice = await repo.createQuestion(choiceInput('物质的量单位是,摩尔吗'), T0);
  const blank = await repo.createQuestion(blankInput('水的化学式', [['H2O', 'h2o']]), T0 + 1000);
  await repo.createSession('session-1', T0 + 2000);
  await repo.appendAttempt(
    {
      questionId: choice.question.id,
      sessionId: 'session-1',
      isCorrect: false,
      userAnswer: JSON.stringify([choice.options[1].id]),
      durationMs: 321,
      graderVersion: 1,
    },
    T0 + 3000,
  );
  await repo.appendAttempt(
    {
      questionId: blank.question.id,
      sessionId: 'session-1',
      isCorrect: true,
      userAnswer: '["H2O"]',
      durationMs: 456,
      graderVersion: 1,
    },
    T0 + 4000,
  );
  await repo.finishSession('session-1', T0 + 5000, 2, 1);
  await repo.saveRound({
    sessionId: 'session-1',
    pending: [blank.question.id, choice.question.id],
    served: 1,
    total: 3,
    correct: 1,
    startedAt: T0 + 2000,
    pendingChoice: { questionId: choice.question.id, askedAt: T0 + 4500 },
    finishedAt: null,
    mastery: { [choice.question.id]: 6 },
    timing: { questionId: blank.question.id, elapsedMs: 1200 },
  });
  await repo.putSetting('lastBackupAt', String(T0));
  return repo;
}

async function validPayload(): Promise<BackupPayload> {
  const repo = await seedRepo();
  const tables = await repo.dumpTables();
  return parseBackup(serializeBackup(tables, T0 + DAY).json);
}

function textWith(payload: BackupPayload, patch: Record<string, unknown>): string {
  return JSON.stringify({ ...payload, ...patch }, null, 2);
}

/** 只替换其中一张表，用来构造「某张表坏了」的备份 */
function tablesWith(
  payload: BackupPayload,
  name: TableName,
  rows: readonly unknown[],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const tableName of TABLE_NAMES) {
    out[tableName] = tableName === name ? rows : payload.tables[tableName];
  }
  return out;
}

describe('导出 JSON', () => {
  it('serialize：9 张表条数与 counts 一致，JSON 可解析且能原样读回', async () => {
    const repo = await seedRepo();
    const tables = await repo.dumpTables();
    const { json, counts } = serializeBackup(tables, T0 + DAY);

    // 文件必须是合法 JSON，且缩进 2 空格（人是可以拿它手动看的）
    const parsed: unknown = JSON.parse(json);
    expect(parsed).toMatchObject({ schemaVersion: BACKUP_SCHEMA_VERSION, exportedAt: T0 + DAY });
    expect(json).toContain('\n  "tables"');

    // counts 与每张表的实际条数逐一对齐
    for (const name of TABLE_NAMES) {
      expect(counts[name]).toBe(tables[name].length);
    }
    expect(counts).toEqual({
      question: 2,
      option: 2,
      answer: 2,
      card: 2,
      attempt: 2,
      session: 1,
      tag: 0,
      setting: 2,
      queue_item: 2,
    });

    const payload = parseBackup(json);
    expect(payload.counts).toEqual(countsOf(tables));
    expect(payload.tables.question).toHaveLength(2);
  });

  it('文件名固定为 cuojian-backup-yyyyMMdd-HHmm.json，时间来自注入的 now', () => {
    // 用本地时间构造，断言才不会随 CI 时区漂移
    const local = new Date(2024, 0, 5, 7, 3).getTime();
    expect(formatStamp(local)).toBe('20240105-0703');
    expect(backupFilename(local)).toBe('cuojian-backup-20240105-0703.json');
    expect(csvFilename(local)).toBe('cuojian-questions-20240105-0703.csv');
    expect(serializeBackup(EMPTY_TABLES, local).filename).toBe(
      'cuojian-backup-20240105-0703.json',
    );
  });
});

describe('导出 CSV', () => {
  it('csvEscape：含逗号 / 引号 / 换行的字段按标准 CSV 转义', () => {
    expect(csvEscape('摩尔')).toBe('摩尔');
    expect(csvEscape('')).toBe('');
    expect(csvEscape('甲,乙')).toBe('"甲,乙"');
    expect(csvEscape('他说"好"')).toBe('"他说""好"""');
    expect(csvEscape('第一行\n第二行')).toBe('"第一行\n第二行"');
  });

  it('toCsv：带 UTF-8 BOM、表头固定，选择题答案输出正确选项的文本', async () => {
    const repo = await seedRepo();
    const csv = toCsv(await repo.listBundles());

    // BOM 是 Excel 认 UTF-8 的唯一线索，漏了中文全是乱码
    expect(csv.startsWith('\uFEFF')).toBe(true);
    const lines = csv.slice(1).split('\r\n');
    expect(lines[0]).toBe('题干,题型,选项,答案,学科,星数,错次');
    // listBundles 按 createdAt 倒序：填空题在前（没有选项，选项列留空），选择题在后
    expect(lines[1]).toBe('水的化学式,填空,,H2O/h2o,,0,0');
    // 题干里有逗号，必须被引号包住，否则 Excel 会把一格拆成两格
    expect(lines[2]).toBe('"物质的量单位是,摩尔吗",单选,摩尔；千克,摩尔,化学,1,1');
    expect(lines[3]).toBe('');
  });

  it('toCsv：多空用 ; 分隔，同一空的多个可接受写法用 / 分隔', async () => {
    const repo = new MemoryRepository();
    await repo.createQuestion(blankInput('两个空', [['甲', 'A'], ['乙']]), T0);
    const csv = toCsv(await repo.listBundles());
    expect(csv).toContain(',甲/A;乙,');
  });
});

describe('parseBackup 拒绝脏文件', () => {
  it('拒绝非 JSON 文本', () => {
    expect(() => parseBackup('这不是 JSON')).toThrow(BackupValidationError);
    expect(() => parseBackup('{"schemaVersion":1,')).toThrow(/不是合法的 JSON/);
  });

  it('拒绝空文本和只有空白的文本', () => {
    for (const text of ['', '   ', '\n\t \r\n']) {
      expect(() => parseBackup(text)).toThrow(/备份内容是空的/);
    }
  });

  it('拒绝缺表的备份（少了 tag）', async () => {
    const payload = await validPayload();
    const tables = tablesWith(payload, 'tag', payload.tables.tag);
    delete tables.tag;
    expect(() => parseBackup(textWith(payload, { tables }))).toThrow(/缺少表 tag/);
  });

  it('拒绝 schemaVersion 不是 1 的备份', async () => {
    const payload = await validPayload();
    expect(() => parseBackup(textWith(payload, { schemaVersion: 2 }))).toThrow(
      /备份版本不支持：2/,
    );
    expect(() => parseBackup(textWith(payload, { schemaVersion: '1' }))).toThrow(
      /备份版本不支持/,
    );
  });

  it('拒绝字段类型错的备份（difficulty 被写成字符串）', async () => {
    const payload = await validPayload();
    const broken = payload.tables.question.map((row, index) =>
      index === 0 ? { ...row, difficulty: '3' } : row,
    );
    const tables = tablesWith(payload, 'question', broken);
    expect(() => parseBackup(textWith(payload, { tables }))).toThrow(
      /question\[0\]\.difficulty 必须是数字/,
    );
  });

  it('拒绝 counts 与数组长度不符的备份', async () => {
    const payload = await validPayload();
    const counts = { ...payload.counts, attempt: payload.counts.attempt + 1 };
    expect(() => parseBackup(textWith(payload, { counts }))).toThrow(
      /counts\.attempt 写的是 3，实际有 2 条/,
    );
  });

  it('拒绝 0 道题的备份（避免误选空包把题库清空）', async () => {
    const payload = await validPayload();
    const empty: Record<string, unknown> = {};
    for (const name of TABLE_NAMES) empty[name] = [];
    const counts = {
      question: 0,
      option: 0,
      answer: 0,
      card: 0,
      attempt: 0,
      session: 0,
      tag: 0,
      setting: 0,
      queue_item: 0,
    };
    expect(() => parseBackup(textWith(payload, { tables: empty, counts }))).toThrow(
      /没有任何题目/,
    );
  });

  it('拒绝引用悬空的备份（option 指向不存在的题目）', async () => {
    const payload = await validPayload();
    const orphan = payload.tables.option.map((row) => ({ ...row, questionId: 'ghost-q' }));
    const tables = tablesWith(payload, 'option', orphan);
    expect(() => parseBackup(textWith(payload, { tables }))).toThrow(
      /option\.questionId 指向的题目 ghost-q/,
    );
  });
});

describe('往返：dump → serialize → parse → replaceTables → dump', () => {
  it('9 张表完全一致，队列顺序不变，attempt 与 graderVersion 不被改写', async () => {
    const source = await seedRepo();
    const before = await source.dumpTables();
    const { json } = serializeBackup(before, T0 + DAY);
    const payload = parseBackup(json);

    const target = new MemoryRepository();
    await target.replaceTables(payload.tables);
    const after = await target.dumpTables();

    for (const name of TABLE_NAMES) {
      expect(after[name]).toEqual(before[name]);
    }
    // 队列按 pos 还原：导入后先出的还是同一道题
    expect(after.queue_item.map((item) => item.questionId)).toEqual(
      before.queue_item.map((item) => item.questionId),
    );
    expect(after.attempt.map((row) => row.graderVersion)).toEqual([1, 1]);

    // 恢复后还能接着练：队列与 pendingChoice 都回到导入时的样子
    const restored = await target.loadRound();
    expect(restored?.pending).toEqual([before.queue_item[0].questionId, before.queue_item[1].questionId]);
    expect(restored?.pendingChoice?.questionId).toBe(payload.tables.question[0].id);
    expect(restored?.mastery).toEqual({ [payload.tables.question[0].id]: 6 });
    expect(restored?.timing).toEqual({
      questionId: payload.tables.question[1].id,
      elapsedMs: 1200,
    });
  });
});

describe('导入失败必须整体回滚', () => {
  it('option 引用不完整的表：replaceTables 抛错，原库 dump 一个字节都没变', async () => {
    const repo = await seedRepo();
    const before = await repo.dumpTables();
    const broken: BackupTables = {
      ...before,
      option: [
        {
          id: 'ghost-o1',
          questionId: 'ghost-question',
          ord: 0,
          text: '悬空选项',
          isCorrect: true,
          positional: false,
          deletedAt: null,
        },
      ],
    };

    await expect(repo.replaceTables(broken)).rejects.toThrow(/option\.questionId/);
    expect(await repo.dumpTables()).toEqual(before);
  });

  it('队列 pos 重复的表：replaceTables 抛错，原库仍然可读可练', async () => {
    const repo = await seedRepo();
    const before = await repo.dumpTables();
    const [first, second] = before.question;
    const broken: BackupTables = {
      ...before,
      // 两道不同的题占了同一个位置：恢复后先出哪道就说不清了
      queue_item: [
        { questionId: first.id, pos: 0 },
        { questionId: second.id, pos: 0 },
      ],
    };

    await expect(repo.replaceTables(broken)).rejects.toThrow(/队列位置重复/);
    expect(await repo.dumpTables()).toEqual(before);
    expect(await repo.listBundles()).toHaveLength(2);
  });

  it('queue_item 有题但 setting 缺 activeRound：parseBackup 与 replaceTables 都拒绝，原库不变', async () => {
    const payload = await validPayload();
    // 合法数据里 activeRound 与队列是一起写的：这里只删 activeRound 那行、保留 queue_item
    const setting = payload.tables.setting.filter(
      (row) => row.key !== SETTING_KEYS.activeRound,
    );
    const tables = tablesWith(payload, 'setting', setting);
    const counts = { ...payload.counts, setting: payload.counts.setting - 1 };
    expect(() => parseBackup(textWith(payload, { tables, counts }))).toThrow(/activeRound/);

    // 同一份不自洽的表直接喂给 MemoryRepository：必须抛错，且原库一条都没变
    const repo = await seedRepo();
    const before = await repo.dumpTables();
    const broken: BackupTables = { ...payload.tables, setting };
    await expect(repo.replaceTables(broken)).rejects.toThrow(/activeRound/);
    expect(await repo.dumpTables()).toEqual(before);
  });
});

describe('P0-B activeRound 字段校验', () => {
  /** activeRound 里那一串 JSON 的合法样板：队列用 [] 表示刚结束一轮 */
  const VALID_ROUND: Record<string, unknown> = {
    sessionId: 'session-1',
    pending: [],
    served: 1,
    total: 3,
    correct: 1,
    startedAt: T0 + 2000,
    pendingChoice: null,
    finishedAt: null,
    mastery: {},
    timing: null,
  };

  /** 只替换 setting 里 activeRound 那行的 value，行数不变，所以 counts 不用动 */
  function tablesWithRound(
    payload: BackupPayload,
    round: Record<string, unknown>,
  ): Record<string, unknown> {
    const setting = payload.tables.setting.map((row) =>
      row.key === SETTING_KEYS.activeRound ? { ...row, value: JSON.stringify(round) } : row,
    );
    return tablesWith(payload, 'setting', setting);
  }

  it('缺字段：没有 startedAt 的 round 被拒绝', async () => {
    const payload = await validPayload();
    const round: Record<string, unknown> = { ...VALID_ROUND };
    delete round.startedAt;
    // 旧实现只判 isPlainObject：这串 JSON 会原样进 loadRound，下次开练习页才炸
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, round) })),
    ).toThrow(/setting\.activeRound 字段不合法：startedAt 必须是有限数字/);
  });

  it('类型错：served 写成字符串被拒绝', async () => {
    const payload = await validPayload();
    const round: Record<string, unknown> = { ...VALID_ROUND, served: '1' };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, round) })),
    ).toThrow(/setting\.activeRound 字段不合法：served 必须是有限数字/);
  });

  it('pending 里混入非字符串被拒绝', async () => {
    const payload = await validPayload();
    const round: Record<string, unknown> = { ...VALID_ROUND, pending: ['q-1', 2] };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, round) })),
    ).toThrow(/setting\.activeRound 字段不合法：pending 必须是字符串数组/);
  });

  it('pendingChoice 缺 askedAt 被拒绝', async () => {
    const payload = await validPayload();
    const round: Record<string, unknown> = {
      ...VALID_ROUND,
      pendingChoice: { questionId: 'q-1' },
    };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, round) })),
    ).toThrow(/setting\.activeRound 字段不合法：pendingChoice\.askedAt 必须是有限数字/);
  });

  it('合法 round（pending 为空数组、pendingChoice 为 null）仍然通过', async () => {
    const payload = await validPayload();
    const parsed = parseBackup(textWith(payload, { tables: tablesWithRound(payload, VALID_ROUND) }));
    // 通过校验后 activeRound 原样留在 setting 里，没被改写
    const row = parsed.tables.setting.find((item) => item.key === SETTING_KEYS.activeRound);
    expect(row?.value).toBe(JSON.stringify(VALID_ROUND));
  });

  it('旧备份缺少 mastery / timing 仍通过，恢复后按空掌握与无计时归一化', async () => {
    const payload = await validPayload();
    const legacy: Record<string, unknown> = { ...VALID_ROUND };
    delete legacy.mastery;
    delete legacy.timing;
    const parsed = parseBackup(textWith(payload, { tables: tablesWithRound(payload, legacy) }));
    const target = new MemoryRepository();
    await target.replaceTables(parsed.tables);
    const restored = await target.loadRound();
    expect(restored?.mastery).toEqual({});
    expect(restored?.timing).toBeNull();
  });

  it('mastery 或 timing 脏值被拒绝', async () => {
    const payload = await validPayload();
    const badMastery = { ...VALID_ROUND, mastery: { 'q-1': -1 } };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, badMastery) })),
    ).toThrow(/mastery\.q-1 必须是非负有限数字/);
    const badTiming = {
      ...VALID_ROUND,
      timing: { questionId: 'q-1', elapsedMs: -5 },
    };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, badTiming) })),
    ).toThrow(/timing\.elapsedMs 必须是非负有限数字/);
    const notObject = { ...VALID_ROUND, mastery: [] };
    expect(() =>
      parseBackup(textWith(payload, { tables: tablesWithRound(payload, notObject) })),
    ).toThrow(/mastery 必须是对象/);
  });
});
