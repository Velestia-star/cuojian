import { useId } from 'react';
import type { PracticeFilter } from '../../app/practiceFilter';
import type { SubjectGroupsData } from '../../app/subjectGroups';
import { StarPicker } from './StarPicker';
import { SubjectPicker } from './SubjectPicker';
import styles from './PracticeFilterBar.module.css';

interface Props {
  filter: PracticeFilter;
  /** 学科选择器的可选项，由 subjectOptionsOf 去重排序后传入；「全部学科」在 SubjectPicker 内补 */
  subjects: readonly string[];
  /** 学科分组（父级分类）：只影响选择器的展示分组，不改变筛选语义 */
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
 * 学科 / 星数用自定义选择器（按钮 + portal 弹层 + listbox 语义），不再是原生 select。
 */
export function PracticeFilterBar({ filter, subjects, groups, matchedCount, onChange }: Props) {
  const active = isFilterActive(filter);
  const subjectLabelId = useId();
  const starLabelId = useId();
  return (
    <div className={styles.bar} role="group" aria-label="出题筛选">
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={filter.onlyWrong}
          onChange={(event) => onChange({ ...filter, onlyWrong: event.target.checked })}
        />
        只看错题
      </label>

      <div className={styles.field}>
        <span id={subjectLabelId} className={styles.label}>
          学科
        </span>
        <SubjectPicker
          labelId={subjectLabelId}
          value={filter.subjects}
          groups={groups}
          subjects={subjects}
          onChange={(nextSubjects) => onChange({ ...filter, subjects: nextSubjects })}
        />
      </div>

      <div className={styles.field}>
        <span id={starLabelId} className={styles.label}>
          星数
        </span>
        <StarPicker
          labelId={starLabelId}
          value={filter.minStars}
          onChange={(minStars) => onChange({ ...filter, minStars })}
        />
      </div>

      {active ? (
        <span className={styles.hit} role="status">
          {matchedCount === 0 ? '当前筛选下没有题' : `命中 ${matchedCount} 题`}
        </span>
      ) : null}
    </div>
  );
}
