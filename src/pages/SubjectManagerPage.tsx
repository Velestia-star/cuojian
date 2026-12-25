import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { subjectOptionsOf } from '../app/practiceFilter';
import { groupOfSubject, type SubjectGroup } from '../app/subjectGroups';
import { useAppStore } from '../app/useAppStore';
import { BookIcon, CheckIcon, ChevronDownIcon, PlusIcon } from '../components/Icons';
import { ListboxPopover } from '../components/ListboxPopover';
import popoverStyles from '../components/ListboxPopover.module.css';
import styles from './SubjectManagerPage.module.css';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type Feedback = { kind: 'error'; text: string } | { kind: 'status'; text: string };

interface GroupPickerProps {
  subject: string;
  groups: readonly SubjectGroup[];
  value: string | null;
  onChange: (groupId: string | null) => void;
}

/**
 * 「归入分组」选择器：复用 ListboxPopover（portal 到 body、点击外部/Esc 关闭、44px 触控）。
 * 选项为「未分组（移出分类）」+ 每个父级分类（含暂时没有成员的分类）。
 */
function GroupPicker({ subject, groups, value, onChange }: GroupPickerProps) {
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string>(value === null ? 'none' : `group:${value}`);
  const baseId = useId().replace(/:/g, '');
  const listboxId = `${baseId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);

  const options: { key: string; value: string | null; label: string }[] = [
    { key: 'none', value: null, label: '未分组（移出分类）' },
    ...groups.map((group) => ({ key: `group:${group.id}`, value: group.id, label: group.name })),
  ];
  const selectedKey = value === null ? 'none' : `group:${value}`;
  const currentLabel = value === null ? '未分组' : (groups.find((group) => group.id === value)?.name ?? '未分组');
  const optionIdOf = (key: string): string => `${listboxId}-opt-${encodeURIComponent(key)}`;
  const activeId = open && options.some((option) => option.key === activeKey)
    ? optionIdOf(activeKey)
    : undefined;

  const openPicker = (): void => {
    setActiveKey(selectedKey);
    setOpen(true);
  };

  const closeToTrigger = (): void => {
    setOpen(false);
    triggerRef.current?.focus();
  };

  // 关闭时让活动项跟随当前分组；打开后焦点移到 listbox 容器
  useEffect(() => {
    if (!open) {
      setActiveKey(selectedKey);
      return;
    }
    listboxRef.current?.focus();
  }, [open, selectedKey]);

  const onTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) openPicker();
      return;
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      if (open) setOpen(false);
      else openPicker();
    }
  };

  const select = (next: string | null): void => {
    setOpen(false);
    triggerRef.current?.focus();
    onChange(next);
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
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
    const count = options.length;
    const index = options.findIndex((option) => option.key === activeKey);
    const moveTo = (nextIndex: number): void => {
      if (count === 0) return;
      event.preventDefault();
      setActiveKey(options[((nextIndex % count) + count) % count].key);
    };
    if (key === 'ArrowDown') moveTo(index < 0 ? 0 : index + 1);
    else if (key === 'ArrowUp') moveTo(index < 0 ? count - 1 : index - 1);
    else if (key === 'Home') moveTo(0);
    else if (key === 'End') moveTo(count - 1);
    else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      const active = options.find((option) => option.key === activeKey);
      if (active !== undefined) select(active.value);
    }
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`归入分组：${subject}`}
        aria-activedescendant={activeId}
        data-open={open ? 'true' : 'false'}
        data-active={value !== null ? 'true' : 'false'}
        className={`${popoverStyles.trigger} ${styles.subjectPicker}`}
        onClick={() => {
          if (open) setOpen(false);
          else openPicker();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={popoverStyles.triggerValue}>{currentLabel}</span>
        <span className={popoverStyles.triggerChevron} aria-hidden="true">
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {open ? (
        <ListboxPopover anchorRef={triggerRef} onClose={() => setOpen(false)} onKeyDown={onListKeyDown}>
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label={`归入分组：${subject}`}
            tabIndex={-1}
            aria-activedescendant={activeId}
            className={popoverStyles.listbox}
          >
            <div className={popoverStyles.scroll}>
              {options.map((option) => {
                const selected = option.value === value;
                const active = option.key === activeKey;
                return (
                  <div
                    key={option.key}
                    id={optionIdOf(option.key)}
                    role="option"
                    aria-selected={selected}
                    data-active={active ? 'true' : 'false'}
                    data-selected={selected ? 'true' : 'false'}
                    className={`${popoverStyles.option} ${active ? popoverStyles.optionActive : ''} ${
                      selected ? popoverStyles.optionSelected : ''
                    }`}
                    onMouseEnter={() => setActiveKey(option.key)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(option.value)}
                  >
                    <span className={popoverStyles.optionLabel}>{option.label}</span>
                    <span className={popoverStyles.optionCheck} aria-hidden="true">
                      {selected ? <CheckIcon size={16} /> : null}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </ListboxPopover>
      ) : null}
    </>
  );
}

/**
 * 学科管理（纸笺）：只管理「学科 → 父级分类」的展示分组。
 * 真正的写库与校验全部在 store action 里完成；页面不做乐观更新，
 * 成功后再以 store 为准；所有失败都 catch 后用 role="alert" 展示，输入保留。
 */
export function SubjectManagerPage() {
  const questions = useAppStore((state) => state.questions);
  const subjectGroups = useAppStore((state) => state.subjectGroups);
  const createSubjectGroup = useAppStore((state) => state.createSubjectGroup);
  const renameSubjectGroup = useAppStore((state) => state.renameSubjectGroup);
  const deleteSubjectGroup = useAppStore((state) => state.deleteSubjectGroup);
  const assignSubjectToGroup = useAppStore((state) => state.assignSubjectToGroup);
  const groupSubjectsByPrefix = useAppStore((state) => state.groupSubjectsByPrefix);

  const newNameId = useId();
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState('');
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const subjects = subjectOptionsOf(questions);
  const groups = subjectGroups.groups;

  /** 与 store 的校验文案保持一致：空名 / 重名在页面先拦下，不写库。 */
  const invalidNameOf = (raw: string, exceptId?: string): string | null => {
    const trimmed = raw.trim();
    if (trimmed === '') return '分类名称不能为空';
    if (groups.some((group) => group.id !== exceptId && group.name === trimmed)) {
      return `已存在同名分类「${trimmed}」`;
    }
    return null;
  };

  const handleCreate = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const invalid = invalidNameOf(newName);
    if (invalid !== null) {
      setFeedback({ kind: 'error', text: invalid });
      return;
    }
    const trimmed = newName.trim();
    try {
      await createSubjectGroup(trimmed);
    } catch (error) {
      setFeedback({ kind: 'error', text: messageOf(error) });
      return;
    }
    setNewName('');
    setFeedback({ kind: 'status', text: `已新建分类「${trimmed}」` });
  };

  const startRename = (group: SubjectGroup): void => {
    setEditingId(group.id);
    setRenameValue(group.name);
    setFeedback(null);
  };

  const cancelRename = (): void => {
    setEditingId(null);
    setRenameValue('');
  };

  const saveRename = async (group: SubjectGroup): Promise<void> => {
    const invalid = invalidNameOf(renameValue, group.id);
    if (invalid !== null) {
      setFeedback({ kind: 'error', text: invalid });
      return;
    }
    const trimmed = renameValue.trim();
    try {
      await renameSubjectGroup(group.id, trimmed);
    } catch (error) {
      setFeedback({ kind: 'error', text: messageOf(error) });
      return;
    }
    setEditingId(null);
    setRenameValue('');
    setFeedback({ kind: 'status', text: `已把分类重命名为「${trimmed}」` });
  };

  const onRenameKeyDown = (event: KeyboardEvent<HTMLInputElement>, group: SubjectGroup): void => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void saveRename(group);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancelRename();
    }
  };

  const handleDelete = async (group: SubjectGroup): Promise<void> => {
    try {
      await deleteSubjectGroup(group.id);
    } catch (error) {
      setFeedback({ kind: 'error', text: messageOf(error) });
      return;
    }
    if (editingId === group.id) cancelRename();
    setFeedback({ kind: 'status', text: `已删除分类「${group.name}」，其中学科已回到未分组` });
  };

  const handleAssign = async (subject: string, groupId: string | null): Promise<void> => {
    try {
      await assignSubjectToGroup(subject, groupId);
    } catch (error) {
      setFeedback({ kind: 'error', text: messageOf(error) });
      return;
    }
    if (groupId === null) {
      setFeedback({ kind: 'status', text: `已把「${subject}」移出分类，回到未分组` });
      return;
    }
    const groupName = groups.find((group) => group.id === groupId)?.name ?? groupId;
    setFeedback({ kind: 'status', text: `已把「${subject}」归入「${groupName}」` });
  };

  const handleGroupByPrefix = async (): Promise<void> => {
    try {
      const result = await groupSubjectsByPrefix();
      const summary = `新增 ${result.addedGroups} 个分类，归组 ${result.assignedSubjects} 个学科`;
      setFeedback({
        kind: 'status',
        text:
          result.addedGroups === 0 && result.assignedSubjects === 0
            ? `${summary}（没有可自动分组的学科）`
            : summary,
      });
    } catch (error) {
      setFeedback({ kind: 'error', text: messageOf(error) });
    }
  };

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <span className="eyebrow">Subject Groups · 学科分类</span>
        <div className={styles.titleRow}>
          <h1 className={styles.title}>学科管理</h1>
          <Link to="/" className={`btn ${styles.back}`}>
            返回题库
          </Link>
        </div>
        <p className={styles.sub}>只改分类展示，不改题目原学科；题目仍按原学科筛选</p>
      </header>

      {feedback === null ? null : feedback.kind === 'error' ? (
        <p className={`${styles.feedback} ${styles.feedbackError}`} role="alert">
          {feedback.text}
        </p>
      ) : (
        <p className={`${styles.feedback} ${styles.feedbackOk}`} role="status">
          {feedback.text}
        </p>
      )}

      <section className={`glass ${styles.section}`} aria-labelledby="subject-create-title">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <PlusIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="subject-create-title" className={styles.sectionTitle}>
              父级分类
            </h2>
            <p className={styles.sectionSub}>一个学科最多归入一个分类；分类只是筛选器里的展示分组。</p>
          </div>
        </div>

        <form className={styles.createForm} onSubmit={(event) => void handleCreate(event)}>
          <label className={styles.createLabel} htmlFor={newNameId}>
            新建父级分类
          </label>
          <div className={styles.createRow}>
            <input
              id={newNameId}
              type="text"
              className={`input ${styles.createInput}`}
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              placeholder="例如：数学一"
              autoComplete="off"
            />
            <button type="submit" className="btn btnPrimary">
              新建分类
            </button>
          </div>
        </form>
      </section>

      <section className={`glass ${styles.section}`} aria-labelledby="subject-groups-title">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <BookIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="subject-groups-title" className={styles.sectionTitle}>
              已有分类
            </h2>
            <p className={styles.sectionSub}>删除分类只解除归组，不会删除题目，也不改题目原学科</p>
          </div>
        </div>

        <div className={styles.tools}>
          <button
            type="button"
            className="btn"
            onClick={() => void handleGroupByPrefix()}
          >
            按「·」前缀分组
          </button>
          <span className={styles.toolHint}>
            只对还没归类的学科生效，不会覆盖已手动归组的学科。
          </span>
        </div>

        {groups.length === 0 ? (
          <p className={styles.guide}>
            还没有父级分类。先在上面新建一个，或点「按「·」前缀分组」把形如「数学一·高数」的学科自动归到同名分类。
          </p>
        ) : (
          <ul className={styles.groupList} aria-label="已有分类列表">
            {groups.map((group) => {
              const count = group.subjects.filter((subject) => subjects.includes(subject)).length;
              const editing = editingId === group.id;
              return (
                <li
                  key={group.id}
                  role="group"
                  aria-label={`分类 ${group.name}`}
                  className={styles.groupItem}
                >
                  <section className={styles.groupCard} aria-label={`分类 ${group.name}`}>
                    {editing ? (
                      <>
                        <input
                          type="text"
                          className={`input ${styles.renameInput}`}
                          aria-label={`重命名分类 ${group.name}`}
                          value={renameValue}
                          autoFocus
                          onChange={(event) => setRenameValue(event.target.value)}
                          onKeyDown={(event) => onRenameKeyDown(event, group)}
                        />
                        <div className={styles.groupActions}>
                          <button
                            type="button"
                            className="btn btnPrimary"
                            onClick={() => void saveRename(group)}
                          >
                            保存
                          </button>
                          <button type="button" className="btn btnGhost" onClick={cancelRename}>
                            取消
                          </button>
                        </div>
                        <span className={styles.groupCount}>当前 {count} 个学科</span>
                      </>
                    ) : (
                      <>
                        <div className={styles.groupMain}>
                          <h3 className={styles.groupName}>{group.name}</h3>
                          <span className={styles.groupCount}>{count} 个学科</span>
                        </div>
                        <div className={styles.groupActions}>
                          <button
                            type="button"
                            className="btn btnGhost"
                            aria-label={`重命名分类 ${group.name}`}
                            onClick={() => startRename(group)}
                          >
                            重命名
                          </button>
                          <button
                            type="button"
                            className={`btn btnGhost ${styles.dangerBtn}`}
                            aria-label={`删除分类 ${group.name}`}
                            onClick={() => void handleDelete(group)}
                          >
                            删除
                          </button>
                        </div>
                      </>
                    )}
                  </section>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className={`glass ${styles.section}`} aria-labelledby="subject-list-title">
        <div className={styles.sectionHead}>
          <span className={styles.sectionIcon} aria-hidden="true">
            <BookIcon size={18} />
          </span>
          <div className={styles.sectionText}>
            <h2 id="subject-list-title" className={styles.sectionTitle}>
              当前学科
            </h2>
            <p className={styles.sectionSub}>
              来自题库里还没划去的题目。归入哪个分类，只影响筛选器里的展示。
            </p>
          </div>
        </div>

        {subjects.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>题库里还没有学科</p>
            <p className={styles.emptyText}>先录入带学科的题目</p>
            <p className={styles.emptyHint}>题目里带上学科后，就能在这里把它们归到父级分类。</p>
          </div>
        ) : (
          <ul className={styles.subjectList} aria-label="学科列表">
            {subjects.map((subject) => (
              <li key={subject} className={styles.subjectRow} aria-label={`学科 ${subject}`}>
                <span className={styles.subjectName}>{subject}</span>
                <GroupPicker
                  subject={subject}
                  groups={groups}
                  value={groupOfSubject(subjectGroups, subject)}
                  onChange={(groupId) => void handleAssign(subject, groupId)}
                />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
