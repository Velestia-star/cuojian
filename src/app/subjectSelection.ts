/**
 * 多选学科筛选的集合运算（纯函数，不读时钟 / 随机 / DB）。
 *
 * 状态约定：
 * - `selected = []` 表示「全部学科」（不限制学科）；
 * - 当选中集合覆盖了全部当前有效学科时，也归一为 `[]`，避免出现两种等价的「全选」表示；
 * - 其余情况保存具体学科原值的只读集合并按默认 `.sort()` 排序，供 `filterPool` 精确匹配；
 * - 失效（已不在当前题库 / 被划空）的学科从集合中剔除；剔除后为空则回到「全部学科」。
 *
 * 注意「全部学科」状态下第一次取消单个小类：含义是「全部有效学科减去这个学科」，
 * 所以要先物化全部有效学科再移除，不能把空数组直接当成「什么都没有」。
 */

export type SubjectCheckState = 'checked' | 'unchecked' | 'mixed';

function activeSetOf(activeSubjects: readonly string[]): Set<string> {
  return new Set(activeSubjects);
}

/** 归一化选中集合：剔除失效项、去重、默认排序；空集或覆盖全部有效学科 → []（全部学科）。 */
export function sanitizeSubjectSelection(
  selected: readonly string[],
  activeSubjects: readonly string[],
): string[] {
  const active = activeSetOf(activeSubjects);
  const picked = new Set<string>();
  for (const subject of selected) {
    if (active.has(subject)) picked.add(subject);
  }
  if (picked.size === 0 || picked.size === active.size) return [];
  return [...picked].sort();
}

/** 勾选/取消一个小类；`[]`（全部学科）先物化再切换。 */
export function toggleSubjectSelection(
  selected: readonly string[],
  subject: string,
  activeSubjects: readonly string[],
): string[] {
  const active = activeSetOf(activeSubjects);
  if (!active.has(subject)) return sanitizeSubjectSelection(selected, activeSubjects);
  const normalized = sanitizeSubjectSelection(selected, activeSubjects);
  const base = normalized.length === 0 ? new Set(active) : new Set(normalized);
  if (base.has(subject)) base.delete(subject);
  else base.add(subject);
  return sanitizeSubjectSelection([...base], activeSubjects);
}

/** 勾选/取消一个大类：操作该大类全部当前有效小类；部分选中的大类点一下补成全选。 */
export function toggleGroupSelection(
  selected: readonly string[],
  groupSubjects: readonly string[],
  activeSubjects: readonly string[],
): string[] {
  const active = activeSetOf(activeSubjects);
  const members = groupSubjects.filter((subject) => active.has(subject));
  if (members.length === 0) return sanitizeSubjectSelection(selected, activeSubjects);
  const normalized = sanitizeSubjectSelection(selected, activeSubjects);
  const base = normalized.length === 0 ? new Set(active) : new Set(normalized);
  const allPicked = members.every((subject) => base.has(subject));
  for (const subject of members) {
    if (allPicked) base.delete(subject);
    else base.add(subject);
  }
  return sanitizeSubjectSelection([...base], activeSubjects);
}

/** 一组选项的勾选状态：全选 / 未选 / 部分选中（mixed，UI 显示半选）。 */
export function checkStateOf(
  members: readonly string[],
  selected: readonly string[],
  activeSubjects: readonly string[],
): SubjectCheckState {
  const active = activeSetOf(activeSubjects);
  const validMembers = members.filter((subject) => active.has(subject));
  if (validMembers.length === 0) return 'unchecked';
  const normalized = sanitizeSubjectSelection(selected, activeSubjects);
  if (normalized.length === 0) return 'checked';
  const picked = new Set(normalized);
  const hit = validMembers.filter((subject) => picked.has(subject)).length;
  if (hit === 0) return 'unchecked';
  if (hit === validMembers.length) return 'checked';
  return 'mixed';
}

/** 触发器/底部摘要：全部学科 / 单个学科原名 / 已选 N 个学科。 */
export function subjectSelectionLabel(
  selected: readonly string[],
  activeSubjects: readonly string[],
): string {
  const normalized = sanitizeSubjectSelection(selected, activeSubjects);
  if (normalized.length === 0) return '全部学科';
  if (normalized.length === 1) return normalized[0];
  return `已选 ${normalized.length} 个学科`;
}

/** 底部摘要里的已选数量：全部学科时显示当前有效学科总数，否则显示具体勾选数量。 */
export function subjectSelectionCount(
  selected: readonly string[],
  activeSubjects: readonly string[],
): number {
  const normalized = sanitizeSubjectSelection(selected, activeSubjects);
  if (normalized.length === 0) return activeSetOf(activeSubjects).size;
  return normalized.length;
}
