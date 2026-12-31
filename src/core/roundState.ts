import type { RoundState } from '../types';

/**
 * RoundState 的向后兼容归一化：旧队列 / 旧备份没有 mastery / timing 字段，
 * 一律按空掌握进度与无计时处理；脏值不参与调度。
 */
export function normalizeRoundState(round: RoundState): RoundState {
  const raw = round as RoundState & { mastery?: unknown; timing?: unknown };
  const mastery: Record<string, number> = {};
  if (raw.mastery && typeof raw.mastery === 'object' && !Array.isArray(raw.mastery)) {
    for (const [id, value] of Object.entries(raw.mastery as Record<string, unknown>)) {
      if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
        mastery[id] = Math.floor(value);
      }
    }
  }
  let timing: RoundState['timing'] = null;
  if (raw.timing && typeof raw.timing === 'object' && !Array.isArray(raw.timing)) {
    const t = raw.timing as Record<string, unknown>;
    if (
      typeof t.questionId === 'string' &&
      t.questionId !== '' &&
      typeof t.elapsedMs === 'number' &&
      Number.isFinite(t.elapsedMs) &&
      t.elapsedMs >= 0
    ) {
      timing = { questionId: t.questionId, elapsedMs: Math.floor(t.elapsedMs) };
    }
  }
  return { ...round, mastery, timing };
}
