import type { QuestionKind } from '../types';

/** 掌握点：答对一次最多 6 点；答错本轮清零，答对按用时累加。 */
export const FAST_POINTS = 6;
export const NORMAL_POINTS = 4;
export const SLOW_POINTS = 3;

export interface MasteryTimeThresholds {
  /** 不超过该时长算「快速」 */
  fastMs: number;
  /** 不超过该时长算「正常」，更久算「偏慢」 */
  normalMs: number;
}

/** 题型不同，合理作答时长不同：单选最快，填空最慢。 */
export function masteryTimeThresholds(
  kind: QuestionKind,
  multi: boolean,
): MasteryTimeThresholds {
  if (kind === 'blank') return { fastMs: 12_000, normalMs: 30_000 };
  if (multi) return { fastMs: 10_000, normalMs: 25_000 };
  return { fastMs: 6_000, normalMs: 18_000 };
}

/** 目标掌握点：历史错误越多，需要在本轮证明得越扎实（8 / 12 / 16 / 20 / 24）。 */
export function masteryTarget(wrongCount: number): number {
  const n = Number.isFinite(wrongCount) ? Math.max(0, Math.floor(wrongCount)) : 0;
  const tier = Math.min(4, Math.floor(n / 2));
  return 4 * (2 + tier);
}

/** 单次答对获得的掌握点：快速 6 / 正常 4 / 偏慢 3；脏时长按 0 或最慢处理。 */
export function answerPoints(
  durationMs: number,
  kind: QuestionKind,
  multi: boolean,
): number {
  const { fastMs, normalMs } = masteryTimeThresholds(kind, multi);
  if (!Number.isFinite(durationMs)) return SLOW_POINTS;
  const ms = Math.max(0, durationMs);
  if (ms <= fastMs) return FAST_POINTS;
  if (ms <= normalMs) return NORMAL_POINTS;
  return SLOW_POINTS;
}

/** 推进本轮掌握点：只接受非负整数积累，旧数据里的脏值得分归零。 */
export function addMasteryPoints(current: number, gained: number): number {
  const base = Number.isFinite(current) ? Math.max(0, Math.floor(current)) : 0;
  const add = Number.isFinite(gained) ? Math.max(0, Math.floor(gained)) : 0;
  return base + add;
}

export function isMastered(points: number, wrongCount: number): boolean {
  return addMasteryPoints(points, 0) >= masteryTarget(wrongCount);
}
