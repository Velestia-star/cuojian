import { createStore } from 'zustand/vanilla';
import { gradeBlank, gradeChoice } from '../core/grade';
import type { Rng } from '../core/rng';
import { DEFAULT_QUEUE, reinsert } from '../core/scheduler';
import { starsOf } from '../core/stars';
import { shuffleOptions } from '../core/shuffle';
import type { BackupCounts, BackupPayload } from '../db/backupTypes';
import { SETTING_KEYS, type Repository } from '../db/repository';
import type { TransferPackage } from '../db/transferTypes';
import {
  buildTransferPackage,
  serializeTransferPackage,
  type SerializedTransfer,
} from '../features/transfer/transferPackage';
import {
  ImportAppliedError,
  csvFilename,
  serializeBackup,
  toCsv,
} from '../features/backup/backup';
import { backupReminder } from '../features/backup/reminder';
import {
  applyArchive,
  applyCorrect,
  applyKeep,
  applyWrong,
  currentQuestionId,
  endRoundByUser,
  isRoundOver,
  resumeChoiceAsKeep,
  startRound,
} from '../features/practice/engine';
import type { NewQuestionInput, QuestionBundle, RoundState } from '../types';
import {
  DEFAULT_PRACTICE_FILTER,
  filterPool,
  subjectOptionsOf,
  type PracticeFilter,
} from './practiceFilter';
import {
  addSubjectGroup as addSubjectGroupPure,
  deleteSubjectGroup as deleteSubjectGroupPure,
  emptySubjectGroups,
  groupSubjectsByPrefix as groupSubjectsByPrefixPure,
  parseSubjectGroups,
  renameSubjectGroup as renameSubjectGroupPure,
  serializeSubjectGroups,
  setSubjectGroup as setSubjectGroupPure,
  type SubjectGroupsData,
} from './subjectGroups';

/** R10 判定规则版本：规则一改就 +1，历史 attempt 不会被追溯推翻。 */
const GRADER_VERSION = 1;
/** R15：划去后 5 秒内可撤销 */
export const UNDO_WINDOW_MS = 5000;

export interface AppDeps {
  repo: Repository;
  rng: Rng;
  now: () => number;
  newId: () => string;
}

export interface AnswerFeedback {
  isCorrect: boolean;
  /** 正确答案怎么念（选择题用渲染后的字母，绝不写死 A/B） */
  correctText: string;
  userText: string;
}

export interface AppState {
  ready: boolean;
  bootError: string | null;
  questions: QuestionBundle[];
  round: RoundState | null;
  sessionFinished: boolean;
  viewQuestionId: string | null;
  /** 每次进入作答态 +1：同一道题再次出现时用它重挂作答组件 */
  viewNonce: number;
  /** R3：本次作答的选项渲染顺序（option id），只在进入作答态时算一次 */
  renderedOptionIds: string[];
  pickedOptionIds: string[];
  blankInputs: string[];
  /** 当前题正在计时的起点；null = 未在计时（暂停 / 已作答） */
  timerStartedAt: number | null;
  feedback: AnswerFeedback | null;
  undo: { questionId: string; expiresAt: number } | null;
  busy: boolean;
  /** 上次备份时间（毫秒）；null = 从没导出过 */
  lastBackupAt: number | null;
  /** 是否该提醒备份：由 backupReminder 算好，组件只读结果，不读时钟 */
  backupDue: boolean;
  backupDays: number | null;
  /** 学科分组（父级分类）：只给筛选器展示用，不改 question.subject，也不参与调度/判重 */
  subjectGroups: SubjectGroupsData;

  init: () => Promise<void>;
  reloadQuestions: () => Promise<void>;
  /** 开新一轮；不传 filter 即默认全池。空池返回 false，且不建 session、不写队列。 */
  startPractice: (filter?: PracticeFilter) => Promise<boolean>;
  answerChoice: (pickedIds: readonly string[]) => Promise<void>;
  answerBlank: (values: readonly string[]) => Promise<void>;
  nextQuestion: () => void;
  /** D49：切后台 / 离开作答页时暂停并累计本轮有效用时 */
  pauseQuestionTimer: () => Promise<void>;
  /** D49：回到作答页且可见时继续累计 */
  resumeQuestionTimer: () => void;
  chooseKeep: () => Promise<void>;
  chooseArchive: () => Promise<void>;
  undoArchive: () => Promise<void>;
  clearUndo: () => void;
  finishRound: () => Promise<void>;
  createQuestion: (input: NewQuestionInput) => Promise<string>;
  archiveQuestion: (questionId: string) => Promise<void>;
  restoreQuestion: (questionId: string) => Promise<void>;

