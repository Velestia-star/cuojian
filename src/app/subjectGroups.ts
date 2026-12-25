// 学科分组（父级分类）的纯业务规则：不读时钟 / 随机 / DB，全部函数不产生副作用。
// 分组只是「题库筛选器的展示分类」：题目原始 question.subject 永远不改，调度/判重/队列也不看这里。
// 排序一律用默认 `.sort()`（UTF-16 码元），与 practiceFilter.subjectOptionsOf 同口径，不用 localeCompare。

export const SUBJECT_GROUPS_VERSION = 1;

export interface SubjectGroup {
  id: string;
  name: string;
  subjects: string[];
}

export interface SubjectGroupsData {
  version: number;
  groups: SubjectGroup[];
}

export interface SubjectPickerGroup {
  id: string;
  name: string;
  subjects: string[];
}

export interface SubjectPickerModel {
  groups: SubjectPickerGroup[];
  ungrouped: string[];
}

/** 分类名与学科前缀之间的分隔符：U+00B7 MIDDLE DOT，不是键盘上的点号/全角点。 */
const PREFIX_SEPARATOR = '·';

/** 调用方给的 newId 连续给出无效/重复 id 时的重试上限，防死循环。 */
const MAX_ID_ATTEMPTS = 100;

/** 生成失败（只有增改动作会走到）时的固定文案。 */
const ID_EXHAUSTED_MESSAGE = '无法生成不重复的分类 id';

interface GroupDraft {
  /** 输入里显式给出且非空的 id；没有或无效时为 null，稍后分配 */
  idCandidate: string | null;
  name: string;
  subjects: string[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * 「非空字符串 id」：只在 trim 后判空，保留原始字符串不改写。
 * 空白-only 的 id 视为无效，交给生成逻辑。
 */
function validIdOf(value: unknown): string | null {
  return typeof value === 'string' && value.trim() !== '' ? value : null;
}

/** 确定性兜底：subject-group-1、subject-group-2…取第一个不在 used / reserved 里的。 */
function fallbackId(used: ReadonlySet<string>, reserved: ReadonlySet<string>): string {
  let n = 1;
  while (used.has(`subject-group-${n}`) || reserved.has(`subject-group-${n}`)) n += 1;
  return `subject-group-${n}`;
}

/**
 * 归一化里的 id 分配：优先用调用方注入的 newId；newId 缺省、抛错、返回空串或重复 id
 * （连续 MAX_ID_ATTEMPTS 次都不行）时退回确定性兜底——normalize 绝不 throw。
 */
function generatedIdForNormalize(
  newId: (() => string) | undefined,
  used: Set<string>,
  reserved: ReadonlySet<string>,
): string {
  if (newId !== undefined) {
    for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
      let candidate: unknown;
      try {
        candidate = newId();
      } catch {
        break;
      }
      const id = validIdOf(candidate);
      if (id !== null && !used.has(id) && !reserved.has(id)) return id;
    }
  }
  return fallbackId(used, reserved);
}

/**
 * 增改动作用的 id 分配：必须由调用方注入 newId，冲突/无效就继续调用；
 * 超过上限直接抛错（不静默用兜底 id，避免调用方以为 id 按自己的规则生成）。
 */
function freshIdFrom(newId: () => string, used: ReadonlySet<string>): string {
  for (let attempt = 0; attempt < MAX_ID_ATTEMPTS; attempt += 1) {
    const id = validIdOf(newId());
    if (id !== null && !used.has(id)) return id;
  }
  throw new Error(ID_EXHAUSTED_MESSAGE);
}

export function emptySubjectGroups(): SubjectGroupsData {
  return { version: SUBJECT_GROUPS_VERSION, groups: [] };
}

/**
 * 把任意输入归一化成合法的 SubjectGroupsData（从不 throw）：
 * - 顶层不是对象 / groups 不是数组 → 空数据；version 恒为 SUBJECT_GROUPS_VERSION；
 * - 逐组：非对象、name 非字符串或 trim 后为空 → 跳过；name trim；
 * - 重名（trim 后精确、区分大小写）：先出现者保留，后出现者的学科并入保留组；
 * - subjects 非数组按空；每项仅接受字符串，trim 后为空丢弃，非空项保留原始字符串（不 trim）；
 * - 全局先出现者得：一个学科只留在输入顺序里最早出现的组（按原始字符串精确匹配，区分首尾空白）；
 * - id：显式给出且非空、最终不被占用则保留；否则用 newId / 确定性兜底生成，且避开已有 id
 *   （包括后面才出现的显式 id，保证合法的显式 id 不会被前面生成的 id 挤掉）；
 * - 每组 subjects 默认 .sort()，groups 按 name 默认 .sort()（同名已在前面合并，不存在并列）。
 */
export function normalizeSubjectGroups(
  input: unknown,
  newId?: () => string,
): SubjectGroupsData {
  if (!isRecord(input) || !Array.isArray(input.groups)) return emptySubjectGroups();

  const drafts: GroupDraft[] = [];
  const draftByName = new Map<string, GroupDraft>();
  const claimedSubjects = new Set<string>();

  for (const raw of input.groups) {
    if (!isRecord(raw)) continue;
    if (typeof raw.name !== 'string') continue;
    const name = raw.name.trim();
    if (name === '') continue;

    const incoming: string[] = [];
    if (Array.isArray(raw.subjects)) {
      for (const item of raw.subjects) {
        if (typeof item !== 'string') continue;
        if (item.trim() === '') continue;
        incoming.push(item);
      }
    }

    const existing = draftByName.get(name);
    if (existing !== undefined) {
      // 重名合并：学科并进先出现的组；组内重复与跨组重复都由 claimedSubjects 拦掉
      for (const subject of incoming) {
        if (claimedSubjects.has(subject)) continue;
        claimedSubjects.add(subject);
        existing.subjects.push(subject);
      }
      continue;
    }

    const draft: GroupDraft = { idCandidate: validIdOf(raw.id), name, subjects: [] };
    for (const subject of incoming) {
      if (claimedSubjects.has(subject)) continue;
      claimedSubjects.add(subject);
      draft.subjects.push(subject);
    }
    drafts.push(draft);
    draftByName.set(name, draft);
  }

  // 先给所有保留组的显式 id 占位：生成 id 不能挤掉任何显式 id，哪怕它排在后面
  const reserved = new Set<string>();
  for (const draft of drafts) {
    if (draft.idCandidate !== null) reserved.add(draft.idCandidate);
  }

  const used = new Set<string>();
  const groups: SubjectGroup[] = [];
  for (const draft of drafts) {
    let id = draft.idCandidate;
    if (id === null || used.has(id)) {
      id = generatedIdForNormalize(newId, used, reserved);
    }
    used.add(id);
    groups.push({ id, name: draft.name, subjects: draft.subjects.sort() });
  }
  groups.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  return { version: SUBJECT_GROUPS_VERSION, groups };
}

/** 解析 setting 里的原始字符串：任何脏数据（null / 空串 / 坏 JSON / 错形状）都归为空数据，不 throw。 */
export function parseSubjectGroups(
  raw: string | null | undefined,
  newId?: () => string,
): SubjectGroupsData {
  if (typeof raw !== 'string') return emptySubjectGroups();
  const text = raw.trim();
  if (text === '') return emptySubjectGroups();
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return emptySubjectGroups();
  }
  return normalizeSubjectGroups(parsed, newId);
}

