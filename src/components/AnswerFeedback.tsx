import type { ReactNode } from 'react';
import type { AnswerFeedback as Feedback } from '../app/store';
import { CheckIcon, CrossIcon } from './Icons';
import styles from './AnswerFeedback.module.css';

interface Props {
  feedback: Feedback;
  /**
   * 题目解析（可为空）。答错后不再自动跳题，用户会停在这个面板上，
   * 所以正确答案、你的作答、解析都放在这里一次看全。
   */
  explanation?: string | null;
  /** 答对时显示二选一按钮；答错时是「下一题」按钮 */
  children?: ReactNode;
}

export function AnswerFeedback({ feedback, explanation, children }: Props) {
  const tone = feedback.isCorrect ? styles.right : styles.wrong;
  return (
    <div
      className={`${styles.banner} ${tone}`}
      role="status"
      aria-live="polite"
      data-state={feedback.isCorrect ? 'right' : 'wrong'}
    >
      <div className={styles.head}>
        <span className={styles.badge} aria-hidden="true">
          {feedback.isCorrect ? <CheckIcon size={15} /> : <CrossIcon size={14} />}
        </span>
        <strong className={styles.title}>{feedback.isCorrect ? '答对了' : '答错了'}</strong>
      </div>
      <p className={styles.line}>
        <span className={styles.k}>正确答案</span>
        <span className={styles.v}>{feedback.correctText}</span>
      </p>
      {feedback.userText ? (
        <p className={styles.line}>
          <span className={styles.k}>你的作答</span>
          <span className={styles.v}>{feedback.userText}</span>
        </p>
      ) : null}
      {explanation ? (
        <div className={styles.explain}>
          <span className={styles.k}>解析</span>
          <p className={styles.explainText}>{explanation}</p>
        </div>
      ) : null}
      {children}
    </div>
  );
}