  /**
   * P0-A：导出全库 JSON。
   * 只产出数据，不写 lastBackupAt——「备份成功」要等浏览器把文件真的下载下去，
   * 由调用方在 downloadText 返回后调 markBackupDone，下载/刷新失败都不会被记成已备份。
   */
  exportBackup: () => Promise<{
    filename: string;
    json: string;
    counts: BackupCounts;
    exportedAt: number;
  }>;
  /** P0-B：下载确实成功后，才把「上次备份时间」落库并更新提醒状态 */
  markBackupDone: (at: number) => Promise<void>;
  /** P0-A：导出题目级 CSV（只读，不可导入） */
  exportCsv: () => Promise<{ filename: string; csv: string }>;
  /** P0-A：整库恢复；调用方负责「先确认、先自动备份」 */
  importBackup: (payload: BackupPayload) => Promise<void>;

  /** 互传：题库里勾选的题目 id（只影响导出，不影响练习与题库） */
  selectedQuestionIds: string[];
  toggleQuestionSelected: (questionId: string) => void;
  selectAllQuestions: () => void;
  clearQuestionSelection: () => void;
  /** 导出勾选题为互传包；只产出数据，下载由调用方负责 */
  exportSelectedTransfer: () => Promise<SerializedTransfer>;
  /** 接收互传包：按题目 id 去重合并，返回新增 / 跳过数 */
  importTransferPackage: (
    pkg: TransferPackage,
  ) => Promise<{ added: number; skipped: number }>;

  /** 以下 5 个动作只写 setting.subjectGroups：先写库成功再 set，写库失败不改内存 */
  createSubjectGroup: (name: string) => Promise<void>;
  renameSubjectGroup: (groupId: string, name: string) => Promise<void>;
  deleteSubjectGroup: (groupId: string) => Promise<void>;
  assignSubjectToGroup: (subject: string, groupId: string | null) => Promise<void>;
  groupSubjectsByPrefix: () => Promise<{ addedGroups: number; assignedSubjects: number }>;
}

/** loadAll 的产出：读库结果 + 自愈后的队列 + 备份提醒状态，全部来自一次一致的读取。 */
export interface LoadedAppData {
  questions: QuestionBundle[];
  round: RoundState | null;
  sessionFinished: boolean;
  backupStatus: Pick<AppState, 'lastBackupAt' | 'backupDue' | 'backupDays'>;
  subjectGroups: SubjectGroupsData;
}

export type AppStore = ReturnType<typeof createAppStore>;

