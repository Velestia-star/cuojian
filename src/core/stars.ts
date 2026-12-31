/**
 * 星数 = min(max, 答错次数)，下限 0。
 * 只由 wrongCount 推导；D49 起星数会扩大重插尾部窗口（windowFor / reinsert），
 * 错题次数还会抬高本轮掌握目标（core/mastery.ts）。
 */
export function starsOf(wrongCount: number, max: number = 5): number {
  const cap = Number.isFinite(max) ? Math.max(0, Math.floor(max)) : Number.POSITIVE_INFINITY;
  if (!Number.isFinite(wrongCount) || wrongCount <= 0) return 0;
  return Math.min(cap, Math.floor(wrongCount));
}
