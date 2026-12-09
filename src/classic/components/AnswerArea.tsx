import { useRef, useState } from 'react';
import type { AnswerFeedback } from '../../app/store';
import { useAppStore } from '../../app/useAppStore';
import type { QuestionBundle } from '../../types';
import { OptionList } from './OptionList';
import styles from './AnswerArea.module.css';

interface Props {
  bundle: QuestionBundle;
  feedback: AnswerFeedback | null;
}

/**
 * 作答区。父组件用 key={questionId} 挂载，换题即重挂，
 * 省掉「什么时候该清空选择」的同步逻辑。
 */
export function AnswerArea({ bundle, feedback }: Props) {
  const renderedOptionIds = useAppStore((s) => s.renderedOptionIds);
  const blankTemplate = useAppStore((s) => s.blankInputs);
  const answerChoice = useAppStore((s) => s.answerChoice);
  const answerBlank = useAppStore((s) => s.answerBlank);

  const [picked, setPicked] = useState<readonly string[]>([]);
  const [answers, setAnswers] = useState<string[]>(() => blankTemplate);
  /**
   * 判题锁：判完要等 store 的异步往返，feedback 才会回来把按钮置灰。
   * 这段时间里按钮仍然可点，单选「点选项即判」被双击就会记两条 attempt。
   * 用 ref 而不是 state：同一事件里第二次点击也要读到已经上锁的值，setState 批处理做不到。
   */
  const judgedRef = useRef(false);

  const isChoice = bundle.question.kind === 'choice';
  /** 单选点选即判；多选/填空仍要用户自己点「提交答案」 */
  const autoJudge = isChoice && !bundle.question.multi;
  const disabled = feedback !== null;

  /** 所有作答路径的唯一出口：一题只判一次 */
  const judge = (ids: readonly string[]): void => {
    if (disabled || judgedRef.current) return;
    judgedRef.current = true;
    void answerChoice(ids);
  };

  const toggle = (optionId: string): void => {
    if (disabled || judgedRef.current) return;
    if (bundle.question.multi) {
      setPicked((prev) =>
        prev.includes(optionId) ? prev.filter((id) => id !== optionId) : [...prev, optionId],
      );
      return;
    }
    // 单选：点哪个就判哪个，不再走「选中 → 提交答案」两步
    setPicked([optionId]);
    judge([optionId]);
  };

  const canSubmit = isChoice ? picked.length > 0 : answers.some((a) => a.trim());

  const submit = (): void => {
    if (disabled || judgedRef.current) return;
    if (isChoice) {
      if (picked.length > 0) judge(picked);
      return;
    }
    if (!answers.some((a) => a.trim())) return;
    judgedRef.current = true;
    void answerBlank(answers);
  };

  return (
    <>
      {isChoice ? (
        <OptionList
          options={bundle.options}
          renderedIds={renderedOptionIds}
          picked={picked}
          multi={bundle.question.multi}
          disabled={disabled}
          reveal={disabled}
          onToggle={toggle}
        />
      ) : (
        <div className={styles.blanks}>
          {answers.map((value, index) => (
            <label key={index} className={styles.blankRow}>
              <span className={styles.blankIndex}>空 {index + 1}</span>
              <input
                className="input"
                value={value}
                autoComplete="off"
                disabled={disabled}
                onChange={(e) =>
                  setAnswers(answers.map((a, i) => (i === index ? e.target.value : a)))
                }
              />
            </label>
          ))}
        </div>
      )}

      <div className={styles.actions}>
        {/* 单选已做到「点选项即判」，再挂一个提交按钮只会让人以为还得再按一次 */}
        {autoJudge ? null : (
          <button
            type="button"
            className="btn btnPrimary"
            disabled={!canSubmit || disabled}
            onClick={submit}
          >
            提交答案
          </button>
        )}
        <span className="hint">{isChoice ? (bundle.question.multi ? '多选题' : '单选题') : '每空都要填'}</span>
      </div>
    </>
  );
}
