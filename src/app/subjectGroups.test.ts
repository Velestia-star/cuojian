import { describe, expect, it, vi } from 'vitest';
import {
  SUBJECT_GROUPS_VERSION,
  addSubjectGroup,
  deleteSubjectGroup,
  emptySubjectGroups,
  groupOfSubject,
  groupSubjectsByPrefix,
  normalizeSubjectGroups,
  parseSubjectGroups,
  renameSubjectGroup,
  serializeSubjectGroups,
  setSubjectGroup,
  subjectPickerModel,
  type SubjectGroup,
  type SubjectGroupsData,
} from './subjectGroups';

/** 按顺序发 id 的假生成器；用完了继续发 auto-N，方便看出哪一步多要了 id。 */
function seqIds(...ids: string[]): () => string {
  let i = 0;
  return () => ids[i++] ?? `auto-${i}`;
}

function group(id: string, name: string, subjects: string[]): SubjectGroup {
  return { id, name, subjects };
}

/** 测试只关心「名字 → id」时用：避免把数组顺序混进 id 断言。 */
function idsByName(data: SubjectGroupsData): Record<string, string> {
  const out: Record<string, string> = {};
  for (const g of data.groups) out[g.name] = g.id;
  return out;
}

describe('emptySubjectGroups', () => {
  it('恒为 { version: 1, groups: [] }，每次返回互不共享的新对象', () => {
    const a = emptySubjectGroups();
    const b = emptySubjectGroups();
    expect(a).toEqual({ version: SUBJECT_GROUPS_VERSION, groups: [] });
    expect(a).not.toBe(b);
    a.groups.push(group('g1', '数学类', ['数学']));
    expect(b.groups).toEqual([]);
    expect(emptySubjectGroups().groups).toEqual([]);
  });
});

