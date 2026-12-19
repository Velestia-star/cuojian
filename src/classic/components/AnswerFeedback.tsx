import type { ReactNode } from 'react';
import type { AnswerFeedback as Feedback } from '../../app/store';
import styles from './AnswerFeedback.module.css';

interface Props {
  feedback: Feedback;
  /** 题目解析（可为空）。答错后停在这个面板上，用户自己点「下一题」。 */
  explanation?: string | null;
  /** 答对时显示二选一按钮；答错时是「下一题」按钮 */
  children?: ReactNode;
}

export function AnswerFeedback({ feedback, explanation, children }: Props) {
  const className = feedback.isCorrect ? styles.right : styles.wrong;
  return (
    <div className={`${styles.banner} ${className}`} role="status" aria-live="polite">
      <div className={styles.head}>
        <strong>{feedback.isCorrect ? '答对了' : '答错了'}</strong>
      </div>
      <p className={styles.line}>
        <span className={styles.k}>正确答案</span>
        {feedback.correctText}
      </p>
      {feedback.userText ? (
        <p className={styles.line}>
          <span className={styles.k}>你的作答</span>
          {feedback.userText}
        </p>
      ) : null}
      {explanation ? (
        <p className={styles.line}>
          <span className={styles.k}>解析</span>
          <span className={styles.explainText}>{explanation}</span>
        </p>
      ) : null}
      {children}
    </div>
  );
}
