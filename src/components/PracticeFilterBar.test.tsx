import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_PRACTICE_FILTER, type PracticeFilter } from '../app/practiceFilter';
import { emptySubjectGroups, type SubjectGroupsData } from '../app/subjectGroups';
import { PracticeFilterBar, isFilterActive } from './PracticeFilterBar';

interface HarnessProps {
  groups?: SubjectGroupsData;
  subjects?: readonly string[];
  initial?: PracticeFilter;
  matchedCount?: number;
  onChange?: (next: PracticeFilter) => void;
}

/** 受控外壳：真实模拟页面持有 filter 的方式，并把当前 filter 打到 output 里方便断言。 */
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

describe('PracticeFilterBar 选择器：语义与弹层', () => {
  it('学科触发器用 dialog 语义、星数仍是 listbox；原生 select 已移除；弹层 portal 到 body', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const subject = screen.getByRole('button', { name: /学科/ });
    const stars = screen.getByRole('combobox', { name: /星数/ });
    expect(subject.tagName).toBe('BUTTON');
    expect(subject).toHaveAttribute('type', 'button');
    expect(subject).toHaveAttribute('aria-haspopup', 'dialog');
    expect(subject).toHaveAttribute('aria-expanded', 'false');
    expect(subject).toHaveAttribute('aria-controls');
    expect(subject).toHaveAttribute('data-active', 'false');
    expect(subject).toHaveTextContent('全部学科');
    expect(stars).toHaveTextContent('不限');
    expect(stars).toHaveAttribute('aria-haspopup', 'listbox');
    expect(screen.getByText('筛选')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '只看错题' })).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();

    await user.click(subject);
    expect(subject).toHaveAttribute('aria-expanded', 'true');
    const dialog = screen.getByRole('dialog', { name: '选择学科' });
    expect(dialog.id).toBe(subject.getAttribute('aria-controls'));
    expect(document.body).toContainElement(dialog);
    expect(screen.getByRole('group', { name: '出题筛选' })).not.toContainElement(dialog);
    expect(screen.getByRole('searchbox', { name: '搜索学科' })).toHaveFocus();

    // 没有分类时顶部固定「全部学科」+ 小类平铺；全部学科默认 checked
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('button', { name: '完成' })).toBeInTheDocument();
  });

  it('点击触发器/完成/外部关闭；点面板内部不关闭；星数选择后自动关闭', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const subject = screen.getByRole('button', { name: /学科/ });

    await user.click(subject);
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.click(subject);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(subject);
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    await user.click(search);
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(subject).toHaveFocus();

    await user.click(subject);
    await user.click(document.body);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(subject);
    const dialog = screen.getByRole('dialog', { name: '选择学科' });
    // 遮罩与面板在同一 portal 容器内，位于面板之前
    const overlay = dialog.parentElement?.firstElementChild as HTMLElement;
    expect(overlay).not.toBe(dialog);
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
    await user.click(overlay);
    expect(screen.queryByRole('dialog')).toBeNull();

    await user.click(screen.getByRole('combobox', { name: /星数/ }));
    await user.click(within(screen.getByRole('listbox', { name: '星数' })).getByRole('option', { name: '≥3 星' }));
    expect(filterOf().minStars).toBe(3);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('桌面端定位：按触发器 rect 计算并在 scroll / resize 时重算', async () => {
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
    rectSpy.mockReturnValue(rectOf(1000, 700, 50));
    await user.click(trigger);
    const panel = screen.getByRole('dialog', { name: '选择学科' });
    const vw = window.innerWidth;
    expect(panel.style.left).toBe(`${Math.min(Math.max(8, 1000), vw - 8 - 240)}px`);
    expect(panel.style.width).toBe('240px');
    expect(panel.style.top).toBe('694px');
    expect(panel.style.transform).toBe('translateY(-100%)');

    rectSpy.mockReturnValue(rectOf(300, 200, 120));
    fireEvent.scroll(window);
    expect(panel.style.left).toBe('300px');
    expect(panel.style.top).toBe('250px');
    expect(panel.style.width).toBe('240px');
    expect(panel.style.transform).toBe('');

    rectSpy.mockReturnValue(rectOf(40, 100, 360));
    fireEvent.resize(window);
    expect(panel.style.left).toBe('40px');
    expect(panel.style.width).toBe('360px');
    rectSpy.mockRestore();
  });
});