describe('parseSubjectGroups / normalizeSubjectGroups 脏数据防御', () => {
  it('缺省 / null / 空串 / 非法 JSON / 顶层非对象 / groups 非数组 → 空数据且不抛', () => {
    const dirty: Array<string | null | undefined> = [
      null,
      undefined,
      '',
      '   ',
      '\n\t',
      '不是 JSON',
      '{',
      '{"version":1,',
      '[]',
      '"字符串"',
      '42',
      'true',
      'null',
      '{}',
      '{"version":1}',
      '{"version":1,"groups":{}}',
      '{"version":1,"groups":null}',
      '{"version":1,"groups":"数学"}',
      '{"version":1,"groups":123}',
    ];
    for (const raw of dirty) {
      let parsed: SubjectGroupsData | undefined;
      expect(() => {
        parsed = parseSubjectGroups(raw);
      }).not.toThrow();
      expect(parsed).toEqual({ version: SUBJECT_GROUPS_VERSION, groups: [] });
    }
  });

  it('normalize 对非对象 / 顶层数组输入同样归空，不抛', () => {
    for (const input of [null, undefined, 0, 42, 'x', true, [], [group('g', '数学类', ['数学'])]]) {
      expect(normalizeSubjectGroups(input)).toEqual({
        version: SUBJECT_GROUPS_VERSION,
        groups: [],
      });
    }
  });

  it('逐组过滤坏项、name trim、重名合并（不丢学科）、跨组重复先出现者得、解析结果 version 恒为 1', () => {
    const normalized = normalizeSubjectGroups({
      version: 99,
      groups: [
        null,
        'bad',
        42,
        [],
        { id: 'no-name', subjects: ['数学'] },
        { id: 'blank-name', name: '   ', subjects: ['数学'] },
        { id: 'num-name', name: 43, subjects: ['数学'] },
        {
          id: 'z',
          name: ' Z组 ',
          subjects: ['数学', ' 英语 ', '', '   ', 42, null, '数学', '数学分析'],
        },
        { id: 'a1', name: 'A组', subjects: ['数学', '物理', '英语'] },
        { id: 'z-dup', name: 'Z组', subjects: ['物理', '线性代数', '英语', '数学分析'] },
        { id: 'a2', name: 'A组', subjects: ['化学'] },
        { id: 'lower', name: 'a组', subjects: ['化学'] },
      ],
    });

    expect(normalized.version).toBe(SUBJECT_GROUPS_VERSION);
    // 默认 .sort()：'A'(65) < 'Z'(90) < 'a'(97)；大小写不同不合并
    expect(normalized.groups).toEqual([
      // Z组 先出现拿走 数学/ 英语 /数学分析；A组 的 英语 与 英语 是不同学科，A组 还拿到未被占的 物理，重名组 a2 的 化学 并入 A组
      { id: 'a1', name: 'A组', subjects: ['化学', '物理', '英语'] },
      // 重名组 z-dup 的 物理/英语/数学分析 已被先出现者占用，只有 线性代数 并入保留组 Z组；带空白的学科保留原值
      { id: 'z', name: 'Z组', subjects: [' 英语 ', '数学', '数学分析', '线性代数'] },
      // 大小写不同的 a组 与 A组 是两个分类；它的 化学 已被 A组 先占 → 空成员
      { id: 'lower', name: 'a组', subjects: [] },
    ]);
    // 重名组的 id 被丢弃，保留组的 id 不变
    expect(idsByName(normalized)).toEqual({ 'A组': 'a1', 'Z组': 'z', 'a组': 'lower' });
  });

  it('重名合并时，后出现组的学科只并入保留组，且不能再被更后面的组拿走', () => {
    const normalized = normalizeSubjectGroups({
      groups: [
        { id: 'first', name: '数学类', subjects: ['数学'] },
        { id: 'second', name: '数学类', subjects: ['数学·分析', '数学'] },
        { id: 'third', name: '英语类', subjects: ['数学·分析', '英语'] },
      ],
    });
    expect(normalized.groups).toEqual([
      { id: 'first', name: '数学类', subjects: ['数学', '数学·分析'] },
      { id: 'third', name: '英语类', subjects: ['英语'] },
    ]);
  });

  it('坏 id（空白 / 缺失 / 非字符串 / 空串）用 newId 生成，重复 id 只保留先出现者，非空 id 原样保留', () => {
    const newId = vi.fn(seqIds('gen-1', 'gen-2', 'gen-3', 'gen-4', 'gen-5'));
    const normalized = normalizeSubjectGroups(
      {
        version: 1,
        groups: [
          { id: '   ', name: '甲', subjects: ['数学'] },
          { id: 'dup', name: '乙', subjects: ['英语'] },
          { id: 'dup', name: '丙', subjects: ['物理'] },
          { name: '丁', subjects: ['化学'] },
          { id: 42, name: '戊', subjects: ['生物'] },
          { id: '', name: '己', subjects: ['地理'] },
          { id: ' 保留 ', name: '庚', subjects: ['历史'] },
        ],
      },
      newId,
    );

    expect(idsByName(normalized)).toEqual({
      甲: 'gen-1',
      乙: 'dup',
      丙: 'gen-2',
      丁: 'gen-3',
      戊: 'gen-4',
      己: 'gen-5',
      庚: ' 保留 ',
    });
    // 被跳过的组（1/2/3/4 号之外的坏形状）不消耗 newId；这里恰好 5 个需要生成
    expect(newId).toHaveBeenCalledTimes(5);
    expect(normalized.groups.map((g) => g.name)).toEqual([
      '丁',
      '丙',
      '乙',
      '己',
      '庚',
      '戊',
      '甲',
    ]);
    expect(new Set(normalized.groups.map((g) => g.id)).size).toBe(7);
  });

  it('无 newId 时确定性兜底：subject-group-N 避开已有 id（包括排在后面的显式 id），两次结果一致', () => {
    const input = {
      version: 1,
      groups: [
        { name: '乙', subjects: ['数学'] },
        { id: 'subject-group-1', name: '甲', subjects: ['英语'] },
        { name: '丙', subjects: ['物理'] },
      ],
    };
    const first = normalizeSubjectGroups(input);
    const second = normalizeSubjectGroups(input);
    // 乙 排在 甲 前面、没有 id：不能抢走 甲 后面显式给出的 subject-group-1
    expect(idsByName(first)).toEqual({
      甲: 'subject-group-1',
      乙: 'subject-group-2',
      丙: 'subject-group-3',
    });
    expect(second).toEqual(first);
  });

  it('newId 抛错或一直给重复值时 normalize 仍不抛，退回确定性兜底', () => {
    const throwing = (): string => {
      throw new Error('id 生成器坏了');
    };
    expect(
      normalizeSubjectGroups({ groups: [{ name: '甲', subjects: ['数学'] }] }, throwing),
    ).toEqual({ version: 1, groups: [{ id: 'subject-group-1', name: '甲', subjects: ['数学'] }] });

    let calls = 0;
    const alwaysSame = (): string => {
      calls += 1;
      return 'same';
    };
    const normalized = normalizeSubjectGroups(
      { groups: [{ name: '乙', subjects: ['数学'] }, { name: '甲', subjects: ['英语'] }] },
      alwaysSame,
    );
    expect(normalized.groups).toEqual([
      { id: 'same', name: '乙', subjects: ['数学'] },
      { id: 'subject-group-1', name: '甲', subjects: ['英语'] },
    ]);
    expect(calls).toBeGreaterThan(1);
  });

  it('newId 给出的 id 撞上后面才出现的显式 id 也不采用，避免显式 id 被挤掉', () => {
    const newId = vi.fn(seqIds('subject-group-1', 'gen-1'));
    const normalized = normalizeSubjectGroups(
      {
        groups: [
          { name: '乙', subjects: ['数学'] },
          { id: 'subject-group-1', name: '甲', subjects: ['英语'] },
        ],
      },
      newId,
    );
    expect(idsByName(normalized)).toEqual({ 甲: 'subject-group-1', 乙: 'gen-1' });
    expect(newId).toHaveBeenCalledTimes(2);
  });

  it('parseSubjectGroups 把 newId 透传给归一化：缺 id 的组用注入生成器', () => {
    const newId = vi.fn(seqIds('gen-1'));
    const parsed = parseSubjectGroups(
      JSON.stringify({
        version: 1,
        groups: [
          { name: '乙', subjects: ['数学'] },
          { id: 'subject-group-1', name: '甲', subjects: ['英语'] },
        ],
      }),
      newId,
    );
    expect(idsByName(parsed)).toEqual({ 甲: 'subject-group-1', 乙: 'gen-1' });
    expect(newId).toHaveBeenCalledTimes(1);
  });

  it('排序用默认 .sort()（按 UTF-16 码元），不是 localeCompare', () => {
    const normalized = normalizeSubjectGroups({
      groups: [
        { id: 'g-en', name: '英语', subjects: ['英语', 'a', 'A', '数学·导论', '数学'] },
        { id: 'g-math', name: '数学', subjects: [] },
        { id: 'g-lower', name: 'a类', subjects: [] },
        { id: 'g-upper', name: 'A类', subjects: [] },
        { id: 'g-b', name: 'B类', subjects: [] },
      ],
    });
    expect(normalized.groups.map((g) => g.name)).toEqual(['A类', 'B类', 'a类', '数学', '英语']);
    expect(normalized.groups.find((g) => g.id === 'g-en')?.subjects).toEqual([
      'A',
      'a',
      '数学',
      '数学·导论',
      '英语',
    ]);
  });

  it('纯函数：不改输入，输出不与输入共享学科数组引用', () => {
    const input = {
      version: 1,
      groups: [
        { id: 'g', name: '数学类', subjects: ['数学', '数学·分析'] },
        { name: '思政', subjects: ['习概·导论'] },
      ],
    };
    const snapshot = structuredClone(input);
    const normalized = normalizeSubjectGroups(input);
    expect(input).toEqual(snapshot);
    normalized.groups[0].subjects.push('被改的学科');
    normalized.groups[0].name = '被改的名字';
    expect(input).toEqual(snapshot);
    expect(normalizeSubjectGroups(input)).not.toEqual(normalized);
  });
});

