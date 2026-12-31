import { addMasteryPoints, answerPoints, isMastered } from '../../core/mastery';
import type { Rng } from '../../core/rng';
import { DEFAULT_QUEUE, reinsert } from '../../core/scheduler';
import { shuffle } from '../../core/shuffle';
import type { QuestionKind, RoundState } from '../../types';

/** R13：单轮上限。到线就进结算，避免 A 模型下永远刷不完。 */
export const MAX_PER_ROUND = 50;

/** 开新一轮：整池打乱一次，之后只靠重插维护顺序（R12 恢复的也是这个顺序）。 */
export function startRound(
  poolIds: readonly string[],
  rng: Rng,
  now: number,
  sessionId: string,
): RoundState {
  const unique = Array.from(new Set(poolIds));
  const pending = shuffle(unique, rng).slice(0, MAX_PER_ROUND);
  return {
    sessionId,
    pending,
    served: 0,
    total: pending.length,
    correct: 0,
    startedAt: now,
    pendingChoice: null,
    finishedAt: pending.length === 0 ? now : null,
    mastery: {},
    timing: null,
  };
}

/** pending[0] 恒为当前题；取题不修改队列。 */
export function currentQuestionId(round: RoundState): string | null {
  return round.pending[0] ?? null;
}

/**
 * 进度口径：已作答 / (已作答 + 还在队列里 + 正在等二选一的那道)。
 * 用移动分母而不是固定题数，是因为 A 模型下重插会让题目总数变化，固定分母会算歪。
 */
export function progressOf(round: RoundState): { served: number; total: number } {
  return {
    served: round.served,
    total: round.served + round.pending.length + (round.pendingChoice ? 1 : 0),
  };
}

export function isRoundOver(round: RoundState): boolean {
  return round.finishedAt !== null;
}

function withoutMastery(mastery: Record<string, number>, questionId: string): Record<string, number> {
  const next = { ...mastery };
  delete next[questionId];
  return next;
}

/** 答错：R5 / D49 —— 计错、本轮掌握点清零、重新排队、不弹窗。 */
export function applyWrong(
  round: RoundState,
  rng: Rng,
  now: number,
  stars = 0,
): RoundState {
  const id = currentQuestionId(round);
  if (id === null) return round;
  const pending = reinsert(round.pending.slice(1), id, rng, DEFAULT_QUEUE, stars);
  const mastery = withoutMastery(round.mastery, id);
  const served = round.served + 1;
  return finishIfNeeded(
    { ...round, pending, served, mastery, timing: null },
    now,
  );
}

export interface CorrectContext {
  wrongCount: number;
  kind: QuestionKind;
  multi: boolean;
  /** 本题有效作答时间（只算作答页前台可见时间） */
  durationMs: number;
}

/**
 * 答对第一步：R6 / D49 —— 按用时增加本轮掌握点，先把题取走，等用户选保留还是划去。
 * 是否达到掌握目标由 applyKeep / UI 依据目标值判断（目标取自题卡 wrongCount）。
 */
export function applyCorrect(
  round: RoundState,
  now: number,
  context: CorrectContext,
): RoundState {
  const id = currentQuestionId(round);
  if (id === null) return round;
  const gained = answerPoints(context.durationMs, context.kind, context.multi);
  const points = addMasteryPoints(round.mastery[id] ?? 0, gained);
  return {
    ...round,
    pending: round.pending.slice(1),
    served: round.served + 1,
    correct: round.correct + 1,
    pendingChoice: { questionId: id, askedAt: now },
    mastery: { ...round.mastery, [id]: points },
    timing: null,
  };
}

/**
 * 答对 + 保留 / 下一题：未达掌握目标则重插；达到目标则移出本轮队列（不归档，下一轮仍会入池）。
 * stars 参与重插尾部窗口（D49），wrongCount 决定掌握目标。
 */
export function applyKeep(
  round: RoundState,
  rng: Rng,
  now: number,
  wrongCount = 0,
  stars = 0,
): RoundState {
  const choice = round.pendingChoice;
  if (!choice) return round;
  const id = choice.questionId;
  const points = round.mastery[id] ?? 0;
  if (isMastered(points, wrongCount)) {
    const mastery = withoutMastery(round.mastery, id);
    return finishIfNeeded(
      { ...round, pendingChoice: null, mastery, timing: null },
      now,
    );
  }
  const pending = reinsert(round.pending, id, rng, DEFAULT_QUEUE, stars);
  return finishIfNeeded(
    { ...round, pending, pendingChoice: null, timing: null },
    now,
  );
}

/** 答对 + 划去：只从队列移除并清掉本轮掌握点，软删除由 Repository 落库。 */
export function applyArchive(round: RoundState, now: number): RoundState {
  const choice = round.pendingChoice;
  if (!choice) return round;
  const mastery = withoutMastery(round.mastery, choice.questionId);
  return finishIfNeeded({ ...round, pendingChoice: null, mastery, timing: null }, now);
}

/**
 * R15：进程被杀时用户还没选，恢复时默认按「保留」落库。
 * 这不是兜底代码，是规则本身；达到掌握目标时同样按本轮移出处理。
 */
export function resumeChoiceAsKeep(
  round: RoundState,
  rng: Rng,
  now: number,
  wrongCount = 0,
  stars = 0,
): RoundState {
  return round.pendingChoice ? applyKeep(round, rng, now, wrongCount, stars) : round;
}

/** 用户点「结束本轮」。 */
export function endRoundByUser(round: RoundState, now: number): RoundState {
  return round.finishedAt !== null ? round : { ...round, finishedAt: now, timing: null };
}

function finishIfNeeded(round: RoundState, now: number): RoundState {
  if (round.pending.length === 0 || round.served >= MAX_PER_ROUND) {
    return { ...round, finishedAt: now, timing: null };
  }
  return round;
}
