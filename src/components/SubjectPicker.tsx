import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  subjectPickerModel,
  type SubjectGroupsData,
  type SubjectPickerModel,
} from '../app/subjectGroups';
import { CheckIcon, ChevronDownIcon } from './Icons';
import { ListboxPopover } from './ListboxPopover';
import popoverStyles from './ListboxPopover.module.css';
import styles from './SubjectPicker.module.css';

const ALL_KEY = '@all';
const SUBJECT_PREFIX = '@subject:';

function subjectKey(subject: string): string {
  return `${SUBJECT_PREFIX}${subject}`;
}

interface VisibleGroup {
  id: string;
  name: string;
  /** 当前查询下仍可见的学科（沿用 subjectPickerModel 的排序，不在这里重排业务规则）。 */
  subjects: string[];
  expanded: boolean;
}

interface VisibleModel {
  /** 是否原本就存在可见分类：决定「未分组」要不要带标题。 */
  hasGroups: boolean;
  groups: VisibleGroup[];
  ungrouped: string[];
}

/**
 * 展示层的搜索过滤与折叠：业务分组规则全部来自 subjectPickerModel。
 * - trim 后的查询为空：原样展示；折叠状态生效；
 * - 非空：分类名命中 → 显示该组全部学科；否则只留学科名命中的；无命中的组隐藏；
 *   搜索期间有命中的分组强制展开。
 */
function computeVisible(
  model: SubjectPickerModel,
  query: string,
  collapsed: ReadonlySet<string>,
): VisibleModel {
  const trimmed = query.trim();
  const hasGroups = model.groups.length > 0;
  if (trimmed === '') {
    return {
      hasGroups,
      groups: model.groups.map((group) => ({
        id: group.id,
        name: group.name,
        subjects: group.subjects,
        expanded: !collapsed.has(group.id),
      })),
      ungrouped: model.ungrouped,
    };
  }
  const groups: VisibleGroup[] = [];
  for (const group of model.groups) {
    const subjects = group.name.includes(trimmed)
      ? group.subjects
      : group.subjects.filter((subject) => subject.includes(trimmed));
    if (subjects.length === 0) continue;
    groups.push({ id: group.id, name: group.name, subjects, expanded: true });
  }
  const ungrouped = model.ungrouped.filter((subject) => subject.includes(trimmed));
  return { hasGroups, groups, ungrouped };
}

/** 可导航/可选择的选项顺序：「全部学科」始终第一，然后是展开分类里的学科、未分组学科。 */
function optionKeysOf(visible: VisibleModel): string[] {
  const keys: string[] = [ALL_KEY];
  for (const group of visible.groups) {
    if (!group.expanded) continue;
    for (const subject of group.subjects) keys.push(subjectKey(subject));
  }
  for (const subject of visible.ungrouped) keys.push(subjectKey(subject));
  return keys;
}

interface Props {
  value: string | null;
  /** 当前题库里仍存在的学科（subjectOptionsOf 的结果）。 */
  subjects: readonly string[];
  groups: SubjectGroupsData;
  onChange: (subject: string | null) => void;
  /** 可见标签（「学科」）的 id：触发器用它作为可访问名称。 */
  labelledBy: string;
  className?: string;
}

/**
 * 学科选择器：顶部固定「全部学科」+ 搜索框，下方按 subjectPickerModel 的分组展示。
 * 打开后焦点落在搜索框；活动项同时写在搜索框与触发器（role=combobox）的
 * aria-activedescendant 上，选项用稳定的 id 和 aria-selected 标记。
 */
