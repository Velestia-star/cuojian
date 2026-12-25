import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Link } from 'react-router-dom';
import { subjectOptionsOf } from '../../app/practiceFilter';
import { groupOfSubject, type SubjectGroup } from '../../app/subjectGroups';
import { useAppStore } from '../../app/useAppStore';
import { PickerPopover } from '../components/PickerPopover';
import styles from './SubjectManagerPage.module.css';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

function ChevronIcon({ open }: { open: boolean }) {
  return (
    <svg
      className={`${styles.assignChevron} ${open ? styles.assignChevronOpen : ''}`}
      width="12"
      height="12"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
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
      className={styles.assignCheck}
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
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

interface GroupAssignPickerProps {
  subject: string;
  groupId: string | null;
  currentName: string;
  groups: readonly SubjectGroup[];
  onAssign: (subject: string, groupId: string | null) => void;
}

/**
 * 学科行内的自定义分组选择器（不用原生 select）：
 * 触发器是 role="combobox" 的按钮，弹层复用 PickerPopover（portal 到 body、Esc/外部点击关闭），
 * 打开后焦点在 listbox 上，↑↓/Home/End 移动活动项，Enter/Space 选中。
 */
function GroupAssignPicker({
  subject,
  groupId,
  currentName,
  groups,
  onAssign,
}: GroupAssignPickerProps) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const options = useMemo(
    () => [
      { value: null as string | null, label: '未分组（移出分类）' },
      ...groups.map((group) => ({ value: group.id as string | null, label: group.name })),
    ],
    [groups],
  );
  const selectedIndex = options.findIndex((option) => option.value === groupId);
  const active = Math.min(Math.max(activeIndex, 0), options.length - 1);
  const activeOptionId = `${baseId}-option-${active}`;

  const close = (restoreFocus: boolean): void => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openPicker = (): void => {
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0);
    setOpen(true);
  };

  useEffect(() => {
    if (open) listboxRef.current?.focus();
  }, [open]);

  const choose = (index: number): void => {
    const option = options[index];
    if (!option) return;
    // 先关闭并还焦点，再把变更交给 store；页面不做本地乐观状态
    close(true);
    onAssign(subject, option.value);
  };

  const moveTo = (index: number): void => {
    const count = options.length;
    setActiveIndex(((index % count) + count) % count);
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

  const onListboxKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.nativeEvent.isComposing) return;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        moveTo(active + 1);
        break;
      case 'ArrowUp':
        event.preventDefault();
        moveTo(active - 1);
        break;
      case 'Home':
        event.preventDefault();
        moveTo(0);
        break;
      case 'End':
        event.preventDefault();
        moveTo(options.length - 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        choose(active);
        break;
      case 'Escape':
        event.preventDefault();
        event.stopPropagation();
        close(true);
        break;
      case 'Tab':
        close(true);
        break;
      default:
        break;
    }
  };

  return (
    <div className={styles.assignWrap}>
      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        aria-label={`调整「${subject}」的分类，当前：${currentName}`}
        className={`${styles.assignTrigger} ${groupId !== null ? styles.assignActive : ''}`}
        onClick={() => (open ? close(false) : openPicker())}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={styles.assignValue}>{currentName}</span>
        <ChevronIcon open={open} />
      </button>

      <PickerPopover open={open} triggerRef={triggerRef} onClose={() => close(false)}>
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-label={`选择「${subject}」的分类`}
          tabIndex={-1}
          aria-activedescendant={activeOptionId}
          className={styles.assignListbox}
          onKeyDown={onListboxKeyDown}
        >
          {options.map((option, index) => {
            const selected = option.value === groupId;
            const isActive = index === active;
            const className = [
              styles.assignOption,
              isActive ? styles.assignOptionActive : '',
              selected ? styles.assignOptionSelected : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={option.value ?? '__none__'}
                id={`${baseId}-option-${index}`}
                role="option"
                aria-selected={selected}
                data-active={isActive ? 'true' : 'false'}
                className={className}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(index)}
              >
                <span className={styles.assignOptionLabel}>{option.label}</span>
                {selected ? <CheckIcon /> : null}
              </div>
            );
          })}
        </div>
      </PickerPopover>
    </div>
  );
}