describe('PracticeFilterBar 学科多选', () => {
  it('小类可以连续多选；弹层不关闭；触发器显示学科/已选 N 个；全部再点回来', async () => {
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
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(filterOf().subjects).toEqual(['物理']);
    expect(trigger).toHaveTextContent('物理');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(trigger).toHaveTextContent('已选 2 个学科');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'false');

    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    expect(filterOf().subjects).toEqual(['物理']);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 物理' }));
    expect(filterOf().subjects).toEqual([]);
    expect(trigger).toHaveTextContent('全部学科');
    expect(trigger).toHaveAttribute('data-active', 'false');
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '完成' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('大类勾选/取消/半选：点大类选中全部小类，再点取消整组；部分选中点一下补全', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness
        groups={groups}
        subjects={['数学', '高等数学', '英语', '物理']}
      />,
    );
    await openSubjectWith(user);
    const groupCheck = () => screen.getByRole('checkbox', { name: '勾选分类 数学类' });
    // 全部学科时大类默认全选；点击取消整组 → 剩下未分组的英语/物理
    expect(groupCheck()).toHaveAttribute('aria-checked', 'true');
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(groupCheck()).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('已选 2 个学科');

    // 单独勾选数学 → 大类半选
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(groupCheck()).toHaveAttribute('aria-checked', 'mixed');
    // 半选点大类 → 补齐全选（覆盖全部 4 个有效学科 → 归一为全部学科）
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual([]);
    expect(groupCheck()).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('全部学科');

    // 全部学科状态下取消单个大类 → 显式勾选其余学科
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    // 勾回数学后大类半选，再点大类补齐全选
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(groupCheck()).toHaveAttribute('aria-checked', 'mixed');
    await user.click(groupCheck());
    expect(filterOf().subjects).toEqual([]);
  });

  it('全部学科状态下取消单个小类 = 其余全部有效学科；点「全部学科」一键恢复全部', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(next: PracticeFilter) => void>();
    render(<Harness onChange={onChange} />);
    await openSubjectWith(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('已选 2 个学科');

    await user.click(screen.getByRole('checkbox', { name: '全部学科' }));
    expect(filterOf().subjects).toEqual([]);
    expect(onChange).toHaveBeenLastCalledWith({ onlyWrong: false, subjects: [], minStars: null });
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('全部学科');
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveAttribute('aria-checked', 'true');
  });

  it('搜索下勾选大类仍作用于完整分类；搜索分类名/学科名、空态与折叠状态', async () => {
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
        subjects={['数学', '高等数学', '英语', '物理', '化学']}
        initial={{ onlyWrong: false, subjects: ['化学'], minStars: null }}
      />,
    );
    await openSubjectWith(user);
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('button', { name: /空分类/ })).toBeNull();
    expect(screen.queryByRole('checkbox', { name: '勾选学科 不存在的学科' })).toBeNull();
    expect(screen.getByText('未分组')).toBeInTheDocument();
    expect(within(screen.getByRole('group', { name: '未分组' })).getByText('3')).toBeInTheDocument();

    // 折叠数学类：子项隐藏
    await user.click(screen.getByRole('button', { name: '折叠分类 数学类' }));
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toHaveAttribute('aria-expanded', 'false');

    // 搜索学科名「高等」→ 数学类只显示高等数学，但点大类仍选整组（数学 + 高等数学）
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    await user.type(search, '高等');
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    expect(screen.getByRole('checkbox', { name: '勾选学科 高等数学' })).toBeInTheDocument();
    expect(screen.queryByText('未分组')).toBeNull();
    await user.click(screen.getByRole('checkbox', { name: '勾选分类 数学类' }));
    expect(filterOf().subjects).toEqual(['化学', '数学', '高等数学']);

    // 清理后恢复完整列表与之前折叠状态（折叠中的数学类仍折叠）
    await user.clear(search);
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();

    // 搜索分类名显示整组
    await user.type(search, '数学类');
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toBeInTheDocument();

    // 无结果空态 + 全部学科仍在
    await user.clear(search);
    await user.type(search, '不存在的查询');
    expect(screen.getByText('没有匹配的学科')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toBeInTheDocument();
    await user.clear(search);
  });

  it('当前选中学科所属分类打开时自动展开，折叠后重新打开仍会自动展开', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g-math', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness
        groups={groups}
        subjects={['数学', '高等数学', '英语']}
        initial={{ onlyWrong: false, subjects: ['数学'], minStars: null }}
      />,
    );
    const trigger = screen.getByRole('button', { name: /学科/ });
    await user.click(trigger);
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('checkbox', { name: '勾选学科 高等数学' })).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('checkbox', { name: '勾选分类 数学类' })).toHaveAttribute('aria-checked', 'mixed');

    await user.click(screen.getByRole('button', { name: '折叠分类 数学类' }));
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    await user.keyboard('{Escape}');
    await user.click(trigger);
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('大类圆按钮与折叠互不影响：折叠状态下仍可取消/勾回整组，折叠状态保持', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(
      <Harness groups={groups} subjects={['数学', '高等数学', '英语', '物理']} />,
    );
    await openSubjectWith(user);
    await user.click(screen.getByRole('button', { name: '折叠分类 数学类' }));
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toHaveAttribute('aria-expanded', 'false');
    await clickCheckbox(user, '勾选分类 数学类');
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toBeInTheDocument();
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    // 再点一次补齐全选 → 覆盖全部有效学科归一为全部学科；折叠状态仍未改变
    await clickCheckbox(user, '勾选分类 数学类');
    expect(filterOf().subjects).toEqual([]);
    expect(screen.getByRole('checkbox', { name: '勾选分类 数学类' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('button', { name: '展开分类 数学类' })).toBeInTheDocument();
  });

  it('键盘：Enter 打开聚焦搜索框；Tab 到小类用 Space/Enter 切换；Esc 关闭并回焦', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: /学科/ });
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('searchbox', { name: '搜索学科' })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('checkbox', { name: '全部学科' })).toHaveFocus();
    await user.tab();
    const math = screen.getByRole('checkbox', { name: '勾选学科 数学' });
    expect(math).toHaveFocus();
    await user.keyboard(' ');
    expect(filterOf().subjects).toEqual(['物理', '英语']);
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.keyboard('{Enter}');
    expect(filterOf().subjects).toEqual([]);
    expect(screen.getByRole('checkbox', { name: '勾选学科 数学' })).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(trigger).toHaveFocus();

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('dialog', { name: '选择学科' })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(trigger).toHaveFocus();
  });

  it('搜索框 Space 照常输入，不触发勾选；无分类时平铺且不显示「未分组」', async () => {
    const user = userEvent.setup();
    render(
      <Harness
        subjects={['数 学', '数学', '英语']}
        initial={{ onlyWrong: false, subjects: ['数 学'], minStars: null }}
      />,
    );
    await openSubjectWith(user);
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    await user.keyboard(' ');
    expect(search).toHaveValue(' ');
    expect(filterOf().subjects).toEqual(['数 学']);
    expect(screen.queryByText('未分组')).toBeNull();
    await user.clear(search);
    await user.type(search, '数 学');
    expect(screen.getByRole('checkbox', { name: '勾选学科 数 学' })).toHaveAttribute('aria-checked', 'true');
    expect(screen.queryByRole('checkbox', { name: '勾选学科 数学' })).toBeNull();
    expect(filterOf().subjects).toEqual(['数 学']);
  });
});

