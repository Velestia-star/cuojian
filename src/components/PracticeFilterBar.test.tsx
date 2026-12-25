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

function activeOptionText(search: HTMLElement): string | null {
  const id = search.getAttribute('aria-activedescendant');
  return id === null ? null : (document.getElementById(id)?.textContent ?? null);
}

afterEach(cleanup);

describe('PracticeFilterBar 自定义选择器：语义与弹层', () => {
  it('触发器是带 combobox 语义的 button，原生 select 已移除；弹层 portal 到 body 且 aria-controls 指向 listbox', async () => {
    const user = userEvent.setup();
    render(<Harness />);

    const subject = screen.getByRole('combobox', { name: /学科/ });
    const stars = screen.getByRole('combobox', { name: /星数/ });
    for (const trigger of [subject, stars]) {
      expect(trigger.tagName).toBe('BUTTON');
      expect(trigger).toHaveAttribute('type', 'button');
      expect(trigger).toHaveAttribute('aria-haspopup', 'listbox');
      expect(trigger).toHaveAttribute('aria-expanded', 'false');
      expect(trigger).toHaveAttribute('aria-controls');
      expect(trigger).toHaveAttribute('data-active', 'false');
    }
    expect(subject).toHaveTextContent('全部学科');
    expect(stars).toHaveTextContent('不限');
    expect(screen.getByText('筛选')).toBeInTheDocument();
    expect(screen.getByText('学科')).toBeInTheDocument();
    expect(screen.getByText('星数')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '只看错题' })).toBeInTheDocument();
    expect(document.querySelector('select')).toBeNull();

    await user.click(subject);
    expect(subject).toHaveAttribute('aria-expanded', 'true');
    expect(stars).toHaveAttribute('aria-expanded', 'false');
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(listbox.id).toBe(subject.getAttribute('aria-controls'));
    expect(document.body).toContainElement(listbox);
    expect(screen.getByRole('group', { name: '出题筛选' })).not.toContainElement(listbox);
    expect(screen.getByRole('searchbox', { name: '搜索学科' })).toHaveFocus();
    // 搜索框 role 不是 combobox，不会和触发器抢 /学科/ 的名称
    expect(screen.getAllByRole('combobox', { name: /学科/ })).toHaveLength(1);
  });

  it('触发器上 Enter / Space / ArrowDown / ArrowUp 都能打开选择器', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const subject = screen.getByRole('combobox', { name: /学科/ });

    for (const key of ['{Enter}', ' ', '{ArrowDown}', '{ArrowUp}']) {
      subject.focus();
      await user.keyboard(key);
      expect(subject).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
      await user.keyboard('{Escape}');
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(subject).toHaveFocus();
    }
  });

  it('点击遮罩或点击选择器/触发器之外关闭；点击触发器切换', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const subject = screen.getByRole('combobox', { name: /学科/ });

    await user.click(subject);
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.queryByRole('listbox')).toBeNull();

    // 三角色之外：点 document.body
    await user.click(subject);
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();

    // 点击面板内部（搜索框）不关闭
    await user.click(subject);
    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    await user.click(search);
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();

    // 遮罩在面板的同一 portal 容器里、位于面板之前；点击它关闭
    const panel = screen.getByRole('listbox', { name: /学科/ }).parentElement as HTMLElement;
    const overlay = panel.parentElement?.firstElementChild as HTMLElement;
    expect(overlay).not.toBe(panel);
    expect(overlay).toHaveAttribute('aria-hidden', 'true');
    await user.click(overlay);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('桌面端定位：按触发器 rect 计算 left/top/width/minWidth/maxHeight，夹在视口内，并在 scroll / resize 时重算', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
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

    // 触发器靠近右下角：宽度夹到 240，left 夹到 视口宽 - 8 - 240；下方不够高 → 翻到上方
    rectSpy.mockReturnValue(rectOf(1000, 700, 50));
    await user.click(trigger);
    const panel = screen.getByRole('listbox', { name: /学科/ }).parentElement as HTMLElement;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const expectedLeft = Math.min(Math.max(8, 1000), vw - 8 - 240);
    expect(panel.style.left).toBe(`${expectedLeft}px`);
    expect(panel.style.width).toBe('240px');
    expect(panel.style.minWidth).toBe('240px');
    expect(parseFloat(panel.style.left)).toBeGreaterThanOrEqual(8);
    expect(parseFloat(panel.style.left) + parseFloat(panel.style.width)).toBeLessThanOrEqual(vw - 8);
    expect(panel.style.top).toBe('694px');
    expect(panel.style.transform).toBe('translateY(-100%)');
    const flippedTop = parseFloat(panel.style.top);
    const flippedMax = parseFloat(panel.style.maxHeight);
    expect(flippedTop).toBeLessThanOrEqual(700);
    expect(flippedTop - flippedMax).toBeGreaterThanOrEqual(8);
    expect(flippedMax).toBeLessThanOrEqual(vh);

    // 换到正常位置：面板在触发器下方，宽度取 max(rect.width, 240)，maxHeight 不越过视口底部
    rectSpy.mockReturnValue(rectOf(300, 200, 120));
    fireEvent.scroll(window);
    expect(panel.style.left).toBe('300px');
    expect(panel.style.top).toBe('250px');
    expect(panel.style.width).toBe('240px');
    expect(panel.style.transform).toBe('');
    const belowTop = parseFloat(panel.style.top);
    const belowMax = parseFloat(panel.style.maxHeight);
    expect(belowTop + belowMax).toBeLessThanOrEqual(vh - 8);

    // resize 时重算：触发器变宽（虚报 360）→ 面板宽度跟随到 360
    rectSpy.mockReturnValue(rectOf(40, 100, 360));
    fireEvent.resize(window);
    expect(panel.style.left).toBe('40px');
    expect(panel.style.top).toBe('150px');
    expect(panel.style.width).toBe('360px');
    expect(panel.style.minWidth).toBe('360px');
    rectSpy.mockRestore();
  });
});

