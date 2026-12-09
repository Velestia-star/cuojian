import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../app/useAppStore';
import { ShieldIcon } from './Icons';
import styles from './BackupReminder.module.css';

/**
 * 题库页顶部的备份提醒条。
 * 只读 store 算好的结果（backupDue / backupDays），自己不看时钟——同一屏出现两个「今天」很难解释。
 * 关闭状态只放组件内：刷新后还会再提醒是刻意的，本地库丢了没有第二次机会。
 */
export function BackupReminder() {
  const backupDue = useAppStore((state) => state.backupDue);
  const backupDays = useAppStore((state) => state.backupDays);
  const [dismissed, setDismissed] = useState(false);

  if (!backupDue || dismissed) return null;

  return (
    <div className={`glass ${styles.bar}`} role="status">
      <span className={styles.icon} aria-hidden="true">
        <ShieldIcon size={17} />
      </span>
      <span className={styles.text}>
        <span className={styles.title}>
          {backupDays === null ? '还没有导出过备份' : `已经 ${backupDays} 天没有备份`}
        </span>
        <span className={styles.hint}>清浏览器数据会连题库一起清掉，导一份 JSON 存到本机最稳。</span>
      </span>
      <span className={styles.actions}>
        <Link to="/backup" className={styles.go}>
          去备份
        </Link>
        <button
          type="button"
          className={styles.close}
          aria-label="关闭备份提醒"
          onClick={() => setDismissed(true)}
        >
          ✕
        </button>
      </span>
    </div>
  );
}
