import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { UiModeProvider } from '../../app/uiMode';
import { setThemePreference } from '../../app/useTheme';
import { APP_VERSION, RELEASES_URL, versionLabel } from '../../features/about/appInfo';
import type { QuestionBundle } from '../../types';

const h = vi.hoisted(() => {
  function bundleOf(id: string, archivedAt: number | null = null): QuestionBundle {
    return {
      question: {
        id,
        kind: 'blank',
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

vi.mock('../../app/useAppStore', () => ({
  useAppStore: (selector: (state: typeof h.state) => unknown): unknown => selector(h.state),
}));

import {
  SettingsAboutPage,
  SettingsAppearancePage,
  SettingsDataPage,
  SettingsPage,
} from './SettingsPage';

function renderSettings(initialEntry = '/settings') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <UiModeProvider>
        <Routes>
          <Route path="/settings" element={<SettingsPage />} />
          <Route path="/settings/appearance" element={<SettingsAppearancePage />} />
          <Route path="/settings/data" element={<SettingsDataPage />} />
          <Route path="/settings/about" element={<SettingsAboutPage />} />
        </Routes>
      </UiModeProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  h.state.questions = [];
  h.state.lastBackupAt = null;
  window.localStorage.clear();
  // 进到原生界面说明偏好已经是 classic：先落盘，Provider 才会以 classic 初始化
  window.localStorage.setItem('cuojian:ui', 'classic');
  setThemePreference('auto');
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  setThemePreference('auto');
});

describe('原生界面 · 设置首页', () => {
  it('只展示外观 / 数据 / 关于三个入口和摘要，不直接展开控件', () => {
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2', 1)];
    setThemePreference('dark');

    renderSettings();

    expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '返回题库' })).toHaveAttribute('href', '/');

    const nav = screen.getByRole('navigation', { name: '设置分类' });
    const appearance = within(nav).getByRole('link', { name: '外观' });
    const data = within(nav).getByRole('link', { name: '数据' });
    const about = within(nav).getByRole('link', { name: '关于' });

    expect(within(nav).getAllByRole('link')).toHaveLength(3);
    expect(appearance).toHaveAttribute('href', '/settings/appearance');
    expect(within(appearance).getByText('原生 · 深色')).toBeInTheDocument();
    expect(data).toHaveAttribute('href', '/settings/data');
    expect(within(data).getByText('2 题')).toBeInTheDocument();
    expect(about).toHaveAttribute('href', '/settings/about');
    expect(within(about).getByText(versionLabel(APP_VERSION))).toBeInTheDocument();

    expect(screen.queryByRole('group', { name: '界面风格' })).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: '主题' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '备份与恢复' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: '检查更新' })).not.toBeInTheDocument();
  });

  it('三个入口分别打开独立子页，子页标题正确且返回键回到设置首页', async () => {
    const user = userEvent.setup();
    renderSettings();

    for (const label of ['外观', '数据', '关于']) {
      await user.click(screen.getByRole('link', { name: label }));
      expect(screen.getByRole('heading', { level: 1, name: label })).toBeInTheDocument();
      const back = screen.getByRole('link', { name: '返回设置' });
      expect(back).toHaveAttribute('href', '/settings');
      expect(screen.queryByRole('navigation', { name: '设置分类' })).not.toBeInTheDocument();
      await user.click(back);
      expect(screen.getByRole('heading', { level: 1, name: '设置' })).toBeInTheDocument();
    }
  });
});

describe('原生界面 · 设置子页', () => {
  it('外观页：界面风格切到纸笺后偏好落盘，当前选中原生', async () => {
    const user = userEvent.setup();
    renderSettings('/settings/appearance');

    const group = screen.getByRole('group', { name: '界面风格' });
    expect(within(group).getByRole('button', { name: '原生' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await user.click(within(group).getByRole('button', { name: '纸笺' }));
    expect(window.localStorage.getItem('cuojian:ui')).toBe('monet');
  });

  it('外观页：主题三选一在原生界面同样生效', async () => {
    const user = userEvent.setup();
    renderSettings('/settings/appearance');

    const group = screen.getByRole('group', { name: '主题' });
    await user.click(within(group).getByRole('button', { name: '深色' }));

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('cuojian:theme')).toBe('dark');
  });

  it('数据页：统计、最近备份与备份入口保留', () => {
    h.state.questions = [h.bundleOf('q1'), h.bundleOf('q2', 1)];

    renderSettings('/settings/data');

    expect(screen.getByText('题目').nextSibling).toHaveTextContent('2');
    expect(screen.getByText('在池').nextSibling).toHaveTextContent('1');
    expect(screen.getByText('已划去').nextSibling).toHaveTextContent('1');
    expect(screen.getByText('最近备份').nextSibling).toHaveTextContent('还没有');
    expect(screen.getByRole('link', { name: '备份与恢复' })).toHaveAttribute('href', '/backup');
  });

  it('关于页：版本与更新入口和新版一致', () => {
    renderSettings('/settings/about');

    expect(screen.getByText(versionLabel(APP_VERSION))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '检查更新' })).toHaveAttribute('href', RELEASES_URL);

    for (const name of ['更新日志', '开源地址']) {
      const link = screen.getByRole('link', { name });
      expect(link).toHaveAttribute('target', '_blank');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
  });
});
