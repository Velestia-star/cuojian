import styles from './ProgressBar.module.css';

interface Props {
  served: number;
  total: number;
  /**
   * 可选上屏文案，口径由 progressLabel 决定（移动分母，把待二选一的那道也算进剩余）。
   * 不给就退回 served/total：aria 上的 served/total 始终保持不变，读屏软件读到的还是本轮的固定分母。
   */
  label?: string;
}

/** R13：界面始终显示进度，如 12/30。总数为 0 时不画填充。 */
export function ProgressBar({ served, total, label }: Props) {
  const percent = total > 0 ? Math.min(100, Math.round((served / total) * 100)) : 0;
  return (
    <div className={styles.wrap}>
      <div
        className={styles.track}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={served}
        aria-label="本轮进度"
      >
        <div className={styles.fill} style={{ width: `${percent}%` }} />
      </div>
      <span className={styles.text}>{label ?? `${served}/${total}`}</span>
    </div>
  );
}
