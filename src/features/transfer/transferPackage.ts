// 从勾选的题目构建互传包。纯函数：只接收数据与注入的时间，不碰数据库。
// 构建完立刻过一遍导入校验，保证「这边导得出、那边一定导得进」。

import type { QuestionBundle } from '../../types';
import {
  TRANSFER_KIND,
  TRANSFER_VERSION,
  validateTransferPackage,
  type TransferBlank,
  type TransferPackage,
  type TransferQuestion,
} from '../../db/transferTypes';
import { formatStamp } from '../backup/backup';

export function transferFilename(now: number): string {
  return `cuojian-transfer-${formatStamp(now)}.json`;
}

function toTransferQuestion(bundle: QuestionBundle): TransferQuestion {
  const options = bundle.options
    .filter((option) => option.deletedAt === null)
    .sort((a, b) => a.ord - b.ord)
    .map((option) => ({
      id: option.id,
      ord: option.ord,
      text: option.text,
      isCorrect: option.isCorrect,
      positional: option.positional,
    }));

  const groups = new Map<number, string[]>();
  for (const blank of bundle.blanks) {
    const accepts = groups.get(blank.blankIndex) ?? [];
    accepts.push(blank.text);
    groups.set(blank.blankIndex, accepts);
  }
  const blanks: TransferBlank[] = [...groups.keys()]
    .sort((a, b) => a - b)
    .map((blankIndex) => ({ blankIndex, accepts: groups.get(blankIndex) ?? [] }));

  return {
    id: bundle.question.id,
    kind: bundle.question.kind,
    stem: bundle.question.stem,
    explanation: bundle.question.explanation,
    subject: bundle.question.subject,
    difficulty: bundle.question.difficulty,
    multi: bundle.question.multi,
    shuffleLocked: bundle.question.shuffleLocked,
    blankStrict: bundle.question.blankStrict,
    ignoreCase: bundle.question.ignoreCase,
    options,
    blanks,
  };
}

export function buildTransferPackage(
  bundles: readonly QuestionBundle[],
  selectedIds: readonly string[],
  now: number,
): TransferPackage {
  const wanted = new Set(selectedIds);
  const questions = bundles
    .filter((bundle) => wanted.has(bundle.question.id))
    .map(toTransferQuestion);
  return validateTransferPackage({
    kind: TRANSFER_KIND,
    version: TRANSFER_VERSION,
    exportedAt: now,
    questions,
  });
}

export interface SerializedTransfer {
  filename: string;
  json: string;
  count: number;
}

export function serializeTransferPackage(pkg: TransferPackage): SerializedTransfer {
  return {
    filename: transferFilename(pkg.exportedAt),
    json: JSON.stringify(pkg, null, 2),
    count: pkg.questions.length,
  };
}
