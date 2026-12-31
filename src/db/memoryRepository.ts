import { starsOf } from '../core/stars';
import { normalizeRoundState } from '../core/roundState';
import type {
  AttemptRow,
  BlankAnswerRow,
  CardRow,
  NewQuestionInput,
  OptionRow,
  QuestionBundle,
  QuestionRow,
  QueueItemRow,
  RoundState,
  SessionRow,
  SettingRow,
} from '../types';
import { assertTablesIntegrity, type BackupTables } from './backupTypes';
import { validateTransferPackage, type TransferPackage } from './transferTypes';
import type { TagRow } from './db';
import { SETTING_KEYS, type AttemptRecord, type Repository } from './repository';

let seq = 0;
const nextId = (prefix: string): string => `${prefix}-${++seq}`;

/** activeRound 存的是「round 去掉 pending」，队列单独存在 queue 表，与 Dexie 的表结构对齐。 */
function parseRound(value: string, pending: string[]): RoundState {
  const parsed: unknown = JSON.parse(value);
  if (typeof parsed !== 'object' || parsed === null) {
    throw new Error('activeRound 必须是 JSON 对象');
  }
  return normalizeRoundState({ ...(parsed as Omit<RoundState, 'pending'>), pending });
}

function pushRow<T>(map: Map<string, T[]>, key: string, row: T): void {
  const list = map.get(key) ?? [];
  list.push(row);
  map.set(key, list);
}

/** 从 setting.activeRound + queue_item 还原出一轮，pos 决定恢复后先出哪道题。 */
function restoreRound(tables: BackupTables): RoundState | null {
  const row = tables.setting.find((item) => item.key === SETTING_KEYS.activeRound);
  if (row === undefined) return null;
  const pending = [...tables.queue_item]
    .sort((a, b) => a.pos - b.pos)
    .map((item) => item.questionId);
  return parseRound(row.value, pending);
}

/**
 * 内存实现：给 store/engine 的单测用。行为必须和 DexieRepository 一致，
 * 否则测试会变成「测了个假的」。
 */
export class MemoryRepository implements Repository {
  private questions = new Map<string, QuestionRow>();
  private options = new Map<string, OptionRow[]>(); // 按 questionId
  private blanks = new Map<string, BlankAnswerRow[]>();
  private cards = new Map<string, CardRow>();
  private attempts: AttemptRow[] = [];
  private sessions = new Map<string, SessionRow>();
  private tags = new Map<string, TagRow>();
  /** activeRound 之外的杂项设置；round 走 saveRound/loadRound */
  private settings = new Map<string, string>();
  private round: RoundState | null = null;

  async listBundles(): Promise<QuestionBundle[]> {
    return [...this.questions.values()]
      .sort((a, b) => b.createdAt - a.createdAt)
      .map((q) => this.bundleOf(q));
  }

  async getBundle(id: string): Promise<QuestionBundle | null> {
    const q = this.questions.get(id);
    return q ? this.bundleOf(q) : null;
  }

