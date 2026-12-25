import type {
  AttemptRow,
  NewQuestionInput,
  QuestionBundle,
  RoundState,
} from '../types';
import type { BackupTables } from './backupTypes';
import type { TransferPackage } from './transferTypes';

export interface AttemptRecord {
  questionId: string;
  sessionId: string;
  isCorrect: boolean;
  /** 选择题传 option id 数组；填空题传逐空文本数组 */
  userAnswer: string;
  durationMs: number;
  graderVersion: number;
}

/**
 * 业务层唯一的数据入口。组件不允许直接碰 Dexie/IndexedDB，
 * 以后换 SQLite（Capacitor）只需要再实现一个 Repository。
 */
export interface Repository {
  listBundles(): Promise<QuestionBundle[]>;
  getBundle(id: string): Promise<QuestionBundle | null>;
  createQuestion(input: NewQuestionInput, now: number): Promise<QuestionBundle>;

  /** R15：软删除，历史 attempt 保留；恢复时清 archivedAt */
  archiveQuestion(id: string, now: number): Promise<void>;
  restoreQuestion(id: string, now: number): Promise<void>;

  /** R11：只追加；同时推卡片状态（wrongCount / stars / lastResult） */
  appendAttempt(record: AttemptRecord, now: number): Promise<void>;
  listAttempts(questionId: string): Promise<AttemptRow[]>;

  createSession(id: string, now: number): Promise<void>;
  finishSession(
    id: string,
    now: number,
    total: number,
    correct: number,
  ): Promise<void>;

  /** R12：退出再进接着上次的队列，不重新打乱 */
  saveRound(round: RoundState): Promise<void>;
  loadRound(): Promise<RoundState | null>;
  clearRound(): Promise<void>;

  /** P0-A：9 张表的全量快照，用来导出 JSON 备份 */
  dumpTables(): Promise<BackupTables>;
  /**
   * P0-A：整表替换（导入/恢复）。实现必须在单事务里 clear→bulkPut，
   * 任何异常整体回滚；校验放在写库之前，校验失败不许碰已有数据。
   */
  replaceTables(tables: BackupTables): Promise<void>;

  /** 杂项设置读写；round 不走这里（它有 saveRound/loadRound 的专用语义） */
  getSetting(key: string): Promise<string | null>;
  putSetting(key: string, value: string): Promise<void>;

  /**
   * 互传：把另一台设备发来的题目合并进本机。
   * 按题目 id 去重，已存在的题整题跳过（不覆盖本机数据）；新题的卡片状态从 0 开始。
   * 不碰 attempt / session / 当前队列（R11/R12 不受影响）。
   */
  mergeTransferQuestions(
    pkg: TransferPackage,
    now: number,
  ): Promise<{ added: number; skipped: number }>;
}

/** 主题、上次导出时间这类杂项都放 setting 表，不新建表。 */
export const SETTING_KEYS = {
  activeRound: 'activeRound',
  /** 毫秒时间戳字符串：备份提醒按它算「多少天没备份」 */
  lastBackupAt: 'lastBackupAt',
  /** 学科分组 JSON 字符串；脏数据由 parseSubjectGroups 兜底，不进备份拒绝规则 */
  subjectGroups: 'subjectGroups',
} as const;