describe('PracticeFilterBar 自定义选择器：鼠标选择与受控值', () => {
  it('选具体学科与「全部学科」都会回调并关闭，触发器文案/强调态/勾选标记跟随', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn<(next: PracticeFilter) => void>();
    render(<Harness onChange={onChange} />);
    const subject = screen.getByRole('combobox', { name: /学科/ });

    await user.click(subject);
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '物理',
      '英语',
    ]);
    const all = within(listbox).getByRole('option', { name: '全部学科' });
    expect(all).toHaveAttribute('aria-selected', 'true');
    expect(all.querySelector('svg')).not.toBeNull();
    expect(within(listbox).getByRole('option', { name: '英语' })).toHaveAttribute(
      'aria-selected',
      'false',
    );

    await user.click(within(listbox).getByRole('option', { name: '英语' }));
    expect(onChange).toHaveBeenLastCalledWith({ onlyWrong: false, subject: '英语', minStars: null });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(subject).toHaveFocus();
    expect(subject).toHaveTextContent('英语');
    expect(subject).toHaveAttribute('data-active', 'true');
    expect(subject).toHaveAttribute('aria-expanded', 'false');

    // 重新打开：选中项有 aria-selected 与 CheckIcon，其它项没有
    await user.click(subject);
    const reopened = screen.getByRole('listbox', { name: /学科/ });
    const selected = within(reopened).getByRole('option', { name: '英语' });
    expect(selected).toHaveAttribute('aria-selected', 'true');
    expect(selected.querySelector('svg')).not.toBeNull();
    const other = within(reopened).getByRole('option', { name: '全部学科' });
    expect(other).toHaveAttribute('aria-selected', 'false');
    expect(other.querySelector('svg')).toBeNull();

    await user.click(other);
    expect(onChange).toHaveBeenLastCalledWith({ onlyWrong: false, subject: null, minStars: null });
    expect(subject).toHaveTextContent('全部学科');
    expect(subject).toHaveAttribute('data-active', 'false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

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

      await user.click(trigger);
      const current = within(screen.getByRole('listbox', { name: /星数/ })).getByRole('option', {
        name: item.label,
      });
      expect(current).toHaveAttribute('aria-selected', 'true');
      expect(current.querySelector('svg')).not.toBeNull();
      await user.keyboard('{Escape}');
    }
  });

  it('「重置」只清空筛选，不影响学科分组', async () => {
    const user = userEvent.setup();
    const groups: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g1', name: '数学类', subjects: ['数学'] }],
    };
    render(<Harness groups={groups} />);

    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    await user.click(within(screen.getByRole('listbox', { name: /学科/ })).getByRole('option', { name: '数学' }));
    await user.click(screen.getByRole('combobox', { name: /星数/ }));
    await user.click(within(screen.getByRole('listbox', { name: /星数/ })).getByRole('option', { name: '≥1 星' }));

    expect(filterOf()).toEqual({ onlyWrong: true, subject: '数学', minStars: 1 });
    expect(screen.getByRole('status')).toHaveTextContent('命中 3 题');

    await user.click(screen.getByRole('button', { name: '重置筛选' }));
    expect(filterOf()).toEqual({ onlyWrong: false, subject: null, minStars: null });
    expect(screen.getByRole('combobox', { name: /学科/ })).toHaveTextContent('全部学科');
    expect(screen.getByRole('combobox', { name: /学科/ })).toHaveAttribute('data-active', 'false');
    expect(screen.getByRole('combobox', { name: /星数/ })).toHaveTextContent('不限');
    expect(screen.getByRole('combobox', { name: /星数/ })).toHaveAttribute('data-active', 'false');
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.queryByRole('button', { name: '重置筛选' })).toBeNull();

    // 分组仍在：重新打开仍按分类展示
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.getByRole('button', { name: /数学类/ })).toBeInTheDocument();
  });

  it('空池提示与 isFilterActive：只看错题 + 0 命中时显示「当前筛选下没有题」', async () => {
    const user = userEvent.setup();
    expect(isFilterActive(DEFAULT_PRACTICE_FILTER)).toBe(false);
    expect(isFilterActive({ onlyWrong: true, subject: null, minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subject: '数学', minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subject: null, minStars: 1 })).toBe(true);

    render(<Harness matchedCount={0} />);
    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    const status = screen.getByRole('status');
    expect(status).toHaveTextContent('当前筛选下没有题');
    expect(status).toHaveAttribute('data-empty', 'true');
  });
});

