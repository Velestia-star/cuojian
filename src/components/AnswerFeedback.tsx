import type { ReactNode } from 'react';
import type { AnswerFeedback as Feedback } from '../app/store';
import { CheckIcon, CrossIcon } from './Icons';
import styles from './AnswerFeedback.module.css';

interface Props {
  feedback: Feedback;
  /** 答对时显示二选一按钮，答错时只做短暂反馈 */
  children?: ReactNode;
}

export function AnswerFeedback({ feedback, children }: Props) {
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
        {feedback.isCorrect ? null : <span className={styles.next}>马上出下一题</span>}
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
      {children}
      {feedback.isCorrect ? null : <span className={styles.timer} aria-hidden="true" />}
    </div>
  );
}
