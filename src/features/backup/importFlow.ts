// 导入流程的四道闸，顺序不能换：
//   1) 解析 + 全量校验（不过就完全不碰数据库）；
//   2) 用户看清每张表的条数并确认（破坏性操作必须二次确认）；
//   3) 先把当前库导成 JSON 下载下来；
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
  exportBackup: () => Promise<{ filename: string; json: string }>;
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
    const { filename, json } = await deps.exportBackup();
    downloadText(filename, json, JSON_MIME);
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
      return {
        kind: 'err',
        text: '数据已恢复，但界面刷新失败，请手动刷新页面确认（原数据已被替换）',
      };
    }
    return { kind: 'err', text: `导入失败，原数据未变：${messageOf(error)}` };
  }
  return { kind: 'ok', text: `已恢复：${describeCounts(payload.counts)}` };
}