export function SubjectPicker({ value, subjects, groups, onChange, labelledBy, className }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set<string>());
  const [activeKey, setActiveKey] = useState<string>(value === null ? ALL_KEY : subjectKey(value));
  const baseId = useId().replace(/:/g, '');
  const listboxId = `${baseId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const optionIdOf = (key: string): string => `${listboxId}-opt-${encodeURIComponent(key)}`;

  const model = useMemo(() => subjectPickerModel(groups, subjects), [groups, subjects]);
  const visible = useMemo(() => computeVisible(model, query, collapsed), [model, query, collapsed]);
  const optionKeys = useMemo(() => optionKeysOf(visible), [visible]);
  const activeId = open && optionKeys.includes(activeKey) ? optionIdOf(activeKey) : undefined;

  const openPicker = (): void => {
    setQuery('');
    if (value !== null) {
      // 本次打开时，当前选中学科所在的分组自动展开（之前被折叠过也一样）
      const selectedGroup = model.groups.find((group) => group.subjects.includes(value));
      if (selectedGroup !== undefined) {
        setCollapsed((prev) => {
          if (!prev.has(selectedGroup.id)) return prev;
          const next = new Set(prev);
          next.delete(selectedGroup.id);
          return next;
        });
      }
    }
    setActiveKey(value !== null ? subjectKey(value) : ALL_KEY);
    setOpen(true);
  };

  const dismiss = (): void => {
    setOpen(false);
  };

  const closeToTrigger = (): void => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
  }, [open]);

  // 打开期间受控值被外部改到某个分组：保证该分组展开
  useEffect(() => {
    if (!open || value === null) return;
    const group = model.groups.find((item) => item.subjects.includes(value));
    if (group === undefined) return;
    setCollapsed((prev) => {
      if (!prev.has(group.id)) return prev;
      const next = new Set(prev);
      next.delete(group.id);
      return next;
    });
  }, [open, value, model.groups]);

  // 活动项被折叠/搜索过滤掉时，回落到当前选中项，再退到「全部学科」
  useEffect(() => {
    if (!open || optionKeys.includes(activeKey)) return;
    const selectedKey = value !== null ? subjectKey(value) : ALL_KEY;
    setActiveKey(optionKeys.includes(selectedKey) ? selectedKey : (optionKeys[0] ?? ALL_KEY));
  }, [open, optionKeys, activeKey, value]);

  useEffect(() => {
    if (!open || activeId === undefined) return;
    // jsdom 没有 scrollIntoView；真实浏览器里把活动项滚进视野
    document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeId]);

  const select = (key: string): void => {
    if (key === ALL_KEY) onChange(null);
    else if (key.startsWith(SUBJECT_PREFIX)) onChange(key.slice(SUBJECT_PREFIX.length));
    else return;
    setOpen(false);
    triggerRef.current?.focus();
  };

  const toggleGroup = (groupId: string): void => {
    // 搜索时命中分组强制展开，折叠按钮不生效，避免清空搜索后状态意外变化
    if (query.trim() !== '') return;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const onQueryChange = (next: string): void => {
    setQuery(next);
    if (next.trim() === '') {
      const keys = optionKeysOf(computeVisible(model, '', collapsed));
      const selectedKey = value !== null ? subjectKey(value) : ALL_KEY;
      setActiveKey(keys.includes(selectedKey) ? selectedKey : ALL_KEY);
      return;
    }
    // 开始搜索时把活动项放到第一个命中的具体学科，直接回车就能选中它
    const keys = optionKeysOf(computeVisible(model, next, collapsed));
    setActiveKey(keys.find((key) => key !== ALL_KEY) ?? ALL_KEY);
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openPicker();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      // 自己处理开关，避免 button 的原生 click 再切换一次
      event.preventDefault();
      if (open) setOpen(false);
      else openPicker();
    }
  };

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const key = event.key;
    if (key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeToTrigger();
      return;
    }
    if (key === 'Tab') {
      event.preventDefault();
      closeToTrigger();
      return;
    }
    // 焦点在分组折叠按钮上时，Enter/Space 交给按钮自己触发 click（折叠/展开），不在这里选选项
    if (event.target instanceof HTMLButtonElement && (key === 'Enter' || key === ' ')) return;
    // 搜索框里的空格必须照常输入；其他位置（listbox 容器）Space 选择当前活动项
    const inSearch = event.target instanceof HTMLInputElement;
    if (key === 'Enter') {
      event.preventDefault();
      select(activeKey);
      return;
    }
    if (key === ' ') {
      if (inSearch) return;
      event.preventDefault();
      select(activeKey);
      return;
    }
    const count = optionKeys.length;
    const index = optionKeys.indexOf(activeKey);
    const moveTo = (nextIndex: number): void => {
      if (count === 0) return;
      event.preventDefault();
      setActiveKey(optionKeys[((nextIndex % count) + count) % count]);
    };
    if (key === 'ArrowDown') moveTo(index < 0 ? 0 : index + 1);
    else if (key === 'ArrowUp') moveTo(index < 0 ? count - 1 : index - 1);
    else if (key === 'Home') moveTo(0);
    else if (key === 'End') moveTo(count - 1);
  };

  const renderOption = (key: string, label: string) => {
    const selected = key === ALL_KEY ? value === null : value !== null && key === subjectKey(value);
    const active = key === activeKey;
    return (
      <div
        key={key}
        id={optionIdOf(key)}
        role="option"
        aria-selected={selected}
        data-active={active ? 'true' : 'false'}
        data-selected={selected ? 'true' : 'false'}
        className={`${popoverStyles.option} ${active ? popoverStyles.optionActive : ''} ${
          selected ? popoverStyles.optionSelected : ''
        }`}
        onMouseEnter={() => setActiveKey(key)}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => select(key)}
      >
        <span className={popoverStyles.optionLabel}>{label}</span>
        <span className={popoverStyles.optionCheck} aria-hidden="true">
          {selected ? <CheckIcon size={16} /> : null}
        </span>
      </div>
    );
  };

  const trimmedQuery = query.trim();
  const noMatch = trimmedQuery !== '' && visible.groups.length === 0 && visible.ungrouped.length === 0;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-labelledby={labelledBy}
        aria-activedescendant={activeId}
        data-open={open ? 'true' : 'false'}
        data-active={value !== null ? 'true' : 'false'}
        className={`${popoverStyles.trigger} ${className ?? ''}`}
        onClick={() => {
          if (open) setOpen(false);
          else openPicker();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={popoverStyles.triggerValue}>{value ?? '全部学科'}</span>
        <span className={popoverStyles.triggerChevron} aria-hidden="true">
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {open ? (
        <ListboxPopover anchorRef={triggerRef} onClose={dismiss} onKeyDown={onPanelKeyDown}>
          <div className={styles.searchWrap}>
            <input
              ref={searchRef}
              type="search"
              className={`input ${styles.searchInput}`}
              aria-label="搜索学科"
              placeholder="搜索分类或学科"
              value={query}
              autoComplete="off"
              spellCheck={false}
              aria-controls={listboxId}
              aria-activedescendant={activeId}
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </div>

          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label="学科"
            tabIndex={-1}
            aria-activedescendant={activeId}
            className={popoverStyles.listbox}
          >
            {/* 顶部固定，不随下方列表滚动；搜索无结果时也始终在 */}
            <div className={popoverStyles.stickyTop}>{renderOption(ALL_KEY, '全部学科')}</div>

            <div className={popoverStyles.scroll}>
              {noMatch ? <p className={popoverStyles.empty}>没有匹配的学科</p> : null}

              {visible.hasGroups
                ? visible.groups.map((group) => (
                    <div
                      key={group.id}
                      role="group"
                      aria-label={group.name}
                      className={popoverStyles.group}
                    >
                      <button
                        type="button"
                        className={popoverStyles.groupHeader}
                        aria-expanded={group.expanded}
                        aria-label={`${group.expanded ? '折叠分类' : '展开分类'} ${group.name}`}
                        onClick={() => toggleGroup(group.id)}
                      >
                        <span className={popoverStyles.groupName}>{group.name}</span>
                        <span className={popoverStyles.groupCount}>{group.subjects.length}</span>
                        <span
                          className={popoverStyles.groupChevron}
                          data-expanded={group.expanded ? 'true' : 'false'}
                          aria-hidden="true"
                        >
                          <ChevronDownIcon size={13} />
                        </span>
                      </button>
                      {group.expanded
                        ? group.subjects.map((subject) => renderOption(subjectKey(subject), subject))
                        : null}
                    </div>
                  ))
                : null}

              {visible.ungrouped.length > 0
                ? visible.hasGroups
                  ? (
                      <div role="group" aria-label="未分组" className={popoverStyles.group}>
                        <div className={popoverStyles.groupHeaderStatic}>
                          <span className={popoverStyles.groupName}>未分组</span>
                          <span className={popoverStyles.groupCount}>{visible.ungrouped.length}</span>
                        </div>
                        {visible.ungrouped.map((subject) =>
                          renderOption(subjectKey(subject), subject),
                        )}
                      </div>
                    )
                  : // 没有任何可见分类时直接平铺，不显示「未分组」标题
                    visible.ungrouped.map((subject) => renderOption(subjectKey(subject), subject))
                : null}
            </div>
          </div>
        </ListboxPopover>
      ) : null}
    </>
  );
}
