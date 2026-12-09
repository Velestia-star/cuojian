import { describe, expect, it } from 'vitest';
import type { QuestionBundle } from '../../types';
import {
  TRANSFER_KIND,
  TRANSFER_VERSION,
  TransferValidationError,
  parseTransferPackage,
  validateTransferPackage,
  type TransferPackage,
} from '../../db/transferTypes';
import {
  buildTransferPackage,
  serializeTransferPackage,
  transferFilename,
} from './transferPackage';

function choiceBundle(id: string, stem = '题干'): QuestionBundle {
  return {
    question: {
      id,
      kind: 'choice',
      stem,
      explanation: null,
      subject: '计算机',
      difficulty: 3,
      multi: false,
      shuffleLocked: false,
      blankStrict: false,
      ignoreCase: true,
      revision: 1,
      archivedAt: null,
      createdAt: 1000,
      updatedAt: 1000,
    },
    options: [
      {
        id: `${id}-o1`,
        questionId: id,
        ord: 0,
        text: '正确项',
        isCorrect: true,
        positional: false,
        deletedAt: null,
      },
      {
        id: `${id}-o2`,
        questionId: id,
        ord: 1,
        text: '干扰项',
        isCorrect: false,
        positional: false,
        deletedAt: null,
      },
      {
        id: `${id}-o3`,
        questionId: id,
        ord: 2,
        text: '已删除项',
        isCorrect: false,
        positional: false,
        deletedAt: 5000,
      },
    ],
    blanks: [],
    card: {
      questionId: id,
      wrongCount: 3,
      stars: 3,
      lastResult: 'wrong',
      lastSeenAt: 2000,
      inQueue: true,
    },
  };
}

function blankBundle(id: string): QuestionBundle {
  return {
    question: {
      id,
      kind: 'blank',
      stem: '填空题干',
      explanation: '解析',
      subject: null,
      difficulty: 4,
      multi: false,
      shuffleLocked: false,
      blankStrict: true,
      ignoreCase: false,
      revision: 2,
      archivedAt: null,
      createdAt: 1000,
      updatedAt: 1000,
    },
    options: [],
    blanks: [
      { id: `${id}-b1-a1`, questionId: id, blankIndex: 0, text: '鲁迅' },
      { id: `${id}-b1-a2`, questionId: id, blankIndex: 0, text: '周树人' },
      { id: `${id}-b2-a1`, questionId: id, blankIndex: 1, text: '1919' },
    ],
    card: {
      questionId: id,
      wrongCount: 0,
      stars: 0,
      lastResult: null,
      lastSeenAt: null,
      inQueue: true,
    },
  };
}

function validChoiceQuestion() {
  return {
    id: 'q1',
    kind: 'choice',
    stem: '题干',
    explanation: null,
    subject: null,
    difficulty: 3,
    multi: false,
    shuffleLocked: false,
    blankStrict: false,
    ignoreCase: true,
    options: [
      { id: 'q1-o1', ord: 0, text: 'A', isCorrect: true, positional: false },
      { id: 'q1-o2', ord: 1, text: 'B', isCorrect: false, positional: false },
    ],
    blanks: [],
  };
}