/** 输出确定性的 JSON 字符串：内部再归一化一次，保证单学科单分类与固定键序。 */
export function serializeSubjectGroups(data: SubjectGroupsData): string {
  return JSON.stringify(normalizeSubjectGroups(data));
}

/** 返回该学科所在分类的 id；未分组或输入无效返回 null。按原始字符串精确匹配（只对 subject 判空时 trim）。 */
export function groupOfSubject(data: SubjectGroupsData, subject: string): string | null {
  if (typeof subject !== 'string') return null;
  if (subject.trim() === '') return null;
  if (!isRecord(data) || !Array.isArray(data.groups)) return null;
  for (const raw of data.groups) {
    if (!isRecord(raw) || !Array.isArray(raw.subjects)) continue;
    const hit = raw.subjects.some((item) => typeof item === 'string' && item === subject);
    if (!hit) continue;
    return typeof raw.id === 'string' && raw.id.trim() !== '' ? raw.id : null;
  }
  return null;
}

function trimmedGroupNameOrThrow(name: string): string {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (trimmed === '') throw new Error('分类名称不能为空');
  return trimmed;
}

/** 新建分类（空成员）。名称非法/重名直接抛错；id 由 newId 生成，冲突就再要，超过上限抛错。 */
export function addSubjectGroup(
  data: SubjectGroupsData,
  name: string,
  newId: () => string,
): SubjectGroupsData {
  const base = normalizeSubjectGroups(data);
  const trimmed = trimmedGroupNameOrThrow(name);
  if (base.groups.some((group) => group.name === trimmed)) {
    throw new Error(`已存在同名分类「${trimmed}」`);
  }
  const id = freshIdFrom(newId, new Set(base.groups.map((group) => group.id)));
  return normalizeSubjectGroups({
    version: SUBJECT_GROUPS_VERSION,
    groups: [...base.groups, { id, name: trimmed, subjects: [] }],
  });
}

/** 重命名分类：保留 id 与全部成员；名称校验排除自身；结果仍按名称默认排序。 */
export function renameSubjectGroup(
  data: SubjectGroupsData,
  groupId: string,
  name: string,
): SubjectGroupsData {
  const base = normalizeSubjectGroups(data);
  if (!base.groups.some((group) => group.id === groupId)) {
    throw new Error('分类不存在');
  }
  const trimmed = trimmedGroupNameOrThrow(name);
  if (base.groups.some((group) => group.id !== groupId && group.name === trimmed)) {
    throw new Error(`已存在同名分类「${trimmed}」`);
  }
  const groups = base.groups.map((group) =>
    group.id === groupId ? { id: group.id, name: trimmed, subjects: [...group.subjects] } : group,
  );
  return normalizeSubjectGroups({ version: SUBJECT_GROUPS_VERSION, groups });
}

