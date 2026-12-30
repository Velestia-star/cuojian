import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { APP_VERSION, versionLabel } from '../features/about/appInfo';
import { useUpdateStore } from '../app/updateStore';
import styles from './UpdatePrompt.module.css';

/**
 * 启动时的更新提示：挂载即尝试自动检查（是否真的查由 store 按开关 + 24 小时判断），
 * 发现新版本时弹出「更新 / 暂不更新」。点「更新」进入更新详情页，不自动下载或安装。
 */
export function UpdatePrompt() {
  const navigate = useNavigate();
  const onUpdatePage = useLocation().pathname === '/settings/update';
  const promptOpen = useUpdateStore((s) => s.promptOpen);
  const release = useUpdateStore((s) => s.release);
  const dismissPrompt = useUpdateStore((s) => s.dismissPrompt);
  const primaryRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // 直接刷新更新详情页时由该页发起手动检查，避免同时弹出启动提示。
    if (onUpdatePage) return;
    void useUpdateStore.getState().runAutoCheck();
  }, [onUpdatePage]);

  useEffect(() => {
    if (!promptOpen) return;
    primaryRef.current?.focus();

    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') {
        event.preventDefault();
        dismissPrompt();
        return;
      }
      if (event.key !== 'Tab') return;
      const buttons = dialogRef.current?.querySelectorAll<HTMLButtonElement>(
        'button:not([disabled])',
      );
      if (!buttons || buttons.length === 0) return;
      const first = buttons[0];
      const last = buttons[buttons.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [promptOpen, dismissPrompt]);

  if (!promptOpen || !release) return null;

  const goUpdate = (): void => {
    dismissPrompt();
    navigate('/settings/update');
  };

  return (
    <div
      className={styles.backdrop}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) dismissPrompt();
      }}
    >
      <div
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="update-prompt-title"
        aria-describedby="update-prompt-desc"
      >
        <span className="eyebrow">Update Available</span>
        <h2 id="update-prompt-title" className={styles.title}>
          发现新版本 {versionLabel(release.tagName)}
        </h2>
        <p id="update-prompt-desc" className={styles.desc}>
          当前版本 {versionLabel(APP_VERSION)}。是否查看本次更新？
        </p>
        <p className={styles.note}>
          「更新」会打开更新详情页：Android / Windows 可在应用内下载并安装，浏览器版会打开发布页。
        </p>
        <div className={styles.actions}>
          <button
            ref={primaryRef}
            type="button"
            className="btn btnPrimary"
            onClick={goUpdate}
          >
            更新
          </button>
          <button type="button" className="btn" onClick={dismissPrompt}>
            暂不更新
          </button>
        </div>
      </div>
    </div>
  );
}
