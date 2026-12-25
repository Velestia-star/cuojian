import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react';
import { PickerPopover } from './PickerPopover';
import styles from './StarPicker.module.css';

interface Props {
  /** 可见标签（「星数」）的 id，触发器用 aria-labelledby 指向它 */
  labelId: string;
  value: number | null;
  onChange: (minStars: number | null) => void;
}

/** 星数门槛四档：不限 / ≥1 / ≥3 / ≥5，value 直接是 minStars（null 表示不限）。 */
const STAR_OPTIONS: readonly { value: number | null; label: string }[] = [
  { value: null, label: '不限' },
  { value: 1, label: '≥1 星' },
  { value: 3, label: '≥3 星' },
  { value: 5, label: '≥5 星' },
];

function indexOfValue(value: number | null): number {
  const index = STAR_OPTIONS.findIndex((option) => option.value === value);
  return index >= 0 ? index : 0;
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
 * 原生界面的自定义星数门槛选择器（替代原生 select）。
 * 打开后焦点落在 listbox 上，用 aria-activedescendant 指向活动项；
 * ↑↓ 循环移动、Home/End 首尾、Enter/Space 选中、Esc 关闭并还焦点给触发器、Tab 关闭。
 */
export function StarPicker({ labelId, value, onChange }: Props) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listboxRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState<number>(() => indexOfValue(value));

  const selectedIndex = indexOfValue(value);
  const active = Math.min(Math.max(activeIndex, 0), STAR_OPTIONS.length - 1);
  const activeOptionId = `${baseId}-option-${active}`;
  const valueLabel = STAR_OPTIONS[selectedIndex].label;

  const close = (restoreFocus: boolean): void => {
    setOpen(false);
    if (restoreFocus) triggerRef.current?.focus();
  };

  const openPicker = (): void => {
    setActiveIndex(selectedIndex);
    setOpen(true);
  };

  // 打开后焦点移到 listbox 容器（aria-activedescendant 指向当前选中项）
  useEffect(() => {
    if (open) listboxRef.current?.focus();
  }, [open]);

  const choose = (index: number): void => {
    const option = STAR_OPTIONS[index];
    if (!option) return;
    onChange(option.value);
    close(true);
  };

  const moveTo = (index: number): void => {
    const count = STAR_OPTIONS.length;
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
        moveTo(STAR_OPTIONS.length - 1);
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
        <div
          ref={listboxRef}
          id={listboxId}
          role="listbox"
          aria-label="选择星数门槛"
          tabIndex={-1}
          aria-activedescendant={activeOptionId}
          className={styles.listbox}
          onKeyDown={onListboxKeyDown}
        >
          {STAR_OPTIONS.map((option, index) => {
            const selected = option.value === value;
            const isActive = index === active;
            const className = [styles.option, isActive ? styles.optionActive : '', selected ? styles.optionSelected : '']
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={option.label}
                id={`${baseId}-option-${index}`}
                role="option"
                aria-selected={selected}
                data-active={isActive ? 'true' : 'false'}
                className={className}
                onMouseEnter={() => setActiveIndex(index)}
                onClick={() => choose(index)}
              >
                <span className={styles.optionLabel}>{option.label}</span>
                {selected ? <CheckIcon /> : null}
              </div>
            );
          })}
        </div>
      </PickerPopover>
    </div>
  );
}
