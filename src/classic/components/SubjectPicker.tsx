import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import {
  groupOfSubject,
  subjectPickerModel,
  type SubjectGroupsData,
  type SubjectPickerModel,
} from '../../app/subjectGroups';
import { PickerPopover } from './PickerPopover';
import styles from './SubjectPicker.module.css';

interface Props {
  /** 可见标签（「学科」）的 id，触发器用 aria-labelledby 指向它 */
  labelId: string;
  value: string | null;
  groups: SubjectGroupsData;
  /** subjectOptionsOf(questions) 的结果（已去重排序） */
  subjects: readonly string[];
  onChange: (subject: string | null) => void;
}

interface ViewGroup {
  key: string;
  name: string;
  subjects: string[];
}

interface View {
  /** 没有任何可见分类：学科平铺（不渲染「未分组」标题） */
  flat: boolean;
  flatSubjects: string[];
  groups: ViewGroup[];
}

interface VisibleOption {
  value: string | null;
  label: string;
}

/** 未分组组的折叠 key（真实分类 id 不会用这个前缀） */
const UNGROUPED_KEY = '__ungrouped__';
const UNGROUPED_NAME = '未分组';

function optionKey(value: string | null): string {
  return value === null ? 'all' : `s:${value}`;
}

/**
 * 展示层的搜索 / 分组过滤：分组与「只保留仍存在的学科」仍由 subjectPickerModel 决定，
 * 这里只做交互层的事——
 * - 不搜索：分类顺序照模型，未分组仅在有分类且非空时作为一组出现；
 * - 搜索（trim 后 includes）：分类名命中显示整组，否则只留学科名命中者；无命中组隐藏；
 * - 模型里没有任何分类：学科平铺（搜索时按学科名过滤）。
 */
function buildView(model: SubjectPickerModel, query: string): View {
  const q = query.trim();
  const searching = q !== '';
  if (model.groups.length === 0) {
    const flatSubjects = searching
      ? model.ungrouped.filter((subject) => subject.includes(q))
      : model.ungrouped;
    return { flat: true, flatSubjects, groups: [] };
  }

  const groups: ViewGroup[] = [];
  for (const group of model.groups) {
    if (!searching) {
      groups.push({ key: group.id, name: group.name, subjects: group.subjects });
      continue;
    }
    if (group.name.includes(q)) {
      groups.push({ key: group.id, name: group.name, subjects: group.subjects });
      continue;
    }
    const hits = group.subjects.filter((subject) => subject.includes(q));
    if (hits.length > 0) groups.push({ key: group.id, name: group.name, subjects: hits });
  }

  if (model.ungrouped.length > 0) {
    if (!searching || UNGROUPED_NAME.includes(q)) {
      groups.push({ key: UNGROUPED_KEY, name: UNGROUPED_NAME, subjects: model.ungrouped });
    } else {
      const hits = model.ungrouped.filter((subject) => subject.includes(q));
      if (hits.length > 0) {
        groups.push({ key: UNGROUPED_KEY, name: UNGROUPED_NAME, subjects: hits });
      }
    }
  }
  return { flat: false, flatSubjects: [], groups };
}

/** 搜索后默认把活动项放到第一个命中的学科上（没有命中就停在「全部学科」） */
function firstHitSubject(view: View, collapsed: ReadonlySet<string>): string | null {
  if (view.flat) return view.flatSubjects[0] ?? null;
  for (const group of view.groups) {
    if (collapsed.has(group.key)) continue;
    if (group.subjects.length > 0) return group.subjects[0];
  }
  return null;
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`${styles.chevron} ${open ? styles.chevronOpen : ''}`}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg
      className={styles.check}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 8.5 6.2 11.5 13 4.5"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/**
 * 原生界面的自定义学科选择器（替代原生 select）。
 * 触发器是 role="combobox" 的按钮；弹层 portal 到 body，顶部固定「全部学科」+ 搜索框，
 * 下面按父级分类分组展示（可折叠）。分组规则全部来自 src/app/subjectGroups.ts，不在这里复制。
 */
