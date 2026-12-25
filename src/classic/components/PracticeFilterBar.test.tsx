import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { DEFAULT_PRACTICE_FILTER, type PracticeFilter } from '../../app/practiceFilter';
import { emptySubjectGroups, type SubjectGroupsData } from '../../app/subjectGroups';
import { isFilterActive, PracticeFilterBar } from './PracticeFilterBar';

afterEach(cleanup);

const GROUPS: SubjectGroupsData = {
  version: 1,
  groups: [
    { id: 'g-intro', name: '导论', subjects: ['数学', '物理'] },
    { id: 'g-lang', name: '语言', subjects: ['英语'] },
    { id: 'g-stale', name: '已清空', subjects: ['不存在的学科'] },
  ],
};

const SUBJECTS = ['历史', '数学', '物理', '英语'];

interface HarnessProps {
  groups?: SubjectGroupsData;
  subjects?: readonly string[];
  initial?: PracticeFilter;
  matchedCount?: number;
  onChange?: (next: PracticeFilter) => void;
}

/** 受控外壳：让 PracticeFilterBar 的 value 真的随 onChange 更新，模拟页面行为 */
function Harness({
  groups = GROUPS,
  subjects = SUBJECTS,
  initial = DEFAULT_PRACTICE_FILTER,
  matchedCount = 2,
  onChange,
}: HarnessProps) {
  const [filter, setFilter] = useState<PracticeFilter>(initial);
  return (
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
  );
}

function activeOptionOf(element: HTMLElement): HTMLElement | null {
  const id = element.getAttribute('aria-activedescendant');
  return id === null ? null : document.getElementById(id);
}

