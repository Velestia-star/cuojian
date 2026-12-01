// 导入流程的四道闸，顺序不能换：
//   1) 解析 + 全量校验（不过就完全不碰数据库）；
//   2) 用户看清每张表的条数并确认（破坏性操作必须二次确认）；
//   3) 先把当前库导成 JSON 下载下来（下载真的成功后才记「已备份」）；
//   4) 才做整库替换。
// 第 3 步失败就取消导入——「覆盖了又没备份」是最坏结果，宁可让用户重来一次。
// 拆分理由：BackupPage 不拆会超过 150 行上限，故按任务允许的「在 src/features/backup/ 下拆工具文件」落在这里。

import type { BackupPayload } from '../../db/backupTypes';
import { parseBackup } from '../../db/backupTypes';
import { ImportAppliedError, describeCounts, importConfirmText } from './backup';
import { JSON_MIME, downloadText } from './download';

export interface Notice {
  kind: 'ok' | 'err';
  text: string;
}

export interface ImportDeps {
  exportBackup: () => Promise<{ filename: string; json: string; exportedAt: number }>;
  /** 自动备份真的下载成功后才调：下载/标记任一失败都取消导入 */
  markBackupDone: (at: number) => Promise<void>;
  importBackup: (payload: BackupPayload) => Promise<void>;
  confirm: (text: string) => boolean;
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function importFromFile(file: File, deps: ImportDeps): Promise<Notice> {
  let payload: BackupPayload;
  try {
    payload = parseBackup(await file.text());
  } catch (error) {
    return { kind: 'err', text: `这个文件不能导入（数据未改动）：${messageOf(error)}` };
  }

  if (!deps.confirm(importConfirmText(payload.counts))) {
    return { kind: 'ok', text: '已取消，本机数据没有改动。' };
  }

  try {
    const { filename, json, exportedAt } = await deps.exportBackup();
    downloadText(filename, json, JSON_MIME);
    // 只有文件真的下载下去才算「备份过」；标记失败时数据库一个字节都没动，
    // 所以仍按「取消导入」处理，不能让用户以为已经有可恢复的备份。
    await deps.markBackupDone(exportedAt);
  } catch (error) {
    return {
      kind: 'err',
      text: `自动备份当前数据失败，已取消导入（数据未改动）：${messageOf(error)}`,
    };
  }

  try {
    await deps.importBackup(payload);
  } catch (error) {
    // 数据库已经换成备份内容了，只是刷新界面失败：不能再说「原数据未变」
    if (error instanceof ImportAppliedError) {
      // 直接用 store 抛出的文案，避免这里另写一句、把「数据已导入」说成「数据已恢复」
      return { kind: 'err', text: messageOf(error) };
    }
    return { kind: 'err', text: `导入失败，原数据未变：${messageOf(error)}` };
  }
  return { kind: 'ok', text: `已恢复：${describeCounts(payload.counts)}` };
}