async function clickCheckbox(user: ReturnType<typeof userEvent.setup>, name: string): Promise<void> {
  await user.click(screen.getByRole('checkbox', { name }));
}

describe('PracticeFilterBar 星数、重置与状态', () => {
  it('星数四档：不限 / ≥1 星 / ≥3 星 / ≥5 星 → null / 1 / 3 / 5，文案、勾选与强调态跟随', async () => {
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
      const listbox = screen.getByRole('listbox', { name: '星数' });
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
  });

  it('星数键盘：↑/↓/Home/End 移动活动项，Enter/Space 选择，Esc/Tab 关闭回焦', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: /星数/ });
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const listbox = screen.getByRole('listbox', { name: '星数' });
    expect(listbox).toHaveFocus();
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(filterOf().minStars).toBe(3);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    trigger.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('「重置」清空多选与星数/错题，不影响学科分组', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学', '高等数学'] }],
    };
    render(<Harness groups={groups} subjects={['数学', '高等数学', '英语']} />);
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    await openSubjectWith(user);
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 数学' }));
    await user.click(screen.getByRole('checkbox', { name: '勾选学科 英语' }));
    await user.click(screen.getByRole('button', { name: '完成' }));
    await user.click(screen.getByRole('combobox', { name: /星数/ }));
    await user.click(within(screen.getByRole('listbox', { name: '星数' })).getByRole('option', { name: '≥1 星' }));

    expect(filterOf()).toEqual({ onlyWrong: true, subjects: ['高等数学'], minStars: 1 });
    expect(screen.getByRole('status')).toHaveTextContent('命中 3 题');

    await user.click(screen.getByRole('button', { name: '重置筛选' }));
    expect(filterOf()).toEqual({ onlyWrong: false, subjects: [], minStars: null });
    expect(screen.getByRole('button', { name: /学科/ })).toHaveTextContent('全部学科');
    expect(screen.getByRole('button', { name: /学科/ })).toHaveAttribute('data-active', 'false');
    expect(screen.getByRole('combobox', { name: /星数/ })).toHaveTextContent('不限');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: '重置筛选' })).toBeNull();

    await openSubjectWith(user);
    expect(screen.getByRole('button', { name: '折叠分类 数学类' })).toBeInTheDocument();
  });

  it('空池提示与 isFilterActive', async () => {
    const user = userEvent.setup();
    expect(isFilterActive(DEFAULT_PRACTICE_FILTER)).toBe(false);
    expect(isFilterActive({ onlyWrong: true, subjects: [], minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subjects: ['数学'], minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subjects: [], minStars: 1 })).toBe(true);

    render(<Harness matchedCount={0} />);
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('当前筛选下没有题');
    expect(status).toHaveAttribute('data-empty', 'true');
  });
});
