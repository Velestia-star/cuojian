import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../app/useAppStore';
import { parseTransferPackage } from '../db/transferTypes';
import { JSON_MIME, downloadText } from '../features/backup/download';
import { BookIcon, DownloadIcon, MoreIcon, ShieldIcon, UploadIcon } from './Icons';
import styles from './MoreMenu.module.css';

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * 「⋯」只放低频动作：备份、题目互传。
 * 设置是独立入口（顶栏齿轮），不从这里绕一层。
 * 点外部 / 按 Esc 关闭是弹层的默认预期，不做的话用户会觉得「点不掉」。
 */
export function MoreMenu() {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();
  const selectedCount = useAppStore((state) => state.selectedQuestionIds.length);
  const exportSelectedTransfer = useAppStore((state) => state.exportSelectedTransfer);
  const importTransferPackage = useAppStore((state) => state.importTransferPackage);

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

  const goSubjects = (): void => {
    setOpen(false);
    navigate('/subjects');
  };

  const onExport = async (): Promise<void> => {
    setOpen(false);
    if (selectedCount === 0) {
      window.alert('先在题库列表里勾选题目，再点「导出勾选题」。');
      return;
    }
    setBusy(true);
    try {
      const { filename, json, count } = await exportSelectedTransfer();
      downloadText(filename, json, JSON_MIME);
      window.alert(
        `已导出 ${count} 道题。\n把 ${filename} 发到另一台设备（数据线拷到电脑再传、微信/QQ、U 盘都行），\n在那边点「接收题目包」选这个文件。`,
      );
    } catch (error) {
      window.alert(`导出失败：${messageOf(error)}`);
    } finally {
      setBusy(false);
    }
  };

  const onPickFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    // 清空 value：否则再次选同一个文件不会触发 change
    event.target.value = '';
    if (!file) return;
    setBusy(true);
    try {
      const pkg = parseTransferPackage(await file.text());
      const { added, skipped } = await importTransferPackage(pkg);
      window.alert(
        skipped > 0
          ? `导入完成：新增 ${added} 道题，跳过 ${skipped} 道本机已有的题。`
          : `导入完成：新增 ${added} 道题。`,
      );
    } catch (error) {
      window.alert(`导入失败：${messageOf(error)}`);
    } finally {
      setBusy(false);
    }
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
          <button type="button" className={styles.item} role="menuitem" onClick={goSubjects}>
            <span className={styles.itemIcon} aria-hidden="true">
              <BookIcon size={17} />
            </span>
            <span className={styles.itemText}>
              <span className={styles.itemTitle}>学科管理</span>
              <span className={styles.itemHint}>把学科归到父级分类</span>
            </span>
          </button>

          <span className={styles.caption}>题目互传</span>
          <button
            type="button"
            className={styles.item}
            role="menuitem"
            disabled={busy}
            onClick={() => void onExport()}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <DownloadIcon size={17} />
            </span>
            <span className={styles.itemText}>
              <span className={styles.itemTitle}>
                {selectedCount > 0 ? `导出勾选题（${selectedCount}）` : '导出勾选题'}
              </span>
              <span className={styles.itemHint}>打包成文件，传给另一台设备</span>
            </span>
          </button>
          <button
            type="button"
            className={styles.item}
            role="menuitem"
            disabled={busy}
            onClick={() => {
              setOpen(false);
              fileRef.current?.click();
            }}
          >
            <span className={styles.itemIcon} aria-hidden="true">
              <UploadIcon size={17} />
            </span>
            <span className={styles.itemText}>
              <span className={styles.itemTitle}>接收题目包</span>
              <span className={styles.itemHint}>选文件，合并到本机题库</span>
            </span>
          </button>
        </div>
      ) : null}

      {/*
        文件选择框必须一直挂在 DOM 里，不能放进上面的 {open ? … : null}：
        点「接收题目包」会先 setOpen(false) 关闭菜单，输入框跟着卸载，
        用户在系统文件对话框里选完文件后 change 事件发给的是一个已经脱离 DOM 的元素，
        React 收不到 → 表现就是「选完文件没反应」。
      */}
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        className={styles.file}
        onChange={(event) => void onPickFile(event)}
        aria-label="选择题目包文件"
      />
    </div>
  );
}