export function SubjectPicker({ labelId, value, groups, subjects, onChange }: Props) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const searchId = `${baseId}-search`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());
  const [activeKey, setActiveKey] = useState<string>(() => optionKey(value));

  const model = useMemo(() => subjectPickerModel(groups, subjects), [groups, subjects]);
  const view = useMemo(() => buildView(model, query), [model, query]);
  const searching = query.trim() !== '';

  // 可见选项（键盘 ↑↓ 只在这些里移动）：全部学科 + 已展开分组的学科（或平铺学科）
  const options: VisibleOption[] = [{ value: null, label: '全部学科' }];
  if (view.flat) {
    for (const subject of view.flatSubjects) options.push({ value: subject, label: subject });
  } else {
    for (const group of view.groups) {
      if (collapsed.has(group.key)) continue;
      for (const subject of group.subjects) options.push({ value: subject, label: subject });
    }
  }

  const foundIndex = options.findIndex((option) => optionKey(option.value) === activeKey);
  // 活动项被折叠/过滤掉时：搜索中落到第一个学科，否则落回「全部学科」
  const activeIndex = foundIndex >= 0 ? foundIndex : searching && options.length > 1 ? 1 : 0;
  const activeOptionId = `${baseId}-option-${activeIndex}`;
  const indexByKey = new Map(options.map((option, index) => [optionKey(option.value), index]));
  const valueLabel = value ?? '全部学科';

  const close = (restoreFocus: boolean): void => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openPicker = (): void => {
    // 重新打开时自动展开当前选中学科所属的分类（之前折叠过也一样）
    const selectedGroup = value === null ? null : groupOfSubject(groups, value);
    setCollapsed((prev) => {
      if (selectedGroup === null || !prev.has(selectedGroup)) return prev;
      const next = new Set(prev);
      next.delete(selectedGroup);
      return next;
    });
    setQuery('');
    setActiveKey(optionKey(value));
    setOpen(true);
  };

  // 打开后焦点移到搜索框
  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  const moveActive = (delta: number): void => {
    const count = options.length;
    if (count === 0) return;
    const next = (activeIndex + delta + count) % count;
    setActiveKey(optionKey(options[next].value));
  };

  const setActiveTo = (index: number): void => {
    const option = options[index];
    if (option) setActiveKey(optionKey(option.value));
  };

  const choose = (index: number): void => {
    const option = options[index];
    if (!option) return;
    onChange(option.value);
    close(true);
  };

  const onQueryChange = (next: string): void => {
    setQuery(next);
    // 每次搜索条件变化都回到全展开，命中的分类自然可见
    setCollapsed(new Set());
    if (next.trim() === '') {
      setActiveKey('all');
      return;
    }
    const hit = firstHitSubject(buildView(model, next), new Set());
    setActiveKey(optionKey(hit));
  };

  const toggleGroup = (key: string): void => {
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (!open) openPicker();
    }
  };

  const onSearchKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>): void => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActiveTo(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveTo(options.length - 1);
        break;
      case 'Enter':
        event.preventDefault();
        choose(activeIndex);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case 'Tab':
        // 不留在打开态；焦点先还给触发器，浏览器再按默认行为把 Tab 交给下一个可聚焦元素
        close(true);
        break;
      default:
        // Space 等其余按键不拦截：搜索框里照常输入空格
        break;
    }
  };

  // 焦点落在 listbox 容器本身时（例如点空白处）也能用键盘操作；
  // 注意这里不处理 Space：分类标题是 listbox 里的 <button>，Space 应该触发折叠而不是选中。
  // Esc / Tab 必须无论焦点在 listbox 还是分类折叠按钮上都生效（点过折叠按钮后焦点就在按钮上）。
  const onListboxKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'Tab') {
      close(true);
      return;
    }
    if (event.target !== event.currentTarget) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveActive(1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveActive(-1);
        break;
      case 'Home':
        event.preventDefault();
        setActiveTo(0);
        break;
      case 'End':
        event.preventDefault();
        setActiveTo(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(activeIndex);
        break;
      default:
        break;
    }
  };

  const renderOption = (optionValue: string | null, label: string) => {
    const key = optionKey(optionValue);
    const index = indexByKey.get(key) ?? 0;
    const selected = value === optionValue;
    const active = index === activeIndex;
    const className = [styles.option, active ? styles.optionActive : '', selected ? styles.optionSelected : '']
      .filter(Boolean)
      .join(' ');
    return (
      <div
        key={key}
        id={`${baseId}-option-${index}`}
        role="option"
        aria-selected={selected}
        data-active={active ? 'true' : 'false'}
        className={className}
        onMouseEnter={() => setActiveKey(key)}
        onClick={() => choose(index)}
      >
        <span className={styles.optionLabel}>{label}</span>
        {selected ? <CheckIcon /> : null}
      </div>
    );
  };

  const emptySearch =
    searching && (view.flat ? view.flatSubjects.length === 0 : view.groups.length === 0);

  return (
    <div className={styles.wrap}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-labelledby={labelId}
        className={`${styles.trigger} ${value !== null ? styles.triggerActive : ''}`}
        data-active={value !== null ? 'true' : 'false'}
        onClick={() => (open ? close(false) : openPicker())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={styles.value}>{valueLabel}</span>
        <ChevronIcon open={open} />
      </button>

      <PickerPopover open={open} triggerRef={triggerRef} onClose={() => close(false)}>
        <div className={styles.fixedHead}>
          <label className={styles.searchLabel} htmlFor={searchId}>
            搜索学科
          </label>
          <input
            ref={searchRef}
            id={searchId}
            type="search"
            className={styles.searchInput}
            placeholder="输入分类名或学科名"
            autoComplete="off"
            spellCheck={false}
            value={query}
            aria-activedescendant={activeOptionId}
            aria-autocomplete="list"
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={onSearchKeyDown}
          />
        </div>

        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-label="选择学科"
          tabIndex={-1}
          aria-activedescendant={activeOptionId}
          className={styles.listbox}
          onKeyDown={onListboxKeyDown}
        >
          <div className={styles.allOption}>{renderOption(null, '全部学科')}</div>

          <div className={styles.scroll}>
            {view.flat ? (
              emptySearch ? (
                <p className={styles.empty}>没有匹配的学科</p>
              ) : (
                view.flatSubjects.map((subject) => renderOption(subject, subject))
              )
            ) : (
              <>
                {view.groups.map((group) => {
                  const expanded = !collapsed.has(group.key);
                  return (
                    <div key={group.key} className={styles.group}>
                      <button
                        type="button"
                        className={styles.groupToggle}
                        aria-expanded={expanded}
                        aria-label={`${expanded ? '折叠分类' : '展开分类'} ${group.name}`}
                        onClick={() => toggleGroup(group.key)}
                      >
                        <ChevronIcon open={expanded} />
                        <span className={styles.groupName}>{group.name}</span>
                        <span className={styles.groupCount}>{group.subjects.length}</span>
                      </button>
                      {expanded ? (
                        <div className={styles.groupOptions} role="group" aria-label={group.name}>
                          {group.subjects.map((subject) => renderOption(subject, subject))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {emptySearch ? <p className={styles.empty}>没有匹配的学科</p> : null}
              </>
            )}
          </div>
        </div>
      </PickerPopover>
    </div>
  );
}