describe('serializeSubjectGroups 序列化往返', () => {
  it('输出固定键序的 JSON；已归一化数据往返后完全相同', () => {
    const data: SubjectGroupsData = {
      version: SUBJECT_GROUPS_VERSION,
      groups: [
        { id: 'g2', name: '数学类', subjects: ['数学', '数学分析'] },
        { id: 'g1', name: '思政', subjects: ['习概·导论'] },
      ],
    };
    const text = serializeSubjectGroups(data);
    expect(text).toBe(
      '{"version":1,"groups":[{"id":"g1","name":"思政","subjects":["习概·导论"]},{"id":"g2","name":"数学类","subjects":["数学","数学分析"]}]}',
    );
    expect(JSON.parse(text)).toEqual({
      version: 1,
      groups: [
        { id: 'g1', name: '思政', subjects: ['习概·导论'] },
        { id: 'g2', name: '数学类', subjects: ['数学', '数学分析'] },
      ],
    });
    expect(parseSubjectGroups(text)).toEqual(JSON.parse(text));
  });

  it('serialize 内部再归一化：脏数据也会输出单学科单分类、排序后的确定结果', () => {
    const dirty = {
      version: 7,
      groups: [
        { id: 'b', name: ' B类 ', subjects: ['英语', '英语', '数学', ' ', 1] },
        { id: 'a', name: 'A类', subjects: ['数学', '物理'] },
      ],
    } as unknown as SubjectGroupsData;
    const parsed = JSON.parse(serializeSubjectGroups(dirty)) as SubjectGroupsData;
    expect(parsed).toEqual({
      version: 1,
      groups: [
        { id: 'a', name: 'A类', subjects: ['物理'] },
        { id: 'b', name: 'B类', subjects: ['数学', '英语'] },
      ],
    });
  });

  it('serialize 收到非法入参也不抛，输出空分组 JSON', () => {
    expect(serializeSubjectGroups(null as unknown as SubjectGroupsData)).toBe(
      '{"version":1,"groups":[]}',
    );
  });
});