interface EditingState {
  groupId: string;
  /** 当前输入值（保存时交给 store） */
  name: string;
  /** 进入编辑时的分类名，用作输入框可访问名称，输入过程中保持不变 */
  original: string;
}

/**
 * 原生界面的学科管理页（/subjects）：
 * - 数据只读 store：学科 = subjectOptionsOf(questions)，分类 = subjectGroups；
 * - 所有变更都 await store action，写库成功后由 store 更新界面，不做本地乐观分组状态；
 * - 不使用原生 prompt / alert / confirm，错误统一以 role="alert" 展示。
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
  const [editing, setEditing] = useState<EditingState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const subjects = useMemo(() => subjectOptionsOf(questions), [questions]);
  const subjectSet = useMemo(() => new Set(subjects), [subjects]);
  const groups = subjectGroups.groups;

  /** 统一跑一次 store 变更：清旧提示 → await → 失败进 role="alert" */
  const run = async (task: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      await task();
      return true;
    } catch (err) {
      setError(messageOf(err));
      return false;
    } finally {
      setBusy(false);
    }
  };

  const onCreate = async (): Promise<void> => {
    const ok = await run(() => createSubjectGroup(newName));
    // 成功才清空；空名/重名等失败时输入保留，错误已展示
    if (ok) setNewName('');
  };

  const onStartRename = (group: SubjectGroup): void => {
    setError(null);
    setStatus(null);
    setEditing({ groupId: group.id, name: group.name, original: group.name });
  };

  const onSaveRename = async (): Promise<void> => {
    if (editing === null) return;
    const current = editing;
    const ok = await run(() => renameSubjectGroup(current.groupId, current.name));
    // 成功退出编辑；失败保持编辑态与输入内容
    if (ok) setEditing(null);
  };

  const onCancelRename = (): void => {
    setEditing(null);
    setError(null);
  };

  const onDelete = async (group: SubjectGroup): Promise<void> => {
    const ok = await run(() => deleteSubjectGroup(group.id));
    if (ok) {
      setEditing((prev) => (prev !== null && prev.groupId === group.id ? null : prev));
    }
  };

  const onGroupByPrefix = async (): Promise<void> => {
    setBusy(true);
    setError(null);
    setStatus(null);
    try {
      const result = await groupSubjectsByPrefix();
      setStatus(`新增 ${result.addedGroups} 个分类，归组 ${result.assignedSubjects} 个学科`);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const onAssign = async (subject: string, groupId: string | null): Promise<void> => {
    setError(null);
    setStatus(null);
    try {
      await assignSubjectToGroup(subject, groupId);
    } catch (err) {
      setError(messageOf(err));
    }
  };

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <div className={styles.headRow}>
          <h1 className={styles.title}>学科管理</h1>
          <Link to="/" className="btn">
            返回题库
          </Link>
        </div>
        <p className={styles.sub}>只改分类展示，不改题目原学科；题目仍按原学科筛选。</p>
      </header>

      {error !== null ? (
        <p className={styles.alert} role="alert">
          {error}
        </p>
      ) : null}
      {status !== null ? (
        <p className={styles.status} role="status">
          {status}
        </p>
      ) : null}

      <section className={styles.card} aria-label="新建分类">
        <form
          className={styles.createForm}
          onSubmit={(event) => {
            event.preventDefault();
            void onCreate();
          }}
        >
          <label className={styles.createLabel} htmlFor={newNameId}>
            新建父级分类
          </label>
          <div className={styles.createRow}>
            <input
              id={newNameId}
              type="text"
              className={styles.textInput}
              placeholder="输入分类名称，如：数学"
              autoComplete="off"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
            />
            <button type="submit" className="btn btnPrimary" disabled={busy}>
              新建分类
            </button>
          </div>
        </form>
        <p className={styles.note}>
          父级分类只是筛选器的展示分组：一个学科最多属于一个分类，题目本身的学科不会被改写。
        </p>
      </section>

      <section className={styles.card} aria-labelledby="classic-subjects-groups">
        <div className={styles.cardHead}>
          <h2 id="classic-subjects-groups" className={styles.cardTitle}>
            分类列表
          </h2>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => void onGroupByPrefix()}
          >
            按「·」前缀分组
          </button>
        </div>
        <p className={styles.note}>
          按「·」前缀分组：取学科名里第一个「·」之前的文字作为分类名，只处理还没归组的学科，已手动归组的不覆盖。
        </p>

        {groups.length === 0 ? (
          <p className={styles.emptyInline}>
            还没有分类。先在上方新建一个父级分类，或点「按「·」前缀分组」自动生成。
          </p>
        ) : (
          <ul className={styles.groupList} aria-label="分类列表">
            {groups.map((group) => {
              const visibleCount = group.subjects.filter((subject) => subjectSet.has(subject)).length;
              const isEditing = editing !== null && editing.groupId === group.id;
              return (
                <li key={group.id} className={styles.groupItem}>
                  <div
                    className={styles.groupRegion}
                    role="group"
                    aria-label={`分类 ${group.name}`}
                  >
                    {isEditing && editing !== null ? (
                      <form
                        className={styles.renameForm}
                        onSubmit={(event) => {
                          event.preventDefault();
                          void onSaveRename();
                        }}
                      >
                        <input
                          type="text"
                          className={styles.renameInput}
                          aria-label={`重命名分类 ${editing.original}`}
                          autoComplete="off"
                          value={editing.name}
                          autoFocus
                          onChange={(event) =>
                            setEditing((prev) =>
                              prev === null ? prev : { ...prev, name: event.target.value },
                            )
                          }
                          onKeyDown={(event) => {
                            if (event.key === 'Escape') {
                              event.preventDefault();
                              onCancelRename();
                            }
                          }}
                        />
                        <div className={styles.groupActions}>
                          <button type="submit" className="btn btnPrimary" disabled={busy}>
                            保存
                          </button>
                          <button type="button" className="btn" onClick={onCancelRename}>
                            取消
                          </button>
                        </div>
                      </form>
                    ) : (
                      <>
                        <div className={styles.groupInfo}>
                          <span className={styles.groupName}>{group.name}</span>
                          <span className={styles.groupCount}>{visibleCount} 个学科</span>
                        </div>
                        <div className={styles.groupActions}>
                          <button
                            type="button"
                            className="btn"
                            aria-label={`重命名分类 ${group.name}`}
                            onClick={() => onStartRename(group)}
                          >
                            重命名
                          </button>
                          <button
                            type="button"
                            className={`btn ${styles.dangerBtn}`}
                            aria-label={`删除分类 ${group.name}`}
                            disabled={busy}
                            onClick={() => void onDelete(group)}
                          >
                            删除
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <p className={styles.note}>删除分类只解除归组，不会删除题目，也不改题目原学科。</p>
      </section>

      <section className={styles.card} aria-labelledby="classic-subjects-subjects">
        <div className={styles.cardHead}>
          <h2 id="classic-subjects-subjects" className={styles.cardTitle}>
            题目学科
          </h2>
          <span className={styles.countBadge}>{subjects.length} 个学科</span>
        </div>

        {subjects.length === 0 ? (
          <div className={styles.emptyBlock}>
            <p className={styles.emptyTitle}>题库里还没有学科</p>
            <p className={styles.emptyText}>
              先录入带学科的题目，学科就会出现在这里，再回来把它们归到分类里。
            </p>
            <Link to="/new" className="btn">
              去录入题目
            </Link>
          </div>
        ) : (
          <ul className={styles.subjectList} aria-label="学科列表">
            {subjects.map((subject) => {
              const groupIdOfSubject = groupOfSubject(subjectGroups, subject);
              const currentGroup =
                groupIdOfSubject === null
                  ? undefined
                  : groups.find((group) => group.id === groupIdOfSubject);
              return (
                <li key={subject} className={styles.subjectRow}>
                  <div className={styles.subjectInfo}>
                    <span className={styles.subjectName}>{subject}</span>
                    <span className={styles.subjectLabel}>所属分类</span>
                  </div>
                  <GroupAssignPicker
                    subject={subject}
                    groupId={currentGroup?.id ?? null}
                    currentName={currentGroup?.name ?? '未分组'}
                    groups={groups}
                    onAssign={(targetSubject, targetGroupId) =>
                      void onAssign(targetSubject, targetGroupId)
                    }
                  />
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