describe('构建互传包', () => {
  it('只包含被勾选的题，且不带星数与作答历史', () => {
    const bundles = [choiceBundle('q1'), choiceBundle('q2'), choiceBundle('q3')];
    const pkg = buildTransferPackage(bundles, ['q1', 'q3'], 1234);
    expect(pkg.questions.map((q) => q.id)).toEqual(['q1', 'q3']);
    expect(JSON.stringify(pkg)).not.toContain('wrongCount');
    expect(JSON.stringify(pkg)).not.toContain('stars');
    expect(JSON.stringify(pkg)).not.toContain('attempt');
    expect(pkg.exportedAt).toBe(1234);
  });

  it('已软删除的选项不导出，其它选项保持原顺序', () => {
    const pkg = buildTransferPackage([choiceBundle('q1')], ['q1'], 1234);
    const options = pkg.questions[0].options;
    expect(options).toHaveLength(2);
    expect(options.map((o) => o.id)).toEqual(['q1-o1', 'q1-o2']);
  });

  it('填空题按空分组，同一个空的多种写法保留', () => {
    const pkg = buildTransferPackage([blankBundle('q2')], ['q2'], 1234);
    expect(pkg.questions[0].blanks).toEqual([
      { blankIndex: 0, accepts: ['鲁迅', '周树人'] },
      { blankIndex: 1, accepts: ['1919'] },
    ]);
  });

  it('没勾选任何题时构建会失败，避免导出空包', () => {
    expect(() => buildTransferPackage([choiceBundle('q1')], [], 1234)).toThrow(TransferValidationError);
  });

  it('序列化文件名带时间戳，内容可被导入端解析', () => {
    const pkg = buildTransferPackage([choiceBundle('q1')], ['q1'], 1700000000000);
    const serialized = serializeTransferPackage(pkg);
    expect(serialized.filename).toBe(transferFilename(1700000000000));
    expect(serialized.filename).toMatch(/^cuojian-transfer-\d{8}-\d{4}\.json$/);
    const parsed = parseTransferPackage(serialized.json);
    expect(parsed.questions[0].stem).toBe('题干');
  });
});

describe('互传包校验', () => {
  function wrap(questions: unknown[]): unknown {
    return { kind: TRANSFER_KIND, version: TRANSFER_VERSION, exportedAt: 1, questions };
  }

  it('接受合法包', () => {
    const pkg = validateTransferPackage(wrap([validChoiceQuestion()]));
    expect(pkg.questions).toHaveLength(1);
  });

  it('拒绝非 JSON 文本与空文件', () => {
    expect(() => parseTransferPackage('not json')).toThrow(TransferValidationError);
    expect(() => parseTransferPackage('   ')).toThrow(TransferValidationError);
  });

  it('拒绝别的 kind / 版本 / 空题目列表', () => {
    expect(() => validateTransferPackage({ ...(wrap([validChoiceQuestion()]) as TransferPackage), kind: 'other' })).toThrow();
    expect(() => validateTransferPackage({ ...(wrap([validChoiceQuestion()]) as TransferPackage), version: 2 })).toThrow();
    expect(() => validateTransferPackage(wrap([]))).toThrow();
  });

  it('拒绝重复题目 id、缺选项、无正确答案', () => {
    expect(() => validateTransferPackage(wrap([validChoiceQuestion(), validChoiceQuestion()]))).toThrow();
    const noOptions = { ...validChoiceQuestion(), options: [] };
    expect(() => validateTransferPackage(wrap([noOptions]))).toThrow();
    const noCorrect = {
      ...validChoiceQuestion(),
      options: [
        { id: 'q1-o1', ord: 0, text: 'A', isCorrect: false, positional: false },
        { id: 'q1-o2', ord: 1, text: 'B', isCorrect: false, positional: false },
      ],
    };
    expect(() => validateTransferPackage(wrap([noCorrect]))).toThrow();
  });

  it('填空题必须至少有一个空且每空至少一种写法', () => {
    const blank = {
      id: 'q2',
      kind: 'blank',
      stem: '填空',
      explanation: null,
      subject: null,
      difficulty: 3,
      multi: false,
      shuffleLocked: false,
      blankStrict: false,
      ignoreCase: true,
      options: [],
      blanks: [],
    };
    expect(() => validateTransferPackage(wrap([blank]))).toThrow();
    const emptyAccepts = { ...blank, blanks: [{ blankIndex: 0, accepts: [] }] };
    expect(() => validateTransferPackage(wrap([emptyAccepts]))).toThrow();
  });

  it('一次超过 2000 道题直接拒绝', () => {
    const many = Array.from({ length: 2001 }, (_, i) => ({ ...validChoiceQuestion(), id: `q${i}` }));
    expect(() => validateTransferPackage(wrap(many))).toThrow();
  });
});
