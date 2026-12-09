import type { PracticeFilter } from '../app/practiceFilter';
import { CrossIcon } from './Icons';
import styles from './PracticeFilterBar.module.css';

interface Props {
  filter: PracticeFilter;
  /** 学科下拉的可选项，由 subjectOptionsOf 去重排序后传入；首项「全部学科」在本组件补 */
  subjects: readonly string[];
  /** 当前筛选下的题数；0 且启用了筛选时提示「当前筛选下没有题」（禁用开始按钮在调用方） */
  matchedCount: number;
  onChange: (next: PracticeFilter) => void;
}

/** 星数门槛只有四档：不限 / ≥1 / ≥3 / ≥5。value 是字符串，'' 表示不限。 */
const STAR_OPTIONS = [
  { value: '', label: '不限' },
  { value: '1', label: '≥1 星' },
  { value: '3', label: '≥3 星' },
  { value: '5', label: '≥5 星' },
] as const;

/** 是否有任一筛选生效：只有这时才显示命中数/空池提示 */
export function isFilterActive(filter: PracticeFilter): boolean {
  return filter.onlyWrong || filter.subject !== null || filter.minStars !== null;
}

function minStarsOf(value: string): number | null {
  if (value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

/**
 * 紧凑筛选行：开始练习前决定「这一轮从哪些题里抽」，只是一行控件，不抢列表的视觉重心。
 * 受控组件：筛选条件由页面持有，切换筛选不会触发任何写库。
 */
export function PracticeFilterBar({ filter, subjects, matchedCount, onChange }: Props) {
  const active = isFilterActive(filter);
  return (
    <div className={`glass ${styles.bar}`} role="group" aria-label="出题筛选">
      <span className={styles.caption} aria-hidden="true">
        筛选
      </span>

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={filter.onlyWrong}
          onChange={(event) => onChange({ ...filter, onlyWrong: event.target.checked })}
        />
        只看错题
      </label>

      <label className={styles.field}>
        <span className={styles.label}>学科</span>
        <select
          className={`input ${styles.select}`}
          value={filter.subject ?? ''}
          onChange={(event) =>
            onChange({ ...filter, subject: event.target.value === '' ? null : event.target.value })
          }
        >
          <option value="">全部学科</option>
          {subjects.map((subject) => (
            <option key={subject} value={subject}>
              {subject}
            </option>
          ))}
        </select>
      </label>

      <label className={styles.field}>
        <span className={styles.label}>星数</span>
        <select
          className={`input ${styles.select}`}
          value={filter.minStars === null ? '' : String(filter.minStars)}
          onChange={(event) => onChange({ ...filter, minStars: minStarsOf(event.target.value) })}
        >
          {STAR_OPTIONS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>

      {active ? (
        <span
          className={styles.hit}
          role="status"
          data-empty={matchedCount === 0 ? 'true' : 'false'}
        >
          {matchedCount === 0 ? '当前筛选下没有题' : `命中 ${matchedCount} 题`}
        </span>
      ) : null}

      {active ? (
        <button
          type="button"
          className={styles.reset}
          onClick={() => onChange({ onlyWrong: false, subject: null, minStars: null })}
          aria-label="重置筛选"
        >
          <CrossIcon size={12} />
          重置
        </button>
      ) : null}
    </div>
  );
}
