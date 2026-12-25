import { useCallback, useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { CheckIcon, ChevronDownIcon } from './Icons';
import { ListboxPopover } from './ListboxPopover';
import styles from './ListboxPopover.module.css';

interface StarOption {
  value: number | null;
  key: string;
  label: string;
}

/** 星数门槛只有四档：不限 / ≥1 / ≥3 / ≥5；null 表示不限。 */
const STAR_OPTIONS: readonly StarOption[] = [
  { value: null, key: 'any', label: '不限' },
  { value: 1, key: '1', label: '≥1 星' },
  { value: 3, key: '3', label: '≥3 星' },
  { value: 5, key: '5', label: '≥5 星' },
];

function keyOfValue(value: number | null): string {
  return STAR_OPTIONS.find((option) => option.value === value)?.key ?? 'any';
}

function labelOfValue(value: number | null): string {
  const option = STAR_OPTIONS.find((item) => item.value === value);
  if (option !== undefined) return option.label;
  return value === null ? '不限' : `≥${value} 星`;
}

interface Props {
  value: number | null;
  onChange: (value: number | null) => void;
  /** 可见标签（「星数」）的 id：触发器用它作为可访问名称。 */
  labelledBy: string;
  className?: string;
}

/**
 * 星数选择器：触发器是 role=combobox 的按钮，弹层 portal 到 body。
 * 打开后焦点落在 listbox 容器（tabIndex=-1），当前选中项用 aria-activedescendant 标成活动项；
 * ↑/↓/Home/End 移动活动项，Enter/Space 选中，Esc 关闭并把焦点还给触发器，Tab 关闭。
 */
export function StarPicker({ value, onChange, labelledBy, className }: Props) {
  const [open, setOpen] = useState(false);
  const [activeKey, setActiveKey] = useState<string>(keyOfValue(value));
  const baseId = useId().replace(/:/g, '');
  const listboxId = `${baseId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const optionIdOf = (key: string): string => `${listboxId}-opt-${key}`;
  const activeId = open && STAR_OPTIONS.some((option) => option.key === activeKey)
    ? optionIdOf(activeKey)
    : undefined;

  const closeToTrigger = useCallback(() => {
    setOpen(false);
    triggerRef.current?.focus();
  }, []);

  const dismiss = useCallback(() => {
    setOpen(false);
  }, []);

  const openPicker = useCallback(() => {
    setActiveKey(keyOfValue(value));
    setOpen(true);
  }, [value]);

  // 关闭时让活动项跟随受控值；打开后焦点移到 listbox 容器
  useEffect(() => {
    if (!open) {
      setActiveKey(keyOfValue(value));
      return;
    }
    listboxRef.current?.focus();
  }, [open, value]);

  useEffect(() => {
    if (!open || activeId === undefined) return;
    // jsdom 没有 scrollIntoView；真实浏览器里把活动项滚进视野
    document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
  }, [open, activeId]);

  const select = (key: string): void => {
    const option = STAR_OPTIONS.find((item) => item.key === key);
    if (option === undefined) return;
    onChange(option.value);
    closeToTrigger();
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
    const count = STAR_OPTIONS.length;
    const index = STAR_OPTIONS.findIndex((option) => option.key === activeKey);
    const moveTo = (nextIndex: number): void => {
      event.preventDefault();
      setActiveKey(STAR_OPTIONS[((nextIndex % count) + count) % count].key);
    };
    if (key === 'ArrowDown') moveTo(index < 0 ? 0 : index + 1);
    else if (key === 'ArrowUp') moveTo(index < 0 ? count - 1 : index - 1);
    else if (key === 'Home') moveTo(0);
    else if (key === 'End') moveTo(count - 1);
    else if (key === 'Enter' || key === ' ') {
      event.preventDefault();
      select(activeKey);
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
        aria-labelledby={labelledBy}
        aria-activedescendant={activeId}
        data-open={open ? 'true' : 'false'}
        data-active={value !== null ? 'true' : 'false'}
        className={`${styles.trigger} ${className ?? ''}`}
        onClick={() => {
          if (open) setOpen(false);
          else openPicker();
        }}
        onKeyDown={onTriggerKeyDown}
      >
        <span className={styles.triggerValue}>{labelOfValue(value)}</span>
        <span className={styles.triggerChevron} aria-hidden="true">
          <ChevronDownIcon size={15} />
        </span>
      </button>

      {open ? (
        <ListboxPopover anchorRef={triggerRef} onClose={dismiss} onKeyDown={onListKeyDown}>
          <div
            ref={listboxRef}
            id={listboxId}
            role="listbox"
            aria-label="星数"
            tabIndex={-1}
            aria-activedescendant={activeId}
            className={styles.listbox}
          >
            <div className={styles.scroll}>
              {STAR_OPTIONS.map((option) => {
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
                    className={`${styles.option} ${active ? styles.optionActive : ''} ${
                      selected ? styles.optionSelected : ''
                    }`}
                    onMouseEnter={() => setActiveKey(option.key)}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => select(option.key)}
                  >
                    <span className={styles.optionLabel}>{option.label}</span>
                    <span className={styles.optionCheck} aria-hidden="true">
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
