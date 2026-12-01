import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import styles from './MoreMenu.module.css';

/**
 * 顶栏只留两个文字项 + 图标入口：备份是低频操作，塞成第三个文字导航会让每次练习都被它干扰。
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
        ⋯
      </button>
      {open ? (
        <div className={styles.menu} role="menu" aria-label="更多功能">
          <button type="button" className={styles.item} role="menuitem" onClick={goBackup}>
            备份与恢复
          </button>
        </div>
      ) : null}
    </div>
  );
}
