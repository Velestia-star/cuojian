import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MoreIcon, ShieldIcon } from './Icons';
import styles from './MoreMenu.module.css';

/**
 * 「⋯」只放低频动作（备份、以后可能的互传），不塞设置项：
 * 设置是独立入口（顶栏齿轮），不需要再从这里绕一层。
 * 点外部 / 按 Esc 关闭是弹层的默认预期，不做的话用户会觉得「点不掉」。
 */
export function MoreMenu() {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent): void => {
      const target = event.target;
      if (target instanceof Node && wrapRef.current?.contains(target)) return;
      setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const goBackup = (): void => {
    setOpen(false);
    navigate('/backup');
  };

  return (
    <div className={styles.wrap} ref={wrapRef}>
      <button
        type="button"
        className={styles.trigger}
        aria-label="更多功能"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
      >
        <MoreIcon size={19} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label="更多功能">
          <span className={styles.caption}>数据</span>
          <button type="button" className={styles.item} role="menuitem" onClick={goBackup}>
            <span className={styles.itemIcon} aria-hidden="true">
              <ShieldIcon size={17} />
            </span>
            <span className={styles.itemText}>
              <span className={styles.itemTitle}>备份与恢复</span>
              <span className={styles.itemHint}>导出 JSON / 恢复本地题库</span>
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
