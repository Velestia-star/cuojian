import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './MoreMenu.module.css';

/**
 * 原生界面的「⋯」：只有低频动作。设置从这里进，是因为旧顶栏在 390px 宽度下
 * 已经排满（品牌 + 题库 + 录入 + 主题 + 更多），再塞一个图标会把导航挤换行。
 * 新版界面有独立的齿轮按钮，两套界面最终都指向同一个 /settings。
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

  const go = (path: string): void => {
    setOpen(false);
    navigate(path);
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
        ⋯
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label="更多功能">
          <button type="button" className={styles.item} role="menuitem" onClick={() => go('/backup')}>
            备份与恢复
          </button>
          <button type="button" className={styles.item} role="menuitem" onClick={() => go('/subjects')}>
            学科管理
          </button>
          <span className={styles.divider} aria-hidden="true" />
          <button type="button" className={styles.item} role="menuitem" onClick={() => go('/settings')}>
            设置
          </button>
        </div>
      ) : null}
    </div>
  );
}
