import { describe, expect, it } from 'vitest';
import { MS_PER_DAY, backupReminder } from './reminder';

const NOW = 1_700_000_000_000;
const DAY = MS_PER_DAY;

describe('备份提醒阈值', () => {
  it('从没备份过：提醒，天数给 null（说「几天没备份」没有意义）', () => {
    expect(backupReminder(NOW, null)).toEqual({ show: true, days: null });
  });

  it('6 天前备份：不提醒，天数是 6', () => {
    expect(backupReminder(NOW, NOW - 6 * DAY)).toEqual({ show: false, days: 6 });
  });

  it('7 天前备份：仍然不提醒（阈值是「超过 7 天」）', () => {
    expect(backupReminder(NOW, NOW - 7 * DAY)).toEqual({ show: false, days: 7 });
  });

  it('8 天前备份：开始提醒，天数是 8', () => {
    expect(backupReminder(NOW, NOW - 8 * DAY)).toEqual({ show: true, days: 8 });
  });

  it('时钟回拨（lastBackupAt 在未来）：不提醒，天数是 0 而不是负数', () => {
    const future = backupReminder(NOW, NOW + 3 * DAY);
    expect(future).toEqual({ show: false, days: 0 });
    expect(future.days).not.toBeLessThan(0);
  });

  it('刚刚备份过：不提醒，天数是 0', () => {
    expect(backupReminder(NOW, NOW)).toEqual({ show: false, days: 0 });
  });
});
