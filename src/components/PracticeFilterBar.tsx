import { useId } from 'react';
import type { PracticeFilter } from '../app/practiceFilter';
import type { SubjectGroupsData } from '../app/subjectGroups';
import { CrossIcon } from './Icons';
import { StarPicker } from './StarPicker';
import { SubjectPicker } from './SubjectPicker';
import styles from './PracticeFilterBar.module.css';

interface Props {
  filter: PracticeFilter;
  /** 学科选择器的可选项，由 subjectOptionsOf 去重排序后传入；「全部学科」由 SubjectPicker 补在顶部 */
  subjects: readonly string[];
  /** 学科分组（store.subjectGroups）：只影响展示分组，不改变筛选语义 */
  groups: SubjectGroupsData;
  /** 当前筛选下的题数；0 且启用了筛选时提示「当前筛选下没有题」（禁用开始按钮在调用方） */
  matchedCount: number;
  onChange: (next: PracticeFilter) => void;
}

/** 是否有任一筛选生效：只有这时才显示命中数/空池提示 */
export function isFilterActive(filter: PracticeFilter): boolean {
  return filter.onlyWrong || filter.subjects.length > 0 || filter.minStars !== null;
}

/**
 * 紧凑筛选行：开始练习前决定「这一轮从哪些题里抽」，只是一行控件，不抢列表的视觉重心。
 * 受控组件：筛选条件由页面持有，切换筛选不会触发任何写库。
 * 学科 / 星数用自定义 listbox 选择器（弹层 portal 到 body，手机端变底部抽屉），不用原生 select。
 */
export function PracticeFilterBar({ filter, subjects, groups, matchedCount, onChange }: Props) {
  const active = isFilterActive(filter);
  const subjectLabelId = useId();
  const starLabelId = useId();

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

      <div className={styles.field}>
        <span className={styles.label} id={subjectLabelId}>
          学科
        </span>
        <SubjectPicker
          value={filter.subjects}
          subjects={subjects}
          groups={groups}
          onChange={(nextSubjects) => onChange({ ...filter, subjects: nextSubjects })}
          labelledBy={subjectLabelId}
          className={styles.control}
        />
      </div>

      <div className={styles.field}>
        <span className={styles.label} id={starLabelId}>
          星数
        </span>
        <StarPicker
          value={filter.minStars}
          onChange={(minStars) => onChange({ ...filter, minStars })}
          labelledBy={starLabelId}
          className={styles.control}
        />
      </div>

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
          onClick={() => onChange({ onlyWrong: false, subjects: [], minStars: null })}
          aria-label="重置筛选"
        >
          <CrossIcon size={12} />
          重置
        </button>
      ) : null}
    </div>
  );
}