export function createAppStore(deps: AppDeps) {
  return createStore<AppState>()((set, get) => {
    const findBundle = (id: string): QuestionBundle | undefined =>
      get().questions.find((b) => b.question.id === id);

    /** 当前题有效作答时间 = 已累计 + 当前前台计时段；不计暂停 / 反馈停留时间。 */
    const activeDurationMs = (at: number): number => {
      const state = get();
      const timingBase =
        state.round?.timing && state.round.timing.questionId === state.viewQuestionId
          ? state.round.timing.elapsedMs
          : 0;
      const running = state.timerStartedAt === null ? 0 : Math.max(0, at - state.timerStartedAt);
      return Math.max(0, timingBase + running);
    };

    const commitRound = async (next: RoundState): Promise<void> => {
      set({ round: next });
      await deps.repo.saveRound(next);
      if (next.finishedAt !== null && !get().sessionFinished) {
        await deps.repo.finishSession(
          next.sessionId,
          next.finishedAt,
          next.served,
          next.correct,
        );
        set({ sessionFinished: true });
      }
    };

    const showQuestion = (questionId: string): void => {
      const bundle = findBundle(questionId);
      if (!bundle) {
        set({ viewQuestionId: null, renderedOptionIds: [], feedback: null, timerStartedAt: null });
        return;
      }
      const rendered = shuffleOptions(
        bundle.options.filter((o) => o.deletedAt === null),
        bundle.question.shuffleLocked,
        deps.rng,
      ).map((o) => o.id);
      const round = get().round;
      const existingElapsed =
        round?.timing && round.timing.questionId === questionId ? round.timing.elapsedMs : 0;
      const nextRound =
        round && !isRoundOver(round)
          ? { ...round, timing: { questionId, elapsedMs: existingElapsed } }
          : round;
      set({
        ...(nextRound ? { round: nextRound } : {}),
        viewQuestionId: questionId,
        viewNonce: get().viewNonce + 1,
        renderedOptionIds: rendered,
        pickedOptionIds: [],
        blankInputs: blankCountOf(bundle).map(() => ''),
        timerStartedAt: deps.now(),
        feedback: null,
      });
    };

    const recordAttempt = async (
      bundle: QuestionBundle,
      sessionId: string,
      isCorrect: boolean,
      userAnswer: string,
      durationMs: number,
      at: number,
    ): Promise<void> => {
      await deps.repo.appendAttempt(
        {
          questionId: bundle.question.id,
          sessionId,
          isCorrect,
          userAnswer,
          durationMs: Math.max(0, durationMs),
          graderVersion: GRADER_VERSION,
        },
        at,
      );
    };

    const advanceView = (round: RoundState): void => {
      if (isRoundOver(round)) {
        set({ viewQuestionId: null, renderedOptionIds: [], feedback: null, timerStartedAt: null });
        return;
      }
      const id = currentQuestionId(round);
      if (id === null) {
        set({ viewQuestionId: null, renderedOptionIds: [], feedback: null, timerStartedAt: null });
        return;
      }
      showQuestion(id);
    };

    /**
     * 读库 + 队列自愈 + pendingChoice 恢复。刻意不在这里吞异常：
     * init 要把失败原因写进 bootError，importBackup 要区分「数据已替换、界面没刷新」；
     * 如果 catch 埋进来，两个调用方都只能靠状态猜到底哪一步坏了。
     */
    const loadAll = async (): Promise<LoadedAppData> => {
      const questions = await deps.repo.listBundles();
      const restored = await deps.repo.loadRound();
      const backupStatus = backupStatusOf(
        deps.now(),
        await deps.repo.getSetting(SETTING_KEYS.lastBackupAt),
      );
      // 旧备份 / 首次启动没有这个 key：getSetting 返回 null，解析成空分组，不报错
      const subjectGroups = parseSubjectGroups(
        await deps.repo.getSetting(SETTING_KEYS.subjectGroups),
      );
      if (!restored) {
        return {
          questions,
          round: null,
          sessionFinished: false,
          backupStatus,
          subjectGroups,
        };
      }
      // 自愈：已划去/已不存在的题不该留在队列里
      const alive = new Set(
        questions.filter((b) => b.question.archivedAt === null).map((b) => b.question.id),
      );
      const pruned: RoundState = {
        ...restored,
        pending: restored.pending.filter((id) => alive.has(id)),
        pendingChoice:
          restored.pendingChoice && alive.has(restored.pendingChoice.questionId)
            ? restored.pendingChoice
            : null,
      };
      // R15：没选就退出/被杀的，恢复时按「保留」落库
      const mastery: Record<string, number> = {};
      for (const [id, points] of Object.entries(pruned.mastery)) {
        const relevant =
          alive.has(id) && (pruned.pending.includes(id) || pruned.pendingChoice?.questionId === id);
        if (relevant && Number.isFinite(points) && points > 0) mastery[id] = Math.floor(points);
      }
      const choiceBundle = pruned.pendingChoice
        ? questions.find((b) => b.question.id === pruned.pendingChoice?.questionId)
        : undefined;
      const resolved = resumeChoiceAsKeep(
        { ...pruned, mastery },
        deps.rng,
        deps.now(),
        choiceBundle?.card.wrongCount ?? 0,
        choiceBundle?.card.stars ?? 0,
      );
      const pendingHead = resolved.pending[0];
      const timing =
        resolved.finishedAt === null &&
        !resolved.pendingChoice &&
        pendingHead &&
        resolved.timing &&
        resolved.timing.questionId === pendingHead
          ? resolved.timing
          : null;
      const finished: RoundState =
        resolved.pending.length === 0
          ? { ...resolved, finishedAt: deps.now(), timing: null }
          : { ...resolved, timing };
      return {
        questions,
        round: finished,
        sessionFinished: finished.finishedAt !== null,
        backupStatus,
        subjectGroups,
      };
    };

    /** 分组变更只写 setting.subjectGroups：顺序必须是先写库成功，再更新内存。 */
    const commitSubjectGroups = async (next: SubjectGroupsData): Promise<void> => {
      await deps.repo.putSetting(
        SETTING_KEYS.subjectGroups,
        serializeSubjectGroups(next),
      );
      set({ subjectGroups: next });
    };

    /**
     * 把一次加载结果落到界面。saveRound / advanceView 的顺序与原先 init 里的副作用一致，
     * 抽出来是为了让 init 与 importBackup 共用同一条刷新路径，不出现两套。
     */
    const applyLoaded = async (loaded: LoadedAppData): Promise<void> => {
      set({
        questions: loaded.questions,
        round: loaded.round,
        sessionFinished: loaded.sessionFinished,
        ...loaded.backupStatus,
        subjectGroups: loaded.subjectGroups,
        ready: true,
        bootError: null,
        timerStartedAt: null,
      });
      if (loaded.round) {
        await deps.repo.saveRound(loaded.round);
        if (!loaded.sessionFinished) advanceView(loaded.round);
      }
    };

    return {
      ready: false,
      bootError: null,
      questions: [],
      round: null,
      sessionFinished: false,
      viewQuestionId: null,
      viewNonce: 0,
      renderedOptionIds: [],
      pickedOptionIds: [],
      blankInputs: [],
      timerStartedAt: null,
      feedback: null,
      undo: null,
      busy: false,
      lastBackupAt: null,
      backupDue: false,
      backupDays: null,
      subjectGroups: emptySubjectGroups(),
      selectedQuestionIds: [],

      async init() {
        try {
          await applyLoaded(await loadAll());
        } catch (error) {
          // 启动失败也必须 ready：否则界面永远停在加载页，用户看不到 bootError
          set({ ready: true, bootError: messageOf(error) });
        }
      },

      async reloadQuestions() {
        const questions = await deps.repo.listBundles();
        set({ questions });
      },

      async startPractice(filter) {
        const pool = filterPool(get().questions, filter ?? DEFAULT_PRACTICE_FILTER).map(
          (b) => b.question.id,
        );
        // 先判空再 createSession：空池不该留下一条「开过但没人做」的 session 记录，
        // 也不该把空队列写进库（否则下次启动会恢复出一个空轮次）
        if (pool.length === 0) return false;
        const at = deps.now();
        const sessionId = deps.newId();
        await deps.repo.createSession(sessionId, at);
        const round = startRound(pool, deps.rng, at, sessionId);
        set({ sessionFinished: false, undo: null, feedback: null, busy: true });
        await commitRound(round);
        set({ busy: false });
        advanceView(round);
        return true;
      },

      async answerChoice(pickedIds) {
        const { round, viewQuestionId, feedback } = get();
        if (!round || !viewQuestionId || feedback || pickedIds.length === 0) return;
        const bundle = findBundle(viewQuestionId);
        if (!bundle) return;
        const correctIds = bundle.options
          .filter((o) => o.isCorrect && o.deletedAt === null)
          .map((o) => o.id);
        const isCorrect = gradeChoice(correctIds, pickedIds);
        const at = deps.now();
        const durationMs = activeDurationMs(at);
        await recordAttempt(
          bundle,
          round.sessionId,
          isCorrect,
          JSON.stringify([...pickedIds]),
          durationMs,
          at,
        );
        const rendered = get().renderedOptionIds;
        const correctText = correctIds
          .slice()
          .sort((a, b) => rendered.indexOf(a) - rendered.indexOf(b))
          .map((id) => {
            const letter = letterOf(rendered.indexOf(id));
            const text = bundle.options.find((o) => o.id === id)?.text ?? '';
            return `${letter}. ${text}`;
          })
          .join('；');
        const userText = [...pickedIds]
          .sort((a, b) => rendered.indexOf(a) - rendered.indexOf(b))
          .map((id) => letterOf(rendered.indexOf(id)))
          .join('、');
        set({
          pickedOptionIds: [...pickedIds],
          feedback: { isCorrect, correctText, userText },
          timerStartedAt: null,
        });
        const next = isCorrect
          ? applyCorrect(round, at, {
              wrongCount: bundle.card.wrongCount,
              kind: bundle.question.kind,
              multi: bundle.question.multi,
              durationMs,
            })
          : applyWrong(round, deps.rng, at, starsOf(bundle.card.wrongCount + 1));
        await commitRound(next);
        await get().reloadQuestions();
      },

      async answerBlank(values) {
        const { round, viewQuestionId, feedback } = get();
        if (!round || !viewQuestionId || feedback) return;
        const bundle = findBundle(viewQuestionId);
        if (!bundle) return;
        const groups = blanksByIndex(bundle);
        const isCorrect = groups.every((accepts, i) =>
          gradeBlank(
            accepts,
            values[i] ?? '',
            bundle.question.blankStrict,
            bundle.question.ignoreCase,
          ),
        );
        const at = deps.now();
        const durationMs = activeDurationMs(at);
        await recordAttempt(
          bundle,
          round.sessionId,
          isCorrect,
          JSON.stringify(values),
          durationMs,
          at,
        );
        const correctText = groups
          .map((accepts, i) => `(${i + 1}) ${accepts.join(' / ')}`)
          .join('；');
        set({
          blankInputs: [...values],
          feedback: {
            isCorrect,
            correctText,
            userText: values.map((v) => v.trim()).join('；'),
          },
          timerStartedAt: null,
        });
        const next = isCorrect
          ? applyCorrect(round, at, {
              wrongCount: bundle.card.wrongCount,
              kind: bundle.question.kind,
              multi: bundle.question.multi,
              durationMs,
            })
          : applyWrong(round, deps.rng, at, starsOf(bundle.card.wrongCount + 1));
        await commitRound(next);
        await get().reloadQuestions();
      },

      nextQuestion() {
        const { round } = get();
        if (!round) return;
        // 答对后等二选一：此时不能自己往下走
        if (round.pendingChoice) return;
        advanceView(round);
      },

      async pauseQuestionTimer() {
        const state = get();
        const { round, viewQuestionId, feedback, timerStartedAt } = state;
        if (!round || isRoundOver(round)) {
          if (timerStartedAt !== null) set({ timerStartedAt: null });
          return;
        }
        if (timerStartedAt === null) return;
        const at = deps.now();
        if (!viewQuestionId || feedback || round.pendingChoice) {
          set({ timerStartedAt: null });
          return;
        }
        const base =
          round.timing && round.timing.questionId === viewQuestionId ? round.timing.elapsedMs : 0;
        const elapsedMs = base + Math.max(0, at - timerStartedAt);
        const nextRound: RoundState = {
          ...round,
          timing: { questionId: viewQuestionId, elapsedMs },
        };
        set({ round: nextRound, timerStartedAt: null });
        await deps.repo.saveRound(nextRound);
      },

      resumeQuestionTimer() {
        const { round, viewQuestionId, feedback, timerStartedAt } = get();
        if (!round || isRoundOver(round) || !viewQuestionId || feedback || round.pendingChoice) {
          return;
        }
        if (timerStartedAt !== null) return;
        const timing =
          round.timing && round.timing.questionId === viewQuestionId
            ? round.timing
            : { questionId: viewQuestionId, elapsedMs: 0 };
        set({ round: { ...round, timing }, timerStartedAt: deps.now() });
      },

      async chooseKeep() {
        const round = get().round;
        if (!round?.pendingChoice) return;
        const bundle = findBundle(round.pendingChoice.questionId);
        const next = applyKeep(
          round,
          deps.rng,
          deps.now(),
          bundle?.card.wrongCount ?? 0,
          bundle?.card.stars ?? 0,
        );
        await commitRound(next);
        advanceView(next);
      },

      async chooseArchive() {
        const round = get().round;
        if (!round?.pendingChoice) return;
        const questionId = round.pendingChoice.questionId;
        const at = deps.now();
        const next = applyArchive(round, at);
        await deps.repo.archiveQuestion(questionId, at);
        await commitRound(next);
        set({ undo: { questionId, expiresAt: at + UNDO_WINDOW_MS } });
        advanceView(next);
        await get().reloadQuestions();
      },

      async undoArchive() {
        const undo = get().undo;
        if (!undo) return;
        const at = deps.now();
        // 过期后不再撤销，也不报错：按钮已经消失了
        if (at > undo.expiresAt) {
          set({ undo: null });
          return;
        }
        await deps.repo.restoreQuestion(undo.questionId, at);
        const round = get().round;
        if (round && !isRoundOver(round)) {
          const bundle = findBundle(undo.questionId);
          const pending = reinsert(
            round.pending,
            undo.questionId,
            deps.rng,
            DEFAULT_QUEUE,
            bundle?.card.stars ?? 0,
          );
          await commitRound({ ...round, pending });
        }
        set({ undo: null });
        await get().reloadQuestions();
      },

      clearUndo() {
        set({ undo: null });
      },

      async finishRound() {
        const round = get().round;
        if (!round) return;
        const next = endRoundByUser(round, deps.now());
        set({ timerStartedAt: null });
        await commitRound(next);
      },

      async createQuestion(input) {
        const bundle = await deps.repo.createQuestion(input, deps.now());
        await get().reloadQuestions();
        return bundle.question.id;
      },

      async archiveQuestion(questionId) {
        await deps.repo.archiveQuestion(questionId, deps.now());
        const round = get().round;
        // 在池外被划去的题，如果还挂在当前队列里，顺手摘掉，避免出一张已归档的题
        if (round && round.pending.includes(questionId)) {
          const pending = round.pending.filter((id) => id !== questionId);
          const next: RoundState =
            pending.length === 0 && !round.pendingChoice
              ? { ...round, pending, finishedAt: deps.now(), timing: null }
              : { ...round, pending };
          await commitRound(next);
          // 划掉的正好是屏幕上这道题，就顺势切到下一道，别让用户对着已归档的题作答
          if (get().viewQuestionId === questionId) advanceView(next);
        }
        await get().reloadQuestions();
      },

      async restoreQuestion(questionId) {
        await deps.repo.restoreQuestion(questionId, deps.now());
        await get().reloadQuestions();
      },

      toggleQuestionSelected(questionId) {
        set((prev) => ({
          selectedQuestionIds: prev.selectedQuestionIds.includes(questionId)
            ? prev.selectedQuestionIds.filter((id) => id !== questionId)
            : [...prev.selectedQuestionIds, questionId],
        }));
      },

      selectAllQuestions() {
        set({ selectedQuestionIds: get().questions.map((b) => b.question.id) });
      },

      clearQuestionSelection() {
        set({ selectedQuestionIds: [] });
      },

      async exportSelectedTransfer() {
        const selected = get().selectedQuestionIds;
        if (selected.length === 0) {
          throw new Error('先在题库里勾选要导出的题目');
        }
        const pkg = buildTransferPackage(get().questions, selected, deps.now());
        return serializeTransferPackage(pkg);
      },

      async importTransferPackage(pkg) {
        // 合并只新增、不覆盖：重复导入同一包时第二次的结果是「新增 0，跳过 N」
        const result = await deps.repo.mergeTransferQuestions(pkg, deps.now());
        set({ selectedQuestionIds: [] });
        await get().reloadQuestions();
        return result;
      },

      async exportBackup() {
        const at = deps.now();
        const tables = await deps.repo.dumpTables();
        // 只序列化、不落时间戳：dump/序列化抛错时不能让人以为「已经备份过了」，
        // 真正的「备份成功」发生在浏览器把文件写下去之后，由调用方 markBackupDone 记录。
        const { filename, json, counts } = serializeBackup(tables, at);
        return { filename, json, counts, exportedAt: at };
      },

      async markBackupDone(at) {
        // 先落库再改内存：写库失败时界面上的「最近备份」不能先跳过去
        await deps.repo.putSetting(SETTING_KEYS.lastBackupAt, String(at));
        set(backupStatusOf(deps.now(), String(at)));
      },

      async exportCsv() {
        // CSV 只读题库当前快照，不需要碰 Repository。
        // 为什么放在 store：文件名要用注入的 now，页面不许读时钟，只能由 store 出。
        const at = deps.now();
        return { filename: csvFilename(at), csv: toCsv(get().questions) };
      },

      async importBackup(payload) {
        // replaceTables 内部是单事务 clear→bulkPut：失败会整体回滚，原数据不变
        await deps.repo.replaceTables(payload.tables);
        // 走到这里数据已经是备份里的了：后面任何一步失败都不能再说「原数据未变」
        try {
          const at = deps.now();
          // 导入的数据就是这份备份文件里的，等价于「刚刚备份过」，保留 P0-A 的语义
          await deps.repo.putSetting(SETTING_KEYS.lastBackupAt, String(at));
          // 先清掉上一轮留在界面上的临时状态（撤销条指向的题可能已经不存在了）
          set({
            undo: null,
            feedback: null,
            viewQuestionId: null,
            renderedOptionIds: [],
            pickedOptionIds: [],
            blankInputs: [],
            selectedQuestionIds: [],
          });
          // 题库、队列、自愈、提醒状态统一复用启动时的加载逻辑，不另写一份
          await applyLoaded(await loadAll());
        } catch {
          // 文案固定：库里已经是备份数据了，带原始错误会让用户以为失败就是没导入
          throw new ImportAppliedError('数据已导入，但界面刷新失败，请手动刷新页面');
        }
      },

      async createSubjectGroup(name) {
        // 校验在纯函数里完成：空名/重名会在这里直接 throw，既不会要 id 也不会写库
        const next = addSubjectGroupPure(get().subjectGroups, name, deps.newId);
        await commitSubjectGroups(next);
      },

      async renameSubjectGroup(groupId, name) {
        const next = renameSubjectGroupPure(get().subjectGroups, groupId, name);
        await commitSubjectGroups(next);
      },

      async deleteSubjectGroup(groupId) {
        const next = deleteSubjectGroupPure(get().subjectGroups, groupId);
        await commitSubjectGroups(next);
      },

      async assignSubjectToGroup(subject, groupId) {
        const next = setSubjectGroupPure(get().subjectGroups, subject, groupId);
        await commitSubjectGroups(next);
      },

      async groupSubjectsByPrefix() {
        // 学科列表只取当前题库里仍在的 subject（归档题不贡献选项），按 · 前缀归入未分组学科
        const result = groupSubjectsByPrefixPure(
          get().subjectGroups,
          subjectOptionsOf(get().questions),
          deps.newId,
        );
        const summary = {
          addedGroups: result.addedGroups,
          assignedSubjects: result.assignedSubjects,
        };
        // 没有任何可归组学科：不写库、不 set，直接返回 0/0
        if (summary.addedGroups === 0 && summary.assignedSubjects === 0) return summary;
        await commitSubjectGroups(result.data);
        return summary;
      },
    };
  });
}

