import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UiModeProvider } from '../app/uiMode';
import { setThemePreference } from '../app/useTheme';
import { APP_VERSION, RELEASES_URL, versionLabel } from '../features/about/appInfo';
import type { QuestionBundle } from '../types';

/**
 * 设置页只验「显示什么、点了之后偏好变成什么」，不重复 store 的数据逻辑。
 * 假状态在 beforeEach 里重置，主题是模块级全局状态，afterEach 也要还原。
 */
const h = vi.hoisted(() => {
  function bundleOf(id: string, archivedAt: number | null = null): QuestionBundle {
    return {
      question: {
        id,
        kind: 'choice',
        stem: `题干 ${id}`,
        explanation: null,
        subject: null,
        difficulty: 3,
        multi: false,
        shuffleLocked: false,
        blankStrict: false,
        ignoreCase: true,
        revision: 1,
        archivedAt,
        createdAt: 1,
        updatedAt: 1,
      },
      options: [],
      blanks: [],
      card: {
        questionId: id,
        wrongCount: 0,
        stars: 0,
        lastResult: null,
        lastSeenAt: null,
        inQueue: true,
      },
    };
  }

  return {
    bundleOf,
    state: {
      questions: [] as QuestionBundle[],
      lastBackupAt: null as number | null,
    },
  };
});

vi.mock('../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import { SettingsPage } from './SettingsPage';

function renderSettings() {
  return render(
    <MemoryRouter initialEntries={['/settings']}>
      <UiModeProvider>
        <Routes>
          <Route path="*" element={<SettingsPage />} />
        </Routes>
      </UiModeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  h.state.questions = [];
  h.state.lastBackupAt = null;
  window.localStorage.clear();
  setThemePreference('auto');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setThemePreference('auto');
});

describe('设置页 · 数据概况', () => {
  it('题目、在池、已划去按归档状态分开统计', () => {
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2'), h.bundleOf('q3', 1)];

    renderSettings();

    expect(screen.getByText('题目').nextSibling).toHaveTextContent('3');
    expect(screen.getByText('在池').nextSibling).toHaveTextContent('2');
    expect(screen.getByText('已划去').nextSibling).toHaveTextContent('1');
  });

  it('从没备份过时显示「还没有」，不显示 1970 年', () => {
    renderSettings();
    expect(screen.getByText('最近备份').nextSibling).toHaveTextContent('还没有');
  });

  it('备份页入口保留（不动原来的备份功能）', () => {
    renderSettings();
    expect(screen.getByRole('link', { name: '备份与恢复' })).toHaveAttribute('href', '/backup');
  });
});

describe('设置页 · 外观', () => {
  it('界面风格默认是纸笺，点「原生」后同一组按钮切换选中态', async () => {
    const user = userEvent.setup();
    renderSettings();

    const group = screen.getByRole('group', { name: '界面风格' });
    const monet = within(group).getByRole('button', { name: '纸笺' });
    const classic = within(group).getByRole('button', { name: '原生' });

    expect(monet).toHaveAttribute('aria-pressed', 'true');
    expect(classic).toHaveAttribute('aria-pressed', 'false');

    await user.click(classic);

    expect(classic).toHaveAttribute('aria-pressed', 'true');
    expect(monet).toHaveAttribute('aria-pressed', 'false');
    expect(window.localStorage.getItem('cuojian:ui')).toBe('classic');
  });

  it('主题可选浅色 / 深色 / 跟随系统，点了立刻生效并落盘', async () => {
    const user = userEvent.setup();
    renderSettings();

    const group = screen.getByRole('group', { name: '主题' });
    expect(within(group).getByRole('button', { name: '跟随系统' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(group).getByRole('button', { name: '深色' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('dark');

    await user.click(within(group).getByRole('button', { name: '浅色' }));
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('light');

    await user.click(within(group).getByRole('button', { name: '跟随系统' }));
    expect(window.localStorage.getItem('cuojian:theme')).toBe('auto');
  });
});

describe('设置页 · 关于', () => {
  it('显示构建期注入的版本号，和 package.json 同源', () => {
    renderSettings();
    expect(screen.getByText(versionLabel(APP_VERSION))).toBeInTheDocument();
    expect(screen.getByText(/^构建 \d{4}-\d{2}-\d{2} \d{2}:\d{2}$/)).toBeInTheDocument();
  });

  it('检查更新 / 更新日志 / 开源地址都在新窗口打开，且指向发布页', () => {
    renderSettings();

    const update = screen.getByRole('link', { name: /检查更新/ });
    expect(update).toHaveAttribute('href', RELEASES_URL);
    expect(update).toHaveAttribute('target', '_blank');

    for (const name of ['更新日志', '开源地址']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
  });
});

describe('设置页 · 分组布局', () => {
  it('外观 / 数据 / 关于各自成板块，顶部有返回题库入口', () => {
    renderSettings();

    const look = screen.getByRole('region', { name: '外观' });
    const data = screen.getByRole('region', { name: '数据' });
    const about = screen.getByRole('region', { name: '关于' });

    expect(within(look).getByRole('group', { name: '界面风格' })).toBeInTheDocument();
    expect(within(look).getByRole('group', { name: '主题' })).toBeInTheDocument();
    expect(within(data).getByRole('link', { name: '备份与恢复' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '检查更新' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '更新日志' })).toBeInTheDocument();
    expect(within(about).getByRole('link', { name: '开源地址' })).toBeInTheDocument();

    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回题库' })).toHaveAttribute('href', '/');
  });
});
