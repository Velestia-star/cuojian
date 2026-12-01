// 备份文件的产出逻辑：文件名、JSON 序列化、题目级 CSV。
// 全部是纯函数（入参只有数据和注入的 now），组件不读时钟，单测才好写。

import type { BackupCounts, BackupTables, BackupPayload, TableName } from '../../db/backupTypes';
import { BACKUP_SCHEMA_VERSION, TABLE_NAMES, countsOf } from '../../db/backupTypes';
import type { QuestionBundle, QuestionRow } from '../../types';

export interface SerializedBackup {
  filename: string;
  json: string;
  counts: BackupCounts;
}

/**
 * 导入分两步：先把整库替换掉，再刷新界面状态。
 * 第二步失败时数据其实已经是备份里的了，不能再对用户说「原数据未变」，
 * 所以单独用这个类型把「数据库已替换，但后续刷新失败」的事实带到 UI 层。
 * 放在这里是因为 store 和 importFlow 都已依赖本模块，不需要新的依赖方向。
 */
export class ImportAppliedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ImportAppliedError';
  }
}

const pad2 = (value: number): string => String(value).padStart(2, '0');

/**
 * 文件名用本地时间：用户在下载目录里一眼能对上是哪天导的。
 * 手写 pad 而不是引第三方库——只有这一处需要格式化，加依赖不值。
 */
export function formatStamp(ms: number): string {
  const date = new Date(ms);
  const year = date.getFullYear();
  const month = pad2(date.getMonth() + 1);
  const day = pad2(date.getDate());
  return `${year}${month}${day}-${pad2(date.getHours())}${pad2(date.getMinutes())}`;
}

/** 「最近备份时间」的展示格式，同样只接收毫秒，不自己取当前时间。 */
export function formatDateTime(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())} ${pad2(date.getHours())}:${pad2(date.getMinutes())}`;
}

export function backupFilename(ms: number): string {
  return `cuojian-backup-${formatStamp(ms)}.json`;
}

export function csvFilename(ms: number): string {
  return `cuojian-questions-${formatStamp(ms)}.csv`;
}

/** 2 空格缩进：备份文件是给人留着看的，行内一眼能改坏的时间线也更好读。 */
export function serializeBackup(tables: BackupTables, now: number): SerializedBackup {
  const counts = countsOf(tables);
  const payload: BackupPayload = {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: now,
    counts,
    tables,
  };
  return { filename: backupFilename(now), json: JSON.stringify(payload, null, 2), counts };
}

/** CSV 表头固定，顺序改了会让用户自己的旧表格对不上列。 */
export const CSV_HEADER = ['题干', '题型', '选项', '答案', '学科', '星数', '错次'] as const;

/**
 * 答案列的分隔符：多空之间用 `;`，同一个空的多种可接受写法用 `/`。
 * 选 ASCII 是因为 Excel 里不容易和中文标点混看；两个符号都由单测钉住。
 */
export const CSV_BLANK_SEPARATOR = ';';
export const CSV_ACCEPT_SEPARATOR = '/';

/** 标准 CSV 转义：含 , " \n \r 才加引号，内部引号翻倍。 */
export function csvEscape(field: string): string {
  if (!/[",\n\r]/.test(field)) return field;
  return `"${field.replace(/"/g, '""')}"`;
}

function kindText(question: QuestionRow): string {
  if (question.kind === 'blank') return '填空';
  return question.multi ? '多选' : '单选';
}

/** 选项列：已软删除的选项不展示，否则用户会看到自己删掉的内容。 */
function optionsText(bundle: QuestionBundle): string {
  return bundle.options
    .filter((option) => option.deletedAt === null)
    .map((option) => option.text)
    .join('；');
}

/**
 * 答案列：
 * - 选择题输出正确选项的文本（与判定口径一致，软删除的正确项不算答案）；
 * - 填空题按空分组输出可接受写法。
 */
function answerText(bundle: QuestionBundle): string {
  if (bundle.question.kind === 'choice') {
    return bundle.options
      .filter((option) => option.isCorrect && option.deletedAt === null)
      .map((option) => option.text)
      .join(CSV_BLANK_SEPARATOR);
  }
  const groups = new Map<number, string[]>();
  for (const blank of bundle.blanks) {
    const list = groups.get(blank.blankIndex) ?? [];
    list.push(blank.text);
    groups.set(blank.blankIndex, list);
  }
  return [...groups.keys()]
    .sort((a, b) => a - b)
    .map((index) => (groups.get(index) ?? []).join(CSV_ACCEPT_SEPARATOR))
    .join(CSV_BLANK_SEPARATOR);
}

/**
 * 题目级可读导出。加 BOM（\uFEFF）是因为 Excel 只有看到它才按 UTF-8 打开，
 * 否则中文全是乱码；换行用 CRLF 也是 Excel 的默认预期。
 */
export function toCsv(bundles: readonly QuestionBundle[]): string {
  const lines: string[] = [CSV_HEADER.join(',')];
  for (const bundle of bundles) {
    const cells: string[] = [
      bundle.question.stem,
      kindText(bundle.question),
      optionsText(bundle),
      answerText(bundle),
      bundle.question.subject ?? '',
      String(bundle.card.stars),
      String(bundle.card.wrongCount),
    ];
    lines.push(cells.map(csvEscape).join(','));
  }
  return `\uFEFF${lines.join('\r\n')}\r\n`;
}

const COUNT_LABELS: Record<TableName, string> = {
  question: '题目',
  option: '选项',
  answer: '填空答案',
  card: '卡片',
  attempt: '作答记录',
  session: '轮次',
  tag: '标签',
  setting: '设置',
  queue_item: '队列',
};

/** 导入确认框里那一行条数：用户得先看清「会覆盖掉多少东西」。 */
export function describeCounts(counts: BackupCounts): string {
  return TABLE_NAMES.map((name) => `${COUNT_LABELS[name]} ${counts[name]}`).join(' · ');
}

export function importConfirmText(counts: BackupCounts): string {
  return [
    '导入会整表替换本机全部数据，且无法撤销。',
    `这份备份包含：${describeCounts(counts)}。`,
    '导入前会自动下载一份当前数据的 JSON 备份。继续吗？',
  ].join('\n');
}