describe('groupOfSubject', () => {
  const data: SubjectGroupsData = {
    version: 1,
    groups: [
      { id: 'g-p', name: '政治', subjects: ['习概·导论', '习概·第1章'] },
      { id: 'g-m', name: '数学类', subjects: ['数学', '数学·分析'] },
    ],
  };

  it('返回所在分类 id；未分组 / 空输入 / 无效数据返回 null', () => {
    expect(groupOfSubject(data, '数学')).toBe('g-m');
    expect(groupOfSubject(data, '习概·第1章')).toBe('g-p');
    expect(groupOfSubject(data, ' 数学 ')).toBeNull();
    expect(groupOfSubject(data, '英语')).toBeNull();
    expect(groupOfSubject(data, '数学·')).toBeNull();
    expect(groupOfSubject(data, '')).toBeNull();
    expect(groupOfSubject(data, '   ')).toBeNull();
    expect(groupOfSubject(null as unknown as SubjectGroupsData, '数学')).toBeNull();
    expect(groupOfSubject({ version: 1 } as unknown as SubjectGroupsData, '数学')).toBeNull();
  });

  it('组内学科带空白时按原始字符串精确匹配：只命中原值，不 trim 两侧', () => {
    const raw = {
      version: 1,
      groups: [{ id: 'g', name: '数学', subjects: [' 数学 '] }],
    } as unknown as SubjectGroupsData;
    expect(groupOfSubject(raw, '数学')).toBeNull();
    expect(groupOfSubject(raw, ' 数学 ')).toBe('g');
  });
});

describe('addSubjectGroup', () => {
  const base: SubjectGroupsData = {
    version: 1,
    groups: [group('g1', '数学类', ['数学'])],
  };

  it('新建（name trim、空成员、整体按名称排序），不改原数据', () => {
    const snapshot = structuredClone(base);
    const newId = vi.fn(seqIds('g2'));
    const next = addSubjectGroup(base, ' 思政 ', newId);
    expect(next).toEqual({
      version: 1,
      groups: [
        { id: 'g2', name: '思政', subjects: [] },
        { id: 'g1', name: '数学类', subjects: ['数学'] },
      ],
    });
    expect(newId).toHaveBeenCalledTimes(1);
    expect(base).toEqual(snapshot);
  });

  it('newId 与现有 id 冲突时继续调用直到不冲突', () => {
    const data: SubjectGroupsData = {
      version: 1,
      groups: [group('g1', '甲', []), group('g2', '乙', [])],
    };
    const newId = vi.fn(seqIds('g1', 'g2', 'g2', 'g3'));
    const next = addSubjectGroup(data, '丙', newId);
    expect(newId).toHaveBeenCalledTimes(4);
    expect(next.groups.find((g) => g.name === '丙')?.id).toBe('g3');
  });

  it('newId 一直冲突 / 返回空串时到上限抛错，不会死循环', () => {
    let calls = 0;
    const stuck = (): string => {
      calls += 1;
      return calls % 2 === 0 ? '' : 'g1';
    };
    expect(() => addSubjectGroup(base, '新分类', stuck)).toThrow('无法生成不重复的分类 id');
    expect(calls).toBeGreaterThan(1);
    expect(calls).toBeLessThanOrEqual(1000);
  });

  it('空名 / 全空白名抛「分类名称不能为空」，不调用 newId', () => {
    for (const name of ['', '   ', '\t\n']) {
      const newId = vi.fn(seqIds('g2'));
      expect(() => addSubjectGroup(base, name, newId)).toThrow('分类名称不能为空');
      expect(newId).not.toHaveBeenCalled();
    }
  });

  it('重名（trim 后精确、区分大小写）抛错且不调用 newId', () => {
    const newId = vi.fn(seqIds('g2'));
    expect(() => addSubjectGroup(base, '数学类', newId)).toThrow('已存在同名分类「数学类」');
    expect(() => addSubjectGroup(base, ' 数学类 ', newId)).toThrow('已存在同名分类「数学类」');
    expect(newId).not.toHaveBeenCalled();

    const lower = addSubjectGroup(base, 'math', newId);
    expect(() => addSubjectGroup(lower, 'MATH', seqIds('g3'))).not.toThrow();
    expect(() => addSubjectGroup(lower, 'math', seqIds('g3'))).toThrow(
      '已存在同名分类「math」',
    );
  });
});