/** 只删除分类本身：成员回到未分组，其它分类与题目一律不动。 */
export function deleteSubjectGroup(
  data: SubjectGroupsData,
  groupId: string,
): SubjectGroupsData {
  const base = normalizeSubjectGroups(data);
  if (!base.groups.some((group) => group.id === groupId)) {
    throw new Error('分类不存在');
  }
  return normalizeSubjectGroups({
    version: SUBJECT_GROUPS_VERSION,
    groups: base.groups.filter((group) => group.id !== groupId),
  });
}

/**
 * 把学科放入某个分类（groupId 为 null 表示移出到未分组）。
 * 先把学科从所有分类移除，再加入目标分类：天然保证「一个学科最多属于一个分类」。
 */
export function setSubjectGroup(
  data: SubjectGroupsData,
  subject: string,
  groupId: string | null,
): SubjectGroupsData {
  if (typeof subject !== 'string' || subject.trim() === '') throw new Error('学科不能为空');
  const wanted = subject;
  const base = normalizeSubjectGroups(data);
  if (groupId !== null && !base.groups.some((group) => group.id === groupId)) {
    throw new Error('分类不存在');
  }
  const groups = base.groups.map((group) => {
    const subjects = group.subjects.filter((item) => item !== wanted);
    if (group.id === groupId && !subjects.includes(wanted)) subjects.push(wanted);
    subjects.sort();
    return { id: group.id, name: group.name, subjects };
  });
  return normalizeSubjectGroups({ version: SUBJECT_GROUPS_VERSION, groups });
}

/**
 * 自动分组：只看 subjects 入参里「当前不在任何分类」的学科（已手动归组的不覆盖，
 * 不在入参里的陈旧成员原样保留）。取第一个 `·` 之前的 trim 片段作分类名，复用同名分类或新建。
 * 没有任何变更时不调用 newId、不新建分类、不调用写库（由 store 决定跳过 putSetting）。
 */
export function groupSubjectsByPrefix(
  data: SubjectGroupsData,
  subjects: readonly string[],
  newId: () => string,
): { data: SubjectGroupsData; addedGroups: number; assignedSubjects: number } {
  const base = normalizeSubjectGroups(data);
  const groups: SubjectGroup[] = base.groups.map((group) => ({
    id: group.id,
    name: group.name,
    subjects: [...group.subjects],
  }));
  const byName = new Map<string, SubjectGroup>();
  const claimed = new Set<string>();
  const usedIds = new Set<string>();
  for (const group of groups) {
    byName.set(group.name, group);
    usedIds.add(group.id);
    for (const subject of group.subjects) claimed.add(subject);
  }

  let addedGroups = 0;
  let assignedSubjects = 0;
  for (const raw of subjects) {
    if (typeof raw !== 'string') continue;
    if (raw.trim() === '' || claimed.has(raw)) continue;
    const at = raw.indexOf(PREFIX_SEPARATOR);
    if (at < 0) continue;
    const prefix = raw.slice(0, at).trim();
    if (prefix === '') continue;

    let target = byName.get(prefix);
    if (target === undefined) {
      const id = freshIdFrom(newId, usedIds);
      usedIds.add(id);
      target = { id, name: prefix, subjects: [] };
      groups.push(target);
      byName.set(prefix, target);
      addedGroups += 1;
    }
    target.subjects.push(raw);
    claimed.add(raw);
    assignedSubjects += 1;
  }

  return {
    data: normalizeSubjectGroups({ version: SUBJECT_GROUPS_VERSION, groups }),
    addedGroups,
    assignedSubjects,
  };
}

/**
 * 题库筛选器的展示模型：
 * - subjects（subjectOptionsOf 的结果）去重、去空白项，保留传入的精确字符串；
 * - 分类只保留与 subjects 交集非空的；学科按默认 .sort()；分类顺序 = 归一化后的名称顺序；
 * - 不在任何分类里的 subjects 放 ungrouped，默认 .sort()。
 */
export function subjectPickerModel(
  data: SubjectGroupsData,
  subjects: readonly string[],
): SubjectPickerModel {
  const base = normalizeSubjectGroups(data);
  const present = new Set<string>();
  if (Array.isArray(subjects)) {
    for (const raw of subjects) {
      if (typeof raw !== 'string') continue;
      if (raw.trim() === '') continue;
      present.add(raw);
    }
  }

  const grouped = new Set<string>();
  const groups: SubjectPickerGroup[] = [];
  for (const group of base.groups) {
    const kept = group.subjects.filter((subject) => present.has(subject));
    if (kept.length === 0) continue;
    for (const subject of kept) grouped.add(subject);
    groups.push({ id: group.id, name: group.name, subjects: kept.slice().sort() });
  }
  const ungrouped = [...present].filter((subject) => !grouped.has(subject)).sort();
  return { groups, ungrouped };
}
