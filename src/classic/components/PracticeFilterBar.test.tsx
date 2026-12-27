import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_PRACTICE_FILTER, type PracticeFilter } from '../../app/practiceFilter';
import { emptySubjectGroups, type SubjectGroupsData } from '../../app/subjectGroups';
import { isFilterActive, PracticeFilterBar } from './PracticeFilterBar';

interface HarnessProps {
  groups?: SubjectGroupsData;
  subjects?: readonly string[];
  initial?: PracticeFilter;
  matchedCount?: number;
  onChange?: (next: PracticeFilter) => void;
}

function Harness({
  groups = emptySubjectGroups(),
  subjects = ['数学', '英语', '物理'],
  initial = DEFAULT_PRACTICE_FILTER,
  matchedCount = 3,
  onChange,
}: HarnessProps) {
  const [filter, setFilter] = useState<PracticeFilter>(initial);
  return (
    <>
      <PracticeFilterBar
        filter={filter}
        subjects={subjects}
        groups={groups}
        matchedCount={matchedCount}
        onChange={(next) => {
          onChange?.(next);
          setFilter(next);
        }}
      />
      <div data-testid="filter">{JSON.stringify(filter)}</div>
    </>
  );
}

function filterOf(): PracticeFilter {
  return JSON.parse(screen.getByTestId('filter').textContent ?? '{}') as PracticeFilter;
}

async function openSubjectWith(user: ReturnType<typeof userEvent.setup>): Promise<HTMLElement> {
  await user.click(screen.getByRole('button', { name: /学科/ }));
  return screen.getByRole('dialog', { name: '选择学科' });
}

afterEach(cleanup);

describe('原生界面 PracticeFilterBar 多选与弹层', () => {
  it('学科触发器走 dialog 语义，星数仍是 listbox；无原生 select；弹层 portal 到 body', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const subject = screen.getByRole('button', { name: /学科/ });
    const stars = screen.getByRole('combobox', { name: /星数/ });
    expect(subject.tagName).toBe('BUTTON');
    expect(subject).toHaveAttribute('aria-haspopup', 'dialog');
    expect(subject).toHaveAttribute('aria-expanded', 'false');
    expect(subject).toHaveAttribute('aria-controls');
    expect(subject).toHaveTextContent('全部学科');
    expect(stars).toHaveAttribute('aria-haspopup', 'listbox');
    expect(document.querySelector('select')).toBeNull();

    await user.click(subject);
    expect(subject).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: '选择学科' });
    expect(dialog.id).toBe(subject.getAttribute('aria-controls'));
    expect(document.body).toContainElement(dialog);
    expect(screen.getByRole('group', { name: '出题筛选' })).not.toContainElement(dialog);
    expect(screen.getByRole('searchbox', { name: '搜索学科' })).toHaveFocus();
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
  });

  it('小类连续多选，弹层保持打开；触发器显示学科/已选 N 个；完成与外部/Esc 关闭', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(next: PracticeFilter) => void>();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole('button', { name: /学科/ });
    await openSubjectWith(user);

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subjects: ['数学', '物理'],
      minStars: null,
    });
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    expect(trigger).toHaveTextContent('已选 2 个学科');
    expect(trigger).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('checkbox', { name: '勾选学科 英语' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(filterOf().subjects).toEqual(['物理']);
    expect(trigger).toHaveTextContent('物理');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 物理' }));
    expect(filterOf().subjects).toEqual([]);
    expect(trigger).toHaveTextContent('全部学科');

    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();

    await user.click(trigger);
    await user.click(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();

    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('大类勾选/取消/半选；从全部取消大类得到剩余学科，半选点大类补齐全选归一', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness groups={groups} subjects={['数学', '高等数学', '英语', '物理']} />,
    );
    await openSubjectWith(user);
    const groupCheck = () => screen.getByRole('checkbox', { name: '勾选分类 数学类' });
    expect(groupCheck()).toHaveAttribute('aria-checked', 'true');
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(groupCheck()).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(groupCheck()).toHaveAttribute('aria-checked', 'mixed');
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual([]);
    expect(groupCheck()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'true');
  });

  it('全部学科状态下取消一个小类得到其余学科；点「全部学科」一键恢复', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await openSubjectWith(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('已选 2 个学科');
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'false');
    await user.click(screen.getByRole('checkbox', { name: '全部学科' }));
    expect(filterOf().subjects).toEqual([]);
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('全部学科');
  });

  it('分组折叠/搜索：搜索分类名显示整组、搜索学科名只显示命中项，勾大类仍选完整成员；空态', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [
        { id: 'g-math', name: '数学类', subjects: ['数学', '高等数学'] },
        { id: 'g-empty', name: '空分类', subjects: ['不存在的学科'] },
      ],
    };
    render(
      <Harness
        groups={groups}
        subjects={['数学', '高等数学', '英语', '化学']}
        initial={{ onlyWrong: false, subjects: ['化学'], minStars: null }}
      />,
    );
    await openSubjectWith(user);
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: /空分类/ })).toBeNull();
    expect(screen.getByText('未分组')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /折叠分类 未分组/ })).toBeNull();

    await user.click(screen.getByRole('checkbox', { name: '勾选分类 数学类' }));
    expect(filterOf().subjects).toEqual(['化学', '数学', '高等数学']);

    // 折叠分类后子项隐藏
    await user.click(screen.getByRole('button', { name: '折叠分类 数学类' }));
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toHaveAttribute('aria-expanded', 'false');

    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    await user.type(search, '高等');
    expect(screen.getByRole('checkbox', { name: '勾选学科 高等数学' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    expect(screen.queryByText('未分组')).toBeNull();

    await user.clear(search);
    await user.type(search, '数学类');
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toBeInTheDocument();

    await user.clear(search);
    await user.type(search, '不存在');
    expect(screen.getByText('没有匹配的学科')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toBeInTheDocument();
    await user.clear(search);
    // 清空搜索后回到完整列表（搜索中强制展开的分类在清空后恢复完整显示）
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toBeInTheDocument();
  });

  it('键盘：打开后聚焦搜索框，Tab 到复选框 Space 切换，Esc 关闭回焦', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: /学科/ });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('searchbox', { name: '搜索学科' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveFocus();
    await user.keyboard(' ');
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(filterOf().subjects).toEqual([]);
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('搜索框 Space 照常输入；折叠状态下点圆形大类按钮仍切换整组且不展开', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness groups={groups} subjects={['数学', '高等数学', '英语', '物理']} />,
    );
    await openSubjectWith(user);
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    expect(search).toHaveFocus();
    await user.keyboard(' ');
    expect(search).toHaveValue(' ');
    expect(filterOf().subjects).toEqual([]);
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.clear(search);

    await user.click(screen.getByRole('button', { name: '折叠分类 数学类' }));
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: '勾选分类 数学类' }));
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: '勾选分类 数学类' }));
    expect(filterOf().subjects).toEqual([]);
    expect(screen.getByRole('checkbox', { name: '勾选分类 数学类' })).toHaveAttribute('aria-checked', 'true');
  });

  it('桌面气泡定位：按触发器 rect 写入定位变量，scroll 时重算', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: /学科/ });
    const rectOf = (left: number, top: number, width: number, height = 44): DOMRect =>
      ({
        left,
        top,
        right: left + width,
        bottom: top + height,
        width,
        height,
        x: left,
        y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    const rectSpy = vi.spyOn(trigger, 'getBoundingClientRect');
    rectSpy.mockReturnValue(rectOf(300, 200, 120));
    await user.click(trigger);
    const panel = screen.getByRole('dialog', { name: '选择学科' });
    expect(panel.style.getPropertyValue('--picker-left')).toBe('300px');
    expect(panel.style.getPropertyValue('--picker-top')).toBe('250px');
    expect(panel.style.getPropertyValue('--picker-width')).toBe('240px');

    rectSpy.mockReturnValue(rectOf(40, 100, 360));
    fireEvent.scroll(window);
    expect(panel.style.getPropertyValue('--picker-left')).toBe('40px');
    expect(panel.style.getPropertyValue('--picker-top')).toBe('150px');
    expect(panel.style.getPropertyValue('--picker-width')).toBe('360px');

    rectSpy.mockReturnValue(rectOf(1000, 700, 50));
    fireEvent.resize(window);
    const vw = window.innerWidth;
    expect(panel.style.getPropertyValue('--picker-left')).toBe(`${vw - 8 - 240}px`);
    expect(parseFloat(panel.style.getPropertyValue('--picker-top'))).toBeLessThanOrEqual(900);
    rectSpy.mockRestore();
  });
});