describe('PracticeFilterBar 自定义选择器：键盘与焦点', () => {
  it('星数：打开后焦点在 listbox，↑/↓/Home/End 移动活动项，Enter 选择，Esc 回焦，Tab 关闭', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: /星数/ });
    trigger.focus();

    await user.keyboard('{ArrowDown}');
    const listbox = screen.getByRole('listbox', { name: /星数/ });
    expect(listbox).toHaveFocus();
    expect(listbox).toHaveAttribute('tabindex', '-1');
    const option = (name: string): HTMLElement =>
      within(listbox).getByRole('option', { name });
    // 打开时活动项 = 当前选中项（不限）
    expect(trigger.getAttribute('aria-activedescendant')).toBe(option('不限').id);
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('不限').id);
    expect(option('不限')).toHaveAttribute('data-active', 'true');

    await user.keyboard('{ArrowDown}');
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('≥1 星').id);
    await user.keyboard('{End}');
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('≥5 星').id);
    await user.keyboard('{Home}');
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('不限').id);
    await user.keyboard('{ArrowUp}');
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('≥5 星').id);
    await user.keyboard('{ArrowDown}');
    expect(listbox.getAttribute('aria-activedescendant')).toBe(option('不限').id);

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    expect(filterOf().minStars).toBe(3);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('≥3 星');

    // Space 选择当前活动项
    trigger.focus();
    await user.keyboard('{Enter}');
    const reopened = screen.getByRole('listbox', { name: /星数/ });
    expect(reopened).toHaveFocus();
    expect(trigger.getAttribute('aria-activedescendant')).toBe(
      within(reopened).getByRole('option', { name: '≥3 星' }).id,
    );
    await user.keyboard('{ArrowDown}');
    await user.keyboard(' ');
    expect(filterOf().minStars).toBe(5);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    // Esc 关闭并回焦
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox', { name: /星数/ })).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    // Tab 关闭并回焦
    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox', { name: /星数/ })).toBeInTheDocument();
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('学科：打开后焦点在搜索框，↑/↓/Home/End 移动活动项，Enter 选择，Esc/Tab 关闭回焦', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    trigger.focus();
    await user.keyboard('{Enter}');

    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    expect(search).toHaveFocus();
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(activeOptionText(search)).toBe('全部学科');
    expect(search.getAttribute('aria-activedescendant')).toBe(
      within(listbox).getByRole('option', { name: '全部学科' }).id,
    );

    await user.keyboard('{ArrowDown}');
    expect(activeOptionText(search)).toBe('数学');
    await user.keyboard('{ArrowDown}');
    expect(activeOptionText(search)).toBe('物理');
    await user.keyboard('{End}');
    expect(activeOptionText(search)).toBe('英语');
    await user.keyboard('{Home}');
    expect(activeOptionText(search)).toBe('全部学科');
    await user.keyboard('{ArrowUp}');
    expect(activeOptionText(search)).toBe('英语');
    // 活动项高亮 + 触发器上的 aria-activedescendant 同步
    const activeId = search.getAttribute('aria-activedescendant') as string;
    expect(document.getElementById(activeId)).toHaveAttribute('data-active', 'true');
    expect(trigger.getAttribute('aria-activedescendant')).toBe(activeId);

    await user.keyboard('{Enter}');
    expect(filterOf().subject).toBe('英语');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('英语');

    // 重新打开：活动项 = 当前选中的「英语」
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    const search2 = screen.getByRole('searchbox', { name: '搜索学科' });
    expect(search2).toHaveFocus();
    expect(activeOptionText(search2)).toBe('英语');

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();

    trigger.focus();
    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    await user.keyboard('{Tab}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('学科搜索框里 Space 照常输入、不触发选择；按查询结果 Enter 选中命中的学科', async () => {
    const user = userEvent.setup();
    render(<Harness subjects={['数 学', '数学', '英语']} />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    await user.click(trigger);

    const search = screen.getByRole('searchbox', { name: '搜索学科' });
    expect(search).toHaveFocus();
    await user.keyboard(' ');
    expect(search).toHaveValue(' ');
    // 空格没有触发选择：仍在打开状态、筛选未变
    expect(screen.getByRole('listbox', { name: /学科/ })).toBeInTheDocument();
    expect(filterOf().subject).toBeNull();
    // 空查询（trim 后）仍展示全部学科
    expect(
      within(screen.getByRole('listbox', { name: /学科/ }))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['全部学科', '数 学', '数学', '英语']);

    await user.clear(search);
    await user.type(search, '数 学');
    expect(search).toHaveValue('数 学');
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数 学',
    ]);
    expect(activeOptionText(search)).toBe('数 学');
    await user.keyboard('{Enter}');
    expect(filterOf().subject).toBe('数 学');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });
});

