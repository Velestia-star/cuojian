import { progressOf } from '../features/practice/engine';
import type { RoundState } from '../types';

/**
 * 进度口径的唯一定义：`已作答 / (已作答 + 队列剩余 + 待选择那道)`。
 * A 模型下重插会让题目总数变化，所以分母是移动的，不能用开轮时的题数。
 *
 * 这里只是一层纯函数包装（口径本身来自 engine 的 progressOf），
 * P0-B 才接进进度 UI，v0.1 的页面继续用 ProgressBar 的 served/total，别在这里接页面。
 *
 * 返回值直接可上屏：「已做 3 · 剩余 2」。剩余按队列剩余 + 正在等二选一的那道算，
 * 与 progressOf 的分母同源，回答完二选一后数字不会倒退。
 */
export function progressLabel(round: RoundState): string {
  const { served } = progressOf(round);
  const remaining = round.pending.length + (round.pendingChoice ? 1 : 0);
  return `已做 ${served} · 剩余 ${remaining}`;
}