describe('renameSubjectGroup', () => {
  const base: SubjectGroupsData = {
    version: 1,
    groups: [
      group('g-m', '数学类', ['数学', '数学·分析']),
      group('g-e', '英语类', ['英语']),
    ],
  };

  it('重命名保留 id 与成员，并按新名称重新排序；不改原数据', () => {
    const snapshot = structuredClone(base);
    const next = renameSubjectGroup(base, 'g-e', ' A类 ');
    expect(next.groups).toEqual([
      { id: 'g-e', name: 'A类', subjects: ['英语'] },
      { id: 'g-m', name: '数学类', subjects: ['数学', '数学·分析'] },
    ]);
    expect(next.groups[0].subjects).not.toBe(base.groups[1].subjects);
    expect(base).toEqual(snapshot);
  });

  it('改成自己当前的名字（含首尾空白）允许', () => {
    expect(renameSubjectGroup(base, 'g-m', ' 数学类 ')).toEqual(base);
  });

  it('空名 / 与其它分类重名 / 未知 id 各自抛出固定文案', () => {
    expect(() => renameSubjectGroup(base, 'g-e', '   ')).toThrow('分类名称不能为空');
    expect(() => renameSubjectGroup(base, 'g-e', '数学类')).toThrow(
      '已存在同名分类「数学类」',
    );
    expect(() => renameSubjectGroup(base, 'g-e', ' 数学类 ')).toThrow(
      '已存在同名分类「数学类」',
    );
    expect(() => renameSubjectGroup(base, 'no-such-id', '新名字')).toThrow('分类不存在');
  });

  it('重名校验区分大小写', () => {
    const data: SubjectGroupsData = {
      version: 1,
      groups: [group('g1', 'abc', []), group('g2', 'ABC', [])],
    };
    expect(() => renameSubjectGroup(data, 'g1', 'ABC')).toThrow('已存在同名分类「ABC」');
    expect(renameSubjectGroup(data, 'g1', 'Abd').groups.map((g) => g.name)).toEqual([
      'ABC',
      'Abd',
    ]);
  });
});

describe('deleteSubjectGroup', () => {
  const base: SubjectGroupsData = {
    version: 1,
    groups: [
      group('g-m', '数学类', ['数学', '数学·分析']),
      group('g-e', '英语类', ['英语']),
      group('g-p', '政治', ['习概·导论']),
    ],
  };

  it('只删除目标分类（成员回到未分组），其它分类与成员原样保留，不改原数据', () => {
    const snapshot = structuredClone(base);
    const next = deleteSubjectGroup(base, 'g-m');
    expect(next).toEqual({
      version: 1,
      groups: [
        { id: 'g-p', name: '政治', subjects: ['习概·导论'] },
        { id: 'g-e', name: '英语类', subjects: ['英语'] },
      ],
    });
    expect(groupOfSubject(next, '数学')).toBeNull();
    expect(groupOfSubject(next, '数学·分析')).toBeNull();
    expect(groupOfSubject(next, '英语')).toBe('g-e');
    expect(base).toEqual(snapshot);
  });

  it('未知 id 抛「分类不存在」', () => {
    expect(() => deleteSubjectGroup(base, 'ghost')).toThrow('分类不存在');
    expect(() => deleteSubjectGroup(base, '')).toThrow('分类不存在');
  });
});

