import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import {
  subjectPickerModel,
  type SubjectGroupsData,
  type SubjectPickerModel,
} from '../../app/subjectGroups';
import {
  checkStateOf,
  sanitizeSubjectSelection,
  subjectSelectionCount,
  subjectSelectionLabel,
  toggleGroupSelection,
  toggleSubjectSelection,
} from '../../app/subjectSelection';
import { PickerPopover } from './PickerPopover';
import styles from './SubjectPicker.module.css';

interface Props {
  /** 可见标签（「学科」）的 id，触发器用 aria-labelledby 指向它 */
  labelId: string;
  value: readonly string[];
  groups: SubjectGroupsData;
  /** subjectOptionsOf(questions) 的结果（已去重排序） */
  subjects: readonly string[];
  onChange: (subjects: string[]) => void;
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

/** 未分组组的折叠 key（真实分类 id 不会用这个前缀） */
const UNGROUPED_KEY = '__ungrouped__';
const UNGROUPED_NAME = '未分组';

/**
 * 展示层的搜索 / 分组过滤：分组与「只保留仍存在的学科」仍由 subjectPickerModel 决定，
 * 这里只做交互层的事；勾选大类时仍使用 model 里的完整分类成员（不是搜索命中的子集）。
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
      width="13"
      height="13"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M3 8.5 6.2 11.5 13 4.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

interface RowProps {
  label: string;
  ariaLabel: string;
  checked: boolean;
  onToggle: () => void;
  indent?: boolean;
}

/** 一行小类：整行是 checkbox，右侧是圆形勾选按钮（视觉小圆按钮，热区 ≥44px）。 */
function CheckRow({ label, ariaLabel, checked, onToggle, indent = false }: RowProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={ariaLabel}
      data-checked={checked ? 'true' : 'false'}
      className={`${styles.option} ${indent ? styles.optionIndent : ''} ${
        checked ? styles.optionChecked : ''
      }`}
      onClick={onToggle}
    >
      <span className={styles.optionLabel}>{label}</span>
      <span
        className={`${styles.round} ${checked ? styles.roundChecked : ''}`}
        aria-hidden="true"
      >
        {checked ? <CheckIcon /> : null}
      </span>
    </button>
  );
}

interface GroupCheckProps {
  state: 'checked' | 'unchecked' | 'mixed';
  label: string;
  onToggle: () => void;
}

function GroupCheckButton({ state, label, onToggle }: GroupCheckProps) {
  const checked = state === 'checked';
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={state === 'mixed' ? 'mixed' : checked}
      aria-label={label}
      data-state={state}
      className={styles.groupCheck}
      onClick={onToggle}
    >
      <span
        className={`${styles.round} ${checked ? styles.roundChecked : ''} ${
          state === 'mixed' ? styles.roundMixed : ''
        }`}
        aria-hidden="true"
      >
        {checked ? <CheckIcon /> : null}
        {state === 'mixed' ? <span className={styles.roundDash} /> : null}
      </span>
    </button>
  );
}

/**
 * 原生界面的自定义学科多选选择器：大类和每个小类后都有圆形 checkbox，
 * 大类展开为它下面全部有效小类；勾选期间弹层保持打开，点「完成」/外部/Esc 关闭。
 */
