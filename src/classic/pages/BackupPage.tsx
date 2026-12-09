import { useRef, useState, type ChangeEvent } from 'react';
import { useAppStore } from '../../app/useAppStore';
import { formatDateTime } from '../../features/backup/backup';
import { CSV_MIME, JSON_MIME, downloadText } from '../../features/backup/download';
import { importFromFile, type Notice } from '../../features/backup/importFlow';
import styles from './BackupPage.module.css';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export function BackupPage() {
  const questions = useAppStore((state) => state.questions);
  const lastBackupAt = useAppStore((state) => state.lastBackupAt);
  const exportBackup = useAppStore((state) => state.exportBackup);
  const markBackupDone = useAppStore((state) => state.markBackupDone);
  const exportCsv = useAppStore((state) => state.exportCsv);
  const importBackup = useAppStore((state) => state.importBackup);
  const fileRef = useRef<HTMLInputElement>(null);
  const [notice, setNotice] = useState<Notice | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (task: () => Promise<string>): Promise<void> => {
    setBusy(true);
    setNotice(null);
    try {
      setNotice({ kind: 'ok', text: await task() });
    } catch (error) {
      setNotice({ kind: 'err', text: messageOf(error) });
    } finally {
      setBusy(false);
    }
  };

  const onExportJson = (): Promise<void> =>
    run(async () => {
      const { filename, json, exportedAt } = await exportBackup();
      // downloadText 抛错（或浏览器拒绝下载）时不会走到 mark，避免「没下成却记成已备份」
      downloadText(filename, json, JSON_MIME);
      await markBackupDone(exportedAt);
      return `已导出 ${filename}。这份 JSON 是完整备份，换设备时用它恢复。`;
    });

  const onExportCsv = (): Promise<void> =>
    run(async () => {
      const { filename, csv } = await exportCsv();
      downloadText(filename, csv, CSV_MIME);
      return `已导出 ${filename}（${questions.length} 行）。CSV 仅可读，不能用来恢复。`;
    });

  const onPickFile = (event: ChangeEvent<HTMLInputElement>): void => {
    const file = event.target.files?.[0];
    // 清空 value：否则再次选同一个文件不会触发 change
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    setNotice(null);
    void importFromFile(file, {
      exportBackup,
      markBackupDone,
      importBackup,
      confirm: (text) => window.confirm(text),
    })
      .then(setNotice)
      .finally(() => setBusy(false));
  };

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <h1 className={styles.title}>备份与恢复</h1>
        <p className={styles.sub}>
          数据只存在这台设备的浏览器里。清缓存、换浏览器之前，先在这里导一份 JSON。
        </p>
      </header>

      <p className={styles.meta}>
        最近备份：
        <strong>{lastBackupAt === null ? '还没有备份过' : formatDateTime(lastBackupAt)}</strong>
      </p>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>导出</h2>
        <div className={styles.row}>
          <button
            type="button"
            className="btn btnPrimary"
            disabled={busy}
            onClick={() => void onExportJson()}
          >
            导出 JSON 备份
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy || questions.length === 0}
            onClick={() => void onExportCsv()}
          >
            导出 CSV 表格
          </button>
        </div>
        <p className={styles.note}>
          JSON 含全部 9 张表（题目、选项、答案、卡片、作答记录、轮次、标签、设置、队列），
          是唯一能恢复的格式。
        </p>
        <p className={styles.note}>
          CSV 是题目级表格，用 Excel 打开方便看和打印，
          <strong>仅可读，不可导入</strong>。
        </p>
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>导入</h2>
        <div className={styles.row}>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
          >
            选择 JSON 备份文件…
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className={styles.file}
            onChange={onPickFile}
            aria-label="选择 JSON 备份文件"
          />
        </div>
        <p className={styles.note}>
          导入会<strong>整表替换</strong>本机全部数据（不是合并），并先自动下载一份当前数据的
          JSON 备份。不支持 CSV 导入。
        </p>
      </section>

      {notice === null ? null : notice.kind === 'ok' ? (
        <p className={styles.ok} role="status">
          {notice.text}
        </p>
      ) : (
        <p className={styles.err} role="alert">
          {notice.text}
        </p>
      )}
    </div>
  );
}