/** 字母是渲染产物（R2）：只按当前顺序算，任何地方都不持久化。 */
export function letterOf(index: number): string {
  if (index < 0) return '?';
  return String.fromCharCode(65 + index);
}

/** 空的数量按最大 blankIndex 推，不依赖「每空答案条数一致」。 */
export function blankCountOf(bundle: QuestionBundle): number[] {
  const groups = blanksByIndex(bundle);
  const count = groups.length === 0 ? 1 : groups.length;
  return Array.from({ length: count }, (_, i) => i);
}

export function blanksByIndex(bundle: QuestionBundle): string[][] {
  const groups: string[][] = [];
  for (const row of bundle.blanks) {
    const index = row.blankIndex;
    groups[index] = [...(groups[index] ?? []), row.text];
  }
  return groups.map((g) => g ?? []);
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** setting 里存的是字符串；脏数据（手改、旧版本）当作「从没备份过」处理，不能崩 */
function parseLastBackupAt(raw: string | null): number | null {
  if (raw === null || raw.trim() === '') return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

/**
 * 提醒口径只在这里算一次：组件拿到的就是结果（backupDue / backupDays），
 * 组件里一个 Date.now() 都不许有，否则同一次渲染会算出两个不同的「今天」。
 */
function backupStatusOf(
  now: number,
  raw: string | null,
): Pick<AppState, 'lastBackupAt' | 'backupDue' | 'backupDays'> {
  const lastBackupAt = parseLastBackupAt(raw);
  const reminder = backupReminder(now, lastBackupAt);
  return { lastBackupAt, backupDue: reminder.show, backupDays: reminder.days };
}