describe('setSubjectGroup', () => {
  const base: SubjectGroupsData = {
    version: 1,
    groups: [
      group('g-p', '政治', ['习概·导论']),
      group('g-m', '数学类', ['数学', '数学·分析']),
    ],
  };

  it('归入未分组学科：保留学科原始字符串（不 trim）、目标组内默认排序、其它组不动', () => {
    const snapshot = structuredClone(base);
    const next = setSubjectGroup(base, ' 英语 ', 'g-m');
    expect(next).toEqual({
      version: 1,
      groups: [
        { id: 'g-p', name: '政治', subjects: ['习概·导论'] },
        { id: 'g-m', name: '数学类', subjects: [' 英语 ', '数学', '数学·分析'] },
      ],
    });
    expect(groupOfSubject(next, '英语')).toBeNull();
    expect(groupOfSubject(next, ' 英语 ')).toBe('g-m');
    expect(base).toEqual(snapshot);
    expect(next.groups[1].subjects).not.toBe(base.groups[1].subjects);
  });

  it('移动学科到另一分类：从原分类移除，只留在目标分类', () => {
    const next = setSubjectGroup(base, '习概·导论', 'g-m');
    expect(next.groups).toEqual([
      { id: 'g-p', name: '政治', subjects: [] },
      { id: 'g-m', name: '数学类', subjects: ['习概·导论', '数学', '数学·分析'] },
    ]);
    expect(groupOfSubject(next, '习概·导论')).toBe('g-m');
    expect(next.groups.filter((g) => g.subjects.includes('习概·导论'))).toHaveLength(1);
  });

  it('groupId 为 null：移出到未分组（从所有组移除）', () => {
    const next = setSubjectGroup(base, '数学', null);
    expect(next.groups).toEqual([
      { id: 'g-p', name: '政治', subjects: ['习概·导论'] },
      { id: 'g-m', name: '数学类', subjects: ['数学·分析'] },
    ]);
    expect(groupOfSubject(next, '数学')).toBeNull();
    // 本来就不在任何组：合法操作，返回与原数据等价的新数据
    expect(setSubjectGroup(base, '英语', null)).toEqual(base);
  });

  it('重复归入同一分类会去重；连续移动后全局仍单学科单分类', () => {
    expect(setSubjectGroup(base, '数学', 'g-m')).toEqual(base);
    expect(setSubjectGroup(base, '习概·导论', 'g-p')).toEqual(base);
    const moved = setSubjectGroup(setSubjectGroup(base, '数学', 'g-p'), '数学', 'g-m');
    expect(moved).toEqual(base);
    let current = base;
    current = setSubjectGroup(current, '数学', 'g-p');
    current = setSubjectGroup(current, '数学', 'g-m');
    current = setSubjectGroup(current, '数学·分析', 'g-p');
    const all = current.groups.flatMap((g) => g.subjects);
    expect(new Set(all).size).toBe(all.length);
    expect(groupOfSubject(current, '数学')).toBe('g-m');
    expect(groupOfSubject(current, '数学·分析')).toBe('g-p');
    expect(current.groups.find((g) => g.id === 'g-m')?.subjects).toEqual(['数学']);
  });

  it('空学科 / 未知非 null 分类抛错，数据不变', () => {
    const snapshot = structuredClone(base);
    expect(() => setSubjectGroup(base, '', 'g-m')).toThrow('学科不能为空');
    expect(() => setSubjectGroup(base, '   ', null)).toThrow('学科不能为空');
    expect(() => setSubjectGroup(base, '英语', 'ghost')).toThrow('分类不存在');
    expect(base).toEqual(snapshot);
  });
});

describe('groupSubjectsByPrefix', () => {
  it('只处理未分组学科：复用已有同名分类、新建缺失分类、跳过无 / 空前缀、计数正确', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [
        group('g-math', '数学', ['数学']),
        group('g-old', '旧组', ['旧学科·旧']),
      ],
    };
    const snapshot = structuredClone(base);
    const subjects = [
      '习概·第1章',
      '数学·分析',
      '英语',
      '·导论',
      '   ·只有空白前缀',
      '数学',
      '习概·导论',
      ' 习概·导论 ',
      '习概·导论',
      '习概·导论·补',
      '无分隔',
      '物理·力学',
      '数学·分析',
    ];
    const subjectsSnapshot = [...subjects];
    const newId = vi.fn(seqIds('new-1', 'new-2'));

    const result = groupSubjectsByPrefix(base, subjects, newId);

    expect(result.addedGroups).toBe(2);
    expect(result.assignedSubjects).toBe(6);
    expect(newId).toHaveBeenCalledTimes(2);
    expect(result.data).toEqual({
      version: 1,
      groups: [
        {
          id: 'new-1',
          name: '习概',
          subjects: [' 习概·导论 ', '习概·导论', '习概·导论·补', '习概·第1章'],
        },
        { id: 'g-math', name: '数学', subjects: ['数学', '数学·分析'] },
        { id: 'g-old', name: '旧组', subjects: ['旧学科·旧'] },
        { id: 'new-2', name: '物理', subjects: ['物理·力学'] },
      ],
    });
    // 纯函数：原数据与入参数组都没被改
    expect(base).toEqual(snapshot);
    expect(subjects).toEqual(subjectsSnapshot);
  });

  it('已手动归组的学科不覆盖：前缀不同也不搬家，只为其余学科新建同名分类', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [group('g-politics', '政治', ['习概·导论'])],
    };
    const newId = vi.fn(seqIds('g-new'));
    const result = groupSubjectsByPrefix(base, ['习概·导论', '习概·第1章'], newId);
    expect(result.addedGroups).toBe(1);
    expect(result.assignedSubjects).toBe(1);
    expect(result.data.groups).toEqual([
      { id: 'g-new', name: '习概', subjects: ['习概·第1章'] },
      { id: 'g-politics', name: '政治', subjects: ['习概·导论'] },
    ]);
  });

  it('已有同名分类（哪怕成员为空）直接复用，不调用 newId', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [group('g-chem', '化学', [])],
    };
    const newId = vi.fn(seqIds('unused'));
    const result = groupSubjectsByPrefix(base, ['化学·有机', '化学·无机'], newId);
    expect(result.addedGroups).toBe(0);
    expect(result.assignedSubjects).toBe(2);
    expect(newId).not.toHaveBeenCalled();
    expect(result.data.groups).toEqual([
      { id: 'g-chem', name: '化学', subjects: ['化学·无机', '化学·有机'] },
    ]);
  });

  it('只在第一个「·」处切分，前缀 trim、学科成员保留原值；无「·」或空前缀跳过', () => {
    const newId = vi.fn(seqIds('g-1', 'g-2'));
    const result = groupSubjectsByPrefix(
      emptySubjectGroups(),
      ['  习概 ·导论', 'A·B·C', ' ·x', '·x', '无点', '数学'],
      newId,
    );
    expect(result.addedGroups).toBe(2);
    expect(result.assignedSubjects).toBe(2);
    expect(result.data.groups).toEqual([
      { id: 'g-2', name: 'A', subjects: ['A·B·C'] },
      { id: 'g-1', name: '习概', subjects: ['  习概 ·导论'] },
    ]);
  });

  it('没有可归组学科时不调用 newId、不新增分类，陈旧成员原样保留', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [group('g-p', '政治', ['习概·导论', '离题库的陈旧学科']), group('g-x', '空组', [])],
    };
    const snapshot = structuredClone(base);
    const newId = vi.fn(seqIds('unused'));
    const result = groupSubjectsByPrefix(base, ['习概·导论', '数学', '英语', '无点', '·空'], newId);
    expect(result.addedGroups).toBe(0);
    expect(result.assignedSubjects).toBe(0);
    expect(newId).not.toHaveBeenCalled();
    expect(result.data).toEqual(base);
    expect(result.data).not.toBe(base);
    expect(base).toEqual(snapshot);
  });

  it('newId 一直冲突时到上限抛错，不会死循环', () => {
    const base: SubjectGroupsData = { version: 1, groups: [group('g1', '已有', [])] };
    let calls = 0;
    const stuck = (): string => {
      calls += 1;
      return 'g1';
    };
    expect(() => groupSubjectsByPrefix(base, ['新分类·学科'], stuck)).toThrow(
      '无法生成不重复的分类 id',
    );
    expect(calls).toBeGreaterThan(1);
    expect(calls).toBeLessThanOrEqual(1000);
  });
});

