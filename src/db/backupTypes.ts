// 备份文件的形状与校验规则。
// 这里只放纯逻辑（不含 IndexedDB / DOM / 时钟），因为同一套规则有两个调用方：
//   1) 导入前的 parseBackup —— 拒绝脏文件；
//   2) 写库前的 replaceTables —— 拒绝会让库不自洽的表。
// 两个入口共用 assertTablesIntegrity，规则不会随时间漂移成两套。

import type {
  AttemptRow,
  BlankAnswerRow,
  CardRow,
  OptionRow,
  QuestionRow,
  QueueItemRow,
  SessionRow,
  SettingRow,
} from '../types';
import type { TagRow } from './db';
import { SETTING_KEYS } from './repository';

/** 9 张表的全量快照，字段形状与数据库行一一对应。 */
export interface BackupTables {
  question: QuestionRow[];
  option: OptionRow[];
  answer: BlankAnswerRow[];
  card: CardRow[];
  attempt: AttemptRow[];
  session: SessionRow[];
  tag: TagRow[];
  setting: SettingRow[];
  queue_item: QueueItemRow[];
}

export type TableName = keyof BackupTables;

/** 每张表的行数，写进备份文件里当「账面对数」。 */
export type BackupCounts = { [K in TableName]: number };

/** 备份文件的顶层结构。schemaVersion 一旦改动，旧文件就用不了，必须显式升版本。 */
export interface BackupPayload {
  schemaVersion: number;
  exportedAt: number;
  counts: BackupCounts;
  tables: BackupTables;
}

export const BACKUP_SCHEMA_VERSION = 1;

/** 顺序固定：导出的 counts 键序、报错文案、CSV 之外的表格都按它排。 */
export const TABLE_NAMES = [
  'question',
  'option',
  'answer',
  'card',
  'attempt',
  'session',
  'tag',
  'setting',
  'queue_item',
] as const;

/**
 * 只知道「是数组」的表。
 * 校验函数吃这个宽类型，校验通过后由 toTables 收窄成 BackupTables，
 * 这样可以先校验再把外部 JSON 当行对象用，避免出现「还没验就断言」。
 */
export type LooseTables = { readonly [K in TableName]: readonly unknown[] };

/** 校验失败一律抛这个，UI 直接把 message 显示给用户，所以文案要能看懂。 */
export class BackupValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'BackupValidationError';
  }
}

type FieldKind = 'string' | 'number' | 'boolean' | 'string|null' | 'number|null';

interface TableSpec {
  /** 主键：重复会让 bulkPut 静默覆盖，必须提前拦下来 */
  pk: string;
  fields: Record<string, FieldKind>;
  /** 可空枚举：null 放行，非 null 时必须命中 */
  enums?: Record<string, readonly string[]>;
}

