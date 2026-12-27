import { describe, expect, it } from 'vitest';
import type { QuestionBundle } from '../types';
import {
  DEFAULT_PRACTICE_FILTER,
  filterPool,
  subjectOptionsOf,
  type PracticeFilter,
} from './practiceFilter';

const T0 = 1_700_000_000_000;

interface BundlePatch {
  id: string;
  subject?: string | null;
  wrongCount?: number;
  stars?: number;
  archivedAt?: number | null;
}

/** 只造筛选关心的字段，其余按类型补全：这样断言失败时能一眼看出是哪条规则错了 */
function bundleOf(patch: BundlePatch): QuestionBundle {
  const wrongCount = patch.wrongCount ?? 0;
  return {
    question: {
      id: patch.id,
      kind: 'choice',
      stem: `题干 ${patch.id}`,
      explanation: null,
      subject: patch.subject ?? null,
      difficulty: 3,
      multi: false,
      shuffleLocked: false,
      blankStrict: false,
      ignoreCase: true,
      revision: 1,
      archivedAt: patch.archivedAt ?? null,
      createdAt: T0,
      updatedAt: T0,
    },
    options: [],
    blanks: [],
    card: {
      questionId: patch.id,
      wrongCount,
      stars: patch.stars ?? 0,
      lastResult: null,
      lastSeenAt: null,
      inQueue: true,
    },
  };
}

/** 从默认值出发改一两项，避免每条用例都手写三个字段（漏写就是「不限」，会静默放宽断言） */
function filterOf(patch: Partial<PracticeFilter>): PracticeFilter {
  return { ...DEFAULT_PRACTICE_FILTER, ...patch };
}

function idsOf(bundles: readonly QuestionBundle[]): string[] {
  return bundles.map((bundle) => bundle.question.id);
}

describe('filterPool 出题筛选', () => {
  it('空池：返回空数组', () => {
    expect(filterPool([], DEFAULT_PRACTICE_FILTER)).toEqual([]);
  });

  it('onlyWrong：只留 wrongCount > 0 的题', () => {
    const pool = [
      bundleOf({ id: 'q1', wrongCount: 0 }),
      bundleOf({ id: 'q2', wrongCount: 1 }),
      bundleOf({ id: 'q3', wrongCount: 4, stars: 4 }),
    ];
    expect(idsOf(filterPool(pool, filterOf({ onlyWrong: true })))).toEqual(['q2', 'q3']);
  });

  it('subjects：多选并集、空数组表示不限、按原始字符串精确匹配', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '数学' }),
      bundleOf({ id: 'q2', subject: '数学分析' }),
      bundleOf({ id: 'q3', subject: null }),
      bundleOf({ id: 'q4', subject: '英语' }),
      bundleOf({ id: 'q5', subject: ' 数学 ' }),
    ];
    // 「数学」不能把「数学分析」捞进来，null 学科也不能兜底匹配
    expect(idsOf(filterPool(pool, filterOf({ subjects: ['数学'] })))).toEqual(['q1']);
    // 空数组 = 全部学科（不限学科）
    expect(idsOf(filterPool(pool, filterOf({})))).toEqual(['q1', 'q2', 'q3', 'q4', 'q5']);
    // 多选 = 所选学科的并集
    expect(idsOf(filterPool(pool, filterOf({ subjects: ['数学', '英语'] })))).toEqual([
      'q1',
      'q4',
    ]);
    // 原始字符串精确匹配：带空白的学科只匹配它自己，不 trim 合并
    expect(idsOf(filterPool(pool, filterOf({ subjects: [' 数学 '] })))).toEqual(['q5']);
    expect(idsOf(filterPool(pool, filterOf({ subjects: [' 数学 ', '数学'] })))).toEqual([
      'q1',
      'q5',
    ]);
  });

  it('minStars：stars >= 门槛（等于门槛也要留下）', () => {
    const pool = [
      bundleOf({ id: 'q1', stars: 0 }),
      bundleOf({ id: 'q2', stars: 2 }),
      bundleOf({ id: 'q3', stars: 5 }),
    ];
    expect(idsOf(filterPool(pool, filterOf({ minStars: 2 })))).toEqual(['q2', 'q3']);
    // 边界：门槛 0 等价于不限，0 星题不能被误杀
    expect(idsOf(filterPool(pool, filterOf({ minStars: 0 })))).toEqual(['q1', 'q2', 'q3']);
  });

  it('三者组合是 AND：既要是错题、又要学科匹配、还要够星', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '数学', wrongCount: 1, stars: 1 }),
      bundleOf({ id: 'q2', subject: '数学', wrongCount: 3, stars: 3 }),
      bundleOf({ id: 'q3', subject: '英语', wrongCount: 3, stars: 3 }),
      bundleOf({ id: 'q4', subject: '数学', wrongCount: 0, stars: 0 }),
    ];
    expect(
        idsOf(filterPool(pool, filterOf({ onlyWrong: true, subjects: ['数学'], minStars: 2 }))),
      ).toEqual(['q2']);
  });

  it('archived 题在任何筛选组合下都排除', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '数学', wrongCount: 3, stars: 3 }),
      bundleOf({ id: 'q2', subject: '数学', wrongCount: 3, stars: 3, archivedAt: T0 }),
    ];
    // 已划去的题即使满足全部条件也不出：它是软删除，不是偏好
    expect(idsOf(filterPool(pool, filterOf({ onlyWrong: true, subjects: ['数学'] })))).toEqual([
      'q1',
    ]);
    // 默认全池同样要排除归档题（否则「不筛选」会把删掉的题又放回来）
    expect(idsOf(filterPool(pool, DEFAULT_PRACTICE_FILTER))).toEqual(['q1']);
  });

  it('纯函数：不改传入的题库与筛选对象', () => {
    const pool = [bundleOf({ id: 'q1', wrongCount: 2, stars: 2 })];
    const filter = filterOf({ onlyWrong: true });
    const poolSnapshot = structuredClone(pool);
    const filterSnapshot = structuredClone(filter);
    filterPool(pool, filter);
    expect(pool).toEqual(poolSnapshot);
    expect(filter).toEqual(filterSnapshot);
  });
});

