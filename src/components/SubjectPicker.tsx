import { useEffect, useId, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  subjectPickerModel,
  type SubjectGroupsData,
  type SubjectPickerModel,
} from '../app/subjectGroups';
import {
  checkStateOf,
  sanitizeSubjectSelection,
  subjectSelectionCount,
  subjectSelectionLabel,
  toggleGroupSelection,
  toggleSubjectSelection,
} from '../app/subjectSelection';
import { CheckIcon, ChevronDownIcon } from './Icons';
import { ListboxPopover } from './ListboxPopover';
import popoverStyles from './ListboxPopover.module.css';
import styles from './SubjectPicker.module.css';

interface VisibleGroup {
  id: string;
  name: string;
  /** 当前搜索下仍可见的学科；勾选大类时仍作用于 model 里的完整分类成员 */
  subjects: string[];
  expanded: boolean;
}

interface VisibleModel {
  hasGroups: boolean;
  groups: VisibleGroup[];
  ungrouped: string[];
}

/** 展示层搜索与折叠；业务分组规则仍全部来自 subjectPickerModel。 */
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
        {checked ? <CheckIcon size={13} /> : null}
      </span>
    </button>
  );
}

interface GroupCheckProps {
  state: 'checked' | 'unchecked' | 'mixed';
  label: string;
  onToggle: () => void;
}

/** 大类后的圆形多选按钮；部分选中显示短横（mixed）。 */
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
        {checked ? <CheckIcon size={13} /> : null}
        {state === 'mixed' ? <span className={styles.roundDash} /> : null}
      </span>
    </button>
  );
}

interface Props {
  value: readonly string[];
  /** 当前题库里仍存在的学科（subjectOptionsOf 的结果）。 */
  subjects: readonly string[];
  groups: SubjectGroupsData;
  onChange: (subjects: string[]) => void;
  /** 可见标签（「学科」）的 id：触发器用它作为可访问名称。 */
  labelledBy: string;
  className?: string;
}

/**
 * 学科多选选择器：
 * - 顶部固定「全部学科」+ 搜索框；
 * - 每个大类、每个小类后面都有圆形 checkbox；大类可展开/折叠，勾大类 = 该大类全部小类；
 * - 勾选时弹层保持打开，点「完成」/遮罩/外部/Esc 关闭；
 * - 选中集合的归一化（空集 / 选满全部 = 全部学科）由 subjectSelection 纯函数负责。
 */
export function SubjectPicker({ value, subjects, groups, onChange, labelledBy, className }: Props) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(() => new Set<string>());
  const baseId = useId().replace(/:/g, '');
  const panelId = `${baseId}-dialog`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const model = useMemo(() => subjectPickerModel(groups, subjects), [groups, subjects]);
  const visible = useMemo(() => computeVisible(model, query, collapsed), [model, query, collapsed]);
  const selected = useMemo(
    () => sanitizeSubjectSelection(value, subjects),
    [value, subjects],
  );
  const picked = useMemo(() => new Set(selected), [selected]);
  const allSelected = selected.length === 0;
  const isChecked = (subject: string): boolean => allSelected || picked.has(subject);

  const openPicker = (): void => {
    setQuery('');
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
    setOpen(true);
  };

  const dismiss = (): void => {
    setOpen(false);
    setQuery('');
  };

  const closeToTrigger = (): void => {
    dismiss();
    triggerRef.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus();
  }, [open]);

  const toggleSubject = (subject: string): void => {
    onChange(toggleSubjectSelection(selected, subject, subjects));
  };

  const toggleGroup = (groupId: string): void => {
    const full = model.groups.find((group) => group.id === groupId);
    if (!full) return;
    onChange(toggleGroupSelection(selected, full.subjects, subjects));
  };

  const toggleExpand = (groupId: string): void => {
    // 搜索时命中的分组强制展开，折叠按钮不生效（与之前行为一致）
    if (query.trim() !== '') return;
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openPicker();
      return;
    }
    if (event.key === 'Escape' && open) {
      event.preventDefault();
      event.stopPropagation();
      closeToTrigger();
    }
  };

  const onPanelKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeToTrigger();
    }
  };

  const trimmedQuery = query.trim();
  const noMatch = trimmedQuery !== '' && visible.groups.length === 0 && visible.ungrouped.length === 0;
  const count = subjectSelectionCount(selected, subjects);

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={panelId}
        aria-labelledby={labelledBy}
        data-open={open ? 'true' : 'false'}
        data-active={!allSelected ? 'true' : 'false'}
        className={`${popoverStyles.trigger} ${className ?? ''}`}
        onClick={() => {
          if (open) dismiss();
          else openPicker();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={popoverStyles.triggerValue}>
          {subjectSelectionLabel(selected, subjects)}
        </span>
        <span className={popoverStyles.triggerChevron} aria-hidden="true">
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {open ? (
        <ListboxPopover
          anchorRef={triggerRef}
          onClose={dismiss}
          onKeyDown={onPanelKeyDown}
          panelId={panelId}
          panelRole="dialog"
          panelLabel="选择学科"
        >
          <div className={styles.sheet}>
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
                onChange={(event) => setQuery(event.target.value)}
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
              {noMatch ? <p className={styles.empty}>没有匹配的学科</p> : null}

              {visible.hasGroups
                ? visible.groups.map((group) => {
                    const full = model.groups.find((item) => item.id === group.id) ?? group;
                    const state = checkStateOf(full.subjects, selected, subjects);
                    return (
                      <div key={group.id} className={styles.group}>
                        <div className={styles.groupRow}>
                          <button
                            type="button"
                            className={styles.groupHeader}
                            aria-expanded={group.expanded}
                            aria-label={`${group.expanded ? '折叠分类' : '展开分类'} ${
                              group.name
                            }`}
                            onClick={() => toggleExpand(group.id)}
                          >
                            <span className={styles.groupName}>{group.name}</span>
                            <span className={styles.groupCount}>{group.subjects.length}</span>
                            <span
                              className={styles.groupChevron}
                              data-expanded={group.expanded ? 'true' : 'false'}
                              aria-hidden="true"
                            >
                              <ChevronDownIcon size={13} />
                            </span>
                          </button>
                          <GroupCheckButton
                            state={state}
                            label={`勾选分类 ${group.name}`}
                            onToggle={() => toggleGroup(group.id)}
                          />
                        </div>
                        {group.expanded ? (
                          <div
                            className={styles.groupOptions}
                            role="group"
                            aria-label={group.name}
                          >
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
                  })
                : null}

              {visible.ungrouped.length > 0
                ? visible.hasGroups
                  ? (
                      <div className={styles.ungrouped} role="group" aria-label="未分组">
                        <div className={styles.groupHeaderStatic}>
                          <span className={styles.groupName}>未分组</span>
                          <span className={styles.groupCount}>{visible.ungrouped.length}</span>
                        </div>
                        {visible.ungrouped.map((subject) => (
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
                    )
                  : visible.ungrouped.map((subject) => (
                      <CheckRow
                        key={subject}
                        label={subject}
                        ariaLabel={`勾选学科 ${subject}`}
                        checked={isChecked(subject)}
                        onToggle={() => toggleSubject(subject)}
                      />
                    ))
                : null}
            </div>

            <div className={styles.footer}>
              <span className={styles.footerInfo}>
                {allSelected ? `全部学科 · ${count} 个` : `已选 ${count} 个学科`}
              </span>
              <button type="button" className={styles.doneBtn} onClick={closeToTrigger}>
                完成
              </button>
            </div>
          </div>
        </ListboxPopover>
      ) : null}
    </>
  );
}