describe('原生界面 PracticeFilterBar 星数、重置与状态', () => {
  it('星数四档 → null / 1 / 3 / 5；选择后关闭；键盘可选', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const cases: { label: string; value: number | null }[] = [
      { label: '≥1 星', value: 1 },
      { label: '≥3 星', value: 3 },
      { label: '≥5 星', value: 5 },
      { label: '不限', value: null },
    ];
    for (const item of cases) {
      const trigger = screen.getByRole('combobox', { name: /星数/ });
      await user.click(trigger);
      const listbox = screen.getByRole('listbox', { name: /星数/ });
      expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
        '不限',
        '≥1 星',
        '≥3 星',
        '≥5 星',
      ]);
      await user.click(within(listbox).getByRole('option', { name: item.label }));
      expect(filterOf().minStars).toBe(item.value);
      expect(trigger).toHaveTextContent(item.label);
      expect(trigger).toHaveAttribute('data-active', item.value === null ? 'false' : 'true');
      expect(screen.queryByRole('listbox')).toBeNull();
    }

    const trigger = screen.getByRole('combobox', { name: /星数/ });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const listbox = screen.getByRole('listbox', { name: /星数/ });
    expect(listbox).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(filterOf().minStars).toBe(3);
    expect(trigger).toHaveFocus();
  });

  it('多选/星数/错题组合状态、空池提示与 isFilterActive', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness
        groups={groups}
        subjects={['数学', '高等数学', '英语']}
        matchedCount={0}
      />,
    );
    expect(isFilterActive(DEFAULT_PRACTICE_FILTER)).toBe(false);
    expect(isFilterActive({ onlyWrong: true, subjects: [], minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subjects: ['数学'], minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subjects: [], minStars: 1 })).toBe(true);

    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    expect(screen.getByRole('status')).toHaveTextContent('当前筛选下没有题');
    await openSubjectWith(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    await user.click(screen.getByRole('button', { name: '完成' }));
    await user.click(screen.getByRole('combobox', { name: /星数/ }));
    await user.click(within(screen.getByRole('listbox', { name: /星数/ })).getByRole('option', { name: '≥1 星' }));
    expect(filterOf()).toEqual({ onlyWrong: true, subjects: ['英语', '高等数学'], minStars: 1 });

    expect(screen.getByRole('checkbox', { name: '只看错题' })).toBeChecked();
    expect(screen.getByRole('button', { name: /学科/ })).toHaveAttribute('data-active', 'true');
    expect(screen.getByRole('combobox', { name: /星数/ })).toHaveTextContent('≥1 星');
    expect(screen.queryByRole('button', { name: '重置筛选' })).toBeNull();
  });
});