// 字段清单就是「备份能不能被信任」的边界：多出来的字段忽略，缺字段/类型错一律拒绝。
const TABLE_SPECS: Record<TableName, TableSpec> = {
  question: {
    pk: 'id',
    fields: {
      id: 'string',
      kind: 'string',
      stem: 'string',
      explanation: 'string|null',
      subject: 'string|null',
      difficulty: 'number',
      multi: 'boolean',
      shuffleLocked: 'boolean',
      blankStrict: 'boolean',
      ignoreCase: 'boolean',
      revision: 'number',
      archivedAt: 'number|null',
      createdAt: 'number',
      updatedAt: 'number',
    },
    enums: { kind: ['choice', 'blank'] },
  },
  option: {
    pk: 'id',
    fields: {
      id: 'string',
      questionId: 'string',
      ord: 'number',
      text: 'string',
      isCorrect: 'boolean',
      positional: 'boolean',
      deletedAt: 'number|null',
    },
  },
  answer: {
    pk: 'id',
    fields: {
      id: 'string',
      questionId: 'string',
      blankIndex: 'number',
      text: 'string',
    },
  },
  card: {
    pk: 'questionId',
    fields: {
      questionId: 'string',
      wrongCount: 'number',
      stars: 'number',
      lastResult: 'string|null',
      lastSeenAt: 'number|null',
      inQueue: 'boolean',
    },
    enums: { lastResult: ['wrong', 'right'] },
  },
  attempt: {
    pk: 'id',
    fields: {
      id: 'string',
      questionId: 'string',
      sessionId: 'string',
      isCorrect: 'boolean',
      userAnswer: 'string',
      durationMs: 'number',
      createdAt: 'number',
      graderVersion: 'number',
    },
  },
  session: {
    pk: 'id',
    fields: {
      id: 'string',
      startedAt: 'number',
      endedAt: 'number|null',
      total: 'number',
      correct: 'number',
    },
  },
  tag: {
    pk: 'id',
    fields: {
      id: 'string',
      name: 'string',
      createdAt: 'number',
    },
  },
  setting: {
    pk: 'key',
    fields: {
      key: 'string',
      value: 'string',
    },
  },
  queue_item: {
    pk: 'questionId',
    fields: {
      questionId: 'string',
      pos: 'number',
    },
  },
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fieldProblem(value: unknown, kind: FieldKind): string | null {
  if (value === null) return kind.includes('|null') ? null : '不能为 null';
  if (kind.startsWith('string')) return typeof value === 'string' ? null : '必须是字符串';
  if (kind.startsWith('number')) {
    return typeof value === 'number' && Number.isFinite(value) ? null : '必须是数字';
  }
  return typeof value === 'boolean' ? null : '必须是布尔值';
}

function collectRowProblems(
  name: TableName,
  rows: readonly unknown[],
  out: string[],
): void {
  const spec = TABLE_SPECS[name];
  const seenIds = new Set<string>();
  rows.forEach((row, index) => {
    const at = `${name}[${index}]`;
    if (!isPlainObject(row)) {
      out.push(`${at} 不是对象`);
      return;
    }
    for (const [field, kind] of Object.entries(spec.fields)) {
      const value = row[field];
      const problem = fieldProblem(value, kind);
      if (problem !== null) out.push(`${at}.${field} ${problem}`);
      const allowed = spec.enums?.[field];
      if (allowed !== undefined && typeof value === 'string' && !allowed.includes(value)) {
        out.push(`${at}.${field} 只能是 ${allowed.join(' / ')}`);
      }
    }
    const pk = row[spec.pk];
    if (typeof pk === 'string') {
      if (seenIds.has(pk)) out.push(`${at} 主键 ${spec.pk} 重复：${pk}`);
      seenIds.add(pk);
    }
  });
}

function checkCounts(tables: LooseTables, counts: BackupCounts): void {
  for (const name of TABLE_NAMES) {
    const actual = tables[name].length;
    if (counts[name] !== actual) {
      throw new BackupValidationError(
        `counts.${name} 写的是 ${counts[name]}，实际有 ${actual} 条`,
      );
    }
  }
}

/** 引用完整性：任何一条子行都必须指向存在的父行，否则导入后会出现「孤儿题/孤儿作答」。 */
function checkReferences(tables: BackupTables): void {
  const questionIds = new Set(tables.question.map((row) => row.id));
  if (questionIds.size === 0) {
    // 0 题的包几乎一定是拿错了文件；直接放行会静默把整个题库清空
    throw new BackupValidationError('备份里没有任何题目，拒绝导入');
  }
  const sessionIds = new Set(tables.session.map((row) => row.id));

  const requireQuestion = (label: string, ids: readonly string[]): void => {
    for (const id of ids) {
      if (!questionIds.has(id)) {
        throw new BackupValidationError(`${label} 指向的题目 ${id} 在备份里不存在`);
      }
    }
  };

  requireQuestion('option.questionId', tables.option.map((row) => row.questionId));
  requireQuestion('answer.questionId', tables.answer.map((row) => row.questionId));
  requireQuestion('card.questionId', tables.card.map((row) => row.questionId));
  requireQuestion('attempt.questionId', tables.attempt.map((row) => row.questionId));
  requireQuestion('queue_item.questionId', tables.queue_item.map((row) => row.questionId));

  for (const attempt of tables.attempt) {
    if (attempt.sessionId !== '' && !sessionIds.has(attempt.sessionId)) {
      throw new BackupValidationError(
        `attempt.sessionId 指向的轮次 ${attempt.sessionId} 在备份里不存在`,
      );
    }
  }
}

/** 队列 pos 决定恢复后先出哪道题：重复或负数都会让队列变成不确定态。 */
function checkQueuePositions(tables: BackupTables): void {
  const seen = new Set<number>();
  for (const item of tables.queue_item) {
    if (!Number.isInteger(item.pos) || item.pos < 0) {
      throw new BackupValidationError(`队列位置必须是非负整数，收到 ${String(item.pos)}`);
    }
    if (seen.has(item.pos)) {
      throw new BackupValidationError(`队列位置重复：${item.pos}`);
    }
    seen.add(item.pos);
  }
}

/** activeRound 是 JSON 字符串；解析不了就等于导入后一进练习页就崩。 */
function checkActiveRound(tables: BackupTables): void {
  const row = tables.setting.find((item) => item.key === SETTING_KEYS.activeRound);
  if (row === undefined) {
    // 队列有题却没有 activeRound 属于不自洽：MemoryRepository 会把队列丢掉、
    // Dexie 会原样写入，同一份备份在两套实现里 dump 结果不同；导入后队列也必然丢，
    // 所以放在这里统一拒绝，parseBackup 与两套 replaceTables 自动共用同一条规则。
    if (tables.queue_item.length > 0) {
      throw new BackupValidationError(
        '队列缺少 activeRound：queue_item 有题但 setting 里没有 activeRound，导入后会丢队列',
      );
    }
    return;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(row.value);
  } catch {
    throw new BackupValidationError('setting.activeRound 不是合法的 JSON');
  }
  if (!isPlainObject(parsed)) {
    throw new BackupValidationError('setting.activeRound 必须是 JSON 对象');
  }
  const problems = activeRoundProblems(parsed);
  if (problems.length > 0) {
    throw new BackupValidationError(`setting.activeRound 字段不合法：${problems.join('；')}`);
  }
}

/**
 * 只验 RoundState 的字段形状。为什么值得单独写：
 * 这串 JSON 会被 loadRound 原样展开成队列状态，缺一个 startedAt 或把 pending 写成数字，
 * 导入当时不报错，下一次打开练习页才炸；文件是用户手选的外部输入，必须在这道关口拦下。
 */
function activeRoundProblems(round: Record<string, unknown>): string[] {
  const problems: string[] = [];
  const isFiniteNumber = (value: unknown): value is number =>
    typeof value === 'number' && Number.isFinite(value);

  if (typeof round.sessionId !== 'string' || round.sessionId === '') {
    problems.push('sessionId 必须是非空字符串');
  }
  // 空队列合法（一轮刚结束的样子），所以只要求「每项都是字符串」，不要求非空
  const pending = round.pending;
  if (!Array.isArray(pending) || pending.some((id) => typeof id !== 'string')) {
    problems.push('pending 必须是字符串数组');
  }
  for (const field of ['served', 'total', 'correct', 'startedAt']) {
    if (!isFiniteNumber(round[field])) problems.push(`${field} 必须是有限数字`);
  }
  if (round.finishedAt !== null && !isFiniteNumber(round.finishedAt)) {
    problems.push('finishedAt 必须是有限数字或 null');
  }
  const pendingChoice = round.pendingChoice;
  if (pendingChoice !== null) {
    if (!isPlainObject(pendingChoice)) {
      problems.push('pendingChoice 必须是对象或 null');
    } else {
      if (typeof pendingChoice.questionId !== 'string' || pendingChoice.questionId === '') {
        problems.push('pendingChoice.questionId 必须是非空字符串');
      }
      if (!isFiniteNumber(pendingChoice.askedAt)) {
        problems.push('pendingChoice.askedAt 必须是有限数字');
      }
    }
  }
  // D49 新增字段：旧备份没有这两个字段，按空进度 / 无计时兼容；存在时做形状校验
  const mastery = round.mastery;
  if (mastery !== undefined) {
    if (!isPlainObject(mastery)) {
      problems.push('mastery 必须是对象');
    } else {
      for (const [questionId, value] of Object.entries(mastery)) {
        if (questionId === '') {
          problems.push('mastery 的题目标识不能为空');
        }
        if (!isFiniteNumber(value) || value < 0) {
          problems.push(`mastery.${questionId} 必须是非负有限数字`);
        }
      }
    }
  }
  const timing = round.timing;
  if (timing !== undefined && timing !== null) {
    if (!isPlainObject(timing)) {
      problems.push('timing 必须是对象或 null');
    } else {
      if (typeof timing.questionId !== 'string' || timing.questionId === '') {
        problems.push('timing.questionId 必须是非空字符串');
      }
      if (!isFiniteNumber(timing.elapsedMs) || timing.elapsedMs < 0) {
        problems.push('timing.elapsedMs 必须是非负有限数字');
      }
    }
  }
  return problems;
}

/**
 * 校验通过后把「只知道是数组」的表收窄成行类型。
 * 断言紧跟在 assertTablesIntegrity 之后、中间不跨 await，行字段已被逐条验过。
 */
function toTables(tables: LooseTables): BackupTables {
  return {
    question: tables.question as QuestionRow[],
    option: tables.option as OptionRow[],
    answer: tables.answer as BlankAnswerRow[],
    card: tables.card as CardRow[],
    attempt: tables.attempt as AttemptRow[],
    session: tables.session as SessionRow[],
    tag: tables.tag as TagRow[],
    setting: tables.setting as SettingRow[],
    queue_item: tables.queue_item as QueueItemRow[],
  };
}

/**
 * 全量自洽校验：字段类型 → counts → 引用完整性 → queue pos → activeRound。
 * counts 只有在调用方手里有账本时才传（parseBackup 传，replaceTables 不传）。
 */
export function assertTablesIntegrity(
  tables: LooseTables,
  counts?: BackupCounts,
): void {
  const problems: string[] = [];
  for (const name of TABLE_NAMES) {
    collectRowProblems(name, tables[name], problems);
  }
  if (problems.length > 0) {
    // 只回前几条：普通用户看的是第一句，多到十条也没人读完
    const shown = problems.slice(0, 5).join('；');
    const more = problems.length > 5 ? `（另有 ${problems.length - 5} 处问题）` : '';
    throw new BackupValidationError(`备份字段不合法：${shown}${more}`);
  }
  if (counts !== undefined) checkCounts(tables, counts);
  const typed = toTables(tables);
  checkReferences(typed);
  checkQueuePositions(typed);
  checkActiveRound(typed);
}

export function countsOf(tables: LooseTables): BackupCounts {
  return {
    question: tables.question.length,
    option: tables.option.length,
    answer: tables.answer.length,
    card: tables.card.length,
    attempt: tables.attempt.length,
    session: tables.session.length,
    tag: tables.tag.length,
    setting: tables.setting.length,
    queue_item: tables.queue_item.length,
  };
}

function readRows(source: Record<string, unknown>, name: TableName): readonly unknown[] {
  const value = source[name];
  if (!Array.isArray(value)) {
    throw new BackupValidationError(`备份缺少表 ${name}（或它不是数组）`);
  }
  return value;
}

function readLooseTables(source: Record<string, unknown>): LooseTables {
  return {
    question: readRows(source, 'question'),
    option: readRows(source, 'option'),
    answer: readRows(source, 'answer'),
    card: readRows(source, 'card'),
    attempt: readRows(source, 'attempt'),
    session: readRows(source, 'session'),
    tag: readRows(source, 'tag'),
    setting: readRows(source, 'setting'),
    queue_item: readRows(source, 'queue_item'),
  };
}

function readCounts(raw: unknown): BackupCounts {
  if (!isPlainObject(raw)) throw new BackupValidationError('备份缺少 counts');
  const source: Record<string, unknown> = raw;
  const read = (name: TableName): number => {
    const value = source[name];
    if (typeof value !== 'number' || !Number.isInteger(value) || value < 0) {
      throw new BackupValidationError(`counts.${name} 不是非负整数`);
    }
    return value;
  };
  return {
    question: read('question'),
    option: read('option'),
    answer: read('answer'),
    card: read('card'),
    attempt: read('attempt'),
    session: read('session'),
    tag: read('tag'),
    setting: read('setting'),
    queue_item: read('queue_item'),
  };
}

/**
 * 解析并校验一份备份文本。任何一步不过都直接抛 BackupValidationError，
 * 调用方（BackupPage）拿到错误就停手，不碰数据库。
 */
export function parseBackup(text: string): BackupPayload {
  if (text.trim() === '') throw new BackupValidationError('备份内容是空的');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupValidationError('不是合法的 JSON 文件');
  }
  if (!isPlainObject(raw)) throw new BackupValidationError('备份文件的顶层必须是一个对象');
  if (raw.schemaVersion !== BACKUP_SCHEMA_VERSION) {
    throw new BackupValidationError(
      `备份版本不支持：${String(raw.schemaVersion)}（当前只认 ${BACKUP_SCHEMA_VERSION}）`,
    );
  }
  const exportedAt = raw.exportedAt;
  if (typeof exportedAt !== 'number' || !Number.isFinite(exportedAt)) {
    throw new BackupValidationError('备份缺少 exportedAt，或者它不是毫秒时间戳');
  }
  if (!isPlainObject(raw.tables)) throw new BackupValidationError('备份缺少 tables');
  const loose = readLooseTables(raw.tables);
  const counts = readCounts(raw.counts);
  assertTablesIntegrity(loose, counts);
  const tables = toTables(loose);
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt,
    counts: countsOf(tables),
    tables,
  };
}