describe('subjectPickerModel', () => {
  it('只保留当前 subjects 里仍存在的学科：剔除陈旧成员与空分类，未分组学科进 ungrouped 并默认排序', () => {
    const data: SubjectGroupsData = {
      version: 1,
      groups: [
        group('g-eng', '英语类', ['英语', '英语·写作']),
        group('g-math', '数学类', ['数学', '数学·分析', '陈旧学科']),
        group('g-empty', '空分类', []),
        group('g-stale', '陈旧分类', ['已删除学科']),
      ],
    };
    const dataSnapshot = structuredClone(data);
    const subjects = [
      '英语·写作',
      '数学·分析',
      '物理',
      '英语',
      '数学',
      '化学',
      '物理',
      '',
      '   ',
    ];
    const subjectsSnapshot = [...subjects];

    const model = subjectPickerModel(data, subjects);

    expect(model).toEqual({
      groups: [
        { id: 'g-math', name: '数学类', subjects: ['数学', '数学·分析'] },
        { id: 'g-eng', name: '英语类', subjects: ['英语', '英语·写作'] },
      ],
      ungrouped: ['化学', '物理'],
    });
    expect(data).toEqual(dataSnapshot);
    expect(subjects).toEqual(subjectsSnapshot);
  });

  it('对 subjects 去重但保留传入的精确字符串：带空白的学科不等于无空白学科', () => {
    const data: SubjectGroupsData = {
      version: 1,
      groups: [group('g-m', '数学类', ['数学'])],
    };
    const model = subjectPickerModel(data, ['数学', '数学', ' 数学 ', '数学']);
    expect(model).toEqual({
      groups: [{ id: 'g-m', name: '数学类', subjects: ['数学'] }],
      ungrouped: [' 数学 '],
    });
    expect(subjectPickerModel(data, [])).toEqual({ groups: [], ungrouped: [] });
    expect(subjectPickerModel(data, ['全新', '学科'])).toEqual({
      groups: [],
      ungrouped: ['全新', '学科'],
    });
  });

  it('脏分组数据先归一化再出模型（跨组重复 / 缺 id 都不会崩或重复展示）', () => {
    const dirty = {
      version: 1,
      groups: [
        { name: 'B', subjects: ['数学'] },
        { id: 'a', name: 'A', subjects: ['数学', '英语'] },
      ],
    } as unknown as SubjectGroupsData;
    expect(subjectPickerModel(dirty, ['数学', '英语'])).toEqual({
      groups: [
        { id: 'a', name: 'A', subjects: ['英语'] },
        { id: 'subject-group-1', name: 'B', subjects: ['数学'] },
      ],
      ungrouped: [],
    });
  });
});

