// 备份提醒的判定规则。纯函数，时间从外面传进来，所以「第 6 天/第 7 天/第 8 天」
// 这种边界可以在单测里逐档钉住，不需要改系统时间。

export interface ReminderState {
  show: boolean;
  /** null = 从来没备份过，说「几天没备份」没有意义 */
  days: number | null;
}

export const MS_PER_DAY = 86_400_000;

/** 7 天以内不打扰；第 8 天开始提醒。取 7 是因为「每周导一次」是能坚持的频率。 */
export const BACKUP_REMIND_AFTER_DAYS = 7;

/**
 * @param now 注入的当前时间
 * @param lastBackupAt 上次备份时间；null 表示从未备份
 */
export function backupReminder(now: number, lastBackupAt: number | null): ReminderState {
  if (lastBackupAt === null) return { show: true, days: null };
  // 时钟回拨（换设备、手改系统时间、导入旧包）时会算出负数，不能显示「-3 天前」
  if (lastBackupAt > now) return { show: false, days: 0 };
  const days = Math.floor((now - lastBackupAt) / MS_PER_DAY);
  return { show: days > BACKUP_REMIND_AFTER_DAYS, days };
}