export function SubjectPicker({ labelId, value, groups, subjects, onChange }: Props) {
  const baseId = useId();
  const panelId = `${baseId}-dialog`;
  const searchId = `${baseId}-search`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set());

  const model = useMemo(() => subjectPickerModel(groups, subjects), [groups, subjects]);
  const view = useMemo(() => buildView(model, query), [model, query]);
  const searching = query.trim() !== '';
  const selected = useMemo(
    () => sanitizeSubjectSelection(value, subjects),
    [value, subjects],
  );
  const picked = useMemo(() => new Set(selected), [selected]);
  const allSelected = selected.length === 0;
  const isChecked = (subject: string): boolean => allSelected || picked.has(subject);

  const close = (restoreFocus: boolean): void => {
    setOpen(false);
    setQuery('');
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openPicker = (): void => {
    if (selected.length > 0) {
      setCollapsed((prev) => {
        const ids = model.groups
          .filter((group) => group.subjects.some((subject) => picked.has(subject)))
          .map((group) => group.id)
          .filter((id) => prev.has(id));
        if (ids.length === 0) return prev;
        const next = new Set(prev);
        for (const id of ids) next.delete(id);
        return next;
      });
    }
    setQuery('');
    setOpen(true);
  };

  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  const toggleSubject = (subject: string): void => {
    onChange(toggleSubjectSelection(selected, subject, subjects));
  };

  const toggleGroup = (groupId: string): void => {
    const full = model.groups.find((group) => group.id === groupId);
    if (!full) return;
    onChange(toggleGroupSelection(selected, full.subjects, subjects));
  };

  const toggleExpand = (key: string): void => {
    if (searching) return;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const onQueryChange = (next: string): void => {
    setQuery(next);
    // 搜索时命中的分类强制展开，清空搜索后恢复全部展开
    setCollapsed(new Set());
  };

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (open && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openPicker();
    }
  };

  const onSheetKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  };

  const emptySearch =
    searching && (view.flat ? view.flatSubjects.length === 0 : view.groups.length === 0);
  const count = subjectSelectionCount(selected, subjects);

  return (
    <div className={styles.wrap}>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-labelledby={labelId}
        className={`${styles.trigger} ${!allSelected ? styles.triggerActive : ''}`}
        data-active={!allSelected ? 'true' : 'false'}
        onClick={() => (open ? close(false) : openPicker())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={styles.value}>{subjectSelectionLabel(selected, subjects)}</span>
        <ChevronIcon open={open} />
      </button>

      <PickerPopover
        open={open}
        triggerRef={triggerRef}
        onClose={() => close(false)}
        panelId={panelId}
        panelRole="dialog"
        panelLabel="选择学科"
      >
        <div className={styles.sheet} onKeyDown={onSheetKeyDown}>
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
              onChange={(event) => onQueryChange(event.target.value)}
            />
          </div>

          <div className={styles.allWrap}>
            <CheckRow
              label="全部学科"
              ariaLabel="全部学科"
              checked={allSelected}
              onToggle={() => onChange([])}
            />
          </div>

          <div className={styles.scroll}>
            {view.flat ? (
              emptySearch ? (
                <p className={styles.empty}>没有匹配的学科</p>
              ) : (
                view.flatSubjects.map((subject) => (
                  <CheckRow
                    key={subject}
                    label={subject}
                    ariaLabel={`勾选学科 ${subject}`}
                    checked={isChecked(subject)}
                    onToggle={() => toggleSubject(subject)}
                  />
                ))
              )
            ) : (
              <>
                {view.groups.map((group) => {
                  const isUngrouped = group.key === UNGROUPED_KEY;
                  const expanded = searching ? true : !collapsed.has(group.key);
                  const full = isUngrouped
                    ? group
                    : (model.groups.find((item) => item.id === group.key) ?? group);
                  const state = checkStateOf(full.subjects, selected, subjects);
                  return (
                    <div key={group.key} className={styles.group}>
                      {isUngrouped ? (
                        <div className={styles.groupHeaderStatic}>
                          <span className={styles.groupName}>{group.name}</span>
                          <span className={styles.groupCount}>{group.subjects.length}</span>
                        </div>
                      ) : (
                        <div className={styles.groupRow}>
                          <button
                            type="button"
                            className={styles.groupToggle}
                            aria-expanded={expanded}
                            aria-label={`${expanded ? '折叠分类' : '展开分类'} ${group.name}`}
                            onClick={() => toggleExpand(group.key)}
                          >
                            <ChevronIcon open={expanded} />
                            <span className={styles.groupName}>{group.name}</span>
                            <span className={styles.groupCount}>{group.subjects.length}</span>
                          </button>
                          <GroupCheckButton
                            state={state}
                            label={`勾选分类 ${group.name}`}
                            onToggle={() => toggleGroup(group.key)}
                          />
                        </div>
                      )}
                      {expanded ? (
                        <div className={styles.groupOptions} role="group" aria-label={group.name}>
                          {group.subjects.map((subject) => (
                            <CheckRow
                              key={subject}
                              label={subject}
                              ariaLabel={`勾选学科 ${subject}`}
                              checked={isChecked(subject)}
                              onToggle={() => toggleSubject(subject)}
                              indent
                            />
                          ))}
                        </div>
                      ) : null}
                    </div>
                  );
                })}
                {emptySearch ? <p className={styles.empty}>没有匹配的学科</p> : null}
              </>
            )}
          </div>

          <div className={styles.footer}>
            <span className={styles.footerInfo}>
              {allSelected ? `全部学科 · ${count} 个` : `已选 ${count} 个学科`}
            </span>
            <button type="button" className={styles.doneBtn} onClick={() => close(true)}>
              完成
            </button>
          </div>
        </div>
      </PickerPopover>
    </div>
  );
}