describe('双值回归：学科标识按原始字符串精确匹配（「数学」与「 数学 」是两个学科）', () => {
  it('normalize 不 trim 非空学科、不合并空白变体；跨组先出现者得按原始字符串', () => {
    const normalized = normalizeSubjectGroups({
      groups: [
        { id: 'g-a', name: '甲类', subjects: [' 数学 ', ' 数学 '] },
        { id: 'g-b', name: '乙类', subjects: ['数学', ' 数学 ', '英语'] },
      ],
    });
    expect(normalized.groups).toEqual([
      { id: 'g-b', name: '乙类', subjects: ['数学', '英语'] },
      { id: 'g-a', name: '甲类', subjects: [' 数学 '] },
    ]);
    expect(groupOfSubject(normalized, ' 数学 ')).toBe('g-a');
    expect(groupOfSubject(normalized, '数学')).toBe('g-b');
  });

  it('setSubjectGroup 只移动原始值命中的学科；groupOfSubject 与 subjectPickerModel 口径一致', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g1', name: 'A类', subjects: ['数学'] },
        { id: 'g2', name: 'B类', subjects: [] },
      ],
    };
    const moved = setSubjectGroup(base, ' 数学 ', 'g2');
    expect(moved.groups).toEqual([
      { id: 'g1', name: 'A类', subjects: ['数学'] },
      { id: 'g2', name: 'B类', subjects: [' 数学 '] },
    ]);
    expect(groupOfSubject(moved, '数学')).toBe('g1');
    expect(groupOfSubject(moved, ' 数学 ')).toBe('g2');
    expect(subjectPickerModel(moved, ['数学', ' 数学 ', '英语'])).toEqual({
      groups: [
        { id: 'g1', name: 'A类', subjects: ['数学'] },
        { id: 'g2', name: 'B类', subjects: [' 数学 '] },
      ],
      ungrouped: ['英语'],
    });

    const back = setSubjectGroup(moved, '数学', 'g2');
    expect(back.groups).toEqual([
      { id: 'g1', name: 'A类', subjects: [] },
      { id: 'g2', name: 'B类', subjects: [' 数学 ', '数学'] },
    ]);
    expect(groupOfSubject(back, '数学')).toBe('g2');
    expect(groupOfSubject(back, ' 数学 ')).toBe('g2');

    const removed = setSubjectGroup(moved, ' 数学 ', null);
    expect(groupOfSubject(removed, ' 数学 ')).toBeNull();
    expect(groupOfSubject(removed, '数学')).toBe('g1');
    expect(subjectPickerModel(removed, ['数学', ' 数学 ', '英语'])).toEqual({
      groups: [{ id: 'g1', name: 'A类', subjects: ['数学'] }],
      ungrouped: [' 数学 ', '英语'],
    });
  });

  it('groupSubjectsByPrefix：已归组不覆盖、前缀仍 trim 为分类名、成员存原始字符串、计数正确', () => {
    const base: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g-manual', name: '手工', subjects: ['数学·高数'] },
        { id: 'g-math', name: '数学', subjects: [] },
      ],
    };
    const newId = vi.fn(seqIds('unused'));
    const result = groupSubjectsByPrefix(
      base,
      ['数学·高数', ' 数学 ·线代', '数学·概率'],
      newId,
    );
    expect(result.addedGroups).toBe(0);
    expect(result.assignedSubjects).toBe(2);
    expect(newId).not.toHaveBeenCalled();
    expect(result.data.groups).toEqual([
      { id: 'g-manual', name: '手工', subjects: ['数学·高数'] },
      { id: 'g-math', name: '数学', subjects: [' 数学 ·线代', '数学·概率'] },
    ]);
    expect(groupOfSubject(result.data, '数学·高数')).toBe('g-manual');
    expect(groupOfSubject(result.data, ' 数学 ·线代')).toBe('g-math');
    expect(groupOfSubject(result.data, '数学·概率')).toBe('g-math');
  });

  it('serializeSubjectGroups → parseSubjectGroups 往返保留带空白的学科原值', () => {
    const data: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g-a', name: 'A类', subjects: [' 数学 ', '数学'] },
        { id: 'g-b', name: 'B类', subjects: [' 英语 '] },
      ],
    };
    const text = serializeSubjectGroups(data);
    expect(JSON.parse(text)).toEqual(data);
    const round = parseSubjectGroups(text);
    expect(round).toEqual(data);
    expect(round.groups[0].subjects).toEqual([' 数学 ', '数学']);
    expect(round.groups[1].subjects).toEqual([' 英语 ']);
  });
});
