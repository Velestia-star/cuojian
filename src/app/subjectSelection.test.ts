import { describe, expect, it } from 'vitest';
import {
  checkStateOf,
  sanitizeSubjectSelection,
  subjectSelectionCount,
  subjectSelectionLabel,
  toggleGroupSelection,
  toggleSubjectSelection,
} from './subjectSelection';

const ACTIVE = ['数学', '高等数学', '英语', '物理'];

describe('sanitizeSubjectSelection 归一化', () => {
  it('空集合 = 全部学科；覆盖全部有效学科也归一为空集合', () => {
    expect(sanitizeSubjectSelection([], ACTIVE)).toEqual([]);
    expect(sanitizeSubjectSelection([...ACTIVE].reverse(), ACTIVE)).toEqual([]);
  });

  it('剔除失效学科、去重、默认 sort；只保留原始字符串精确匹配项', () => {
    expect(
      sanitizeSubjectSelection(['英语', '数学', '数学', '不存在', ' 数学 '], ACTIVE),
    ).toEqual(['数学', '英语']);
    expect(sanitizeSubjectSelection(['不存在'], ACTIVE)).toEqual([]);
  });

  it('部分选中但包含非有效项时按有效子集计算；全选归一为 []', () => {
    expect(sanitizeSubjectSelection(['数学', '英语', '无效'], ['数学', '英语', '物理'])).toEqual([
      '数学',
      '英语',
    ]);
    expect(sanitizeSubjectSelection(['数学', '英语', '无效'], ['数学', '英语'])).toEqual([]);
  });

  it('没有有效学科时全部辅助函数安全回落：空集合 = 全部学科', () => {
    expect(sanitizeSubjectSelection(['数学'], [])).toEqual([]);
    expect(toggleSubjectSelection([], '数学', [])).toEqual([]);
    expect(toggleGroupSelection([], ['数学'], [])).toEqual([]);
    expect(checkStateOf([], [], [])).toBe('unchecked');
    expect(subjectSelectionLabel([], [])).toBe('全部学科');
    expect(subjectSelectionCount([], [])).toBe(0);
  });
});

describe('toggleSubjectSelection 小类勾选', () => {
  it('全部学科状态下取消一个小类 = 全部有效学科减去它；再勾回恢复全部', () => {
    const next = toggleSubjectSelection([], '数学', ACTIVE);
    // 默认 .sort()（UTF-16 码元）：物 U+7269 < 英 U+82F1 < 高 U+9AD8
    expect(next).toEqual(['物理', '英语', '高等数学']);
    expect(toggleSubjectSelection(next, '数学', ACTIVE)).toEqual([]);
  });

  it('显式子集里加入/移除小类；取消最后一个回到全部', () => {
    const active = ['数学', '英语', '物理'];
    const two = toggleSubjectSelection([], '物理', active);
    expect(two).toEqual(['数学', '英语']);
    expect(toggleSubjectSelection(two, '数学', active)).toEqual(['英语']);
    expect(toggleSubjectSelection(['英语'], '英语', active)).toEqual([]);
  });

  it('不存在的学科不改变集合；带空白的原始学科互不混淆', () => {
    expect(toggleSubjectSelection(['数学'], '不存在', ACTIVE)).toEqual(['数学']);
    const withSpace = ['数学', ' 数学 '];
    expect(toggleSubjectSelection([], ' 数学 ', withSpace)).toEqual(['数学']);
    expect(toggleSubjectSelection([], '数学', withSpace)).toEqual([' 数学 ']);
    // 显式选中「 数学 」时勾选「数学」→ 两者都选（= 全部有效学科）→ 归一为 []，不会把空白变体当成同一个
    expect(toggleSubjectSelection([' 数学 '], '数学', withSpace)).toEqual([]);
  });
});

describe('toggleGroupSelection 大类勾选', () => {
  const group = ['数学', '高等数学'];

  it('全部学科状态下取消一个大类 = 全部有效学科减去该大类；点回恢复全部', () => {
    const next = toggleGroupSelection([], group, ACTIVE);
    expect(next).toEqual(['物理', '英语']);
    expect(toggleGroupSelection(next, group, ACTIVE)).toEqual([]);
  });

  it('勾选一个大类加入它的全部有效小类；再次点击取消整组', () => {
    const active2 = ['数学', '高等数学', '英语', '物理'];
    // 显式选中英语，点大类 → 并入整组（结果仍有未选的物理，不归一为全部）
    const added = toggleGroupSelection(['英语'], group, active2);
    expect(added).toEqual(['数学', '英语', '高等数学']);
    expect(toggleGroupSelection(added, group, active2)).toEqual(['英语']);

    const groupWithMore = ['数学', '高等数学'];
    const active = ['数学', '高等数学', '英语'];
    const partial = toggleGroupSelection([], ['数学'], active);
    expect(partial).toEqual(['英语', '高等数学']);
    // 部分选中（高等数学在、数学不在）→ 点大类补齐全选
    expect(toggleGroupSelection(partial, groupWithMore, active)).toEqual([]);

    const noPhysics = toggleSubjectSelection([], '物理', active2);
    expect(noPhysics).toEqual(['数学', '英语', '高等数学']);
    // 整组已全选且还有未选学科（物理）→ 再点只移除整组
    expect(toggleGroupSelection(noPhysics, groupWithMore, active2)).toEqual(['英语']);
  });

  it('空大类/全失效大类不改变集合；搜索子集不影响完整组语义由外部传入完整成员', () => {
    expect(toggleGroupSelection(['数学'], ['不存在'], ACTIVE)).toEqual(['数学']);
    expect(toggleGroupSelection(['数学'], [], ACTIVE)).toEqual(['数学']);
  });
});

describe('checkStateOf / label / count', () => {
  it('大类与单选项的 checked / unchecked / mixed 状态', () => {
    expect(checkStateOf(['数学', '高等数学'], [], ACTIVE)).toBe('checked');
    expect(checkStateOf(['数学', '高等数学'], ['数学'], ACTIVE)).toBe('mixed');
    expect(checkStateOf(['数学', '高等数学'], ['数学', '高等数学'], ACTIVE)).toBe('checked');
    expect(checkStateOf(['数学', '高等数学'], ['英语'], ACTIVE)).toBe('unchecked');
    expect(checkStateOf(['数学', '高等数学'], [], ['英语'])).toBe('unchecked');
    expect(checkStateOf(['数学'], [' 数学 '], ['数学', ' 数学 '])).toBe('unchecked');
  });

  it('触发器文案：全部 / 单个学科原名 / 已选 N 个；底部数量全部时为有效学科总数', () => {
    expect(subjectSelectionLabel([], ACTIVE)).toBe('全部学科');
    expect(subjectSelectionLabel(['数学'], ACTIVE)).toBe('数学');
    expect(subjectSelectionLabel(['数学', '英语'], ACTIVE)).toBe('已选 2 个学科');
    expect(subjectSelectionLabel(['数学', '不存在'], ACTIVE)).toBe('数学');
    expect(subjectSelectionLabel(ACTIVE, ACTIVE)).toBe('全部学科');
    expect(subjectSelectionCount([], ACTIVE)).toBe(4);
    expect(subjectSelectionCount(['数学', '英语'], ACTIVE)).toBe(2);
    expect(subjectSelectionCount(ACTIVE, ACTIVE)).toBe(4);
  });
});