describe('subjectOptionsOf 学科下拉选项', () => {
  it('去重：同一学科只留一项', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '数学' }),
      bundleOf({ id: 'q2', subject: '数学' }),
      bundleOf({ id: 'q3', subject: '英语' }),
    ];
    // 不排序断言，只看集合：顺序由下一条用例单独锁定
    expect(subjectOptionsOf(pool).slice().sort()).toEqual(['数学', '英语']);
  });

  it('排除 null / 空串 / 全空白：它们不是可选项', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: null }),
      bundleOf({ id: 'q2', subject: '' }),
      bundleOf({ id: 'q3', subject: '   ' }),
      bundleOf({ id: 'q4', subject: '物理' }),
    ];
    expect(subjectOptionsOf(pool)).toEqual(['物理']);
  });

  it('排除 archived 题目的学科（包括只出现在归档题里的学科）', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '数学' }),
      bundleOf({ id: 'q2', subject: '英语', archivedAt: T0 }),
      // 同一学科在归档题和活题上都有：保留一次
      bundleOf({ id: 'q3', subject: '数学', archivedAt: T0 }),
      bundleOf({ id: 'q4', subject: '化学', archivedAt: T0 }),
    ];
    expect(subjectOptionsOf(pool)).toEqual(['数学']);
  });

  it('默认 .sort()：按码元稳定升序，不依赖 locale', () => {
    const pool = [
      bundleOf({ id: 'q1', subject: '英语' }),
      bundleOf({ id: 'q2', subject: '物理' }),
      bundleOf({ id: 'q3', subject: '数学' }),
      bundleOf({ id: 'q4', subject: '英语' }),
    ];
    // 数 U+6570 < 物 U+7269 < 英 U+82F1；把输入顺序反转，结果仍是同一个顺序
    expect(subjectOptionsOf(pool)).toEqual(['数学', '物理', '英语']);
    expect(subjectOptionsOf([...pool].reverse())).toEqual(['数学', '物理', '英语']);
  });
});
