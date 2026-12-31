import { useEffect, useMemo } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { isMastered } from '../core/mastery';
import { useAppStore } from '../app/useAppStore';
import { progressLabel } from '../app/progressLabel';
import {
  ArrowRightIcon,
} from '../components/Icons';
import { AnswerArea } from '../components/AnswerArea';
import { AnswerFeedback } from '../components/AnswerFeedback';
import { ProgressBar } from '../components/ProgressBar';
import { UndoToast } from '../components/UndoToast';
import { progressOf } from '../features/practice/engine';
import styles from './PracticePage.module.css';

export function PracticePage() {
  const round = useAppStore((s) => s.round);
  const sessionFinished = useAppStore((s) => s.sessionFinished);
  const viewQuestionId = useAppStore((s) => s.viewQuestionId);
  const viewNonce = useAppStore((s) => s.viewNonce);
  const questions = useAppStore((s) => s.questions);
  const feedback = useAppStore((s) => s.feedback);
  const undo = useAppStore((s) => s.undo);
  const nextQuestion = useAppStore((s) => s.nextQuestion);
  const pauseQuestionTimer = useAppStore((s) => s.pauseQuestionTimer);
  const resumeQuestionTimer = useAppStore((s) => s.resumeQuestionTimer);
  const chooseKeep = useAppStore((s) => s.chooseKeep);
  const chooseArchive = useAppStore((s) => s.chooseArchive);
  const undoArchive = useAppStore((s) => s.undoArchive);
  const clearUndo = useAppStore((s) => s.clearUndo);
  const finishRound = useAppStore((s) => s.finishRound);
  const navigate = useNavigate();

  const bundle = useMemo(
    () => questions.find((b) => b.question.id === viewQuestionId),
    [questions, viewQuestionId],
  );

  // 答错不再自动跳题：反馈面板留到用户自己点「下一题」，方便停下来看正确答案与解析
  // （旧版这里有个 900ms 的 setTimeout 自动 nextQuestion，已移除）

  // R13：队列空 / 到 50 题上限 / 用户点结束，统一进结算页
  useEffect(() => {
    if (sessionFinished) navigate('/summary', { replace: true });
  }, [sessionFinished, navigate]);

  // D49：只累计作答页前台可见时间；切后台 / 页面隐藏 / 离开作答页立即暂停并落库
  useEffect(() => {
    const onVisibility = (): void => {
      if (document.visibilityState === 'hidden') void pauseQuestionTimer();
      else resumeQuestionTimer();
    };
    const onPageHide = (): void => {
      void pauseQuestionTimer();
    };
    if (document.visibilityState === 'hidden') void pauseQuestionTimer();
    else resumeQuestionTimer();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      void pauseQuestionTimer();
    };
  }, [pauseQuestionTimer, resumeQuestionTimer]);

  if (!round) return <Navigate to="/" replace />;
  if (sessionFinished) return null;
  if (!bundle || !viewQuestionId) return <Navigate to="/" replace />;

  const progress = progressOf(round);
  const mastered =
    feedback?.isCorrect === true && isMastered(round.mastery[viewQuestionId] ?? 0, bundle.card.wrongCount);

  return (
    <div className={styles.wrap}>
      <div className={`glass ${styles.top}`}>
        <div className={styles.progressWrap}>
          <span className={styles.progressLabel}>本轮进度 · Round in progress</span>
          <ProgressBar
            served={progress.served}
            total={progress.total}
            label={progressLabel(round)}
          />
        </div>
        <button type="button" className={`btn btnGhost ${styles.end}`} onClick={() => void finishRound()}>
          结束本轮
        </button>
      </div>

      <article className={`glass ${styles.card}`}>
        <div className={styles.cardTop}>
          <span className={styles.kind}>
            {bundle.question.kind === 'choice' ? '选择题' : '填空题'}
          </span>
          {bundle.question.multi ? <span className={styles.kind}>多选</span> : null}
          {bundle.question.subject ? (
            <span className={styles.subject}>{bundle.question.subject}</span>
          ) : null}
          <span className={styles.spacer} />
          {bundle.question.shuffleLocked ? (
            <span className={styles.lock} title="该题含位置相关选项，整题不打乱">
              顺序锁定
            </span>
          ) : (
            <span className={styles.hint}>选项每次作答重新打乱</span>
          )}
          <span className={styles.folio}>
            No. {String(Math.max(1, progress.served + 1)).padStart(2, '0')}
          </span>
        </div>

        <p className={styles.stem}>{bundle.question.stem}</p>

        <AnswerArea
          key={`${viewQuestionId}-${viewNonce}`}
          bundle={bundle}
          feedback={feedback}
        />
      </article>

      {feedback ? (
        <AnswerFeedback feedback={feedback} explanation={bundle.question.explanation}>
          {feedback.isCorrect ? (
            <div className={styles.choiceRow}>
              <button type="button" className="btn" onClick={() => void chooseKeep()}>
                {mastered ? '下一题' : '保留在错题集'}
              </button>
              <button
                type="button"
                className="btn btnPrimary"
                onClick={() => void chooseArchive()}
              >
                划去这题
              </button>
              <span className="hint">
                {mastered ? '已掌握，本轮移出；下一轮仍会出现' : '不选就关掉页面，按「保留」记账'}
              </span>
            </div>
          ) : (
            <div className={styles.choiceRow}>
              <button type="button" className="btn btnPrimary" onClick={nextQuestion}>
                下一题
                <ArrowRightIcon size={16} />
              </button>
              <span className="hint">已排回队尾，看完解析再继续</span>
            </div>
          )}
        </AnswerFeedback>
      ) : null}

      {undo ? (
        <UndoToast
          label={labelOf(questions, undo.questionId)}
          expiresAt={undo.expiresAt}
          onUndo={() => void undoArchive()}
          onExpire={clearUndo}
        />
      ) : null}
    </div>
  );
}

function labelOf(
  questions: { question: { id: string; stem: string } }[],
  questionId: string,
): string {
  const stem = questions.find((b) => b.question.id === questionId)?.question.stem ?? '这道题';
  return stem.length > 14 ? `${stem.slice(0, 14)}…` : stem;
}