describe('PracticeFilterBar 自定义选择器：分组、折叠与搜索', () => {
  const groups: SubjectGroupsData = {
    version: 1,
    groups: [
      { id: 'g-math', name: '数学类', subjects: ['数学', '高等数学'] },
      { id: 'g-empty', name: '空分类', subjects: ['不存在的学科'] },
      { id: 'g-stale', name: '陈旧分类', subjects: ['旧学科'] },
    ],
  };
  const subjects = ['数学', '高等数学', '英语', '物理'];

  it('有分类时显示分类名+数量与未分组组；空分类、陈旧学科不显示；可折叠/展开', async () => {
    const user = userEvent.setup();
    render(<Harness groups={groups} subjects={subjects} />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const listbox = screen.getByRole('listbox', { name: /学科/ });

    const header = within(listbox).getByRole('button', { name: /数学类/ });
    expect(header).toHaveAttribute('aria-expanded', 'true');
    expect(within(header).getByText('数学类')).toBeInTheDocument();
    expect(within(header).getByText('2')).toBeInTheDocument();

    expect(within(listbox).getByText('未分组')).toBeInTheDocument();
    expect(within(listbox).queryByRole('button', { name: /空分类/ })).toBeNull();
    expect(within(listbox).queryByRole('button', { name: /陈旧分类/ })).toBeNull();
    expect(within(listbox).queryByRole('option', { name: '不存在的学科' })).toBeNull();
    expect(within(listbox).queryByRole('option', { name: '旧学科' })).toBeNull();
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '高等数学',
      '物理',
      '英语',
    ]);
    // 未分组分组本身可被 role=group 定位
    const ungrouped = within(listbox).getByRole('group', { name: '未分组' });
    expect(within(ungrouped).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '物理',
      '英语',
    ]);

    // 折叠：该组 options 不再渲染
    await user.click(header);
    expect(within(listbox).queryByRole('option', { name: '数学' })).toBeNull();
    expect(within(listbox).queryByRole('option', { name: '高等数学' })).toBeNull();
    expect(within(listbox).getByRole('button', { name: /数学类/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(within(listbox).getByRole('option', { name: '英语' })).toBeInTheDocument();

    // 展开
    await user.click(within(listbox).getByRole('button', { name: /数学类/ }));
    expect(within(listbox).getByRole('option', { name: '数学' })).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: '高等数学' })).toBeInTheDocument();
  });

  it('当前选中学科所属分组在打开与重新打开时都处于展开状态', async () => {
    const user = userEvent.setup();
    const oneGroup: SubjectGroupsData = {
      version: 1,
      groups: [{ id: 'g-math', name: '数学类', subjects: ['数学'] }],
    };
    render(
      <Harness
        groups={oneGroup}
        subjects={['数学', '英语']}
        initial={{ onlyWrong: false, subject: '数学', minStars: null }}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: /学科/ });

    await user.click(trigger);
    let listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(within(listbox).getByRole('option', { name: '数学' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    // 打开时活动项就是当前选中的数学
    expect(activeOptionText(screen.getByRole('searchbox', { name: '搜索学科' }))).toBe('数学');

    // 用户把它折叠
    await user.click(within(listbox).getByRole('button', { name: /数学类/ }));
    expect(within(listbox).queryByRole('option', { name: '数学' })).toBeNull();
    await user.keyboard('{Escape}');

    // 重新打开：当前选中组自动展开
    await user.click(trigger);
    listbox = screen.getByRole('listbox', { name: /学科/ });
    expect(within(listbox).getByRole('option', { name: '数学' })).toBeInTheDocument();
    expect(within(listbox).getByRole('button', { name: /数学类/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(activeOptionText(screen.getByRole('searchbox', { name: '搜索学科' }))).toBe('数学');
  });

  it('搜索：分类名命中显示整组、学科名命中只显示命中项、无命中空态且「全部学科」仍在；清空恢复', async () => {
    const user = userEvent.setup();
    render(<Harness groups={groups} subjects={subjects} />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const listbox = screen.getByRole('listbox', { name: /学科/ });
    const search = screen.getByRole('searchbox', { name: '搜索学科' });

    // 先折叠数学类：搜索期间有命中的分组强制展开，清空后恢复折叠状态
    await user.click(within(listbox).getByRole('button', { name: /数学类/ }));
    expect(within(listbox).queryByRole('option', { name: '数学' })).toBeNull();

    await user.type(search, '数学类');
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '高等数学',
    ]);
    expect(within(listbox).getByRole('button', { name: /数学类/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    // 未分组的物理/英语不命中，未分组组隐藏
    expect(within(listbox).queryByText('未分组')).toBeNull();

    // 清空：恢复折叠状态与完整选项
    await user.clear(search);
    expect(within(listbox).queryByRole('option', { name: '数学' })).toBeNull();
    expect(within(listbox).getByRole('button', { name: /数学类/ })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    await user.click(within(listbox).getByRole('button', { name: /数学类/ }));

    // 学科名命中（仅未分组的物理）
    await user.type(search, '物理');
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '物理',
    ]);
    expect(within(listbox).getByText('未分组')).toBeInTheDocument();
    const ungroupedGroup = within(listbox).getByRole('group', { name: '未分组' });
    expect(within(ungroupedGroup).getByText('1')).toBeInTheDocument();
    expect(activeOptionText(search)).toBe('物理');

    // 无结果：空态文字 + 顶部「全部学科」仍在
    await user.clear(search);
    await user.type(search, '不存在的查询');
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
    ]);
    expect(screen.getByText('没有匹配的学科')).toBeInTheDocument();
    expect(within(listbox).getByRole('option', { name: '全部学科' })).toBeInTheDocument();

    // 清空搜索恢复全部
    await user.clear(search);
    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '高等数学',
      '物理',
      '英语',
    ]);
    expect(screen.queryByText('没有匹配的学科')).toBeNull();
  });

  it('没有任何可见分类时仍平铺可用：全部学科 + 未分组学科，不渲染「未分组」标题', async () => {
    const user = userEvent.setup();
    render(<Harness subjects={['数学', '英语']} />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const listbox = screen.getByRole('listbox', { name: /学科/ });

    expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '英语',
    ]);
    expect(within(listbox).queryByText('未分组')).toBeNull();
    expect(within(listbox).queryByRole('button', { name: /分类/ })).toBeNull();

    await user.click(within(listbox).getByRole('option', { name: '英语' }));
    expect(filterOf().subject).toBe('英语');
    expect(screen.getByRole('combobox', { name: /学科/ })).toHaveTextContent('英语');
  });
});
