import type { QuestionBundle } from '../types';

/**
 * 出题筛选条件。三个条件互相 AND：onlyWrong / subjects / minStars。
 * `subjects` 是多选学科集合：空数组表示不限学科（全部学科），非空时按学科原值精确匹配并集。
 * 放在 app 层是有意的：它是「开新一轮时怎么选题」的业务口径，
 * 不属于调度/判分（那些在 features/practice 里，本片一行不动）。
 */
export interface PracticeFilter {
  onlyWrong: boolean;
  subjects: string[];
  minStars: number | null;
}

/** 默认全池：不筛错题、不限学科（空数组）、不设星数门槛。 */
export const DEFAULT_PRACTICE_FILTER: PracticeFilter = {
  onlyWrong: false,
  subjects: [],
  minStars: null,
};

/**
 * 从题库里挑出本轮可出的题。
 *
 * 已划去（archivedAt !== null）永远排除，且不受筛选条件影响：
 * 它是软删除标记，不是「用户偏好」，任何筛选组合下都不该把归档题捞回来。
 */
export function filterPool(
  questions: readonly QuestionBundle[],
  filter: PracticeFilter,
): QuestionBundle[] {
  return questions.filter((bundle) => {
    if (bundle.question.archivedAt !== null) return false;
    // 错题口径用 wrongCount 而不是 stars：stars 有 5 星上限，答错 9 次和 5 次在 stars 上没区别
    if (filter.onlyWrong && bundle.card.wrongCount <= 0) return false;
    // 多选学科取并集：空数组 = 全部学科；非空时按 question.subject 原值精确匹配（不 trim）
    if (
      filter.subjects.length > 0 &&
      (bundle.question.subject === null || !filter.subjects.includes(bundle.question.subject))
    ) {
      return false;
    }
    if (filter.minStars !== null && bundle.card.stars < filter.minStars) return false;
    return true;
  });
}

/**
 * 题库里出现过的学科，用来填「学科」下拉。
 *
 * 规则与 filterPool 的入池口径对齐：已划去的题不贡献选项（否则会留下一个
 * 永远命中 0 题的学科），null / 空串 / 全空白也不贡献（它们不是可选的学科）。
 * 排序用默认 `.sort()`（按 UTF-16 码元），刻意不用 localeCompare：
 * 后者依赖 ICU，不同浏览器/Node 版本可能给出不同顺序，选项顺序会「自己变」。
 */
export function subjectOptionsOf(questions: readonly QuestionBundle[]): string[] {
  const seen = new Set<string>();
  for (const bundle of questions) {
    if (bundle.question.archivedAt !== null) continue;
    const subject = bundle.question.subject;
    if (subject === null || subject.trim() === '') continue;
    seen.add(subject);
  }
  return [...seen].sort();
}