  async createQuestion(input: NewQuestionInput, now: number): Promise<QuestionBundle> {
    const id = nextId('q');
    const question: QuestionRow = {
      id,
      kind: input.kind,
      stem: input.stem,
      explanation: input.explanation,
      subject: input.subject,
      difficulty: input.difficulty,
      multi: input.kind === 'choice' ? input.multi : false,
      shuffleLocked: input.shuffleLocked,
      blankStrict: input.blankStrict,
      ignoreCase: input.ignoreCase,
      revision: 1,
      archivedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.questions.set(id, question);
    this.options.set(
      id,
      input.kind === 'choice'
        ? input.options.map((o, i) => ({
            id: `${id}-o${i + 1}`,
            questionId: id,
            ord: i,
            text: o.text,
            isCorrect: o.isCorrect,
            positional: o.positional,
            deletedAt: null,
          }))
        : [],
    );
    this.blanks.set(
      id,
      input.kind === 'blank'
        ? input.blanks.flatMap((b, i) =>
            b.accepts.map((text, n) => ({
              id: `${id}-b${i + 1}-a${n + 1}`,
              questionId: id,
              blankIndex: i,
              text,
            })),
          )
        : [],
    );
    this.cards.set(id, {
      questionId: id,
      wrongCount: 0,
      stars: 0,
      lastResult: null,
      lastSeenAt: null,
      inQueue: true,
    });
    return this.bundleOf(question);
  }

  async archiveQuestion(id: string, now: number): Promise<void> {
    const q = this.questions.get(id);
    if (!q) return;
    this.questions.set(id, { ...q, archivedAt: now, updatedAt: now, revision: q.revision + 1 });
    const card = this.cards.get(id);
    if (card) this.cards.set(id, { ...card, inQueue: false });
  }

  async restoreQuestion(id: string, now: number): Promise<void> {
    const q = this.questions.get(id);
    if (!q) return;
    this.questions.set(id, { ...q, archivedAt: null, updatedAt: now, revision: q.revision + 1 });
    const card = this.cards.get(id);
    if (card) this.cards.set(id, { ...card, inQueue: true });
  }

  async appendAttempt(record: AttemptRecord, now: number): Promise<void> {
    this.attempts.push({
      id: nextId('a'),
      questionId: record.questionId,
      sessionId: record.sessionId,
      isCorrect: record.isCorrect,
      userAnswer: record.userAnswer,
      durationMs: record.durationMs,
      createdAt: now,
      graderVersion: record.graderVersion,
    });
    const card = this.cards.get(record.questionId);
    if (!card) return;
    const wrongCount = card.wrongCount + (record.isCorrect ? 0 : 1);
    this.cards.set(record.questionId, {
      ...card,
      wrongCount,
      stars: starsOf(wrongCount),
      lastResult: record.isCorrect ? 'right' : 'wrong',
      lastSeenAt: now,
    });
  }

  async listAttempts(questionId: string): Promise<AttemptRow[]> {
    return this.attempts.filter((a) => a.questionId === questionId);
  }

  async createSession(id: string, now: number): Promise<void> {
    this.sessions.set(id, { id, startedAt: now, endedAt: null, total: 0, correct: 0 });
  }

  async finishSession(id: string, now: number, total: number, correct: number): Promise<void> {
    const s = this.sessions.get(id);
    if (!s) return;
    this.sessions.set(id, { ...s, endedAt: now, total, correct });
  }

  async saveRound(round: RoundState): Promise<void> {
    this.round = { ...round, pending: [...round.pending] };
  }

  async loadRound(): Promise<RoundState | null> {
    return this.round ? { ...this.round, pending: [...this.round.pending] } : null;
  }

  async clearRound(): Promise<void> {
    this.round = null;
  }

  async dumpTables(): Promise<BackupTables> {
    const setting: SettingRow[] = [...this.settings.entries()].map(([key, value]) => ({
      key,
      value,
    }));
    if (this.round !== null) {
      setting.push({
        key: SETTING_KEYS.activeRound,
        value: JSON.stringify({ ...this.round, pending: [] }),
      });
    }
    const queue_item: QueueItemRow[] = (this.round?.pending ?? []).map((questionId, pos) => ({
      questionId,
      pos,
    }));
    // 每行都复制一份：调用方改动导出结果不能穿透进库内部（否则「导出后原库不变」就成了假象）
    return {
      question: [...this.questions.values()].map((row) => ({ ...row })),
      option: [...this.options.values()].flatMap((rows) => rows.map((row) => ({ ...row }))),
      answer: [...this.blanks.values()].flatMap((rows) => rows.map((row) => ({ ...row }))),
      card: [...this.cards.values()].map((row) => ({ ...row })),
      attempt: this.attempts.map((row) => ({ ...row })),
      session: [...this.sessions.values()].map((row) => ({ ...row })),
      tag: [...this.tags.values()].map((row) => ({ ...row })),
      setting,
      queue_item,
    };
  }

  async replaceTables(tables: BackupTables): Promise<void> {
    // 校验在构造之前：校验失败时 this 上的旧数据一个字节都没被碰过
    assertTablesIntegrity(tables);
    const questions = new Map<string, QuestionRow>();
    const options = new Map<string, OptionRow[]>();
    const blanks = new Map<string, BlankAnswerRow[]>();
    const cards = new Map<string, CardRow>();
    const sessions = new Map<string, SessionRow>();
    const tags = new Map<string, TagRow>();
    const settings = new Map<string, string>();
    for (const row of tables.question) questions.set(row.id, { ...row });
    for (const row of tables.option) pushRow(options, row.questionId, { ...row });
    for (const row of tables.answer) pushRow(blanks, row.questionId, { ...row });
    for (const row of tables.card) cards.set(row.questionId, { ...row });
    for (const row of tables.session) sessions.set(row.id, { ...row });
    for (const row of tables.tag) tags.set(row.id, { ...row });
    for (const row of tables.setting) {
      // activeRound 由 restoreRound 和 queue_item 一起还原，这里再存一遍会自相矛盾
      if (row.key === SETTING_KEYS.activeRound) continue;
      settings.set(row.key, row.value);
    }
    const restored = restoreRound(tables);
    const attempts = tables.attempt.map((row) => ({ ...row }));

    // 全部构造成功，才一次性换掉内部结构：外部看不到「换了一半」的中间态
    this.questions = questions;
    this.options = options;
    this.blanks = blanks;
    this.cards = cards;
    this.attempts = attempts;
    this.sessions = sessions;
    this.tags = tags;
    this.settings = settings;
    this.round = restored;
  }

  async getSetting(key: string): Promise<string | null> {
    if (key === SETTING_KEYS.activeRound) {
      // 与 Dexie 一致：activeRound 是 setting 表里的一行，pending 在 queue 表
      return this.round === null ? null : JSON.stringify({ ...this.round, pending: [] });
    }
    return this.settings.get(key) ?? null;
  }

  async putSetting(key: string, value: string): Promise<void> {
    if (key === SETTING_KEYS.activeRound) {
      this.round = parseRound(value, this.round?.pending ?? []);
      return;
    }
    this.settings.set(key, value);
  }

  async mergeTransferQuestions(
    pkg: TransferPackage,
    now: number,
  ): Promise<{ added: number; skipped: number }> {
    const checked = validateTransferPackage(pkg);
    const fresh = checked.questions.filter((q) => !this.questions.has(q.id));
    for (const q of fresh) {
      this.questions.set(q.id, {
        id: q.id,
        kind: q.kind,
        stem: q.stem,
        explanation: q.explanation,
        subject: q.subject,
        difficulty: q.difficulty,
        multi: q.kind === 'choice' ? q.multi : false,
        shuffleLocked: q.shuffleLocked,
        blankStrict: q.blankStrict,
        ignoreCase: q.ignoreCase,
        revision: 1,
        archivedAt: null,
        createdAt: now,
        updatedAt: now,
      });
      this.options.set(
        q.id,
        q.kind === 'choice'
          ? q.options.map((option, index) => ({
              id: `${q.id}-o${index + 1}`,
              questionId: q.id,
              ord: option.ord,
              text: option.text,
              isCorrect: option.isCorrect,
              positional: option.positional,
              deletedAt: null,
            }))
          : [],
      );
      this.blanks.set(
        q.id,
        q.kind === 'blank'
          ? q.blanks.flatMap((blank) =>
              blank.accepts.map((text, index) => ({
                id: `${q.id}-b${blank.blankIndex + 1}-a${index + 1}`,
                questionId: q.id,
                blankIndex: blank.blankIndex,
                text,
              })),
            )
          : [],
      );
      this.cards.set(q.id, {
        questionId: q.id,
        wrongCount: 0,
        stars: 0,
        lastResult: null,
        lastSeenAt: null,
        inQueue: true,
      });
    }
    return { added: fresh.length, skipped: checked.questions.length - fresh.length };
  }

  private bundleOf(q: QuestionRow): QuestionBundle {
    return {
      question: q,
      options: [...(this.options.get(q.id) ?? [])].sort((a, b) => a.ord - b.ord),
      blanks: [...(this.blanks.get(q.id) ?? [])].sort((a, b) => a.blankIndex - b.blankIndex),
      card: this.cards.get(q.id) ?? {
        questionId: q.id,
        wrongCount: 0,
        stars: 0,
        lastResult: null,
        lastSeenAt: null,
        inQueue: true,
      },
    };
  }
}