describe('原生界面 · 出题筛选选择器', () => {
  it('触发器是 role=combobox 的按钮，可访问名称含「学科」「星数」，没有原生 select 与重置按钮', () => {
    render(<Harness />);

    const subject = screen.getByRole('combobox', { name: /学科/ });
    const star = screen.getByRole('combobox', { name: /星数/ });

    expect(subject.tagName).toBe('BUTTON');
    expect(subject).toHaveAttribute('type', 'button');
    expect(subject).toHaveAttribute('aria-haspopup', 'listbox');
    expect(subject).toHaveAttribute('aria-expanded', 'false');
    expect(subject).toHaveAttribute('aria-controls');
    expect(star.tagName).toBe('BUTTON');
    expect(star).toHaveAttribute('aria-haspopup', 'listbox');
    expect(star).toHaveAttribute('aria-expanded', 'false');
    expect(star).toHaveAttribute('aria-controls');
    expect(star.getAttribute('aria-controls')).not.toBe(subject.getAttribute('aria-controls'));

    // 可见标签仍在，且是触发器可访问名称的来源
    expect(screen.getByText('学科')).toBeInTheDocument();
    expect(screen.getByText('星数')).toBeInTheDocument();
    expect(subject).toHaveTextContent('全部学科');
    expect(star).toHaveTextContent('不限');

    // 原生 select 已移除；原生筛选栏本来就没有重置按钮，这里也不加
    expect(document.querySelector('select')).toBeNull();
    expect(screen.queryByRole('button', { name: /重置/ })).toBeNull();
  });

  it('点击打开：listbox 挂在 document.body 上（不在筛选栏内），外层仍带 classicRoot 以便变量生效', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const bar = screen.getByRole('group', { name: '出题筛选' });
    const trigger = screen.getByRole('combobox', { name: /学科/ });

    expect(screen.queryByRole('listbox')).toBeNull();
    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox');
    expect(listbox).toHaveAttribute('id', trigger.getAttribute('aria-controls'));
    expect(document.body.contains(listbox)).toBe(true);
    expect(bar.contains(listbox)).toBe(false);
    // portal 外层补了 .classicRoot，classic token 在 body 下仍然生效
    expect(listbox.closest('.classicRoot')).not.toBeNull();
    // 打开后焦点在搜索框
    expect(screen.getByLabelText('搜索学科')).toHaveFocus();
  });

  it('点击选择学科与「全部学科」：onChange 收到完整 filter，aria-selected 与触发器文案同步', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });

    await user.click(trigger);
    let listbox = screen.getByRole('listbox');
    expect(within(listbox).getByRole('option', { name: '全部学科' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(listbox).getByRole('option', { name: '数学' })).toHaveAttribute(
      'aria-selected',
      'false',
    );

    await user.click(within(listbox).getByRole('option', { name: '数学' }));
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: '数学',
      minStars: null,
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveTextContent('数学');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('data-active', 'true');

    // 重新打开：选中项是当前学科
    await user.click(trigger);
    listbox = screen.getByRole('listbox');
    expect(within(listbox).getByRole('option', { name: '数学' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    expect(within(listbox).getByRole('option', { name: '全部学科' })).toHaveAttribute(
      'aria-selected',
      'false',
    );

    await user.click(within(listbox).getByRole('option', { name: '全部学科' }));
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: null,
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveTextContent('全部学科');
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('data-active', 'false');
  });

  it('星数四档映射 null / 1 / 3 / 5，选中项有勾选 SVG 与高亮属性', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole('combobox', { name: /星数/ });

    for (const [label, expected] of [
      ['≥1 星', 1],
      ['≥3 星', 3],
      ['≥5 星', 5],
      ['不限', null],
    ] as const) {
      await user.click(trigger);
      const listbox = screen.getByRole('listbox', { name: '选择星数门槛' });
      expect(within(listbox).getAllByRole('option').map((option) => option.textContent)).toEqual([
        '不限',
        '≥1 星',
        '≥3 星',
        '≥5 星',
      ]);
      await user.click(within(listbox).getByRole('option', { name: label }));
      expect(onChange).toHaveBeenLastCalledWith({
        onlyWrong: false,
        subject: null,
        minStars: expected,
      });
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(trigger).toHaveTextContent(label);
      expect(trigger).toHaveFocus();
      expect(trigger).toHaveAttribute('data-active', expected === null ? 'false' : 'true');
    }

    // 初始「不限」被选中：只有它带勾选 SVG
    await user.click(trigger);
    const options = screen.getAllByRole('option');
    expect(options[0]).toHaveAttribute('aria-selected', 'true');
    expect(options[0]).toHaveAttribute('data-active', 'true');
    expect(options[0].querySelector('svg')).not.toBeNull();
    for (const option of options.slice(1)) {
      expect(option).toHaveAttribute('aria-selected', 'false');
      expect(option.querySelector('svg')).toBeNull();
    }
  });

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
    ['ArrowDown', '{ArrowDown}'],
    ['ArrowUp', '{ArrowUp}'],
  ])('触发器 %s 打开学科选择器，焦点进入搜索框', async (_name, key) => {
    const user = userEvent.setup();
    render(<Harness />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    trigger.focus();
    await user.keyboard(key);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    expect(screen.getByLabelText('搜索学科')).toHaveFocus();
  });

  it.each([
    ['Enter', '{Enter}'],
    ['Space', ' '],
    ['ArrowDown', '{ArrowDown}'],
    ['ArrowUp', '{ArrowUp}'],
  ])('触发器 %s 打开星数选择器，焦点落在 listbox（aria-activedescendant 指向当前选中项）', async (_name, key) => {
    const user = userEvent.setup();
    render(<Harness initial={{ onlyWrong: false, subject: null, minStars: 3 }} />);
    const trigger = screen.getByRole('combobox', { name: /星数/ });
    trigger.focus();
    await user.keyboard(key);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const listbox = screen.getByRole('listbox', { name: '选择星数门槛' });
    expect(listbox).toHaveFocus();
    expect(activeOptionOf(listbox)).toHaveTextContent('≥3 星');
    expect(activeOptionOf(listbox)).toHaveAttribute('data-active', 'true');
  });

  it('学科搜索框：↑↓/Home/End 移动活动项，Enter 选中并关闭回焦点；onMouseEnter 同步活动项', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    trigger.focus();
    await user.keyboard('{ArrowDown}');

    const search = screen.getByLabelText('搜索学科');
    const listbox = screen.getByRole('listbox');
    expect(search).toHaveFocus();
    expect(activeOptionOf(search)).toHaveTextContent('全部学科');
    expect(listbox).toHaveAttribute('aria-activedescendant', search.getAttribute('aria-activedescendant'));

    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(search)).toHaveTextContent('数学');
    expect(activeOptionOf(search)).toHaveAttribute('data-active', 'true');
    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(search)).toHaveTextContent('物理');
    await user.keyboard('{End}');
    expect(activeOptionOf(search)).toHaveTextContent('历史');
    await user.keyboard('{Home}');
    expect(activeOptionOf(search)).toHaveTextContent('全部学科');
    await user.keyboard('{ArrowUp}');
    expect(activeOptionOf(search)).toHaveTextContent('历史');
    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(search)).toHaveTextContent('全部学科');

    // 鼠标移入选项同步活动项
    await user.hover(screen.getByRole('option', { name: '英语' }));
    expect(activeOptionOf(search)).toHaveTextContent('英语');
    expect(screen.getByRole('option', { name: '英语' })).toHaveAttribute('data-active', 'true');

    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(search)).toHaveTextContent('历史');
    await user.keyboard('{Enter}');

    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: '历史',
      minStars: null,
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('历史');
  });

  it('学科搜索框：Space 照常输入空格，搜索命中后 Enter 直接选中活动学科', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <Harness
        groups={emptySubjectGroups()}
        subjects={['数学', '线性 代数']}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    await user.click(trigger);
    const search = screen.getByLabelText('搜索学科');

    await user.type(search, '线性 代数');
    expect(search).toHaveValue('线性 代数');
    expect(screen.queryByText('没有匹配的学科')).toBeNull();
    expect(screen.getByRole('option', { name: '线性 代数' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: '数学' })).toBeNull();
    // 过滤后活动项自动落到第一个命中的学科
    expect(activeOptionOf(search)).toHaveTextContent('线性 代数');

    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: '线性 代数',
      minStars: null,
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it('再次点击触发器收起弹层（学科与星数都是点击切换）', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const subject = screen.getByRole('combobox', { name: /学科/ });
    await user.click(subject);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.click(subject);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(subject).toHaveAttribute('aria-expanded', 'false');

    const star = screen.getByRole('combobox', { name: /星数/ });
    await user.click(star);
    expect(screen.getByRole('listbox', { name: '选择星数门槛' })).toBeInTheDocument();
    await user.click(star);
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(star).toHaveAttribute('aria-expanded', 'false');
  });

  it('Esc 关闭并把焦点还给触发器；Tab 也关闭（不留在打开态）；点击外部或 document.body 关闭', async () => {
    const user = userEvent.setup();
    render(
      <div>
        <button type="button">外部按钮</button>
        <Harness />
      </div>,
    );
    const trigger = screen.getByRole('combobox', { name: /学科/ });

    // Esc
    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // Tab
    await user.keyboard('{Enter}');
    expect(screen.getByLabelText('搜索学科')).toHaveFocus();
    await user.tab();
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    // 面板内部点击不关闭；点外部按钮关闭
    await user.click(trigger);
    await user.click(screen.getByRole('button', { name: '折叠分类 语言' }));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '外部按钮' }));
    expect(screen.queryByRole('listbox')).toBeNull();

    // user.click(document.body) 也关闭
    await user.click(trigger);
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    await user.click(document.body);
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('星数选择器键盘：↑↓/Home/End 移动，Space 与 Enter 选中活动项，Esc/Tab 关闭', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const trigger = screen.getByRole('combobox', { name: /星数/ });

    trigger.focus();
    await user.keyboard('{ArrowDown}');
    let listbox = screen.getByRole('listbox', { name: '选择星数门槛' });
    expect(listbox).toHaveFocus();
    expect(activeOptionOf(listbox)).toHaveTextContent('不限');

    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(listbox)).toHaveTextContent('≥1 星');
    await user.keyboard(' ');
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: 1,
    });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('≥1 星');

    // 重新打开：活动项是当前选中的 ≥1 星
    await user.keyboard('{Enter}');
    listbox = screen.getByRole('listbox', { name: '选择星数门槛' });
    expect(activeOptionOf(listbox)).toHaveTextContent('≥1 星');
    await user.keyboard('{End}');
    expect(activeOptionOf(listbox)).toHaveTextContent('≥5 星');
    await user.keyboard('{Home}');
    expect(activeOptionOf(listbox)).toHaveTextContent('不限');
    await user.keyboard('{ArrowUp}');
    expect(activeOptionOf(listbox)).toHaveTextContent('≥5 星');
    await user.keyboard('{ArrowDown}');
    expect(activeOptionOf(listbox)).toHaveTextContent('不限');
    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('≥1 星');

    // Tab 关闭
    await user.keyboard('{Enter}');
    expect(screen.getByRole('listbox', { name: '选择星数门槛' })).toHaveFocus();
    await user.tab();
    expect(screen.queryByRole('listbox')).toBeNull();

    // Enter 选中活动项（当前选中 ≥1 星）
    trigger.focus();
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{End}');
    await user.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: false,
      subject: null,
      minStars: 5,
    });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveTextContent('≥5 星');
  });

  it('分组展示：分类名 + 数量、未分组、隐藏空分类与陈旧学科', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));

    expect(screen.getByRole('button', { name: '折叠分类 导论' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('button', { name: '折叠分类 导论' })).toHaveTextContent('2');
    expect(screen.getByRole('button', { name: '折叠分类 语言' })).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: '折叠分类 未分组' })).toHaveTextContent('1');
    expect(screen.queryByText('已清空')).toBeNull();
    expect(screen.queryByRole('option', { name: '不存在的学科' })).toBeNull();

    const options = screen.getAllByRole('option').map((option) => option.textContent);
    expect(options).toEqual(['全部学科', '数学', '物理', '英语', '历史']);
  });

  it('折叠/展开分类：折叠后选项不渲染；重新打开时自动展开选中学科所在分类，其余折叠状态保留', async () => {
    const user = userEvent.setup();
    render(<Harness initial={{ onlyWrong: false, subject: '物理', minStars: null }} />);
    const trigger = screen.getByRole('combobox', { name: /学科/ });
    await user.click(trigger);

    expect(screen.getByRole('option', { name: '物理' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: '折叠分类 导论' }));
    await user.click(screen.getByRole('button', { name: '折叠分类 语言' }));
    const toggle = screen.getByRole('button', { name: '展开分类 导论' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('option', { name: '数学' })).toBeNull();
    expect(screen.queryByRole('option', { name: '物理' })).toBeNull();
    expect(screen.queryByRole('option', { name: '英语' })).toBeNull();
    // 未分组不受影响
    expect(screen.getByRole('option', { name: '历史' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('listbox')).toBeNull();

    // 重新打开：选中学科所在的「导论」自动展开；没选中的「语言」保持折叠
    await user.click(trigger);
    expect(screen.getByRole('button', { name: '折叠分类 导论' })).toHaveAttribute(
      'aria-expanded',
      'true',
    );
    expect(screen.getByRole('option', { name: '物理' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('button', { name: '展开分类 语言' })).toHaveAttribute(
      'aria-expanded',
      'false',
    );
    expect(screen.queryByRole('option', { name: '英语' })).toBeNull();
  });

  it('没有任何可见分类时平铺：全部学科 + 学科选项直接可用，不渲染分组标题', async () => {
    const user = userEvent.setup();
    render(<Harness groups={emptySubjectGroups()} subjects={['数学', '英语']} />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));

    expect(screen.queryByRole('button', { name: /分类/ })).toBeNull();
    expect(screen.queryByText('未分组')).toBeNull();
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
      '英语',
    ]);
    // 只有「陈旧分类」时 subjectPickerModel 会把空分类剔除，同样是平铺
    cleanup();
    render(
      <Harness
        groups={{
          version: 1,
          groups: [{ id: 'g-stale', name: '已清空', subjects: ['不存在的学科'] }],
        }}
        subjects={['数学']}
      />,
    );
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    expect(screen.queryByRole('button', { name: /分类/ })).toBeNull();
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      '全部学科',
      '数学',
    ]);
  });

  it('搜索：分类名命中显示整组、学科名命中只显示命中者、trim 后 includes、无结果空态仍保留「全部学科」、清空恢复', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const search = screen.getByLabelText('搜索学科');
    const optionNames = () => screen.getAllByRole('option').map((option) => option.textContent);

    // 分类名命中：整组显示
    await user.type(search, '导');
    expect(optionNames()).toEqual(['全部学科', '数学', '物理']);
    expect(screen.queryByRole('button', { name: /语言|未分组/ })).toBeNull();

    // trim 后 includes
    await user.clear(search);
    await user.type(search, ' 导 ');
    expect(optionNames()).toEqual(['全部学科', '数学', '物理']);

    // 学科名命中：只显示命中者
    await user.clear(search);
    await user.type(search, '英');
    expect(optionNames()).toEqual(['全部学科', '英语']);

    // 学科名命中未分组里的学科：未分组组的计数是可见学科数
    await user.clear(search);
    await user.type(search, '历');
    expect(optionNames()).toEqual(['全部学科', '历史']);
    expect(screen.getByRole('button', { name: '折叠分类 未分组' })).toHaveTextContent('1');

    // 无结果：空态 + 顶部「全部学科」仍在
    await user.clear(search);
    await user.type(search, '不存在的关键词');
    expect(screen.getByText('没有匹配的学科')).toBeInTheDocument();
    expect(optionNames()).toEqual(['全部学科']);
    expect(screen.queryByRole('button', { name: /导论|语言|未分组/ })).toBeNull();

    // 空态下仍可点「全部学科」选中并关闭
    await user.click(screen.getByRole('option', { name: '全部学科' }));
    expect(screen.queryByRole('listbox')).toBeNull();

    // 清空恢复
    await user.click(screen.getByRole('combobox', { name: /学科/ }));
    const searchAgain = screen.getByLabelText('搜索学科');
    await user.type(searchAgain, '不存在的关键词');
    expect(screen.getByText('没有匹配的学科')).toBeInTheDocument();
    await user.clear(searchAgain);
    expect(screen.queryByText('没有匹配的学科')).toBeNull();
    expect(optionNames()).toEqual(['全部学科', '数学', '物理', '英语', '历史']);
  });

  it('非默认筛选的强调态：学科/星数各自点亮；只看错题仍由复选框驱动，命中数/空池提示保持不变', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const view = render(<Harness onChange={onChange} matchedCount={0} />);
    const subjectTrigger = screen.getByRole('combobox', { name: /学科/ });
    const starTrigger = screen.getByRole('combobox', { name: /星数/ });

    expect(subjectTrigger).toHaveAttribute('data-active', 'false');
    expect(starTrigger).toHaveAttribute('data-active', 'false');
    expect(screen.queryByText(/命中 \d+ 题/)).toBeNull();
    expect(screen.queryByText('当前筛选下没有题')).toBeNull();

    await user.click(screen.getByRole('checkbox', { name: '只看错题' }));
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: true,
      subject: null,
      minStars: null,
    });
    expect(screen.getByText('当前筛选下没有题')).toBeInTheDocument();
    expect(subjectTrigger).toHaveAttribute('data-active', 'false');
    expect(starTrigger).toHaveAttribute('data-active', 'false');

    view.rerender(<Harness onChange={onChange} matchedCount={4} />);
    expect(screen.getByText('命中 4 题')).toBeInTheDocument();
    expect(screen.getByRole('checkbox', { name: '只看错题' })).toBeChecked();

    // 选学科 → 学科触发器点亮，星数仍不点亮
    await user.click(subjectTrigger);
    await user.click(screen.getByRole('option', { name: '数学' }));
    expect(subjectTrigger).toHaveAttribute('data-active', 'true');
    expect(starTrigger).toHaveAttribute('data-active', 'false');
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: true,
      subject: '数学',
      minStars: null,
    });

    // 选星数 → 星数触发器点亮
    await user.click(starTrigger);
    await user.click(screen.getByRole('option', { name: '≥3 星' }));
    expect(starTrigger).toHaveAttribute('data-active', 'true');
    expect(onChange).toHaveBeenLastCalledWith({
      onlyWrong: true,
      subject: '数学',
      minStars: 3,
    });

    // 回到默认值 → 强调态熄灭
    await user.click(subjectTrigger);
    await user.click(screen.getByRole('option', { name: '全部学科' }));
    await user.click(starTrigger);
    await user.click(screen.getByRole('option', { name: '不限' }));
    expect(subjectTrigger).toHaveAttribute('data-active', 'false');
    expect(starTrigger).toHaveAttribute('data-active', 'false');
  });

  it('isFilterActive 只在任一筛选生效时为 true', () => {
    expect(isFilterActive(DEFAULT_PRACTICE_FILTER)).toBe(false);
    expect(isFilterActive({ onlyWrong: true, subject: null, minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subject: '数学', minStars: null })).toBe(true);
    expect(isFilterActive({ onlyWrong: false, subject: null, minStars: 1 })).toBe(true);
  });
});
