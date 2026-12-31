import { useEffect } from 'react';
import styles from './Snackbar.module.css';

/** 底部轻提示停留时间：够读完一句短提示，又不会长期挡住页面。 */
export const SNACKBAR_DURATION_MS = 2400;

interface Props {
  /** 提示内容（纯文本，一句话） */
  message: string;
  /** 到点自动收起；组件卸载时计时器会被清理 */
  onDismiss: () => void;
}

/**
 * 底部 Snackbar：用于「检查更新」等一次性结果反馈（D44）。
 * 只负责显示与计时；同一条提示想重新弹一次 / 重新计时，调用方换 key 让它重新挂载。
 */
export function Snackbar({ message, onDismiss }: Props) {
  useEffect(() => {
    const timer = window.setTimeout(onDismiss, SNACKBAR_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [onDismiss]);

  return (
    <div className={styles.snackbar} role="status" aria-live="polite" aria-atomic="true">
      {message}
    </div>
  );
}
