// 题目互传包的格式与校验。
// 只传「题目本身」：题干、选项、填空答案，不带星数、错题次数与作答历史（用户确认过）。
// 与备份的区别：备份是整库恢复，互传包是「挑几道题搬到另一台设备」，导入走合并去重。

import type { QuestionKind } from '../types';

export const TRANSFER_KIND = 'cuojian-transfer';
export const TRANSFER_VERSION = 1;
/** 单次互传上限：手机内存与手动勾选的合理范围，防止误选整库或异常文件 */
export const MAX_TRANSFER_QUESTIONS = 2000;

export interface TransferOption {
  id: string;
  ord: number;
  text: string;
  isCorrect: boolean;
  positional: boolean;
}

export interface TransferBlank {
  blankIndex: number;
  /** 该空的可接受写法，至少一条 */
  accepts: string[];
}

export interface TransferQuestion {
  id: string;
  kind: QuestionKind;
  stem: string;
  explanation: string | null;
  subject: string | null;
  difficulty: number;
  multi: boolean;
  shuffleLocked: boolean;
  blankStrict: boolean;
  ignoreCase: boolean;
  options: TransferOption[];
  blanks: TransferBlank[];
}

export interface TransferPackage {
  kind: typeof TRANSFER_KIND;
  version: number;
  exportedAt: number;
  questions: TransferQuestion[];
}

export class TransferValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'TransferValidationError';
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function fail(at: string, message: string): never {
  throw new TransferValidationError(`${at} ${message}`);
}

function readString(source: Record<string, unknown>, key: string, at: string): string {
  const value = source[key];
  if (typeof value !== 'string' || value.trim() === '') fail(`${at}.${key}`, '必须是非空字符串');
  return value;
}

function readNullableString(source: Record<string, unknown>, key: string, at: string): string | null {
  const value = source[key];
  if (value === null) return null;
  if (typeof value !== 'string') fail(`${at}.${key}`, '必须是字符串或 null');
  return value;
}

function readBoolean(source: Record<string, unknown>, key: string, at: string): boolean {
  const value = source[key];
  if (typeof value !== 'boolean') fail(`${at}.${key}`, '必须是布尔值');
  return value;
}

function readFiniteNumber(source: Record<string, unknown>, key: string, at: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) fail(`${at}.${key}`, '必须是有限数字');
  return value;
}

function readChildArray(source: Record<string, unknown>, key: string, at: string): unknown[] {
  const value = source[key];
  if (!Array.isArray(value)) fail(`${at}.${key}`, '必须是数组');
  return value;
}

function readOption(raw: unknown, at: string): TransferOption {
  if (!isPlainObject(raw)) fail(at, '必须是对象');
  const id = readString(raw, 'id', at);
  const ord = readFiniteNumber(raw, 'ord', at);
  if (!Number.isInteger(ord) || ord < 0) fail(`${at}.ord`, '必须是非负整数');
  return {
    id,
    ord,
    text: readString(raw, 'text', at),
    isCorrect: readBoolean(raw, 'isCorrect', at),
    positional: readBoolean(raw, 'positional', at),
  };
}

function readBlank(raw: unknown, at: string): TransferBlank {
  if (!isPlainObject(raw)) fail(at, '必须是对象');
  const blankIndex = readFiniteNumber(raw, 'blankIndex', at);
  if (!Number.isInteger(blankIndex) || blankIndex < 0) {
    fail(`${at}.blankIndex`, '必须是非负整数');
  }
  const accepts = readChildArray(raw, 'accepts', at)
    .map((item, index) => {
      if (typeof item !== 'string' || item.trim() === '') {
        fail(`${at}.accepts[${index}]`, '必须是非空字符串');
      }
      return item.trim();
    });
  if (accepts.length === 0) fail(`${at}.accepts`, '至少要有一种可接受写法');
  return { blankIndex, accepts };
}

function readQuestion(raw: unknown, index: number, seenIds: Set<string>): TransferQuestion {
  const at = `questions[${index}]`;
  if (!isPlainObject(raw)) fail(at, '必须是对象');
  const id = readString(raw, 'id', at);
  if (seenIds.has(id)) fail(at, `题目 id 重复：${id}`);
  seenIds.add(id);

  const kindValue = raw.kind;
  if (kindValue !== 'choice' && kindValue !== 'blank') fail(`${at}.kind`, '只能是 choice 或 blank');
  const kind = kindValue as QuestionKind;

  const options = readChildArray(raw, 'options', at).map((item, optionIndex) =>
    readOption(item, `${at}.options[${optionIndex}]`),
  );
  const blanks = readChildArray(raw, 'blanks', at).map((item, blankIndex) =>
    readBlank(item, `${at}.blanks[${blankIndex}]`),
  );

  if (kind === 'choice') {
    if (options.length < 2 || options.length > 8) {
      fail(`${at}.options`, '选择题必须有 2–8 个选项');
    }
    if (blanks.length > 0) fail(`${at}.blanks`, '选择题不应带填空答案');
    if (!options.some((option) => option.isCorrect)) fail(at, '选择题至少要有一个正确选项');
    const optionIds = new Set(options.map((option) => option.id));
    if (optionIds.size !== options.length) fail(`${at}.options`, '选项 id 重复');
  } else {
    if (options.length > 0) fail(`${at}.options`, '填空题不应带选项');
    if (blanks.length === 0) fail(`${at}.blanks`, '填空题至少要有一个空');
    const blankIndexes = new Set(blanks.map((blank) => blank.blankIndex));
    if (blankIndexes.size !== blanks.length) fail(`${at}.blanks`, '空序号重复');
  }

  return {
    id,
    kind,
    stem: readString(raw, 'stem', at),
    explanation: readNullableString(raw, 'explanation', at),
    subject: readNullableString(raw, 'subject', at),
    difficulty: readFiniteNumber(raw, 'difficulty', at),
    multi: readBoolean(raw, 'multi', at),
    shuffleLocked: readBoolean(raw, 'shuffleLocked', at),
    blankStrict: readBoolean(raw, 'blankStrict', at),
    ignoreCase: readBoolean(raw, 'ignoreCase', at),
    options,
    blanks,
  };
}

/** 校验一份未知 JSON，通过后返回收窄的类型；不通过直接抛错，调用方不许碰数据库。 */
export function validateTransferPackage(raw: unknown): TransferPackage {
  if (!isPlainObject(raw)) fail('文件', '顶层必须是一个对象');
  if (raw.kind !== TRANSFER_KIND) {
    fail('文件', `不是错笺互传包（kind=${String(raw.kind)}）`);
  }
  if (raw.version !== TRANSFER_VERSION) {
    fail('文件', `版本不支持：${String(raw.version)}（当前只认 ${TRANSFER_VERSION}）`);
  }
  const exportedAt = readFiniteNumber(raw, 'exportedAt', '文件');
  const items = readChildArray(raw, 'questions', '文件');
  if (items.length === 0) fail('文件', '题目列表是空的');
  if (items.length > MAX_TRANSFER_QUESTIONS) {
    fail('文件', `一次最多互传 ${MAX_TRANSFER_QUESTIONS} 道题`);
  }
  const seenIds = new Set<string>();
  const questions = items.map((item, index) => readQuestion(item, index, seenIds));
  return {
    kind: TRANSFER_KIND,
    version: TRANSFER_VERSION,
    exportedAt,
    questions,
  };
}

export function parseTransferPackage(text: string): TransferPackage {
  if (text.trim() === '') throw new TransferValidationError('文件是空的');
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new TransferValidationError('不是合法的 JSON 文件');
  }
  return validateTransferPackage(raw);
}
